import type {
  AskAssistantCitation,
  AskAssistantResponse,
  ComparisonSummary,
  ExtractionResult,
  IngredientLookupResult,
  ProductReport,
  UserPreferences,
} from '../types/labellens';
import {
  detectProviderFormat,
  hasCustomAiProvider,
  hasSavedCustomCredentials,
  isStaticHostWithoutBackend,
  loadCustomApiConfig,
  resolveBackendBaseUrl,
  type CustomApiConfig,
} from './customApiConfig';
import {
  computeDeterministicComparison,
  DEFAULT_PREFERENCES,
  validateAndNormalizeExtraction,
  validateAndNormalizeIngredientLookup,
  validateAndNormalizeReport,
} from './labellensLogic';

export interface ImageInputPayload {
  base64: string;
  mimeType: string;
  label?: string;
}

export interface RetrievedUserRecord {
  type: 'analysis' | 'savedProduct' | 'comparison' | 'favorite';
  id: string;
  title: string;
  summary: string;
}

export class StaticHostApiConfigError extends Error {
  readonly code = 'STATIC_HOST_NO_AI';

  constructor(
    message = 'Connect your AI API key once (e.g. Google Gemini, OpenAI, OpenRouter, or Groq) to run live label analysis directly from GitHub Pages.'
  ) {
    super(message);
    this.name = 'StaticHostApiConfigError';
  }
}

export function isStaticHostApiError(err: unknown): boolean {
  if (err instanceof StaticHostApiConfigError) return true;
  if (err && typeof err === 'object' && (err as { code?: string }).code === 'STATIC_HOST_NO_AI') {
    return true;
  }
  if (err instanceof Error) {
    return (
      err.message.includes('Custom Provider URL & API Key') ||
      err.message.includes('Connect your AI API key once') ||
      err.message.includes('VITE_API_BASE_URL')
    );
  }
  return false;
}

function apiUrl(path: string): string {
  return `${resolveBackendBaseUrl()}${path}`;
}

function shouldUseCustomProvider(): boolean {
  const cfg = loadCustomApiConfig();
  if (hasCustomAiProvider(cfg)) return true;
  if (isStaticHostWithoutBackend() && hasSavedCustomCredentials(cfg)) return true;
  return false;
}

function assertAiExecutionAvailable(): void {
  if (!shouldUseCustomProvider() && isStaticHostWithoutBackend()) {
    throw new StaticHostApiConfigError();
  }
}

export async function checkBuiltInServerHealth(
  overrideBackendUrl?: string
): Promise<{ ok: boolean; geminiConfigured: boolean; isStaticHost: boolean }> {
  const baseUrl = (overrideBackendUrl ?? resolveBackendBaseUrl()).replace(/\/+$/, '');
  const staticWithoutBackend = !baseUrl && isStaticHostWithoutBackend();
  if (staticWithoutBackend) {
    return { ok: false, geminiConfigured: false, isStaticHost: true };
  }
  try {
    const res = await fetch(`${baseUrl}/api/health`);
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      geminiConfigured?: boolean;
    } | null;
    return {
      ok: Boolean(res.ok && data?.ok),
      geminiConfigured: Boolean(res.ok && data?.ok && data?.geminiConfigured),
      isStaticHost: false,
    };
  } catch {
    return { ok: false, geminiConfigured: false, isStaticHost: staticWithoutBackend };
  }
}

async function postJson<T>(url: string, body: unknown, timeoutMs = 90000): Promise<T> {
  const maxAttempts = 2;
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      const text = await response.text();
      let data: Record<string, unknown> = {};
      try {
        data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
      } catch {
        const looksLikeHtml = text.trim().startsWith('<');
        if ((looksLikeHtml || isStaticHostWithoutBackend()) && !resolveBackendBaseUrl()) {
          throw new StaticHostApiConfigError();
        }
        throw new Error('The server returned an unexpected response format. Please try again.');
      }

      if (!response.ok) {
        const message =
          typeof data.error === 'string' && data.error.trim()
            ? data.error
            : `Request failed with status ${response.status}`;

        const shouldRetry =
          attempt < maxAttempts && (response.status === 503 || response.status === 429);
        if (shouldRetry) {
          lastError = new Error(message);
          window.clearTimeout(timer);
          await new Promise((resolve) => setTimeout(resolve, 1200));
          continue;
        }
        throw new Error(message);
      }

      return data as T;
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        lastError = new Error(
          'The AI request timed out. Please try again or paste the ingredient list directly for instant analysis.'
        );
        throw lastError;
      }
      throw err instanceof Error ? err : new Error('Request failed.');
    } finally {
      window.clearTimeout(timer);
    }
  }

  throw lastError || new Error('Unable to complete AI request.');
}

// ============================================================================
// CUSTOM AI PROVIDER CLIENT EXECUTION (Gemini REST + OpenAI-Compatible)
// ============================================================================

const CLIENT_SYSTEM_RULES = `You are LabelLens AI, an objective, fast consumer product ingredient analyst.
Strictly obey these rules:
1. Analyze ONLY information supported by the uploaded image or explicitly supplied ingredient list.
2. NEVER invent ingredients, product names, or brands.
3. Clearly separate extracted label facts from AI interpretations.
4. NEVER claim a product is safe for everyone or 100% allergen-free, and never make medical diagnoses.
5. Avoid fear-based language. Include balanced benefits AND practical drawbacks/trade-offs.
6. Return valid JSON ONLY matching the exact requested JSON keys.`;

const GEMINI_FALLBACK_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-4-hydrogen',
];

export function extractJsonObjectFromText(rawText: string): Record<string, unknown> {
  const trimmed = rawText.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(unfenced) as Record<string, unknown>;
  } catch {
    const start = unfenced.indexOf('{');
    const end = unfenced.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(unfenced.slice(start, end + 1)) as Record<string, unknown>;
    }
    throw new Error('Custom provider returned text that could not be parsed as JSON.');
  }
}

export function extractGeminiResponseText(body: Record<string, unknown>): string {
  const candidates = body.candidates as Array<{
    content?: { parts?: Array<{ text?: string; thought?: boolean }> };
  }>;
  const parts = candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts) || parts.length === 0) return '';

  const nonThoughtTexts = parts
    .filter((p) => p && !p.thought && typeof p.text === 'string' && p.text.trim().length > 0)
    .map((p) => p.text as string);

  if (nonThoughtTexts.length > 0) {
    return nonThoughtTexts.join('\n');
  }
  return parts.find((p) => typeof p?.text === 'string')?.text || '';
}

export function extractOpenAiResponseText(body: Record<string, unknown>): string {
  const choices = body.choices as Array<{
    message?: {
      content?: string | Array<{ type?: string; text?: string }>;
    };
  }>;
  const content = choices?.[0]?.message?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .filter((item) => item && typeof item.text === 'string')
      .map((item) => item.text as string)
      .join('\n');
  }
  return '';
}

export function buildGeminiEndpoint(rawUrl: string, model: string, apiKey = ''): string {
  const clean = rawUrl.trim().replace(/\/+$/, '');
  if (clean.includes(':generateContent')) {
    return clean;
  }
  const cleanModel = (model.trim() || 'gemini-2.5-flash').replace(/^models\//, '');
  const isVertexExpress =
    clean.toLowerCase().includes('aiplatform.googleapis.com') || apiKey.trim().startsWith('AQ.');

  if (isVertexExpress) {
    if (clean.includes('/publishers/google/models/')) {
      return `${clean}:generateContent`;
    }
    if (clean.endsWith('/publishers/google')) {
      return `${clean}/models/${cleanModel}:generateContent`;
    }
    return `https://aiplatform.googleapis.com/v1/publishers/google/models/${cleanModel}:generateContent`;
  }

  if (clean.endsWith('/v1beta') || clean.endsWith('/v1')) {
    return `${clean}/models/${cleanModel}:generateContent`;
  }
  if (clean.includes('/models/')) {
    return `${clean}:generateContent`;
  }
  return `${clean}/v1beta/models/${cleanModel}:generateContent`;
}

export function buildOpenAiEndpoint(rawUrl: string): string {
  const clean = rawUrl.trim().replace(/\/+$/, '');
  if (clean.endsWith('/chat/completions') || clean.endsWith('/completions')) {
    return clean;
  }
  try {
    const parsed = new URL(clean);
    if (!parsed.pathname || parsed.pathname === '/') {
      return `${clean}/v1/chat/completions`;
    }
  } catch {
    // Fallback for non-standard or relative URLs
  }
  return `${clean}/chat/completions`;
}

export function buildGeminiModelCandidates(configuredModel: string): string[] {
  const primary = configuredModel.trim().replace(/^models\//, '') || 'gemini-2.5-flash';
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const candidate of [primary, ...GEMINI_FALLBACK_MODELS]) {
    if (candidate && !seen.has(candidate)) {
      seen.add(candidate);
      ordered.push(candidate);
    }
  }
  return ordered;
}

function isInvalidApiKeyError(status: number, message: string): boolean {
  const lower = message.toLowerCase();
  return (
    status === 401 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('invalid api key') ||
    lower.includes('incorrect api key') ||
    lower.includes('unauthorized') ||
    (status === 403 && lower.includes('permission_denied') && !lower.includes('model'))
  );
}

function isRetryableProviderStatus(status: number, message: string): boolean {
  const lower = message.toLowerCase();
  if (isInvalidApiKeyError(status, message)) return false;
  return (
    status === 404 ||
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    lower.includes('not found') ||
    lower.includes('high demand') ||
    lower.includes('unavailable') ||
    lower.includes('overloaded') ||
    lower.includes('quota')
  );
}

async function callGeminiProviderAttempt(
  config: CustomApiConfig,
  modelName: string,
  prompt: string,
  images: ImageInputPayload[],
  timeoutMs: number
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; status: number; message: string }> {
  const endpoint = buildGeminiEndpoint(config.providerUrl, modelName, config.apiKey);
  const parts: Array<Record<string, unknown>> = [{ text: prompt }];
  for (const img of images.slice(0, 4)) {
    parts.push({
      inlineData: {
        mimeType: img.mimeType || 'image/jpeg',
        data: img.base64,
      },
    });
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': config.apiKey.trim(),
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: CLIENT_SYSTEM_RULES }] },
        contents: [{ role: 'user', parts }],
        generationConfig: {
          responseMimeType: 'application/json',
        },
      }),
      signal: controller.signal,
    });

    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      const errMsg =
        (body.error as { message?: string } | undefined)?.message ||
        `Gemini provider returned HTTP ${res.status}`;
      return { ok: false, status: res.status, message: errMsg };
    }

    const text = extractGeminiResponseText(body);
    return { ok: true, data: extractJsonObjectFromText(text) };
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') {
      return {
        ok: false,
        status: 504,
        message: 'Gemini request timed out under network load.',
      };
    }
    return {
      ok: false,
      status: 0,
      message: err instanceof Error ? err.message : 'Network error calling Gemini API.',
    };
  } finally {
    window.clearTimeout(timer);
  }
}

async function callCustomProviderJson(
  config: CustomApiConfig,
  prompt: string,
  images: ImageInputPayload[] = []
): Promise<Record<string, unknown>> {
  const format = detectProviderFormat(config);

  if (format === 'gemini') {
    const modelCandidates = buildGeminiModelCandidates(config.model);
    let lastError = 'Unable to reach Gemini API.';

    for (let i = 0; i < modelCandidates.length; i += 1) {
      const candidateModel = modelCandidates[i];
      if (i > 0) {
        await new Promise((resolve) => setTimeout(resolve, Math.min(400 * i, 1200)));
      }
      const attempt = await callGeminiProviderAttempt(
        config,
        candidateModel,
        prompt,
        images,
        45000
      );
      if (attempt.ok) {
        return attempt.data;
      }
      lastError = attempt.message;
      if (isInvalidApiKeyError(attempt.status, attempt.message)) {
        throw new Error(
          'Your Gemini API key appears invalid or lacks permission. Please verify and save your key.'
        );
      }
      if (!isRetryableProviderStatus(attempt.status, attempt.message)) {
        throw new Error(attempt.message);
      }
    }

    throw new Error(lastError);
  }

  // OpenAI-compatible REST endpoint with transient retry
  const endpoint = buildOpenAiEndpoint(config.providerUrl);
  const modelName = config.model.trim() || 'gpt-4o-mini';

  const userContent: string | Array<Record<string, unknown>> =
    images.length > 0
      ? [
          { type: 'text', text: prompt },
          ...images.slice(0, 4).map((img) => ({
            type: 'image_url',
            image_url: {
              url: `data:${img.mimeType || 'image/jpeg'};base64,${img.base64}`,
            },
          })),
        ]
      : prompt;

  const maxAttempts = 2;
  let lastError = 'Unable to reach custom AI provider.';

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 45000);

    try {
      const makeRequest = async (withJsonFormat: boolean) =>
        fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${config.apiKey.trim()}`,
          },
          body: JSON.stringify({
            model: modelName,
            messages: [
              { role: 'system', content: CLIENT_SYSTEM_RULES },
              { role: 'user', content: userContent },
            ],
            ...(withJsonFormat ? { response_format: { type: 'json_object' } } : {}),
          }),
          signal: controller.signal,
        });

      let res = await makeRequest(true);
      if (res.status === 400) {
        res = await makeRequest(false);
      }

      const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        const errMsg =
          (body.error as { message?: string } | undefined)?.message ||
          `Custom provider returned HTTP ${res.status}`;
        if (isInvalidApiKeyError(res.status, errMsg)) {
          throw new Error(
            'Your API key was rejected by the provider. Please verify and save your API key.'
          );
        }
        if (attempt < maxAttempts && (res.status === 429 || res.status >= 500)) {
          lastError = errMsg;
          window.clearTimeout(timer);
          await new Promise((resolve) => setTimeout(resolve, 1000));
          continue;
        }
        throw new Error(errMsg);
      }

      const text = extractOpenAiResponseText(body);
      return extractJsonObjectFromText(text);
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        lastError = 'Custom AI provider timed out. Check the Provider URL and try again.';
        if (attempt < maxAttempts) continue;
        throw new Error(lastError);
      }
      throw err instanceof Error ? err : new Error(lastError);
    } finally {
      window.clearTimeout(timer);
    }
  }

  throw new Error(lastError);
}

export async function testApiConnection(
  candidate?: CustomApiConfig
): Promise<{ ok: boolean; message: string }> {
  const cfg = candidate || loadCustomApiConfig();
  if (cfg.mode === 'custom') {
    if (!cfg.providerUrl.trim() || !cfg.apiKey.trim()) {
      return { ok: false, message: 'Enter both Provider URL and API Key before testing.' };
    }
    try {
      const json = await callCustomProviderJson(
        cfg,
        'Return a JSON object with {"status":"ok","provider":"connected"}.'
      );
      if (json && (json.status === 'ok' || Object.keys(json).length > 0)) {
        return {
          ok: true,
          message: `Connected cleanly to ${detectProviderFormat(cfg).toUpperCase()} provider.`,
        };
      }
      return { ok: true, message: 'Custom provider responded cleanly.' };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Unable to reach custom AI provider.',
      };
    }
  }

  if (isStaticHostWithoutBackend()) {
    return {
      ok: false,
      message:
        'Static hosting has no built-in server. Select "Custom Provider URL & API Key" to connect your own Gemini/OpenAI/OpenRouter/Groq key directly.',
    };
  }

  try {
    const url = `${(cfg.backendBaseUrl || resolveBackendBaseUrl()).replace(/\/+$/, '')}/api/health`;
    const res = await fetch(url);
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      geminiConfigured?: boolean;
    } | null;
    if (!res.ok || !data?.ok) {
      return { ok: false, message: 'Backend health check failed on this host.' };
    }
    return data.geminiConfigured
      ? { ok: true, message: 'Server Gemini API & Cloud backend are connected.' }
      : {
          ok: false,
          message: 'Backend is online, but server GEMINI_API_KEY is not configured. Use Custom API mode below.',
        };
  } catch {
    return {
      ok: false,
      message: 'No hosted LabelLens backend reachable from this URL. Switch to Custom Provider & API Key mode for direct browser AI calls.',
    };
  }
}

const REPORT_JSON_TEMPLATE = `{
  "rawExtractedText": "verbatim ingredients",
  "product": {
    "name": "string",
    "brand": "string",
    "category": "Skincare & Cosmetics | Packaged Food & Beverages | Household & Cleaning | Haircare & Personal Care | Supplements & Other",
    "product_type": "string",
    "purpose": "string",
    "target_use": "string",
    "intended_consumer": "string",
    "confidence": "High | Moderate | Low"
  },
  "ingredients": [
    {
      "name": "string",
      "purpose": "string",
      "simple_explanation": "1 crisp sentence",
      "why_manufacturers_use_it": "string",
      "category": "string",
      "potential_benefits": ["string"],
      "concerns": ["string"],
      "usage_considerations": ["string"],
      "concern_level": "Low concern based on available information | Possible sensitivity consideration | Requires additional context | Insufficient information",
      "confidence": "High | Moderate | Low"
    }
  ],
  "allergens": {
    "explicitly_declared": ["string"],
    "potential_sensitivity_triggers": ["string"],
    "uncertain_information": ["string"]
  },
  "product_insights": {
    "main_functional_ingredients": ["string"],
    "benefits": ["string"],
    "drawbacks": ["string"],
    "potential_strengths": ["string"],
    "limitations": ["string"],
    "missing_information": ["string"]
  },
  "marketing_claims": [
    {
      "claim": "string",
      "claim_type": "Manufacturer Claim | Label Statement",
      "ai_interpretation": "string",
      "evidence_status": "Supported by visible ingredients | Partially supported | Cannot be verified from label alone"
    }
  ],
  "technical_terms": [{"term": "string", "plain_english": "string"}],
  "overall_summary": "2-sentence balanced summary including key benefit and main caveat"
}`;

export async function extractLabelFromImages(
  images: ImageInputPayload[]
): Promise<ExtractionResult> {
  if (shouldUseCustomProvider()) {
    const cfg = loadCustomApiConfig();
    const raw = await callCustomProviderJson(
      cfg,
      `Inspect these product packaging images and extract visible product details + exact ingredient list as JSON:
{"productName":"string","brand":"string","category":"string","productType":"string","visibleClaims":["string"],"explicitlyDeclaredAllergens":["string"],"extractedIngredients":["string"],"uncertainSegments":["string"],"rawExtractedText":"string","extractionConfidence":"High | Partial | Low","imageQualityNote":"string"}`,
      images
    );
    return validateAndNormalizeExtraction(raw);
  }
  assertAiExecutionAvailable();
  try {
    return await postJson<ExtractionResult>(apiUrl('/api/extract'), { images });
  } catch (err) {
    const cfg = loadCustomApiConfig();
    if (hasSavedCustomCredentials(cfg)) {
      const raw = await callCustomProviderJson(
        cfg,
        `Inspect these product packaging images and extract visible product details + exact ingredient list as JSON:
{"productName":"string","brand":"string","category":"string","productType":"string","visibleClaims":["string"],"explicitlyDeclaredAllergens":["string"],"extractedIngredients":["string"],"uncertainSegments":["string"],"rawExtractedText":"string","extractionConfidence":"High | Partial | Low","imageQualityNote":"string"}`,
        images
      );
      return validateAndNormalizeExtraction(raw);
    }
    throw err;
  }
}

export async function extractLabelFromImage(
  imageBase64: string,
  mimeType: string
): Promise<ExtractionResult> {
  return extractLabelFromImages([{ base64: imageBase64, mimeType, label: 'Primary label' }]);
}

export async function quickAnalyzeLabel(payload: {
  images: ImageInputPayload[];
  analysisPreferences?: {
    explanationDepth?: 'simple' | 'detailed';
    beginnerTerminology?: boolean;
  };
}): Promise<ProductReport> {
  if (shouldUseCustomProvider()) {
    const cfg = loadCustomApiConfig();
    const raw = await callCustomProviderJson(
      cfg,
      `Inspect the uploaded product packaging images and immediately generate a complete plain-English LabelLens report JSON matching this exact structure:\n${REPORT_JSON_TEMPLATE}`,
      payload.images
    );
    return validateAndNormalizeReport(raw);
  }
  assertAiExecutionAvailable();
  try {
    return await postJson<ProductReport>(apiUrl('/api/quick-analyze'), payload);
  } catch (err) {
    const cfg = loadCustomApiConfig();
    if (hasSavedCustomCredentials(cfg)) {
      const raw = await callCustomProviderJson(
        cfg,
        `Inspect the uploaded product packaging images and immediately generate a complete plain-English LabelLens report JSON matching this exact structure:\n${REPORT_JSON_TEMPLATE}`,
        payload.images
      );
      return validateAndNormalizeReport(raw);
    }
    throw err;
  }
}

export async function analyzeProductLabel(payload: {
  images?: ImageInputPayload[];
  imageBase64?: string;
  mimeType?: string;
  productName?: string;
  brand?: string;
  category?: string;
  productType?: string;
  visibleClaims?: string[];
  explicitlyDeclaredAllergens?: string[];
  extractedIngredients: string[];
  rawText?: string;
  uncertainSegments?: string[];
  analysisPreferences?: {
    explanationDepth?: 'simple' | 'detailed';
    beginnerTerminology?: boolean;
  };
}): Promise<ProductReport> {
  const buildPromptAndImgs = () => {
    const imgs: ImageInputPayload[] = payload.images?.length
      ? payload.images
      : payload.imageBase64 && payload.mimeType
      ? [{ base64: payload.imageBase64, mimeType: payload.mimeType }]
      : [];
    const prompt = `Analyze this product's visible label data and return a JSON report matching this exact structure:\n${REPORT_JSON_TEMPLATE}

Product Name: ${payload.productName || 'Unknown'}
Brand: ${payload.brand || 'Unknown'}
Category: ${payload.category || 'Supplements & Other'}
Ingredients: ${payload.extractedIngredients.join(', ')}
Visible Claims: ${(payload.visibleClaims || []).join(', ') || 'None'}
Declared Allergens: ${(payload.explicitlyDeclaredAllergens || []).join(', ') || 'None'}`;
    return { imgs, prompt };
  };

  if (shouldUseCustomProvider()) {
    const cfg = loadCustomApiConfig();
    const { imgs, prompt } = buildPromptAndImgs();
    const raw = await callCustomProviderJson(cfg, prompt, imgs);
    return validateAndNormalizeReport(raw, {
      name: payload.productName,
      brand: payload.brand,
      category: payload.category,
      extractedText: payload.rawText || payload.extractedIngredients.join(', '),
    });
  }
  assertAiExecutionAvailable();
  try {
    return await postJson<ProductReport>(apiUrl('/api/analyze'), payload);
  } catch (err) {
    const cfg = loadCustomApiConfig();
    if (hasSavedCustomCredentials(cfg)) {
      const { imgs, prompt } = buildPromptAndImgs();
      const raw = await callCustomProviderJson(cfg, prompt, imgs);
      return validateAndNormalizeReport(raw, {
        name: payload.productName,
        brand: payload.brand,
        category: payload.category,
        extractedText: payload.rawText || payload.extractedIngredients.join(', '),
      });
    }
    throw err;
  }
}

export async function compareProductsWithAI(
  productA: ProductReport,
  productB: ProductReport,
  preferences: UserPreferences
): Promise<ComparisonSummary> {
  const base = computeDeterministicComparison(productA, productB, preferences);

  if (shouldUseCustomProvider()) {
    const cfg = loadCustomApiConfig();
    try {
      const raw = await callCustomProviderJson(
        cfg,
        `Compare Product A and Product B fairly based on the user's preferences and return JSON:
{"functionComparison":"string","allergenComparison":"string","sensitivityComparison":"string","purposeComparison":"string","importantDifferences":["string"],"headline":"string","reasoning":["string"],"caveat":"string"}

Product A: ${productA.product.name} (${productA.ingredients.map((i) => i.name).join(', ')})
Product B: ${productB.product.name} (${productB.ingredients.map((i) => i.name).join(', ')})
User Preferences: Fragrance-free=${preferences.fragranceFree}, Minimal=${preferences.minimalIngredients}, Avoid=${preferences.avoidedAllergens.join(', ')}`
      );
      return {
        ...base,
        functionComparison:
          typeof raw.functionComparison === 'string' && raw.functionComparison.trim()
            ? raw.functionComparison
            : base.functionComparison,
        allergenComparison:
          typeof raw.allergenComparison === 'string' && raw.allergenComparison.trim()
            ? raw.allergenComparison
            : base.allergenComparison,
        sensitivityComparison:
          typeof raw.sensitivityComparison === 'string' && raw.sensitivityComparison.trim()
            ? raw.sensitivityComparison
            : base.sensitivityComparison,
        purposeComparison:
          typeof raw.purposeComparison === 'string' && raw.purposeComparison.trim()
            ? raw.purposeComparison
            : base.purposeComparison,
        verdict: {
          ...base.verdict,
          headline:
            typeof raw.headline === 'string' && raw.headline.trim()
              ? raw.headline
              : base.verdict.headline,
          reasoning: Array.isArray(raw.reasoning)
            ? raw.reasoning.filter((x): x is string => typeof x === 'string')
            : base.verdict.reasoning,
          caveat:
            typeof raw.caveat === 'string' && raw.caveat.trim()
              ? raw.caveat
              : base.verdict.caveat,
        },
        aiEnhanced: true,
      };
    } catch {
      return base;
    }
  }

  if (isStaticHostWithoutBackend()) {
    return base;
  }

  try {
    return await postJson<ComparisonSummary>(apiUrl('/api/compare'), {
      productA,
      productB,
      preferences,
    });
  } catch {
    return base;
  }
}

export async function lookupIngredient(
  ingredientName: string,
  productContext?: string
): Promise<IngredientLookupResult> {
  if (shouldUseCustomProvider()) {
    const cfg = loadCustomApiConfig();
    const raw = await callCustomProviderJson(
      cfg,
      `Explain the ingredient "${ingredientName}"${productContext ? ` (context: ${productContext})` : ''} objectively in plain English as JSON:
{"name":"string","otherNames":["string"],"whatItIs":"string","commonPurpose":"string","commonUses":["string"],"potentialBenefits":["string"],"knownLimitations":["string"],"sensitivitiesAndPrecautions":["string"],"uncertaintyNote":"string"}`
    );
    return validateAndNormalizeIngredientLookup(raw, ingredientName);
  }
  assertAiExecutionAvailable();
  try {
    return await postJson<IngredientLookupResult>(apiUrl('/api/ingredient'), {
      ingredientName,
      productContext,
    });
  } catch (err) {
    const cfg = loadCustomApiConfig();
    if (hasSavedCustomCredentials(cfg)) {
      const raw = await callCustomProviderJson(
        cfg,
        `Explain the ingredient "${ingredientName}"${productContext ? ` (context: ${productContext})` : ''} objectively in plain English as JSON:
{"name":"string","otherNames":["string"],"whatItIs":"string","commonPurpose":"string","commonUses":["string"],"potentialBenefits":["string"],"knownLimitations":["string"],"sensitivitiesAndPrecautions":["string"],"uncertaintyNote":"string"}`
      );
      return validateAndNormalizeIngredientLookup(raw, ingredientName);
    }
    throw err;
  }
}

export async function askLabelLensAssistant(payload: {
  question: string;
  relevantRecords: RetrievedUserRecord[];
  preferences: UserPreferences;
}): Promise<AskAssistantResponse> {
  const runCustomAsk = async (cfg: CustomApiConfig): Promise<AskAssistantResponse> => {
    const records = payload.relevantRecords || [];
    const prefs = payload.preferences || DEFAULT_PREFERENCES;
    const recordsText =
      records.length > 0
        ? records.map((r, i) => `[${i + 1}] (${r.type} | id=${r.id}) ${r.title}: ${r.summary}`).join('\n')
        : 'NO MATCHING USER RECORDS.';
    const raw = await callCustomProviderJson(
      cfg,
      `Answer the user's question strictly using the retrieved records and stated preferences below. Return JSON:
{"answer":"string","factsUsed":["string"],"interpretationNote":"string","citedItems":[{"type":"analysis|savedProduct|comparison|favorite","id":"string","title":"string"}],"hasSufficientData":boolean}

Question: ${payload.question}
Preferences: Fragrance-free=${prefs.fragranceFree}, Avoid=${prefs.avoidedAllergens.join(', ')}
Records:
${recordsText}`
    );
    const validIds = new Set(records.map((r) => r.id));
    const citedItems: AskAssistantCitation[] = Array.isArray(raw.citedItems)
      ? raw.citedItems
          .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
          .map((c) => ({
            type: (c.type === 'savedProduct' || c.type === 'comparison' || c.type === 'favorite'
              ? c.type
              : 'analysis') as AskAssistantCitation['type'],
            id: typeof c.id === 'string' ? c.id : '',
            title: typeof c.title === 'string' ? c.title : '',
          }))
          .filter((c) => c.id && validIds.has(c.id))
      : [];
    return {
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
          : 'Based on your saved product labels and stated preferences.',
      citedItems,
      hasSufficientData: Boolean(raw.hasSufficientData && records.length > 0),
    };
  };

  if (shouldUseCustomProvider()) {
    return runCustomAsk(loadCustomApiConfig());
  }
  assertAiExecutionAvailable();
  try {
    return await postJson<AskAssistantResponse>(apiUrl('/api/ask'), payload);
  } catch (err) {
    const cfg = loadCustomApiConfig();
    if (hasSavedCustomCredentials(cfg)) {
      return runCustomAsk(cfg);
    }
    throw err;
  }
}
