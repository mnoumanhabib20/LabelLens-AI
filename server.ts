import 'dotenv/config';
import crypto from 'node:crypto';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  computeDeterministicComparison,
  DEFAULT_PREFERENCES,
  parseManualIngredientList,
  validateAndNormalizeExtraction,
  validateAndNormalizeIngredientLookup,
  validateAndNormalizeReport,
} from './src/utils/labellensLogic.ts';
import type {
  AskAssistantCitation,
  AskAssistantResponse,
  ProductReport,
  UserPreferences,
} from './src/types/labellens.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// gemini-3.5-flash-lite with ThinkingLevel.MINIMAL gives sub-3s structured responses.
// gemini-4-hydrogen uses ThinkingLevel.LOW (MINIMAL is not supported on gemini-4-hydrogen) as fallback.
const FAST_MODEL_NAME = 'gemini-3.5-flash-lite';
const FALLBACK_MODEL_NAME = 'gemini-4-hydrogen';
const ALLOWED_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

// In-memory LRU-style cache (max 40 recent reports) for instant repeat lookups
const REPORT_CACHE = new Map<string, ProductReport>();

function setCachedReport(key: string, report: ProductReport) {
  if (REPORT_CACHE.size >= 40) {
    const firstKey = REPORT_CACHE.keys().next().value;
    if (firstKey) REPORT_CACHE.delete(firstKey);
  }
  REPORT_CACHE.set(key, report);
}

function hashPayload(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex').slice(0, 24);
}

interface ImagePayloadItem {
  base64: string;
  mimeType: string;
  label?: string;
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw Object.assign(
      new Error(
        'Gemini API key is not configured. Add GEMINI_API_KEY in the Settings > Secrets panel or use Sample Analysis mode.'
      ),
      { statusCode: 403 }
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 22000,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseModelJson(text: string | undefined): unknown {
  if (!text) return {};
  const trimmed = text.trim();
  const fenced = trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  return JSON.parse(fenced);
}

function extractReadableErrorMessage(raw: string): string {
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string } };
    if (parsed?.error?.message) return parsed.error.message;
  } catch {
    // not JSON
  }
  return raw;
}

function sendGeminiError(res: Response, err: unknown, fallbackMessage: string) {
  const errorObj = err as { status?: number; statusCode?: number; message?: string };
  const rawMessage = errorObj?.message || fallbackMessage;
  const message = extractReadableErrorMessage(rawMessage);
  let status = errorObj?.statusCode || errorObj?.status || 500;

  if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
    status = 403;
  } else if (message.includes('RESOURCE_EXHAUSTED') || status === 429) {
    status = 429;
  } else if (message.includes('UNAVAILABLE') || message.includes('high demand') || status === 503) {
    status = 503;
  } else if (status < 400 || status >= 600) {
    status = 500;
  }

  console.error('[LabelLens API Error]', status, message);
  res.status(status).json({ error: message });
}

async function callWithRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = (err as { message?: string })?.message || '';
      const status = (err as { status?: number })?.status;
      const isTransient =
        status === 503 ||
        status === 429 ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('high demand') ||
        msg.includes('503');
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 300 * attempt));
    }
  }
  throw lastErr;
}

async function generateFastJson(
  ai: GoogleGenAI,
  params: {
    contents: unknown;
    systemInstruction: string;
    responseSchema: Record<string, unknown>;
  }
) {
  try {
    return await callWithRetry(
      () =>
        ai.models.generateContent({
          model: FAST_MODEL_NAME,
          contents: params.contents as never,
          config: {
            systemInstruction: params.systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
            responseMimeType: 'application/json',
            responseSchema: params.responseSchema as never,
          },
        }),
      2
    );
  } catch (err) {
    const msg = (err as { message?: string })?.message || '';
    const status = (err as { status?: number })?.status;
    if (
      status === 403 ||
      status === 401 ||
      msg.includes('API_KEY_INVALID') ||
      msg.includes('PERMISSION_DENIED')
    ) {
      throw err;
    }
    // Resilient fallback using ThinkingLevel.LOW (MINIMAL is not supported on gemini-4-hydrogen)
    return await ai.models.generateContent({
      model: FALLBACK_MODEL_NAME,
      contents: params.contents as never,
      config: {
        systemInstruction: params.systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: params.responseSchema as never,
      },
    });
  }
}

function normalizeImageParts(body: Record<string, unknown>): ImagePayloadItem[] {
  const result: ImagePayloadItem[] = [];
  if (Array.isArray(body.images)) {
    for (const item of body.images.slice(0, 4)) {
      if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        const base64 = typeof obj.base64 === 'string' ? obj.base64.trim() : '';
        const mimeType = typeof obj.mimeType === 'string' ? obj.mimeType.trim().toLowerCase() : '';
        const label = typeof obj.label === 'string' ? obj.label.trim().slice(0, 80) : undefined;
        if (base64 && ALLOWED_MIMES.has(mimeType) && base64.length <= 16_000_000) {
          result.push({ base64, mimeType, label });
        }
      }
    }
  } else if (
    typeof body.imageBase64 === 'string' &&
    body.imageBase64.trim() &&
    typeof body.mimeType === 'string' &&
    ALLOWED_MIMES.has(body.mimeType.trim().toLowerCase())
  ) {
    result.push({
      base64: body.imageBase64.trim().slice(0, 16_000_000),
      mimeType: body.mimeType.trim().toLowerCase(),
      label: 'Primary label',
    });
  }
  return result;
}

const SYSTEM_RULES = `You are LabelLens AI, an objective, fast consumer product ingredient analyst.
Strictly obey these rules:
1. Analyze ONLY information supported by the uploaded image or explicitly supplied ingredient list.
2. NEVER invent ingredients, product names, or brands. If not visible, write "Unknown" or mark uncertain.
3. Clearly distinguish extracted label facts from AI interpretations.
4. Clearly identify unreadable or blurry text rather than guessing.
5. NEVER claim a product is safe for everyone or 100% allergen-free, and never make medical diagnoses.
6. Avoid fear-based language; do not assume an ingredient is harmful simply because its name sounds chemical.
7. Include balanced label-grounded product benefits AND practical product drawbacks/trade-offs.
8. Keep every field concise (1 crisp sentence per ingredient explanation) so users get instant plain-English clarity.`;

const REPORT_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    rawExtractedText: { type: Type.STRING },
    product: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        brand: { type: Type.STRING },
        category: { type: Type.STRING },
        product_type: { type: Type.STRING },
        purpose: { type: Type.STRING },
        target_use: { type: Type.STRING },
        intended_consumer: { type: Type.STRING },
        confidence: { type: Type.STRING },
      },
      required: [
        'name',
        'brand',
        'category',
        'product_type',
        'purpose',
        'target_use',
        'intended_consumer',
        'confidence',
      ],
    },
    ingredients: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          purpose: { type: Type.STRING },
          simple_explanation: { type: Type.STRING },
          why_manufacturers_use_it: { type: Type.STRING },
          category: { type: Type.STRING },
          potential_benefits: { type: Type.ARRAY, items: { type: Type.STRING } },
          concerns: { type: Type.ARRAY, items: { type: Type.STRING } },
          usage_considerations: { type: Type.ARRAY, items: { type: Type.STRING } },
          concern_level: { type: Type.STRING },
          confidence: { type: Type.STRING },
        },
        required: [
          'name',
          'purpose',
          'simple_explanation',
          'why_manufacturers_use_it',
          'category',
          'potential_benefits',
          'concerns',
          'usage_considerations',
          'concern_level',
          'confidence',
        ],
      },
    },
    allergens: {
      type: Type.OBJECT,
      properties: {
        explicitly_declared: { type: Type.ARRAY, items: { type: Type.STRING } },
        potential_sensitivity_triggers: { type: Type.ARRAY, items: { type: Type.STRING } },
        uncertain_information: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: [
        'explicitly_declared',
        'potential_sensitivity_triggers',
        'uncertain_information',
      ],
    },
    product_insights: {
      type: Type.OBJECT,
      properties: {
        main_functional_ingredients: { type: Type.ARRAY, items: { type: Type.STRING } },
        benefits: { type: Type.ARRAY, items: { type: Type.STRING } },
        drawbacks: { type: Type.ARRAY, items: { type: Type.STRING } },
        potential_strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
        limitations: { type: Type.ARRAY, items: { type: Type.STRING } },
        missing_information: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: [
        'main_functional_ingredients',
        'benefits',
        'drawbacks',
        'potential_strengths',
        'limitations',
        'missing_information',
      ],
    },
    marketing_claims: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          claim: { type: Type.STRING },
          claim_type: { type: Type.STRING },
          ai_interpretation: { type: Type.STRING },
          evidence_status: { type: Type.STRING },
        },
        required: ['claim', 'ai_interpretation', 'evidence_status'],
      },
    },
    technical_terms: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          term: { type: Type.STRING },
          plain_english: { type: Type.STRING },
        },
        required: ['term', 'plain_english'],
      },
    },
    overall_summary: { type: Type.STRING },
  },
  required: [
    'product',
    'ingredients',
    'allergens',
    'product_insights',
    'overall_summary',
  ],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '24mb' }));

  // Allow cross-origin requests from static GitHub Pages deployments to hosted /api/* endpoints
  app.use('/api', (req: Request, res: Response, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    return next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    const hasKey = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );
    res.json({ ok: true, geminiConfigured: hasKey });
  });

  // FAST SINGLE-SHOT PHOTO SCAN -> REPORT
  app.post('/api/quick-analyze', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const images = normalizeImageParts(body);
      if (images.length === 0) {
        return res
          .status(400)
          .json({ error: 'At least one valid JPG, PNG, or WEBP label photo is required.' });
      }

      const analysisPreferences =
        body.analysisPreferences && typeof body.analysisPreferences === 'object'
          ? (body.analysisPreferences as {
              explanationDepth?: 'simple' | 'detailed';
              beginnerTerminology?: boolean;
            })
          : {};

      const cacheKey = hashPayload(
        `quick:${analysisPreferences.explanationDepth || 'simple'}:${analysisPreferences.beginnerTerminology !== false}:${images
          .map((i) => i.base64.slice(0, 200) + i.base64.slice(-120))
          .join('|')}`
      );
      const cached = REPORT_CACHE.get(cacheKey);
      if (cached) {
        return res.json({
          ...cached,
          id: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          createdAt: new Date().toISOString(),
        });
      }

      const depthInstruction =
        analysisPreferences.explanationDepth === 'detailed'
          ? 'Give thorough, clear 1-2 sentence ingredient explanations.'
          : 'Keep each ingredient simple_explanation to 1 crisp everyday sentence.';

      const photoLabels = images
        .map((img, idx) => `Photo ${idx + 1}: ${img.label || 'Packaging angle'}`)
        .join('; ');

      const ai = getAiClient();
      const parts: Array<{ inlineData: { mimeType: string; data: string } } | { text: string }> =
        images.map((img) => ({
          inlineData: { mimeType: img.mimeType, data: img.base64 },
        }));

      parts.push({
        text: `Read these ${images.length} product label photo(s) (${photoLabels}) and IMMEDIATELY return a complete LabelLens AI report in one pass.

Instructions:
1. Extract product name, brand, category ("Skincare & Cosmetics", "Food & Beverages", "Haircare", "Personal Care", "Household Cleaning", or "Supplements & Other"), product_type, and exact visible ingredients into rawExtractedText.
2. Explain every visible ingredient concisely (${depthInstruction}). Use exact concern_level: "Low concern based on available information", "Possible sensitivity consideration", "Requires additional context", or "Insufficient information".
3. Provide 2-4 crisp label-supported product_insights.benefits (and potential_strengths) AND 2-4 objective product_insights.drawbacks (and limitations such as fragrance, irritants, added sugars, preservatives, or missing concentrations).
4. Separate explicitly_declared allergens from potential_sensitivity_triggers and uncertain_information (note blurry/unreadable sections if any).
5. Evaluate visible marketing_claims and translate 2-4 key technical_terms. Keep copy crisp for instant delivery.`,
      });

      const response = await generateFastJson(ai, {
        contents: { parts },
        systemInstruction: SYSTEM_RULES,
        responseSchema: REPORT_RESPONSE_SCHEMA,
      });

      const parsed = parseModelJson(response.text) as Record<string, unknown>;
      const rawExtracted =
        typeof parsed.rawExtractedText === 'string' && parsed.rawExtractedText.trim()
          ? parsed.rawExtractedText.trim()
          : undefined;

      const report = validateAndNormalizeReport(parsed, {
        extractedText: rawExtracted,
        originalExtractedText: rawExtracted,
        userCorrected: false,
      });

      setCachedReport(cacheKey, report);
      return res.json(report);
    } catch (err) {
      return sendGeminiError(res, err, 'Failed to generate instant product report from photo(s).');
    }
  });

  app.post('/api/extract', async (req: Request, res: Response) => {
    try {
      const images = normalizeImageParts((req.body || {}) as Record<string, unknown>);
      if (images.length === 0) {
        return res
          .status(400)
          .json({ error: 'At least one valid JPG, PNG, or WEBP label photo is required.' });
      }

      const ai = getAiClient();
      const parts: Array<{ inlineData: { mimeType: string; data: string } } | { text: string }> =
        images.map((img) => ({
          inlineData: {
            mimeType: img.mimeType,
            data: img.base64,
          },
        }));

      const photoLabels = images
        .map((img, idx) => `Photo ${idx + 1}: ${img.label || 'Packaging angle'}`)
        .join('; ');

      parts.push({
        text: `Inspect these ${images.length} consumer product photograph(s) together (${photoLabels}).
Combine front/back/side details cleanly without duplicating identical lines.
Extract:
1. Visible product name, brand, category (one of: "Skincare & Cosmetics", "Food & Beverages", "Haircare", "Personal Care", "Household Cleaning", "Supplements & Other"), and product type.
2. Visible marketing claims or label statements.
3. Explicitly declared allergens.
4. Every readable ingredient in order; list unreadable areas in uncertainSegments.
5. extractionConfidence ("High", "Moderate", "Partial", or "Uncertain") and a brief imageQualityNote.`,
      });

      const response = await generateFastJson(ai, {
        contents: { parts },
        systemInstruction: SYSTEM_RULES,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            productName: { type: Type.STRING },
            brand: { type: Type.STRING },
            category: { type: Type.STRING },
            productType: { type: Type.STRING },
            visibleClaims: { type: Type.ARRAY, items: { type: Type.STRING } },
            explicitlyDeclaredAllergens: { type: Type.ARRAY, items: { type: Type.STRING } },
            extractedIngredients: { type: Type.ARRAY, items: { type: Type.STRING } },
            uncertainSegments: { type: Type.ARRAY, items: { type: Type.STRING } },
            rawExtractedText: { type: Type.STRING },
            extractionConfidence: { type: Type.STRING },
            imageQualityNote: { type: Type.STRING },
          },
          required: [
            'productName',
            'brand',
            'category',
            'extractedIngredients',
            'uncertainSegments',
            'rawExtractedText',
            'extractionConfidence',
          ],
        },
      });

      const parsed = parseModelJson(response.text);
      const normalized = validateAndNormalizeExtraction(parsed);
      return res.json(normalized);
    } catch (err) {
      return sendGeminiError(res, err, 'Failed to extract label information from image(s).');
    }
  });

  app.post('/api/analyze', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const images = normalizeImageParts(body);
      const productName = typeof body.productName === 'string' ? body.productName.slice(0, 200) : undefined;
      const brand = typeof body.brand === 'string' ? body.brand.slice(0, 150) : undefined;
      const category = typeof body.category === 'string' ? body.category.slice(0, 80) : undefined;
      const productType = typeof body.productType === 'string' ? body.productType.slice(0, 120) : undefined;
      const visibleClaims = Array.isArray(body.visibleClaims)
        ? body.visibleClaims.filter((x): x is string => typeof x === 'string').slice(0, 30)
        : [];
      const explicitlyDeclaredAllergens = Array.isArray(body.explicitlyDeclaredAllergens)
        ? body.explicitlyDeclaredAllergens.filter((x): x is string => typeof x === 'string').slice(0, 30)
        : [];
      const extractedIngredients = Array.isArray(body.extractedIngredients)
        ? body.extractedIngredients.filter((x): x is string => typeof x === 'string').slice(0, 150)
        : [];
      const rawText = typeof body.rawText === 'string' ? body.rawText.slice(0, 15000) : '';
      const uncertainSegments = Array.isArray(body.uncertainSegments)
        ? body.uncertainSegments.filter((x): x is string => typeof x === 'string').slice(0, 30)
        : [];
      const analysisPreferences =
        body.analysisPreferences && typeof body.analysisPreferences === 'object'
          ? (body.analysisPreferences as {
              explanationDepth?: 'simple' | 'detailed';
              beginnerTerminology?: boolean;
            })
          : {};

      const ingredientList =
        extractedIngredients.length > 0
          ? extractedIngredients
          : parseManualIngredientList(rawText);

      if (ingredientList.length === 0 && images.length === 0) {
        return res
          .status(400)
          .json({ error: 'Provide either a product label image or at least one ingredient.' });
      }

      const cacheKey = hashPayload(
        `text:${productName || ''}:${brand || ''}:${category || ''}:${analysisPreferences.explanationDepth || 'simple'}:${ingredientList.join(',')}`
      );
      if (images.length === 0 || ingredientList.length > 0) {
        const cached = REPORT_CACHE.get(cacheKey);
        if (cached) {
          return res.json({
            ...cached,
            id: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
            createdAt: new Date().toISOString(),
          });
        }
      }

      const depthInstruction =
        analysisPreferences.explanationDepth === 'detailed'
          ? 'Give thorough 1-2 sentence context per ingredient.'
          : 'Keep each simple_explanation to 1 clear, crisp plain-English sentence for instant reading.';
      const terminologyInstruction =
        analysisPreferences.beginnerTerminology !== false
          ? 'Translate chemical jargon immediately.'
          : 'Include concise technical function terms alongside plain summaries.';

      const ai = getAiClient();
      const promptText = `Produce a complete, balanced LabelLens AI Product Intelligence Report based strictly on the supplied label details.

Verified Product Context:
- Product Name: ${productName || 'Unknown Product'}
- Brand: ${brand || 'Unknown Brand'}
- Category: ${category || 'Supplements & Other'}
- Product Type: ${productType || 'Consumer Product'}
- Visible Claims: ${visibleClaims.join(' | ') || 'None supplied'}
- Explicitly Declared Allergens: ${explicitlyDeclaredAllergens.join(', ') || 'None visibly declared'}
- Unreadable/Uncertain Segments: ${uncertainSegments.join('; ') || 'None flagged'}
- Ingredients (${ingredientList.length} items): ${ingredientList.join(', ')}

Style: ${depthInstruction} ${terminologyInstruction}
Requirements:
- Explain every ingredient concisely. Assign exact concern_level: "Low concern based on available information", "Possible sensitivity consideration", "Requires additional context", or "Insufficient information".
- Provide 2-4 concise label-supported product_insights.benefits (and potential_strengths) and 2-4 objective product_insights.drawbacks (and limitations).
- Separate explicitly_declared allergens, potential_sensitivity_triggers, and uncertain_information.
- Evaluate visible marketing_claims and define 2-4 technical_terms. Keep output crisp and fast.`;

      const parts: Array<{ inlineData: { mimeType: string; data: string } } | { text: string }> =
        ingredientList.length > 0
          ? [{ text: promptText }]
          : [
              ...images.map((img) => ({
                inlineData: { mimeType: img.mimeType, data: img.base64 },
              })),
              { text: promptText },
            ];

      const response = await generateFastJson(ai, {
        contents: { parts },
        systemInstruction: SYSTEM_RULES,
        responseSchema: REPORT_RESPONSE_SCHEMA,
      });

      const parsed = parseModelJson(response.text);
      const report = validateAndNormalizeReport(parsed, {
        name: productName,
        brand,
        category,
        extractedText: ingredientList.join(', '),
      });

      setCachedReport(cacheKey, report);
      return res.json(report);
    } catch (err) {
      return sendGeminiError(res, err, 'Failed to generate product intelligence report.');
    }
  });

  app.post('/api/compare', async (req: Request, res: Response) => {
    try {
      const { productA, productB, preferences } = req.body as {
        productA?: ProductReport;
        productB?: ProductReport;
        preferences?: UserPreferences;
      };

      if (!productA || !productB) {
        return res
          .status(400)
          .json({ error: 'Two analyzed products (Product A and Product B) are required.' });
      }

      const prefs = preferences || DEFAULT_PREFERENCES;
      const baseComparison = computeDeterministicComparison(productA, productB, prefs);

      const ai = getAiClient();
      const response = await generateFastJson(ai, {
        contents: `Compare these two consumer products side-by-side based ONLY on their extracted data and user preferences.

Product A: ${productA.product.name} (${productA.product.brand})
Category: ${productA.product.category}
Purpose: ${productA.product.purpose}
Ingredients (${productA.ingredients.length}): ${productA.ingredients.map((i) => `${i.name} [${i.purpose}]`).join('; ')}
Declared Allergens: ${productA.allergens.explicitly_declared.join(', ') || 'None'}
Sensitivity Triggers: ${productA.allergens.potential_sensitivity_triggers.join(', ') || 'None'}

Product B: ${productB.product.name} (${productB.product.brand})
Category: ${productB.product.category}
Purpose: ${productB.product.purpose}
Ingredients (${productB.ingredients.length}): ${productB.ingredients.map((i) => `${i.name} [${i.purpose}]`).join('; ')}
Declared Allergens: ${productB.allergens.explicitly_declared.join(', ') || 'None'}
Sensitivity Triggers: ${productB.allergens.potential_sensitivity_triggers.join(', ') || 'None'}

Preferences: Fragrance-free=${prefs.fragranceFree}, Avoided=${[...prefs.avoidedAllergens, ...(prefs.avoidedIngredients || [])].join(', ') || 'None'}, Minimal=${prefs.minimalIngredients}, Vegan=${prefs.veganClaimsOnly}, Budget=${prefs.budgetConscious}, Focus=${prefs.preferredComparisonFocus || 'balanced'}.
Frame recommendations neutrally; return recommendedSide as "A", "B", "Balanced", or "Insufficient Info".`,
        systemInstruction: SYSTEM_RULES,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            functionComparison: { type: Type.STRING },
            allergenComparison: { type: Type.STRING },
            sensitivityComparison: { type: Type.STRING },
            purposeComparison: { type: Type.STRING },
            importantDifferences: { type: Type.ARRAY, items: { type: Type.STRING } },
            verdict: {
              type: Type.OBJECT,
              properties: {
                recommendedSide: { type: Type.STRING },
                headline: { type: Type.STRING },
                reasoning: { type: Type.ARRAY, items: { type: Type.STRING } },
                caveat: { type: Type.STRING },
              },
              required: ['recommendedSide', 'headline', 'reasoning', 'caveat'],
            },
          },
          required: [
            'functionComparison',
            'allergenComparison',
            'sensitivityComparison',
            'purposeComparison',
            'importantDifferences',
            'verdict',
          ],
        },
      });

      const aiData = parseModelJson(response.text) as Record<string, unknown>;
      const aiVerdict =
        aiData.verdict && typeof aiData.verdict === 'object'
          ? (aiData.verdict as Record<string, unknown>)
          : null;

      const side = aiVerdict?.recommendedSide;
      const validSide =
        side === 'A' || side === 'B' || side === 'Balanced' || side === 'Insufficient Info'
          ? side
          : baseComparison.verdict.recommendedSide;

      return res.json({
        ...baseComparison,
        functionComparison:
          typeof aiData.functionComparison === 'string' && aiData.functionComparison.trim()
            ? aiData.functionComparison.trim()
            : baseComparison.functionComparison,
        allergenComparison:
          typeof aiData.allergenComparison === 'string' && aiData.allergenComparison.trim()
            ? aiData.allergenComparison.trim()
            : baseComparison.allergenComparison,
        sensitivityComparison:
          typeof aiData.sensitivityComparison === 'string' &&
          aiData.sensitivityComparison.trim()
            ? aiData.sensitivityComparison.trim()
            : baseComparison.sensitivityComparison,
        purposeComparison:
          typeof aiData.purposeComparison === 'string' && aiData.purposeComparison.trim()
            ? aiData.purposeComparison.trim()
            : baseComparison.purposeComparison,
        importantDifferences:
          Array.isArray(aiData.importantDifferences) && aiData.importantDifferences.length > 0
            ? aiData.importantDifferences.filter((x): x is string => typeof x === 'string')
            : baseComparison.importantDifferences,
        verdict: {
          recommendedSide: validSide,
          headline:
            typeof aiVerdict?.headline === 'string' && aiVerdict.headline.trim()
              ? aiVerdict.headline.trim()
              : baseComparison.verdict.headline,
          reasoning:
            Array.isArray(aiVerdict?.reasoning) && aiVerdict.reasoning.length > 0
              ? aiVerdict.reasoning.filter((x): x is string => typeof x === 'string')
              : baseComparison.verdict.reasoning,
          caveat:
            typeof aiVerdict?.caveat === 'string' && aiVerdict.caveat.trim()
              ? aiVerdict.caveat.trim()
              : baseComparison.verdict.caveat,
        },
        aiEnhanced: true,
      });
    } catch (err) {
      return sendGeminiError(res, err, 'Failed to run AI product comparison.');
    }
  });

  app.post('/api/ingredient', async (req: Request, res: Response) => {
    try {
      const { ingredientName, productContext } = req.body as {
        ingredientName?: string;
        productContext?: string;
      };

      if (!ingredientName || !ingredientName.trim()) {
        return res.status(400).json({ error: 'An ingredient name is required.' });
      }

      const ai = getAiClient();
      const response = await generateFastJson(ai, {
        contents: `Explain the consumer product ingredient "${ingredientName.trim().slice(0, 120)}" in clear, plain English.${
          productContext ? ` Product context: ${productContext.slice(0, 200)}.` : ''
        }
Include alternative names, what it is, common purpose, common uses, potential benefits, known limitations, common sensitivities/precautions, and an honest uncertaintyNote.`,
        systemInstruction: SYSTEM_RULES,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            otherNames: { type: Type.ARRAY, items: { type: Type.STRING } },
            whatItIs: { type: Type.STRING },
            commonPurpose: { type: Type.STRING },
            commonUses: { type: Type.ARRAY, items: { type: Type.STRING } },
            potentialBenefits: { type: Type.ARRAY, items: { type: Type.STRING } },
            knownLimitations: { type: Type.ARRAY, items: { type: Type.STRING } },
            sensitivitiesAndPrecautions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            uncertaintyNote: { type: Type.STRING },
          },
          required: [
            'name',
            'otherNames',
            'whatItIs',
            'commonPurpose',
            'commonUses',
            'potentialBenefits',
            'knownLimitations',
            'sensitivitiesAndPrecautions',
            'uncertaintyNote',
          ],
        },
      });

      const parsed = parseModelJson(response.text);
      const normalized = validateAndNormalizeIngredientLookup(parsed, ingredientName);
      return res.json(normalized);
    } catch (err) {
      return sendGeminiError(res, err, 'Failed to look up ingredient explanation.');
    }
  });

  app.post('/api/ask', async (req: Request, res: Response) => {
    try {
      const { question, relevantRecords, preferences } = req.body as {
        question?: string;
        relevantRecords?: Array<{
          type: 'analysis' | 'savedProduct' | 'comparison' | 'favorite';
          id: string;
          title: string;
          summary: string;
        }>;
        preferences?: UserPreferences;
      };

      if (!question || !question.trim()) {
        return res.status(400).json({ error: 'Please enter a question for Ask LabelLens.' });
      }

      const trimmedQ = question.trim().slice(0, 600);
      const records = Array.isArray(relevantRecords) ? relevantRecords.slice(0, 12) : [];
      const prefs = preferences || DEFAULT_PREFERENCES;

      const ai = getAiClient();
      const recordsContext =
        records.length > 0
          ? records
              .map(
                (r, idx) =>
                  `[${idx + 1}] (${r.type} | id=${r.id}) ${r.title}\n${r.summary.slice(0, 1400)}`
              )
              .join('\n\n')
          : 'NO MATCHING USER RECORDS PROVIDED.';

      const response = await generateFastJson(ai, {
        contents: `You are answering a user's question inside "Ask LabelLens", grounded strictly in the user's retrieved personal records below.

User Question: "${trimmedQ}"

User Stated Preferences:
- Fragrance-free: ${prefs.fragranceFree}
- Avoided allergens: ${(prefs.avoidedAllergens || []).join(', ') || 'None'}
- Avoided ingredients: ${(prefs.avoidedIngredients || []).join(', ') || 'None'}
- Minimal ingredients: ${prefs.minimalIngredients}
- Vegan claims only: ${prefs.veganClaimsOnly}

Retrieved User Records:
${recordsContext}

Strict Rules:
1. Base product claims ONLY on the Retrieved User Records above. NEVER invent products or ingredients not listed above.
2. If Retrieved User Records do not contain enough data to answer completely, set hasSufficientData to false and state clearly what is missing.
3. Separate concrete record facts (factsUsed) from AI interpretation (interpretationNote).
4. List only cited items whose exact id and title appear in Retrieved User Records.
5. Never make medical diagnoses or guarantee product safety.`,
        systemInstruction: SYSTEM_RULES,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            answer: { type: Type.STRING },
            factsUsed: { type: Type.ARRAY, items: { type: Type.STRING } },
            interpretationNote: { type: Type.STRING },
            citedItems: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  type: { type: Type.STRING },
                  id: { type: Type.STRING },
                  title: { type: Type.STRING },
                },
                required: ['type', 'id', 'title'],
              },
            },
            hasSufficientData: { type: Type.BOOLEAN },
          },
          required: [
            'answer',
            'factsUsed',
            'interpretationNote',
            'citedItems',
            'hasSufficientData',
          ],
        },
      });

      const raw = parseModelJson(response.text) as Record<string, unknown>;
      const validIds = new Set(records.map((r) => r.id));
      const rawCited = Array.isArray(raw.citedItems) ? raw.citedItems : [];
      const citedItems = rawCited
        .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
        .map((c) => ({
          type: (c.type === 'savedProduct' || c.type === 'comparison' || c.type === 'favorite'
            ? c.type
            : 'analysis') as AskAssistantCitation['type'],
          id: typeof c.id === 'string' ? c.id : '',
          title: typeof c.title === 'string' ? c.title : '',
        }))
        .filter((c) => c.id && validIds.has(c.id));

      const result: AskAssistantResponse = {
        answer:
          typeof raw.answer === 'string' && raw.answer.trim()
            ? raw.answer.trim()
            : 'I could not verify an answer from your saved records.',
        factsUsed: Array.isArray(raw.factsUsed)
          ? raw.factsUsed.filter((x): x is string => typeof x === 'string')
          : [],
        interpretationNote:
          typeof raw.interpretationNote === 'string' && raw.interpretationNote.trim()
            ? raw.interpretationNote.trim()
            : 'Interpretation is based strictly on your saved product labels and stated preferences, not medical advice.',
        citedItems,
        hasSufficientData: Boolean(raw.hasSufficientData && records.length > 0),
      };

      return res.json(result);
    } catch (err) {
      return sendGeminiError(res, err, 'Failed to query Ask LabelLens assistant.');
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`LabelLens AI server running at http://localhost:${port}`);
  });
}

startServer();
