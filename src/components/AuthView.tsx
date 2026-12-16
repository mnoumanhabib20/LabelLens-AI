import { useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  LogIn,
  ScanLine,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { SAMPLE_REPORTS } from '../data/samples';
import { firebaseProjectId, isFirebaseConfigured } from '../firebase';
import type { ProductReport } from '../types/labellens';

interface AuthViewProps {
  authLoading: boolean;
  authError: string | null;
  onGoogleSignIn: () => void;
  onEnterSamplePreview: (sample?: ProductReport) => void;
}

export function AuthView({
  authLoading,
  authError,
  onGoogleSignIn,
  onEnterSamplePreview,
}: AuthViewProps) {
  const [copiedDomain, setCopiedDomain] = useState(false);
  const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
  const isUnauthorizedDomain = Boolean(
    authError && (authError.includes('not authorized') || authError.includes('unauthorized-domain'))
  );
  const firebaseAuthSettingsUrl = firebaseProjectId
    ? `https://console.firebase.google.com/project/${firebaseProjectId}/authentication/settings`
    : 'https://console.firebase.google.com/';
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl w-full mx-auto space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>LabelLens AI · Multimodal Ingredient Intelligence</span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              Know What&apos;s Inside. Choose What&apos;s Right.
            </h1>

            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
              Upload any product packaging photo or paste an ingredient list to decode chemical terms in plain English, review benefits and trade-offs, check allergens, and compare products side-by-side.
            </p>

            <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700">
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                <span>Label-grounded ingredient explanations without fear-mongering</span>
              </li>
              <li className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                <span>Personalized allergen, fragrance-free, and formulation alignment checks</span>
              </li>
              <li className="flex items-center gap-2.5">
                <ScanLine className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                <span>Private workspace for product history, comparisons, and insights</span>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 shadow-sm space-y-5">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Open Your LabelLens Workspace
                </h2>
                <p className="text-xs text-slate-500">
                  {isFirebaseConfigured
                    ? 'Sign in with Google to sync analyses, products, and preferences to the cloud.'
                    : 'Explore interactive sample reports or analyze ingredients in local preview mode.'}
                </p>
              </div>

              {authError && (
                <div
                  role="alert"
                  className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg p-3.5 space-y-2.5"
                >
                  <p className="leading-relaxed">{authError}</p>
                  {isUnauthorizedDomain && currentHost && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(currentHost);
                          setCopiedDomain(true);
                          window.setTimeout(() => setCopiedDomain(false), 2000);
                        }}
                        className="h-7 px-2.5 rounded-md bg-white border border-rose-200 hover:bg-rose-100/60 text-[11px] font-semibold text-rose-800 inline-flex items-center gap-1.5"
                      >
                        {copiedDomain ? (
                          <Check className="w-3 h-3" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3 h-3" aria-hidden="true" />
                        )}
                        <span>{copiedDomain ? 'Copied!' : `Copy "${currentHost}"`}</span>
                      </button>

                      <a
                        href={firebaseAuthSettingsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-7 px-2.5 rounded-md bg-rose-700 hover:bg-rose-800 text-[11px] font-semibold text-white inline-flex items-center gap-1.5"
                      >
                        <span>Open Firebase Authorized Domains</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-3">
                {isFirebaseConfigured && (
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={onGoogleSignIn}
                    className="w-full h-11 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                    <span>{authLoading ? 'Signing in...' : 'Sign In with Google'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onEnterSamplePreview()}
                  className={`w-full h-11 px-4 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                    isFirebaseConfigured
                      ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  }`}
                >
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>Explore Sample Preview Workspace</span>
                </button>
              </div>

              <p className="text-[11px] text-slate-500 leading-relaxed">
                Sample Preview stores your local scans in browser storage. Informational only — not medical, dermatological, or nutritional advice.
              </p>
            </div>
          </div>
        </div>

        <section aria-labelledby="sample-previews-heading" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2
              id="sample-previews-heading"
              className="font-display text-sm font-semibold text-slate-800"
            >
              Jump Straight Into a Sample Product Report
            </h2>
            <span className="text-xs text-slate-500">No sign-in required</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {SAMPLE_REPORTS.slice(0, 4).map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => onEnterSamplePreview(sample)}
                className="text-left bg-white border border-slate-200 hover:border-emerald-300 rounded-xl p-4 space-y-3 transition-colors shadow-xs group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 truncate">
                    {sample.product.category}
                  </span>
                  <ArrowRight
                    className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 shrink-0"
                    aria-hidden="true"
                  />
                </div>
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-900 line-clamp-1">
                    {sample.product.name}
                  </h3>
                  <p className="text-xs text-slate-500 truncate">{sample.product.brand}</p>
                </div>
                <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed">
                  {sample.ingredients.length} ingredients analyzed · {sample.product.product_type}
                </p>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
