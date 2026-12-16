import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldAlert,
  Trash2,
  UserCircle2,
  XCircle,
} from 'lucide-react';
import { isFirebaseConfigured } from '../firebase';
import type { UserProfile } from '../types/labellens';
import { checkBuiltInServerHealth, testApiConnection } from '../utils/api';
import {
  type ApiProviderFormat,
  type CustomApiConfig,
  hasSavedCustomCredentials,
  loadCustomApiConfig,
  PROVIDER_PRESETS,
  resetCustomApiConfig,
  saveCustomApiConfig,
} from '../utils/customApiConfig';

interface ProfileViewProps {
  userProfile: UserProfile | null;
  isGuestPreview: boolean;
  onUpdateDisplayName: (nextName: string) => Promise<void> | void;
  onExportAllData: () => Promise<void> | void;
  onSignOut: () => Promise<void> | void;
  onDeleteAccount: () => Promise<void> | void;
  onSignIn: () => Promise<void> | void;
}

function ApiProviderSection() {
  const [apiConfig, setApiConfig] = useState<CustomApiConfig>(() => loadCustomApiConfig());
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [builtInStatus, setBuiltInStatus] = useState<{
    checked: boolean;
    ok: boolean;
    geminiConfigured: boolean;
    isStaticHost: boolean;
  }>({ checked: false, ok: false, geminiConfigured: false, isStaticHost: false });

  useEffect(() => {
    let active = true;
    void checkBuiltInServerHealth(apiConfig.backendBaseUrl).then((res) => {
      if (active) {
        setBuiltInStatus({ checked: true, ...res });
      }
    });
    return () => {
      active = false;
    };
  }, [apiConfig.backendBaseUrl]);

  const updateConfig = (patch: Partial<CustomApiConfig>) => {
    setApiConfig((prev) => ({ ...prev, ...patch }));
    setSavedNotice(null);
    setTestResult(null);
  };

  const handleSave = () => {
    const saved = saveCustomApiConfig(apiConfig);
    setApiConfig(saved);
    setSavedNotice(
      saved.mode === 'custom'
        ? 'Additional Custom API Provider saved in your browser.'
        : hasSavedCustomCredentials(saved)
        ? 'Built-in API active (with your additional Custom API saved as automatic backup).'
        : 'Saved Built-in LabelLens API configuration.'
    );
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const saved = saveCustomApiConfig(apiConfig);
      setApiConfig(saved);
      const res = await testApiConnection(saved);
      setTestResult(res);
    } finally {
      setTesting(false);
    }
  };

  const handleReset = () => {
    const def = resetCustomApiConfig();
    setApiConfig(def);
    setTestResult(null);
    setSavedNotice('Reset to Built-in LabelLens AI API.');
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
            <KeyRound className="w-4 h-4 text-emerald-700" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              AI Provider &amp; Custom API Configuration
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Use the built-in LabelLens Gemini API automatically, or add your own additional Provider URL and API Key (stored privately in your browser).
            </p>
          </div>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => updateConfig({ mode: 'default' })}
          className={`text-left rounded-lg border p-3.5 transition-colors space-y-1.5 ${
            apiConfig.mode === 'default'
              ? 'border-emerald-600 bg-emerald-50/70'
              : 'border-slate-200 bg-slate-50 hover:bg-slate-100/70'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-900">Built-in LabelLens API</p>
            {builtInStatus.checked && (
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                  builtInStatus.geminiConfigured
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {builtInStatus.geminiConfigured
                  ? 'Active'
                  : builtInStatus.isStaticHost
                  ? 'Needs Backend URL'
                  : 'Server Key Missing'}
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500">
            Uses the built-in server Gemini API automatically. Any saved additional key acts as backup.
          </p>
        </button>

        <button
          type="button"
          onClick={() => updateConfig({ mode: 'custom' })}
          className={`text-left rounded-lg border p-3.5 transition-colors space-y-1.5 ${
            apiConfig.mode === 'custom'
              ? 'border-emerald-600 bg-emerald-50/70'
              : 'border-slate-200 bg-slate-50 hover:bg-slate-100/70'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-900">Add Your Own Additional API</p>
            {hasSavedCustomCredentials(apiConfig) && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                Key Saved
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500">
            Connect Gemini, OpenAI, OpenRouter, Groq, or any custom Provider URL &amp; API Key.
          </p>
        </button>
      </div>

      {apiConfig.mode === 'custom' && (
        <div className="space-y-4 pt-2 border-t border-slate-200">
          <div className="space-y-1.5">
            <span className="block text-[11px] font-medium text-slate-600">Quick Presets</span>
            <div className="flex flex-wrap gap-2">
              {PROVIDER_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    updateConfig({
                      providerUrl: preset.providerUrl,
                      model: preset.model,
                      providerFormat: preset.providerFormat,
                    })
                  }
                  className="h-7 px-2.5 rounded-md bg-slate-100 hover:bg-slate-200 text-[11px] font-medium text-slate-700 transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="custom-provider-url" className="block text-xs font-medium text-slate-700">
                Provider URL
              </label>
              <input
                id="custom-provider-url"
                type="url"
                value={apiConfig.providerUrl}
                onChange={(e) => updateConfig({ providerUrl: e.target.value })}
                placeholder="https://generativelanguage.googleapis.com/v1beta"
                className="w-full h-10 px-3 rounded-lg bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-emerald-600 focus:bg-white"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="custom-api-key" className="block text-xs font-medium text-slate-700">
                API Key
              </label>
              <div className="relative">
                <input
                  id="custom-api-key"
                  type={showKey ? 'text' : 'password'}
                  value={apiConfig.apiKey}
                  onChange={(e) => updateConfig({ apiKey: e.target.value })}
                  placeholder="Paste API key (AQ...., AIza..., sk-..., etc.)"
                  autoComplete="off"
                  className="w-full h-10 pl-3 pr-10 rounded-lg bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-emerald-600 focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  aria-label={showKey ? 'Hide API key' : 'Show API key'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showKey ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              <p className="text-[11px] text-slate-500">
                Supports Google Vertex AI Express (<code className="font-mono">AQ.</code>), AI Studio (<code className="font-mono">AIza</code>), OpenAI, OpenRouter, and Groq keys. Stored privately in browser local storage only.
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="custom-api-format" className="block text-xs font-medium text-slate-700">
                Endpoint Format
              </label>
              <select
                id="custom-api-format"
                value={apiConfig.providerFormat}
                onChange={(e) =>
                  updateConfig({ providerFormat: e.target.value as ApiProviderFormat })
                }
                className="w-full h-10 px-3 rounded-lg bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-emerald-600 focus:bg-white"
              >
                <option value="auto">Auto-detect from URL</option>
                <option value="gemini">Google Gemini REST</option>
                <option value="openai">OpenAI-Compatible (/chat/completions)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="custom-model-name" className="block text-xs font-medium text-slate-700">
                Model Name
              </label>
              <input
                id="custom-model-name"
                type="text"
                value={apiConfig.model}
                onChange={(e) => updateConfig({ model: e.target.value })}
                placeholder="gemini-2.5-flash or gpt-4o-mini"
                className="w-full h-10 px-3 rounded-lg bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-emerald-600 focus:bg-white"
              />
            </div>
          </div>
        </div>
      )}

      {/* Optional Hosted Backend URL override for GitHub Pages deployments */}
      <div className="pt-2 border-t border-slate-200 space-y-1.5">
        <label htmlFor="backend-base-url" className="block text-xs font-medium text-slate-700">
          Hosted Backend URL (Optional — for GitHub Pages cloud sync)
        </label>
        <input
          id="backend-base-url"
          type="url"
          value={apiConfig.backendBaseUrl}
          onChange={(e) => updateConfig({ backendBaseUrl: e.target.value })}
          placeholder="Leave blank when running on same host, or enter https://your-backend.run.app"
          className="w-full h-10 px-3 rounded-lg bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-emerald-600 focus:bg-white"
        />
      </div>

      {savedNotice && (
        <div
          role="status"
          className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{savedNotice}</span>
        </div>
      )}

      {testResult && (
        <div
          role="status"
          className={`text-xs border rounded-lg px-3 py-2 flex items-center gap-2 ${
            testResult.ok
              ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
              : 'text-rose-800 bg-rose-50 border-rose-200'
          }`}
        >
          {testResult.ok ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{testResult.message}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <button
          type="button"
          onClick={handleSave}
          className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
        >
          Save API Settings
        </button>

        <button
          type="button"
          disabled={testing}
          onClick={() => void handleTest()}
          className="h-9 px-4 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{testing ? 'Testing...' : 'Test Connection'}</span>
        </button>

        <button
          type="button"
          onClick={handleReset}
          className="h-9 px-3 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-medium text-slate-600"
        >
          Reset Defaults
        </button>
      </div>
    </section>
  );
}

export function ProfileView({
  userProfile,
  isGuestPreview,
  onUpdateDisplayName,
  onExportAllData,
  onSignOut,
  onDeleteAccount,
  onSignIn,
}: ProfileViewProps) {
  const [displayName, setDisplayName] = useState(userProfile?.displayName || '');
  const [savingName, setSavingName] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setDisplayName(userProfile?.displayName || '');
  }, [userProfile?.displayName]);

  if (isGuestPreview || !userProfile) {
    return (
      <div className="space-y-6 max-w-3xl">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Profile, Account &amp; API
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Configure your AI provider settings or sign in with Google to sync your workspace across devices.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-xs">
          <div className="flex items-center gap-3">
            <UserCircle2 className="w-10 h-10 text-slate-400" aria-hidden="true" />
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Sample Preview Session
              </h2>
              <p className="text-xs text-slate-500">
                {isFirebaseConfigured
                  ? 'Sign in with Google to unlock cloud sync, saved products, and cross-device history.'
                  : 'Cloud authentication is not configured in this deployment.'}
              </p>
            </div>
          </div>

          {isFirebaseConfigured && (
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="h-10 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-2"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>Sign In with Google</span>
            </button>
          )}
        </div>

        <ApiProviderSection />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          Profile, Account &amp; API
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your Google account identity, configure custom AI providers, export records, or sign out.
        </p>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 shadow-xs">
        <div className="flex items-center gap-4">
          {userProfile.photoURL ? (
            <img
              src={userProfile.photoURL}
              alt={userProfile.displayName}
              className="w-14 h-14 rounded-full object-cover border border-slate-200"
            />
          ) : (
            <UserCircle2 className="w-14 h-14 text-slate-400" aria-hidden="true" />
          )}
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold text-slate-900 truncate">
              {userProfile.displayName}
            </h2>
            <p className="text-xs text-slate-500 truncate">{userProfile.email}</p>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 space-y-2 max-w-md">
          <label htmlFor="profile-display-name" className="block text-xs font-medium text-slate-700">
            Display Name
          </label>
          <div className="flex gap-2">
            <input
              id="profile-display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="flex-1 h-10 px-3 rounded-lg bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-emerald-600 focus:bg-white"
            />
            <button
              type="button"
              disabled={savingName || !displayName.trim()}
              onClick={async () => {
                setSavingName(true);
                try {
                  await onUpdateDisplayName(displayName);
                } finally {
                  setSavingName(false);
                }
              }}
              className="h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold"
            >
              {savingName ? 'Saving...' : 'Update'}
            </button>
          </div>
        </div>
      </section>

      <ApiProviderSection />

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-xs">
        <h2 className="font-display text-base font-semibold text-slate-900">
          Data Portability &amp; Session
        </h2>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={exporting}
            onClick={async () => {
              setExporting(true);
              try {
                await onExportAllData();
              } finally {
                setExporting(false);
              }
            }}
            className="h-9 px-4 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 inline-flex items-center gap-2"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
            <span>{exporting ? 'Exporting...' : 'Export All Account Data (JSON)'}</span>
          </button>

          <button
            type="button"
            onClick={() => void onSignOut()}
            className="h-9 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-2"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </section>

      <section className="bg-rose-50/60 border border-rose-200 rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2 text-rose-800">
          <ShieldAlert className="w-4 h-4" aria-hidden="true" />
          <h2 className="font-display text-sm font-semibold">Danger Zone</h2>
        </div>
        <p className="text-xs text-rose-900/80">
          Permanently delete your LabelLens account and all saved analyses, products, comparisons, and preferences.
        </p>
        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="h-9 px-4 rounded-lg bg-white hover:bg-rose-100 border border-rose-300 text-xs font-semibold text-rose-700 inline-flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Delete Account</span>
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={deleting}
              onClick={async () => {
                setDeleting(true);
                try {
                  await onDeleteAccount();
                } finally {
                  setDeleting(false);
                }
              }}
              className="h-9 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold"
            >
              {deleting ? 'Deleting...' : 'Confirm Permanent Deletion'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
