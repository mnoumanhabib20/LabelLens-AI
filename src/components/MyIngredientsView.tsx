import { useMemo, useState } from 'react';
import { BookOpen, FlaskConical, Search, Trash2 } from 'lucide-react';
import type { FavoriteItem, ProductReport } from '../types/labellens';
import { normalizeIngredientName } from '../utils/labellensLogic';

interface MyIngredientsViewProps {
  favoriteIngredients: FavoriteItem[];
  analyses: ProductReport[];
  onLookupIngredient: (name: string) => void;
  onRemoveFavoriteIngredient: (favId: string) => Promise<void> | void;
  onOpenReport: (report: ProductReport) => void;
}

export function MyIngredientsView({
  favoriteIngredients,
  analyses,
  onLookupIngredient,
  onRemoveFavoriteIngredient,
  onOpenReport,
}: MyIngredientsViewProps) {
  const [query, setQuery] = useState('');

  const observedIngredients = useMemo(() => {
    const map = new Map<
      string,
      { name: string; purpose: string; count: number; latestReport: ProductReport }
    >();
    for (const report of analyses) {
      const seen = new Set<string>();
      for (const ing of report.ingredients) {
        const norm = normalizeIngredientName(ing.name);
        if (!norm || seen.has(norm)) continue;
        seen.add(norm);
        const existing = map.get(norm);
        if (existing) {
          existing.count += 1;
        } else {
          map.set(norm, {
            name: ing.name,
            purpose: ing.purpose,
            count: 1,
            latestReport: report,
          });
        }
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name)
    );
  }, [analyses]);

  const filteredSaved = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return favoriteIngredients;
    return favoriteIngredients.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        (f.purpose || '').toLowerCase().includes(q) ||
        (f.explanation || '').toLowerCase().includes(q)
    );
  }, [favoriteIngredients, query]);

  const filteredObserved = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return observedIngredients.slice(0, 30);
    return observedIngredients
      .filter(
        (i) => i.name.toLowerCase().includes(q) || i.purpose.toLowerCase().includes(q)
      )
      .slice(0, 30);
  }, [observedIngredients, query]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          My Ingredients
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Review bookmarked ingredients and browse compounds appearing across your analyzed products.
        </p>
      </div>

      <div className="relative max-w-md">
        <Search
          className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
          aria-hidden="true"
        />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search saved or observed ingredients..."
          aria-label="Search ingredients"
          className="w-full h-10 pl-9 pr-3 rounded-lg bg-white border border-slate-200 text-sm focus:outline-none focus:border-emerald-600"
        />
      </div>

      <section className="space-y-3">
        <h2 className="font-display text-base font-semibold text-slate-900">
          Saved Ingredients ({filteredSaved.length})
        </h2>

        {filteredSaved.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-6 text-xs text-slate-500">
            No saved ingredients yet. Bookmark ingredients from any report or the Ingredient Dictionary.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredSaved.map((fav) => (
              <div
                key={fav.id}
                className="bg-white border border-slate-200 rounded-xl p-4 flex items-start justify-between gap-3 shadow-xs"
              >
                <div className="min-w-0 space-y-1">
                  <h3 className="font-display text-sm font-semibold text-slate-900 truncate">
                    {fav.name}
                  </h3>
                  {fav.purpose && (
                    <p className="text-xs font-medium text-emerald-700">{fav.purpose}</p>
                  )}
                  {fav.explanation && (
                    <p className="text-xs text-slate-600 line-clamp-2">{fav.explanation}</p>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onLookupIngredient(fav.name)}
                    aria-label={`Look up ${fav.name}`}
                    className="h-8 px-2.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700 inline-flex items-center gap-1"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    <span>Explain</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onRemoveFavoriteIngredient(fav.id)}
                    aria-label={`Remove ${fav.name}`}
                    className="h-8 w-8 rounded-lg border border-slate-200 hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-base font-semibold text-slate-900">
          Ingredients Across Your Scans ({observedIngredients.length})
        </h2>

        {filteredObserved.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
            <FlaskConical className="w-7 h-7 text-slate-400 mx-auto" aria-hidden="true" />
            <p className="text-xs text-slate-500">
              Analyze products to build an index of every ingredient you encounter.
            </p>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 shadow-xs">
            {filteredObserved.map((item) => (
              <div
                key={item.name}
                className="px-4 py-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900">{item.name}</p>
                  <p className="text-xs text-slate-500">
                    {item.purpose} · Seen in {item.count}{' '}
                    {item.count === 1 ? 'product' : 'products'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenReport(item.latestReport)}
                    className="text-xs text-slate-600 hover:text-slate-900 underline-offset-2 hover:underline"
                  >
                    {item.latestReport.product.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => onLookupIngredient(item.name)}
                    className="h-8 px-2.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700"
                  >
                    Explain
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
