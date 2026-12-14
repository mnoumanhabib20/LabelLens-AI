import type {
  AskAssistantResponse,
  ComparisonSummary,
  ExtractionResult,
  IngredientLookupResult,
  ProductReport,
  UserPreferences,
} from '../types/labellens';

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

const API_BASE = (
  (import.meta as { env?: { VITE_API_BASE_URL?: string } })?.env?.VITE_API_BASE_URL || ''
).replace(/\/+$/, '');

function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

async function postJson<T>(url: string, body: unknown, timeoutMs = 32000): Promise<T> {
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
      const isGitHubPages =
        typeof window !== 'undefined' && window.location.hostname.endsWith('github.io');
      if (isGitHubPages && !API_BASE) {
        throw new Error(
          'Live AI endpoints require setting the VITE_API_BASE_URL GitHub repository variable to a running LabelLens backend URL.'
        );
      }
      throw new Error('The server returned an unexpected response format. Please try again.');
    }

    if (!response.ok) {
      const message =
        typeof data.error === 'string' && data.error.trim()
          ? data.error
          : `Request failed with status ${response.status}`;
      throw new Error(message);
    }

    return data as T;
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') {
      throw new Error(
        'The AI request timed out. Please try again or paste the ingredient list directly for instant analysis.'
      );
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function extractLabelFromImages(
  images: ImageInputPayload[]
): Promise<ExtractionResult> {
  return postJson<ExtractionResult>(apiUrl('/api/extract'), { images });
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
  return postJson<ProductReport>(apiUrl('/api/quick-analyze'), payload);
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
  return postJson<ProductReport>(apiUrl('/api/analyze'), payload);
}

export async function compareProductsWithAI(
  productA: ProductReport,
  productB: ProductReport,
  preferences: UserPreferences
): Promise<ComparisonSummary> {
  return postJson<ComparisonSummary>(apiUrl('/api/compare'), {
    productA,
    productB,
    preferences,
  });
}

export async function lookupIngredient(
  ingredientName: string,
  productContext?: string
): Promise<IngredientLookupResult> {
  return postJson<IngredientLookupResult>(apiUrl('/api/ingredient'), {
    ingredientName,
    productContext,
  });
}

export async function askLabelLensAssistant(payload: {
  question: string;
  relevantRecords: RetrievedUserRecord[];
  preferences: UserPreferences;
}): Promise<AskAssistantResponse> {
  return postJson<AskAssistantResponse>(apiUrl('/api/ask'), payload);
}
