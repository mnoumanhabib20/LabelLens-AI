import { type FormEvent, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
} from 'lucide-react';
import type {
  AskAssistantResponse,
  ComparisonRecord,
  FavoriteItem,
  ProductReport,
  SavedProduct,
  UserPreferences,
} from '../types/labellens';
import { askLabelLensAssistant, isStaticHostApiError } from '../utils/api';
import { retrieveRelevantUserRecords } from '../utils/assistantRetrieval';
import { QuickApiConnectCard } from './QuickApiConnectCard';

interface AskAssistantViewProps {
  analyses: ProductReport[];
  savedProducts: SavedProduct[];
  comparisons: ComparisonRecord[];
  favorites: FavoriteItem[];
  preferences: UserPreferences;
  isGuestPreview: boolean;
  onOpenReport: (report: ProductReport) => void;
  onGoToAnalyze: () => void;
  onOpenProfileApi?: () => void;
}

const EXAMPLE_QUESTIONS = [
  'Which of my analyzed products contain fragrance or essential oils?',
  'Do any of my scanned items conflict with my avoided allergens?',
  'Which product in my history has the simplest ingredient list?',
];

export function AskAssistantView({
  analyses,
  savedProducts,
  comparisons,
  favorites,
  preferences,
  isGuestPreview,
  onOpenReport,
  onGoToAnalyze,
  onOpenProfileApi,
}: AskAssistantViewProps) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isApiConfigError, setIsApiConfigError] = useState(false);
  const [response, setResponse] = useState<AskAssistantResponse | null>(null);

  const hasRecords =
    analyses.length > 0 ||
    savedProducts.length > 0 ||
    comparisons.length > 0 ||
    favorites.length > 0;

  async function handleAsk(promptText: string) {
    const clean = promptText.trim();
    if (!clean) return;
    setQuestion(clean);
    setLoading(true);
    setError(null);
    setIsApiConfigError(false);

    try {
      const relevantRecords = retrieveRelevantUserRecords({
        question: clean,
        analyses,
        savedProducts,
        comparisons,
        favorites,
      });

      const result = await askLabelLensAssistant({
        question: clean,
        relevantRecords,
        preferences,
      });
      setResponse(result);
    } catch (err) {
      setIsApiConfigError(isStaticHostApiError(err));
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach the Ask LabelLens AI assistant right now.'
      );
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void handleAsk(question);
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          Ask LabelLens AI
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Ask natural-language questions grounded strictly in your analyzed labels, saved products, comparisons, and stated preferences.
        </p>
      </div>

      {!hasRecords && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-slate-900">
              No saved product records yet
            </p>
            <p className="text-xs text-slate-700">
              {isGuestPreview
                ? 'Analyze a product or open a sample report first so the assistant has label facts to reference.'
                : 'Analyze at least one product label so Ask LabelLens can ground its answers in your records.'}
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
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-xs"
      >
        <label htmlFor="ask-assistant-input" className="block text-xs font-medium text-slate-600">
          Your question
        </label>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            id="ask-assistant-input"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g., Which of my cleansers are fragrance-free and contain glycerin?"
            className="flex-1 h-11 px-3.5 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:bg-white"
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="h-11 px-5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Checking records...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>Ask AI</span>
              </>
            )}
          </button>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          {EXAMPLE_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => void handleAsk(q)}
              className="text-xs px-3 py-1.5 rounded-full bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 transition-colors"
            >
              {q}
            </button>
          ))}
        </div>
      </form>

      {error && (
        <div role="alert" className="space-y-3">
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 text-xs text-slate-800">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
          {isApiConfigError && (
            <QuickApiConnectCard
              actionLabel="Save Key & Ask Again"
              onConnected={() => void handleAsk(question)}
              onOpenProfile={onOpenProfileApi}
            />
          )}
        </div>
      )}

      {response && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <MessageSquare className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="space-y-2 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Assistant Response
                </h2>
                <span
                  className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                    response.hasSufficientData
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-amber-50 text-amber-800'
                  }`}
                >
                  {response.hasSufficientData ? 'Grounded in your records' : 'Limited record data'}
                </span>
              </div>
              <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                {response.answer}
              </p>
            </div>
          </div>

          {response.factsUsed.length > 0 && (
            <div className="pt-4 border-t border-slate-200 space-y-2">
              <h3 className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                <span>Label Facts Used</span>
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-5">
                {response.factsUsed.map((fact, idx) => (
                  <li key={idx}>{fact}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs text-slate-600 flex items-start gap-2">
            <Sparkles className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{response.interpretationNote}</span>
          </div>

          {response.citedItems.length > 0 && (
            <div className="pt-2 space-y-2">
              <h3 className="text-xs font-semibold text-slate-700">Cited Records</h3>
              <div className="flex flex-wrap gap-2">
                {response.citedItems.map((item) => {
                  const matchedReport =
                    item.type === 'analysis'
                      ? analyses.find((a) => a.id === item.id)
                      : undefined;
                  return matchedReport ? (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onOpenReport(matchedReport)}
                      className="h-8 px-3 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-xs font-medium text-emerald-800 inline-flex items-center gap-1.5"
                    >
                      <span>{item.title}</span>
                      <ArrowRight className="w-3 h-3" aria-hidden="true" />
                    </button>
                  ) : (
                    <span
                      key={item.id}
                      className="h-8 px-3 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-700 inline-flex items-center"
                    >
                      {item.title}
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
