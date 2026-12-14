import { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';

const STAGES = [
  'Reading packaging & label text',
  'Identifying active & base ingredients',
  'Evaluating benefits, drawbacks & allergens',
  'Finalizing plain-English report',
];

interface AnalysisProgressProps {
  title?: string;
  subtitle?: string;
  initialStage?: number;
}

export function AnalysisProgress({
  title = 'Generating instant intelligence report',
  subtitle = 'Analyzing ingredients, product benefits, drawbacks, and allergen notices in one pass.',
  initialStage = 0,
}: AnalysisProgressProps) {
  const [stageIndex, setStageIndex] = useState(initialStage);

  useEffect(() => {
    setStageIndex(initialStage);
    const timer = window.setInterval(() => {
      setStageIndex((prev) => (prev < STAGES.length - 1 ? prev + 1 : prev));
    }, 450);
    return () => window.clearInterval(timer);
  }, [initialStage]);

  return (
    <div
      aria-live="polite"
      className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6 shadow-xs"
    >
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900">{title}</h2>
        <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
      </div>

      <ol className="space-y-3">
        {STAGES.map((label, idx) => {
          const isComplete = idx < stageIndex;
          const isCurrent = idx === stageIndex;
          return (
            <li
              key={label}
              className={`flex items-center gap-3 text-sm transition-colors ${
                isComplete
                  ? 'text-emerald-700'
                  : isCurrent
                  ? 'text-slate-900 font-medium'
                  : 'text-slate-400'
              }`}
            >
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border ${
                  isComplete
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                    : isCurrent
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                    : 'bg-slate-50 border-slate-200 text-slate-400'
                }`}
              >
                {isComplete ? (
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                ) : isCurrent ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <span className="font-mono text-[11px] tabular-nums">{idx + 1}</span>
                )}
              </span>
              <span>{label}</span>
            </li>
          );
        })}
      </ol>

      <div className="pt-4 border-t border-slate-200 space-y-3" aria-hidden="true">
        <div className="h-4 w-48 rounded bg-slate-100 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="h-16 rounded-lg bg-slate-100 animate-pulse" />
          <div className="h-16 rounded-lg bg-slate-100 animate-pulse" />
          <div className="h-16 rounded-lg bg-slate-100 animate-pulse" />
        </div>
      </div>
    </div>
  );
}
