import { useEffect, useState } from 'react';
import { AlertCircle, BookOpen, Heart, Loader2, Search, X } from 'lucide-react';
import { SAMPLE_INGREDIENT_DICTIONARY } from '../data/samples';
import type { IngredientLookupResult } from '../types/labellens';
import { isStaticHostApiError, lookupIngredient } from '../utils/api';
import { normalizeIngredientName } from '../utils/labellensLogic';
import { QuickApiConnectCard } from './QuickApiConnectCard';

const EXAMPLE_SEARCHES = [
  'Niacinamide',
  'Glycerin',
  'Phenoxyethanol',
  'Sodium Lauroyl Glutamate',
  'Benzisothiazolinone',
];

interface IngredientSearchDrawerProps {
  isOpen: boolean;
  initialQuery?: string;
  productContext?: string;
  canSaveIngredient?: boolean;
  savedIngredientKeys?: Set<string>;
  onSaveIngredient?: (lookup: IngredientLookupResult) => void;
  onOpenProfileApi?: () => void;
  onClose: () => void;
}

export function IngredientSearchDrawer({
  isOpen,
  initialQuery = '',
  productContext,
  canSaveIngredient = false,
  savedIngredientKeys,
  onSaveIngredient,
  onOpenProfileApi,
  onClose,
}: IngredientSearchDrawerProps) {
  const [query, setQuery] = useState(initialQuery);
  const [result, setResult] = useState<IngredientLookupResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isApiConfigError, setIsApiConfigError] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    if (initialQuery.trim()) {
      setQuery(initialQuery);
      void runLookup(initialQuery, productContext);
    }
  }, [isOpen, initialQuery, productContext]);

  async function runLookup(term: string, context?: string) {
    const clean = term.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    setIsApiConfigError(false);

    try {
      const data = await lookupIngredient(clean, context);
      setResult(data);
    } catch (err) {
      const sampleMatch = SAMPLE_INGREDIENT_DICTIONARY[clean.toLowerCase()];
      if (sampleMatch) {
        setResult(sampleMatch);
      } else {
        setIsApiConfigError(isStaticHostApiError(err));
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to look up this ingredient right now.'
        );
      }
    } finally {
      setLoading(false);
    }
  }

  if (!isOpen) return null;

  const isSaved = result ? savedIngredientKeys?.has(normalizeIngredientName(result.name)) : false;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ingredient-drawer-title"
      className="fixed inset-0 z-50 flex justify-end"
    >
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-lg bg-white border-l border-slate-200 h-full flex flex-col shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            <h2 id="ingredient-drawer-title" className="font-display text-base font-semibold text-slate-900">
              Ingredient Plain-English Lookup
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close ingredient search"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runLookup(query, productContext);
          }}
          className="px-6 py-4 border-b border-slate-200 space-y-3"
        >
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g., Tocopherol, Maltodextrin, SLS..."
                aria-label="Search ingredient name"
                className="w-full h-10 pl-9 pr-3 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:bg-white"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !query.trim()}
              className="h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              {loading ? 'Searching...' : 'Explain'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-500 mr-1">Common:</span>
            {EXAMPLE_SEARCHES.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => {
                  setQuery(term);
                  void runLookup(term, productContext);
                }}
                className="text-[11px] px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 text-slate-700 hover:text-slate-900 hover:bg-slate-200 transition-colors"
              >
                {term}
              </button>
            ))}
          </div>
        </form>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading && (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-600">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-600" aria-hidden="true" />
              <p className="text-xs">Translating ingredient terminology...</p>
            </div>
          )}

          {!loading && error && (
            <div role="alert" className="space-y-3">
              <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-slate-800">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
              {isApiConfigError && (
                <QuickApiConnectCard
                  actionLabel="Save Key & Explain Ingredient"
                  onConnected={() => void runLookup(query, productContext)}
                  onOpenProfile={
                    onOpenProfileApi
                      ? () => {
                          onClose();
                          onOpenProfileApi();
                        }
                      : undefined
                  }
                />
              )}
            </div>
          )}

          {!loading && !error && !result && (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-700">
                Decode any chemical or scientific label term
              </p>
              <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                Enter an ingredient name from cosmetics, food, haircare, cleaners, or supplements to understand its purpose and context.
              </p>
            </div>
          )}

          {!loading && result && (
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl font-bold text-slate-900">{result.name}</h3>
                  {result.otherNames.length > 0 && (
                    <p className="mt-1 text-xs text-slate-500">
                      Also listed as: {result.otherNames.join(', ')}
                    </p>
                  )}
                </div>
                {canSaveIngredient && onSaveIngredient && (
                  <button
                    type="button"
                    onClick={() => onSaveIngredient(result)}
                    className={`h-8 px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 shrink-0 ${
                      isSaved
                        ? 'bg-rose-50 border-rose-200 text-rose-700'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${isSaved ? 'fill-rose-600 text-rose-600' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{isSaved ? 'Saved' : 'Save'}</span>
                  </button>
                )}
              </div>

              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                <span className="text-[11px] font-semibold text-emerald-700">What It Is</span>
                <p className="text-sm text-slate-800 leading-relaxed">{result.whatItIs}</p>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-slate-500 mb-1.5">Common Purpose</h4>
                <p className="text-xs text-slate-800 leading-relaxed">{result.commonPurpose}</p>
              </div>

              {result.commonUses.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-slate-500 mb-1.5">Where Commonly Used</h4>
                  <ul className="space-y-1 text-xs text-slate-700">
                    {result.commonUses.map((u) => (
                      <li key={u}>· {u}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-lg bg-emerald-50/60 border border-emerald-200 space-y-1.5">
                  <h4 className="text-xs font-semibold text-emerald-800">Potential Benefits</h4>
                  <ul className="space-y-1 text-xs text-slate-700">
                    {result.potentialBenefits.map((b) => (
                      <li key={b}>· {b}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-3.5 rounded-lg bg-amber-50/60 border border-amber-200 space-y-1.5">
                  <h4 className="text-xs font-semibold text-amber-900">Known Limitations</h4>
                  <ul className="space-y-1 text-xs text-slate-700">
                    {result.knownLimitations.map((l) => (
                      <li key={l}>· {l}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {result.sensitivitiesAndPrecautions.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-amber-800 mb-1.5">
                    Sensitivities &amp; Precautions
                  </h4>
                  <ul className="space-y-1 text-xs text-slate-700">
                    {result.sensitivitiesAndPrecautions.map((s) => (
                      <li key={s}>· {s}</li>
                    ))}
                  </ul>
                </div>
              )}

              <p className="pt-3 border-t border-slate-200 text-xs text-slate-500 leading-relaxed">
                {result.uncertaintyNote}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
