import { useMemo } from 'react';
import { AlertTriangle, BarChart3, GitCompareArrows, Layers, Sparkles } from 'lucide-react';
import type { ComparisonRecord, ProductReport, SavedProduct } from '../types/labellens';
import { computePersonalInsights } from '../utils/insightsLogic';

interface MyInsightsViewProps {
  analyses: ProductReport[];
  comparisons: ComparisonRecord[];
  savedProducts: SavedProduct[];
  favoritesCount: number;
  onGoToAnalyze: () => void;
}

export function MyInsightsView({
  analyses,
  comparisons,
  savedProducts,
  favoritesCount,
  onGoToAnalyze,
}: MyInsightsViewProps) {
  const insights = useMemo(
    () =>
      computePersonalInsights({
        analyses,
        comparisons,
        savedProducts,
        favoritesCount,
      }),
    [analyses, comparisons, savedProducts, favoritesCount]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          My Insights
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Deterministic trends across your scanned labels, recurring ingredients, and declared allergens.
        </p>
      </div>

      {!insights.hasSufficientData ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4 shadow-xs">
          <BarChart3 className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-slate-900">
              Not enough scan data for insights yet
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Analyze a few product labels to uncover ingredient overlap, top categories, and allergen patterns.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToAnalyze}
            className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
          >
            Analyze a Product
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
              <p className="text-xs text-slate-500">Total Analyses</p>
              <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                {insights.totalAnalyses}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
              <p className="text-xs text-slate-500">Saved Comparisons</p>
              <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                {insights.totalComparisons}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
              <p className="text-xs text-slate-500">Library Products</p>
              <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                {insights.totalSavedProducts}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
              <p className="text-xs text-slate-500">Favorites</p>
              <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                {insights.totalFavorites}
              </p>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-xs">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Most Frequent Ingredients
                </h2>
              </div>
              <div className="space-y-3">
                {insights.mostFrequentIngredients.slice(0, 8).map((item) => (
                  <div key={item.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800">{item.name}</span>
                      <span className="font-mono text-slate-500 tabular-nums">
                        {item.count} ({item.percentage}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-600"
                        style={{ width: `${Math.min(100, item.percentage)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-xs">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Categories Analyzed
                </h2>
              </div>
              <div className="space-y-3">
                {insights.mostAnalyzedCategories.map((cat) => (
                  <div key={cat.category} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800">{cat.category}</span>
                      <span className="font-mono text-slate-500 tabular-nums">
                        {cat.count} ({cat.percentage}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-slate-800"
                        style={{ width: `${Math.min(100, cat.percentage)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-xs">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600" aria-hidden="true" />
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Commonly Declared Allergens
                </h2>
              </div>
              {insights.commonlyFlaggedAllergens.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No explicitly declared allergens recorded across your analyzed products.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {insights.commonlyFlaggedAllergens.map((item) => (
                    <span
                      key={item.allergen}
                      className="px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900"
                    >
                      {item.allergen} · {item.count}
                    </span>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-xs">
              <div className="flex items-center gap-2">
                <GitCompareArrows className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Highest Ingredient Overlap Pairs
                </h2>
              </div>
              {insights.sharedIngredientPairs.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Scan more products in similar categories to discover overlapping formulations.
                </p>
              ) : (
                <div className="space-y-3">
                  {insights.sharedIngredientPairs.slice(0, 5).map((pair, idx) => (
                    <div
                      key={`${pair.productA}_${pair.productB}_${idx}`}
                      className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900 truncate">
                          {pair.productA} &amp; {pair.productB}
                        </span>
                        <span className="font-mono text-emerald-700 shrink-0">
                          {pair.sharedCount} shared
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">
                        Including {pair.sampleShared.join(', ')}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
