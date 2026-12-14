import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import type {
  ComparisonRecord,
  FavoriteItem,
  ProductReport,
  SavedProduct,
} from '../types/labellens';
import {
  searchAcrossUserRecords,
  type GlobalSearchMatch,
} from '../utils/assistantRetrieval';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  analyses: ProductReport[];
  savedProducts: SavedProduct[];
  comparisons: ComparisonRecord[];
  favorites: FavoriteItem[];
  onSelectMatch: (match: GlobalSearchMatch) => void;
}

export function GlobalSearchModal({
  isOpen,
  onClose,
  analyses,
  savedProducts,
  comparisons,
  favorites,
  onSelectMatch,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const matches = useMemo(
    () =>
      searchAcrossUserRecords({
        query,
        analyses,
        savedProducts,
        comparisons,
        favorites,
      }),
    [query, analyses, savedProducts, comparisons, favorites]
  );

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="global-search-title"
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4"
    >
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-xl bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200">
          <Search className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
          <h2 id="global-search-title" className="sr-only">
            Global workspace search
          </h2>
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search analyzed products, saved items, comparisons, or favorite ingredients..."
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-3">
          {!query.trim() ? (
            <p className="text-xs text-slate-500 text-center py-8">
              Type a product name, brand, ingredient, or allergen to search your workspace.
            </p>
          ) : matches.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-8">
              No matching analyses, saved products, comparisons, or saved ingredients found.
            </p>
          ) : (
            <div className="space-y-1.5">
              {matches.map((match) => (
                <button
                  key={`${match.kind}_${match.id}`}
                  type="button"
                  onClick={() => {
                    onSelectMatch(match);
                    onClose();
                  }}
                  className="w-full text-left p-3 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-200 flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 truncate">
                        {match.title}
                      </span>
                      {match.badge && (
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 shrink-0">
                          {match.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 truncate mt-0.5">{match.subtitle}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
