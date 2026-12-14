import { useState } from 'react';
import { ArrowRight, Clock, Edit2, GitCompareArrows, Trash2 } from 'lucide-react';
import type { ComparisonRecord } from '../types/labellens';

interface ComparisonHistoryViewProps {
  comparisons: ComparisonRecord[];
  onReopenComparison: (comparison: ComparisonRecord) => void;
  onRenameComparison: (id: string, title: string) => Promise<void> | void;
  onDeleteComparison: (id: string) => Promise<void> | void;
  onNewComparison: () => void;
}

export function ComparisonHistoryView({
  comparisons,
  onReopenComparison,
  onRenameComparison,
  onDeleteComparison,
  onNewComparison,
}: ComparisonHistoryViewProps) {
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Comparison History
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Revisit saved side-by-side formulation comparisons and preference alignment verdicts.
          </p>
        </div>

        <button
          type="button"
          onClick={onNewComparison}
          className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <GitCompareArrows className="w-3.5 h-3.5" aria-hidden="true" />
          <span>New Comparison</span>
        </button>
      </div>

      {comparisons.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4 shadow-xs">
          <Clock className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-slate-900">
              No saved comparisons yet
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Compare any two analyzed products side-by-side and save the result to review it anytime.
            </p>
          </div>
          <button
            type="button"
            onClick={onNewComparison}
            className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
          >
            Compare Two Products
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {comparisons.map((comp) => {
            const isRenaming = renamingId === comp.id;
            return (
              <div
                key={comp.id}
                className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs"
              >
                <div className="min-w-0 space-y-1 flex-1">
                  {isRenaming ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={draftTitle}
                        onChange={(e) => setDraftTitle(e.target.value)}
                        className="h-8 px-2.5 rounded-lg bg-slate-50 border border-emerald-600 text-xs text-slate-900 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          void onRenameComparison(comp.id, draftTitle);
                          setRenamingId(null);
                        }}
                        className="h-8 px-2.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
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
                      <h2 className="font-display text-sm sm:text-base font-semibold text-slate-900 truncate">
                        {comp.title}
                      </h2>
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingId(comp.id);
                          setDraftTitle(comp.title);
                        }}
                        aria-label={`Rename ${comp.title}`}
                        className="p-1 text-slate-400 hover:text-slate-700"
                      >
                        <Edit2 className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  <p className="text-xs text-slate-600">{comp.summary.verdict.headline}</p>
                  <p className="text-[11px] text-slate-400">
                    {comp.summary.sharedIngredients.length} shared ingredients · Saved{' '}
                    {new Date(comp.createdAt).toLocaleString()}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onReopenComparison(comp)}
                    className="h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <span>Reopen</span>
                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteComparison(comp.id)}
                    aria-label={`Delete ${comp.title}`}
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
    </div>
  );
}
