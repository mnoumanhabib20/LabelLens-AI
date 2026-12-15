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

const STORAGE_KEY = 'labellens_custom_api_v1';

export const DEFAULT_CUSTOM_API_CONFIG: CustomApiConfig = {
  mode: 'default',
  providerFormat: 'auto',
  providerUrl: 'https://generativelanguage.googleapis.com/v1beta',
  apiKey: '',
  model: 'gemini-3.1-flash-lite',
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
    providerUrl: config.providerUrl.trim(),
    apiKey: config.apiKey.trim(),
    model: config.model.trim(),
    backendBaseUrl: config.backendBaseUrl.trim().replace(/\/+$/, ''),
  };

  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  }
  return clean;
}

export function resetCustomApiConfig(): CustomApiConfig {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(STORAGE_KEY);
  }
  return { ...DEFAULT_CUSTOM_API_CONFIG };
}

export function detectProviderFormat(config: CustomApiConfig): 'gemini' | 'openai' {
  if (config.providerFormat === 'gemini' || config.providerFormat === 'openai') {
    return config.providerFormat;
  }
  const urlLower = config.providerUrl.toLowerCase();
  if (
    urlLower.includes('generativelanguage.googleapis.com') ||
    urlLower.includes(':generatecontent')
  ) {
    return 'gemini';
  }
  return 'openai';
}

export function hasCustomAiProvider(config = loadCustomApiConfig()): boolean {
  return Boolean(
    config.mode === 'custom' && config.providerUrl.trim() && config.apiKey.trim()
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
  return (host.endsWith('github.io') || host.endsWith('pages.dev')) && !resolveBackendBaseUrl();
}
