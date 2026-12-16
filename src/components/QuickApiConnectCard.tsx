import { useState } from 'react';
import { ExternalLink, Eye, EyeOff, KeyRound, Settings2 } from 'lucide-react';
import {
  type CustomApiConfig,
  loadCustomApiConfig,
  PROVIDER_PRESETS,
  saveCustomApiConfig,
} from '../utils/customApiConfig';

interface QuickApiConnectCardProps {
  actionLabel?: string;
  onConnected: () => void;
  onOpenProfile?: () => void;
}

export function QuickApiConnectCard({
  actionLabel = 'Save Key & Retry',
  onConnected,
  onOpenProfile,
}: QuickApiConnectCardProps) {
  const [config, setConfig] = useState<CustomApiConfig>(() => {
    const current = loadCustomApiConfig();
    return {
      ...current,
      mode: 'custom',
      providerUrl: current.providerUrl || PROVIDER_PRESETS[0].providerUrl,
      model: current.model || PROVIDER_PRESETS[0].model,
    };
  });
  const [showKey, setShowKey] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const activePreset = PROVIDER_PRESETS.find((p) => p.providerUrl === config.providerUrl);

  function handleSaveAndConnect() {
    if (!config.providerUrl.trim()) {
      setValidationError('Enter a Provider URL before saving.');
      return;
    }
    if (!config.apiKey.trim()) {
      setValidationError('Paste your API Key to run live label analysis.');
      return;
    }
    setValidationError(null);
    saveCustomApiConfig({
      ...config,
      mode: 'custom',
    });
    onConnected();
  }

  return (
    <div className="bg-white border border-amber-200 rounded-xl p-4 space-y-3.5 shadow-2xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
            <KeyRound className="w-4 h-4 text-emerald-700" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-xs font-semibold text-slate-900">
              Quick-Connect AI Provider (Saved Permanently in This Browser)
            </h3>
            <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
              GitHub Pages has no server backend. Paste your own API key once to run photo &amp; text analysis directly in your browser forever.
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-slate-600">Select Provider</span>
          {activePreset?.keyHelpUrl && (
            <a
              href={activePreset.keyHelpUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1"
            >
              <span>Get {activePreset.label} Key</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PROVIDER_PRESETS.map((preset) => {
            const selected = config.providerUrl === preset.providerUrl;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setValidationError(null);
                  setConfig((prev) => ({
                    ...prev,
                    mode: 'custom',
                    providerUrl: preset.providerUrl,
                    model: preset.model,
                    providerFormat: preset.providerFormat,
                  }));
                }}
                className={`h-7 px-2.5 rounded-md text-[11px] font-medium border transition-colors ${
                  selected
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="sm:col-span-2">
          <label htmlFor="quick-api-key" className="block text-[11px] font-medium text-slate-700 mb-1">
            API Key
          </label>
          <div className="relative">
            <input
              id="quick-api-key"
              type={showKey ? 'text' : 'password'}
              value={config.apiKey}
              onChange={(e) => {
                setValidationError(null);
                setConfig((prev) => ({ ...prev, apiKey: e.target.value }));
              }}
              placeholder={activePreset?.keyPlaceholder || 'Paste your API key'}
              autoComplete="off"
              className="w-full h-9 pl-3 pr-9 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-emerald-600 focus:bg-white"
            />
            <button
              type="button"
              onClick={() => setShowKey((s) => !s)}
              aria-label={showKey ? 'Hide API key' : 'Show API key'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              {showKey ? (
                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="quick-provider-url" className="block text-[11px] font-medium text-slate-700 mb-1">
            Provider URL
          </label>
          <input
            id="quick-provider-url"
            type="url"
            value={config.providerUrl}
            onChange={(e) => setConfig((prev) => ({ ...prev, providerUrl: e.target.value }))}
            className="w-full h-9 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-emerald-600 focus:bg-white"
          />
        </div>

        <div>
          <label htmlFor="quick-model-name" className="block text-[11px] font-medium text-slate-700 mb-1">
            Model
          </label>
          <input
            id="quick-model-name"
            type="text"
            value={config.model}
            onChange={(e) => setConfig((prev) => ({ ...prev, model: e.target.value }))}
            className="w-full h-9 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-emerald-600 focus:bg-white"
          />
        </div>
      </div>

      {validationError && (
        <p role="alert" className="text-[11px] text-rose-700 font-medium">
          {validationError}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={handleSaveAndConnect}
          className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
        >
          {actionLabel}
        </button>

        {onOpenProfile && (
          <button
            type="button"
            onClick={onOpenProfile}
            className="h-9 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5"
          >
            <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Open Profile API Settings</span>
          </button>
        )}
      </div>
    </div>
  );
}
