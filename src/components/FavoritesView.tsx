import { ArrowRight, BookOpen, Heart, Trash2 } from 'lucide-react';
import type { FavoriteItem, ProductReport, SavedProduct } from '../types/labellens';

interface FavoritesViewProps {
  favorites: FavoriteItem[];
  savedProducts: SavedProduct[];
  analyses: ProductReport[];
  onOpenReport: (report: ProductReport) => void;
  onLookupIngredient: (name: string) => void;
  onRemoveFavorite: (favId: string) => Promise<void> | void;
  onGoToAnalyze: () => void;
}

export function FavoritesView({
  favorites,
  analyses,
  onOpenReport,
  onLookupIngredient,
  onRemoveFavorite,
  onGoToAnalyze,
}: FavoritesViewProps) {
  const favoriteProducts = favorites.filter((f) => f.kind === 'product');
  const favoriteIngredients = favorites.filter((f) => f.kind === 'ingredient');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          Favorites
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Quick access to your starred products and bookmarked ingredients.
        </p>
      </div>

      {favorites.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4 shadow-xs">
          <Heart className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-slate-900">No favorites saved yet</p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Star products or ingredients inside any analysis report to keep them handy here.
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
        <div className="space-y-8">
          <section className="space-y-3">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Favorite Products ({favoriteProducts.length})
            </h2>
            {favoriteProducts.length === 0 ? (
              <p className="text-xs text-slate-500">No favorite products yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {favoriteProducts.map((fav) => {
                  const matchedReport = analyses.find((a) => a.id === fav.itemId);
                  return (
                    <div
                      key={fav.id}
                      className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-3 shadow-xs"
                    >
                      <div className="min-w-0">
                        <h3 className="font-display text-sm font-semibold text-slate-900 truncate">
                          {fav.name}
                        </h3>
                        <p className="text-xs text-slate-500 truncate">
                          {fav.category || 'Product'}
                          {fav.purpose ? ` · ${fav.purpose}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {matchedReport && (
                          <button
                            type="button"
                            onClick={() => onOpenReport(matchedReport)}
                            className="h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium inline-flex items-center gap-1"
                          >
                            <span>Open</span>
                            <ArrowRight className="w-3 h-3" aria-hidden="true" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void onRemoveFavorite(fav.id)}
                          aria-label={`Remove ${fav.name}`}
                          className="h-8 w-8 rounded-lg border border-slate-200 hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Favorite Ingredients ({favoriteIngredients.length})
            </h2>
            {favoriteIngredients.length === 0 ? (
              <p className="text-xs text-slate-500">No favorite ingredients yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {favoriteIngredients.map((fav) => (
                  <div
                    key={fav.id}
                    className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-3 shadow-xs"
                  >
                    <div className="min-w-0">
                      <h3 className="font-display text-sm font-semibold text-slate-900 truncate">
                        {fav.name}
                      </h3>
                      <p className="text-xs text-slate-500 truncate">
                        {fav.purpose || fav.category || 'Saved ingredient'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onLookupIngredient(fav.name)}
                        className="h-8 px-3 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700 inline-flex items-center gap-1"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                        <span>Explain</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onRemoveFavorite(fav.id)}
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
        </div>
      )}
    </div>
  );
}
