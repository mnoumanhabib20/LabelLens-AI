import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Download,
  Edit2,
  GitCompareArrows,
  Package,
  Search,
  Trash2,
} from 'lucide-react';
import { PRODUCT_CATEGORIES } from '../data/samples';
import type { ProductReport } from '../types/labellens';
import { exportHistoryListAsJson, exportReportAsPdf } from '../utils/exportReport';

interface HistoryViewProps {
  history: ProductReport[];
  isGuestPreview: boolean;
  hasMoreCloud?: boolean;
  loadingMore?: boolean;
  onLoadMoreCloud?: () => void;
  onOpenReport: (report: ProductReport) => void;
  onCompareReport: (report: ProductReport) => void;
  onRenameReport: (id: string, nextTitle: string) => Promise<void> | void;
  onDeleteReport: (id: string) => Promise<void> | void;
  onDeleteSelected: (ids: string[]) => Promise<void> | void;
  onGoToAnalyze: () => void;
}

export function HistoryView({
  history,
  isGuestPreview,
  hasMoreCloud = false,
  loadingMore = false,
  onLoadMoreCloud,
  onOpenReport,
  onCompareReport,
  onRenameReport,
  onDeleteReport,
  onDeleteSelected,
  onGoToAnalyze,
}: HistoryViewProps) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name'>('newest');
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return history
      .filter((item) => {
        const matchesCat =
          categoryFilter === 'ALL' || item.product.category === categoryFilter;
        if (!matchesCat) return false;
        if (!q) return true;
        return (
          item.product.name.toLowerCase().includes(q) ||
          (item.title || '').toLowerCase().includes(q) ||
          item.product.brand.toLowerCase().includes(q) ||
          item.product.category.toLowerCase().includes(q) ||
          item.ingredients.some((i) => i.name.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (sortBy === 'oldest') return a.createdAt.localeCompare(b.createdAt);
        if (sortBy === 'name') return a.product.name.localeCompare(b.product.name);
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [history, query, categoryFilter, sortBy]);

  const checkedIds = Object.keys(selectedIds).filter((id) => selectedIds[id]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Analysis History
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {isGuestPreview
              ? 'Local browser history — sign in with Google to sync analyses permanently to the cloud.'
              : 'Every product label analysis saved privately in your cloud account.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {checkedIds.length > 0 && (
            <button
              type="button"
              onClick={() => {
                void onDeleteSelected(checkedIds);
                setSelectedIds({});
              }}
              className="h-9 px-3 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-medium text-rose-700 flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Delete Selected ({checkedIds.length})</span>
            </button>
          )}
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => exportHistoryListAsJson(history)}
              className="h-9 px-3 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
              <span>Export JSON</span>
            </button>
          )}
        </div>
      </div>

      {history.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by product name, brand, category, or ingredient..."
              aria-label="Search analysis history"
              className="w-full h-10 pl-9 pr-3 rounded-lg bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600"
            />
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-10 px-3 rounded-lg bg-white border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-emerald-600"
          >
            <option value="ALL">All Categories</option>
            {PRODUCT_CATEGORIES.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort analyses"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest' | 'name')}
            className="h-10 px-3 rounded-lg bg-white border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-emerald-600"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="name">Name (A–Z)</option>
          </select>
        </div>
      )}

      {history.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4 shadow-xs">
          <Package className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-slate-900">No analyzed products saved yet</p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Upload any product packaging photograph or paste an ingredient list on Analyze Product to build your history.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToAnalyze}
            className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
          >
            Analyze Your First Product
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
          No saved products match your current filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const thumb = item.thumbnailUrl || item.imageUrl || item.imageUrls?.[0];
            const displayTitle = item.title || item.product.name;
            const isRenaming = renamingId === item.id;

            return (
              <div
                key={item.id}
                className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-slate-300 transition-colors shadow-xs"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <input
                    type="checkbox"
                    aria-label={`Select ${displayTitle}`}
                    checked={Boolean(selectedIds[item.id])}
                    onChange={(e) =>
                      setSelectedIds((prev) => ({ ...prev, [item.id]: e.target.checked }))
                    }
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-600 shrink-0"
                  />

                  <div className="w-12 h-12 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center">
                    {thumb ? (
                      <img src={thumb} alt={displayTitle} className="w-full h-full object-cover" />
                    ) : (
                      <Package className="w-5 h-5 text-slate-400" aria-hidden="true" />
                    )}
                  </div>

                  <div className="min-w-0 space-y-0.5 flex-1">
                    {isRenaming ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          className="h-8 px-2 rounded bg-slate-50 border border-emerald-600 text-xs text-slate-900 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            void onRenameReport(item.id, renameDraft);
                            setRenamingId(null);
                          }}
                          className="h-8 px-2.5 rounded bg-emerald-600 text-white text-xs font-semibold"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenamingId(null)}
                          className="h-8 px-2 text-xs text-slate-500"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <h2 className="font-display text-sm font-semibold text-slate-900 truncate">
                          {displayTitle}
                        </h2>
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingId(item.id);
                            setRenameDraft(displayTitle);
                          }}
                          aria-label={`Rename ${displayTitle}`}
                          className="p-1 text-slate-400 hover:text-slate-700"
                        >
                          <Edit2 className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                    <p className="text-xs text-slate-500 truncate">
                      {item.product.brand} · {item.product.category} ·{' '}
                      <span className="tabular-nums">{item.ingredients.length} ingredients</span>
                      {item.userCorrected ? ' · Edited' : ''}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Analyzed {new Date(item.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0 pl-7 sm:pl-0">
                  <button
                    type="button"
                    onClick={() => onOpenReport(item)}
                    className="h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium flex items-center gap-1.5"
                  >
                    <span>Open Report</span>
                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onCompareReport(item)}
                    className="h-8 px-3 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 flex items-center gap-1.5"
                  >
                    <GitCompareArrows className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    <span>Compare</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => exportReportAsPdf(item)}
                    aria-label={`Export ${displayTitle} PDF`}
                    className="h-8 w-8 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-900"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => void onDeleteReport(item.id)}
                    aria-label={`Delete ${displayTitle}`}
                    className="h-8 w-8 rounded-lg bg-white hover:bg-rose-50 border border-slate-200 flex items-center justify-center text-slate-400 hover:text-rose-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}

          {hasMoreCloud && onLoadMoreCloud && (
            <div className="pt-2 text-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={onLoadMoreCloud}
                className="h-9 px-4 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700"
              >
                {loadingMore ? 'Loading more...' : 'Load Older Analyses'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
