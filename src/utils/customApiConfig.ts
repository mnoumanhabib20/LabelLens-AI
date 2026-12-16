export type ApiProviderMode = 'default' | 'custom';
export type ApiProviderFormat = 'auto' | 'gemini' | 'openai';

export interface CustomApiConfig {
  mode: ApiProviderMode;
  providerFormat: ApiProviderFormat;
  providerUrl: string;
  apiKey: string;
  model: string;
  backendBaseUrl: string;
}

export interface ApiProviderPreset {
  label: string;
  providerUrl: string;
  model: string;
  providerFormat: ApiProviderFormat;
  keyPlaceholder: string;
  keyHelpUrl?: string;
}

export const PROVIDER_PRESETS: ApiProviderPreset[] = [
  {
    label: 'Google Gemini / Vertex AI',
    providerUrl: 'https://generativelanguage.googleapis.com/v1beta',
    model: 'gemini-2.5-flash',
    providerFormat: 'gemini',
    keyPlaceholder: 'AQ.... or AIza...',
    keyHelpUrl: 'https://aistudio.google.com/apikey',
  },
  {
    label: 'Vertex AI Express (AQ.)',
    providerUrl: 'https://aiplatform.googleapis.com/v1/publishers/google',
    model: 'gemini-2.5-flash',
    providerFormat: 'gemini',
    keyPlaceholder: 'AQ....',
    keyHelpUrl: 'https://console.cloud.google.com/vertex-ai',
  },
  {
    label: 'OpenAI',
    providerUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    providerFormat: 'openai',
    keyPlaceholder: 'sk-...',
    keyHelpUrl: 'https://platform.openai.com/api-keys',
  },
  {
    label: 'OpenRouter',
    providerUrl: 'https://openrouter.ai/api/v1',
    model: 'google/gemini-2.5-flash',
    providerFormat: 'openai',
    keyPlaceholder: 'sk-or-...',
    keyHelpUrl: 'https://openrouter.ai/keys',
  },
  {
    label: 'Groq',
    providerUrl: 'https://api.groq.com/openai/v1',
    model: 'llama-3.3-70b-versatile',
    providerFormat: 'openai',
    keyPlaceholder: 'gsk_...',
    keyHelpUrl: 'https://console.groq.com/keys',
  },
];

const STORAGE_KEY = 'labellens_custom_api_v1';
export const API_CONFIG_CHANGED_EVENT = 'labellens:api-config-changed';

export const DEFAULT_CUSTOM_API_CONFIG: CustomApiConfig = {
  mode: 'default',
  providerFormat: 'auto',
  providerUrl: 'https://generativelanguage.googleapis.com/v1beta',
  apiKey: '',
  model: 'gemini-2.5-flash',
  backendBaseUrl: '',
};

export function loadCustomApiConfig(): CustomApiConfig {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_CUSTOM_API_CONFIG };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CUSTOM_API_CONFIG };
    const parsed = JSON.parse(raw) as Partial<CustomApiConfig>;
    return {
      mode: parsed.mode === 'custom' ? 'custom' : 'default',
      providerFormat:
        parsed.providerFormat === 'gemini' || parsed.providerFormat === 'openai'
          ? parsed.providerFormat
          : 'auto',
      providerUrl:
        typeof parsed.providerUrl === 'string' && parsed.providerUrl.trim()
          ? parsed.providerUrl.trim()
          : DEFAULT_CUSTOM_API_CONFIG.providerUrl,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '',
      model:
        typeof parsed.model === 'string' && parsed.model.trim()
          ? parsed.model.trim()
          : DEFAULT_CUSTOM_API_CONFIG.model,
      backendBaseUrl:
        typeof parsed.backendBaseUrl === 'string' ? parsed.backendBaseUrl.trim() : '',
    };
  } catch {
    return { ...DEFAULT_CUSTOM_API_CONFIG };
  }
}

export function saveCustomApiConfig(config: CustomApiConfig): CustomApiConfig {
  const clean: CustomApiConfig = {
    mode: config.mode === 'custom' ? 'custom' : 'default',
    providerFormat:
      config.providerFormat === 'gemini' || config.providerFormat === 'openai'
        ? config.providerFormat
        : 'auto',
    providerUrl: config.providerUrl.trim() || DEFAULT_CUSTOM_API_CONFIG.providerUrl,
    apiKey: config.apiKey.trim(),
    model: config.model.trim() || DEFAULT_CUSTOM_API_CONFIG.model,
    backendBaseUrl: config.backendBaseUrl.trim().replace(/\/+$/, ''),
  };

  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    window.dispatchEvent(new CustomEvent(API_CONFIG_CHANGED_EVENT, { detail: clean }));
  }
  return clean;
}

export function resetCustomApiConfig(): CustomApiConfig {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(
      new CustomEvent(API_CONFIG_CHANGED_EVENT, { detail: DEFAULT_CUSTOM_API_CONFIG })
    );
  }
  return { ...DEFAULT_CUSTOM_API_CONFIG };
}

export function detectProviderFormat(config: CustomApiConfig): 'gemini' | 'openai' {
  if (config.providerFormat === 'gemini' || config.providerFormat === 'openai') {
    return config.providerFormat;
  }
  const urlLower = config.providerUrl.toLowerCase();
  const key = config.apiKey.trim();
  if (
    urlLower.includes('generativelanguage.googleapis.com') ||
    urlLower.includes('aiplatform.googleapis.com') ||
    urlLower.includes(':generatecontent') ||
    key.startsWith('AQ.') ||
    key.startsWith('AIza')
  ) {
    return 'gemini';
  }
  return 'openai';
}

export function hasSavedCustomCredentials(config = loadCustomApiConfig()): boolean {
  return Boolean(config.providerUrl.trim() && config.apiKey.trim());
}

export function hasCustomAiProvider(config = loadCustomApiConfig()): boolean {
  return Boolean(
    config.mode === 'custom' && hasSavedCustomCredentials(config)
  );
}

export function resolveBackendBaseUrl(): string {
  const cfg = loadCustomApiConfig();
  if (cfg.backendBaseUrl) {
    return cfg.backendBaseUrl.replace(/\/+$/, '');
  }
  const envBase = (
    (import.meta as { env?: { VITE_API_BASE_URL?: string } })?.env?.VITE_API_BASE_URL || ''
  )
    .trim()
    .replace(/\/+$/, '');
  return envBase;
}

export function isStaticHostWithoutBackend(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  const knownStaticHost =
    host.endsWith('github.io') ||
    host.endsWith('pages.dev') ||
    host.endsWith('netlify.app') ||
    host.endsWith('vercel.app');
  return knownStaticHost && !resolveBackendBaseUrl();
}
