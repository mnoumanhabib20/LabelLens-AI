import {
  ArrowRight,
  Clock,
  GitCompareArrows,
  Heart,
  LogIn,
  MessageSquare,
  Package,
  ScanLine,
  Sparkles,
} from 'lucide-react';
import { SAMPLE_REPORTS } from '../data/samples';
import { isFirebaseConfigured } from '../firebase';
import type {
  ActivityEntry,
  FavoriteItem,
  NavView,
  ProductReport,
  SavedProduct,
  UserProfile,
} from '../types/labellens';

interface DashboardViewProps {
  userProfile: UserProfile | null;
  isGuestPreview: boolean;
  counts: {
    analyses: number;
    comparisons: number;
    savedProducts: number;
    favorites: number;
  };
  recentAnalyses: ProductReport[];
  savedProducts: SavedProduct[];
  favorites: FavoriteItem[];
  recentActivity: ActivityEntry[];
  onNavigate: (view: NavView) => void;
  onOpenReport: (report: ProductReport) => void;
  onStartSampleComparison: () => void;
  onSignIn: () => void;
}

export function DashboardView({
  userProfile,
  isGuestPreview,
  counts,
  recentAnalyses,
  savedProducts,
  favorites,
  recentActivity,
  onNavigate,
  onOpenReport,
  onStartSampleComparison,
  onSignIn,
}: DashboardViewProps) {
  const analysesCount = counts.analyses || recentAnalyses.length;
  const savedProductsCount = counts.savedProducts || savedProducts.length;
  const favoritesCount = counts.favorites || favorites.length;
  const firstName = userProfile?.displayName?.split(' ')[0] || 'Explorer';

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            {isGuestPreview ? 'Welcome to LabelLens AI' : `Welcome back, ${firstName}`}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Scan labels, compare formulations against your preferences, and track ingredients over time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isGuestPreview && isFirebaseConfigured && (
            <button
              type="button"
              onClick={onSignIn}
              className="h-9 px-3.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign In to Save Cloud History</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('analyze')}
            className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <ScanLine className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Analyze a Product</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('history')}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-4 shadow-xs transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Analyses</span>
            <ScanLine className="w-4 h-4 text-emerald-600" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {analysesCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Saved label reports</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('comparisons')}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-4 shadow-xs transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Comparisons</span>
            <GitCompareArrows className="w-4 h-4 text-emerald-600" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {counts.comparisons}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Side-by-side reviews</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('products')}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-4 shadow-xs transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>My Products</span>
            <Package className="w-4 h-4 text-emerald-600" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {savedProductsCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Library items tracked</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('favorites')}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-4 shadow-xs transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Favorites</span>
            <Heart className="w-4 h-4 text-emerald-600" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {favoritesCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Products &amp; ingredients</p>
        </button>
      </section>

      {/* Quick Actions */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('analyze')}
          className="text-left bg-white border border-slate-200 hover:border-emerald-300 rounded-xl p-5 space-y-2 shadow-xs transition-colors group"
        >
          <div className="flex items-center justify-between">
            <ScanLine className="w-5 h-5 text-emerald-600" aria-hidden="true" />
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600" aria-hidden="true" />
          </div>
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Scan a New Label
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Upload packaging photos or paste ingredients for instant benefits, drawbacks, and allergen checks.
          </p>
        </button>

        <button
          type="button"
          onClick={onStartSampleComparison}
          className="text-left bg-white border border-slate-200 hover:border-emerald-300 rounded-xl p-5 space-y-2 shadow-xs transition-colors group"
        >
          <div className="flex items-center justify-between">
            <GitCompareArrows className="w-5 h-5 text-emerald-600" aria-hidden="true" />
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600" aria-hidden="true" />
          </div>
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Try Sample Comparison
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Compare two sample products side-by-side to see shared ingredients and preference alignment.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('ask')}
          className="text-left bg-white border border-slate-200 hover:border-emerald-300 rounded-xl p-5 space-y-2 shadow-xs transition-colors group"
        >
          <div className="flex items-center justify-between">
            <MessageSquare className="w-5 h-5 text-emerald-600" aria-hidden="true" />
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600" aria-hidden="true" />
          </div>
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Ask LabelLens AI
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Ask questions grounded strictly in your analyzed products, allergens, and saved favorites.
          </p>
        </button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Analyses or Sample Products */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-slate-900">
              {recentAnalyses.length > 0 ? 'Recent Analyses' : 'Sample Reports to Explore'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-medium text-emerald-700 hover:text-emerald-800"
            >
              View all
            </button>
          </div>

          <div className="space-y-2.5">
            {(recentAnalyses.length > 0 ? recentAnalyses.slice(0, 5) : SAMPLE_REPORTS.slice(0, 4)).map(
              (rep) => (
                <button
                  key={rep.id}
                  type="button"
                  onClick={() => onOpenReport(rep)}
                  className="w-full text-left p-3 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {rep.title || rep.product.name}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {rep.product.brand} · {rep.product.category} · {rep.ingredients.length} ingredients
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 shrink-0">
                    {rep.isSample && (
                      <Sparkles className="w-3 h-3" aria-hidden="true" />
                    )}
                    <span>Open</span>
                  </span>
                </button>
              )
            )}
          </div>
        </section>

        {/* Recent Activity */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Recent Activity
            </h2>
            <Clock className="w-4 h-4 text-slate-400" aria-hidden="true" />
          </div>

          {recentActivity.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <p className="text-xs text-slate-500">
                {isGuestPreview
                  ? 'Activity tracking is active when signed in with a cloud account.'
                  : 'Your recent scans, saved products, and comparisons will appear here.'}
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {recentActivity.slice(0, 6).map((act) => (
                <li
                  key={act.id}
                  className="pb-3 border-b border-slate-100 last:border-none last:pb-0"
                >
                  <p className="text-xs font-semibold text-slate-900">{act.title}</p>
                  <p className="text-[11px] text-slate-500">{act.subtitle}</p>
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    {new Date(act.createdAt).toLocaleString()}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
