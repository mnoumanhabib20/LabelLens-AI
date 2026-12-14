import { type ChangeEvent, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Download,
  FileJson,
  GitCompareArrows,
  ImagePlus,
  Loader2,
  Package,
  SlidersHorizontal,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { SAMPLE_REPORTS } from '../data/samples';
import type {
  AlignmentSignal,
  ComparisonSummary,
  ProductReport,
  UserPreferences,
} from '../types/labellens';
import {
  analyzeProductLabel,
  compareProductsWithAI,
  quickAnalyzeLabel,
} from '../utils/api';
import { exportComparisonAsJson, exportComparisonAsPdf } from '../utils/exportReport';
import { processImageFile } from '../utils/image';
import {
  computeDeterministicComparison,
  extractProductBenefits,
  extractProductDrawbacks,
  parseManualIngredientList,
} from '../utils/labellensLogic';

interface CompareViewProps {
  history: ProductReport[];
  preferences: UserPreferences;
  productA: ProductReport | null;
  productB: ProductReport | null;
  isGuestPreview: boolean;
  onSelectProductA: (report: ProductReport | null) => void;
  onSelectProductB: (report: ProductReport | null) => void;
  onSaveComparisonToCloud?: (payload: {
    productA: ProductReport;
    productB: ProductReport;
    summary: ComparisonSummary;
  }) => Promise<void>;
  onOpenPreferences: () => void;
}

interface SlotInputState {
  mode: 'pick' | 'manual';
  name: string;
  ingredientsText: string;
  loading: boolean;
  error: string | null;
}

const DEFAULT_SLOT: SlotInputState = {
  mode: 'pick',
  name: '',
  ingredientsText: '',
  loading: false,
  error: null,
};

function renderSignalBadge(signal: AlignmentSignal) {
  switch (signal) {
    case 'match':
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
          Aligns
        </span>
      );
    case 'consideration':
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-800">
          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
          Trade-off
        </span>
      );
    default:
      return <span className="text-xs text-slate-500">— Neutral</span>;
  }
}

export function CompareView({
  history,
  preferences,
  productA,
  productB,
  isGuestPreview,
  onSelectProductA,
  onSelectProductB,
  onSaveComparisonToCloud,
  onOpenPreferences,
}: CompareViewProps) {
  const [slotA, setSlotA] = useState<SlotInputState>(DEFAULT_SLOT);
  const [slotB, setSlotB] = useState<SlotInputState>(DEFAULT_SLOT);
  const [aiComparison, setAiComparison] = useState<ComparisonSummary | null>(null);
  const [runningAi, setRunningAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [savingCloud, setSavingCloud] = useState(false);
  const [savedCloudBanner, setSavedCloudBanner] = useState(false);

  const fileInputARef = useRef<HTMLInputElement>(null);
  const fileInputBRef = useRef<HTMLInputElement>(null);

  const availableProducts = useMemo(() => {
    const map = new Map<string, ProductReport>();
    [...history, ...SAMPLE_REPORTS].forEach((r) => {
      if (!map.has(r.id)) map.set(r.id, r);
    });
    return Array.from(map.values());
  }, [history]);

  const activeComparison = useMemo(() => {
    if (!productA || !productB) return null;
    if (aiComparison && aiComparison.aiEnhanced) {
      return aiComparison;
    }
    return computeDeterministicComparison(productA, productB, preferences);
  }, [productA, productB, preferences, aiComparison]);

  const benefitsA = useMemo(() => (productA ? extractProductBenefits(productA) : []), [productA]);
  const drawbacksA = useMemo(() => (productA ? extractProductDrawbacks(productA) : []), [productA]);
  const benefitsB = useMemo(() => (productB ? extractProductBenefits(productB) : []), [productB]);
  const drawbacksB = useMemo(() => (productB ? extractProductDrawbacks(productB) : []), [productB]);

  function handleLoadSamplePair() {
    setAiComparison(null);
    setAiError(null);
    onSelectProductA(SAMPLE_REPORTS[0]);
    onSelectProductB(SAMPLE_REPORTS[1]);
  }

  async function handleSlotImageUpload(
    side: 'A' | 'B',
    e: ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const setSlot = side === 'A' ? setSlotA : setSlotB;
    const onSelect = side === 'A' ? onSelectProductA : onSelectProductB;

    setSlot((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const processed = await processImageFile(file);
      const report = await quickAnalyzeLabel({
        images: [{ base64: processed.base64, mimeType: processed.mimeType, label: `Product ${side}` }],
        analysisPreferences: {
          explanationDepth: preferences.explanationDepth || 'simple',
          beginnerTerminology: preferences.beginnerTerminology !== false,
        },
      });
      onSelect({ ...report, imageUrl: processed.thumbnailDataUrl, thumbnailUrl: processed.thumbnailDataUrl });
      setAiComparison(null);
      setSlot((prev) => ({ ...prev, loading: false, mode: 'pick' }));
    } catch (err) {
      setSlot((prev) => ({
        ...prev,
        loading: false,
        error: err instanceof Error ? err.message : 'Unable to analyze uploaded label.',
      }));
    }
  }

  async function handleSlotManualAnalyze(side: 'A' | 'B') {
    const slot = side === 'A' ? slotA : slotB;
    const setSlot = side === 'A' ? setSlotA : setSlotB;
    const onSelect = side === 'A' ? onSelectProductA : onSelectProductB;

    const parsed = parseManualIngredientList(slot.ingredientsText);
    if (parsed.length === 0) {
      setSlot((prev) => ({
        ...prev,
        error: 'Enter at least one ingredient before analyzing.',
      }));
      return;
    }

    setSlot((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const report = await analyzeProductLabel({
        productName: slot.name.trim() || `Product ${side}`,
        brand: 'Manual Comparison Entry',
        category: 'Supplements & Other',
        extractedIngredients: parsed,
        rawText: slot.ingredientsText,
        analysisPreferences: {
          explanationDepth: preferences.explanationDepth || 'simple',
          beginnerTerminology: preferences.beginnerTerminology !== false,
        },
      });
      onSelect(report);
      setAiComparison(null);
      setSlot((prev) => ({ ...prev, loading: false, mode: 'pick' }));
    } catch (err) {
      setSlot((prev) => ({
        ...prev,
        loading: false,
        error: err instanceof Error ? err.message : 'Failed to analyze ingredients.',
      }));
    }
  }

  async function handleRunDeepComparison() {
    if (!productA || !productB) return;
    setRunningAi(true);
    setAiError(null);
    try {
      const enriched = await compareProductsWithAI(productA, productB, preferences);
      setAiComparison(enriched);
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'Unable to enhance comparison with AI right now.'
      );
    } finally {
      setRunningAi(false);
    }
  }

  async function handleSaveCloud() {
    if (!productA || !productB || !activeComparison || !onSaveComparisonToCloud) return;
    setSavingCloud(true);
    try {
      await onSaveComparisonToCloud({
        productA,
        productB,
        summary: activeComparison,
      });
      setSavedCloudBanner(true);
      window.setTimeout(() => setSavedCloudBanner(false), 2500);
    } finally {
      setSavingCloud(false);
    }
  }

  function renderSlotCard(
    side: 'A' | 'B',
    selected: ProductReport | null,
    slot: SlotInputState,
    setSlot: typeof setSlotA,
    onSelect: (r: ProductReport | null) => void,
    fileRef: typeof fileInputARef
  ) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Product {side}
          </h2>
          <div className="inline-flex rounded-lg bg-slate-100 border border-slate-200 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setSlot((prev) => ({ ...prev, mode: 'pick', error: null }))}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                slot.mode === 'pick'
                  ? 'bg-white text-slate-900 font-medium shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              Select / Upload
            </button>
            <button
              type="button"
              onClick={() => setSlot((prev) => ({ ...prev, mode: 'manual', error: null }))}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                slot.mode === 'manual'
                  ? 'bg-white text-slate-900 font-medium shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              Paste List
            </button>
          </div>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/jpg,image/png,image/webp"
          onChange={(e) => void handleSlotImageUpload(side, e)}
          className="sr-only"
        />

        {slot.loading ? (
          <div className="py-10 flex flex-col items-center justify-center gap-2.5 text-slate-600">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-600" aria-hidden="true" />
            <span className="text-xs">Scanning label for Product {side}...</span>
          </div>
        ) : slot.mode === 'pick' ? (
          <div className="space-y-3">
            <div className="flex gap-2">
              <select
                aria-label={`Choose Product ${side}`}
                value={selected?.id || ''}
                onChange={(e) => {
                  const found = availableProducts.find((p) => p.id === e.target.value) || null;
                  onSelect(found);
                  setAiComparison(null);
                }}
                className="flex-1 h-10 px-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-emerald-600 focus:bg-white min-w-0"
              >
                <option value="">Choose an analyzed or sample product...</option>
                {availableProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.product.name} ({p.isSample ? 'Sample' : 'Analyzed'} · {p.ingredients.length} ing.)
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="h-10 px-3 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 flex items-center gap-1.5 shrink-0 whitespace-nowrap"
              >
                <ImagePlus className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                <span>Upload Photo</span>
              </button>
            </div>

            {selected ? (
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center gap-3">
                <div className="w-12 h-12 rounded-md overflow-hidden bg-white border border-slate-200 shrink-0 flex items-center justify-center">
                  {selected.imageUrl || selected.thumbnailUrl ? (
                    <img
                      src={selected.imageUrl || selected.thumbnailUrl}
                      alt={selected.product.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Package className="w-5 h-5 text-slate-400" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {selected.product.name}
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {selected.product.brand} · {selected.product.category}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                    {selected.ingredients.length} ingredients ·{' '}
                    {selected.allergens.explicitly_declared.length} declared allergens
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 py-2">
                No product selected yet for Product {side}.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <input
              type="text"
              value={slot.name}
              onChange={(e) => setSlot((prev) => ({ ...prev, name: e.target.value }))}
              placeholder={`Product ${side} Name (optional)`}
              className="w-full h-9 px-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:bg-white"
            />
            <textarea
              rows={3}
              value={slot.ingredientsText}
              onChange={(e) =>
                setSlot((prev) => ({ ...prev, ingredientsText: e.target.value }))
              }
              placeholder={`Paste Product ${side} ingredients separated by commas...`}
              className="w-full p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:bg-white"
            />
            <button
              type="button"
              onClick={() => void handleSlotManualAnalyze(side)}
              className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
            >
              Analyze &amp; Load Product {side}
            </button>
          </div>
        )}

        {slot.error && (
          <p role="alert" className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
            {slot.error}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Product Comparison Engine
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Compare two products side by side across ingredients, benefits, drawbacks, allergens, and your stated preferences.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLoadSamplePair}
          className="h-9 px-3.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 inline-flex items-center gap-2 whitespace-nowrap"
        >
          <Sparkles className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
          <span>Load Sample Cleanser Pair</span>
        </button>
      </div>

      {/* Active Preferences Bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <span className="font-semibold text-slate-800">Active Priorities:</span>
          {preferences.fragranceFree && (
            <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 font-medium">
              Fragrance-Free
            </span>
          )}
          {preferences.minimalIngredients && (
            <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 font-medium">
              Minimal Ingredients
            </span>
          )}
          {preferences.veganClaimsOnly && (
            <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 font-medium">
              Vegan-Aligned
            </span>
          )}
          {(preferences.avoidedAllergens.length > 0 || (preferences.avoidedIngredients?.length || 0) > 0) && (
            <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 font-medium">
              Avoid: {[...preferences.avoidedAllergens, ...(preferences.avoidedIngredients || [])].join(', ')}
            </span>
          )}
          {!preferences.fragranceFree &&
            !preferences.minimalIngredients &&
            !preferences.veganClaimsOnly &&
            preferences.avoidedAllergens.length === 0 &&
            (preferences.avoidedIngredients?.length || 0) === 0 && (
              <span className="text-slate-500">None configured — showing neutral formulation balance.</span>
            )}
        </div>

        <button
          type="button"
          onClick={onOpenPreferences}
          className="h-8 px-3 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
          <span>Edit Preferences in Settings</span>
        </button>
      </div>

      {/* Product Selectors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {renderSlotCard('A', productA, slotA, setSlotA, onSelectProductA, fileInputARef)}
        {renderSlotCard('B', productB, slotB, setSlotB, onSelectProductB, fileInputBRef)}
      </div>

      {/* Comparison Results */}
      {!activeComparison || !productA || !productB ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2 shadow-xs">
          <GitCompareArrows className="w-7 h-7 text-slate-400 mx-auto" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-900">
            Select or Upload Two Products to Compare
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Pick products from your history, upload two label photographs, or click &ldquo;Load Sample Cleanser Pair&rdquo; above for an instant side-by-side demonstration.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Verdict Banner */}
          <section
            aria-labelledby="verdict-heading"
            className="bg-white border border-emerald-200 rounded-xl p-6 space-y-4 shadow-xs"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="text-xs font-semibold text-emerald-700">
                  Contextual Preference Verdict ·{' '}
                  {activeComparison.aiEnhanced ? 'AI-Enhanced Analysis' : 'Instant Label Comparison'}
                </span>
                <h2
                  id="verdict-heading"
                  className="mt-1 font-display text-xl font-bold text-slate-900"
                >
                  {activeComparison.verdict.headline}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2 no-print">
                <button
                  type="button"
                  disabled={runningAi}
                  onClick={() => void handleRunDeepComparison()}
                  className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  {runningAi ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      <span>Refining with AI...</span>
                    </>
                  ) : (
                    <>
                      <GitCompareArrows className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{activeComparison.aiEnhanced ? 'Refresh AI Comparison' : 'Run Deep AI Comparison'}</span>
                    </>
                  )}
                </button>

                {!isGuestPreview && onSaveComparisonToCloud && (
                  <button
                    type="button"
                    disabled={savingCloud}
                    onClick={() => void handleSaveCloud()}
                    className="h-9 px-3 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    {savedCloudBanner ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                        <span>Saved to Cloud</span>
                      </>
                    ) : (
                      <>
                        <BookmarkCheck className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                        <span>{savingCloud ? 'Saving...' : 'Save Comparison'}</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    exportComparisonAsPdf({
                      title: `${productA.product.name} vs ${productB.product.name}`,
                      productAName: productA.product.name,
                      productBName: productB.product.name,
                      summary: activeComparison,
                    })
                  }
                  className="h-9 px-3 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  <span>PDF</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    exportComparisonAsJson({
                      title: `${productA.product.name} vs ${productB.product.name}`,
                      productAName: productA.product.name,
                      productBName: productB.product.name,
                      summary: activeComparison,
                    })
                  }
                  className="h-9 px-3 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5"
                >
                  <FileJson className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                  <span>JSON</span>
                </button>
              </div>
            </div>

            {aiError && (
              <p role="alert" className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                {aiError}
              </p>
            )}

            <ul className="space-y-1.5 text-xs text-slate-700 leading-relaxed">
              {activeComparison.verdict.reasoning.map((reason) => (
                <li key={reason} className="flex items-start gap-2">
                  <span className="text-emerald-600 font-bold mt-0.5">·</span>
                  <span>{reason}</span>
                </li>
              ))}
            </ul>

            {/* Preference Alignment Table */}
            <div className="overflow-x-auto pt-2">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 pr-4 font-semibold">Preference Criterion</th>
                    <th className="py-2.5 pr-4 font-semibold">{productA.product.name}</th>
                    <th className="py-2.5 font-semibold">{productB.product.name}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {activeComparison.preferenceAlignment.map((row) => (
                    <tr key={row.preference}>
                      <td className="py-3 pr-4 font-medium text-slate-900 align-top">
                        {row.preference}
                      </td>
                      <td className="py-3 pr-4 align-top space-y-1">
                        <div>{renderSignalBadge(row.productAStatus)}</div>
                        <p className="text-slate-600">{row.productADetail}</p>
                      </td>
                      <td className="py-3 align-top space-y-1">
                        <div>{renderSignalBadge(row.productBStatus)}</div>
                        <p className="text-slate-600">{row.productBDetail}</p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="pt-2 border-t border-slate-200 text-xs text-slate-500">
              {activeComparison.verdict.caveat}
            </p>
          </section>

          {/* Side-by-Side Benefits & Drawbacks */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-xs">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                {productA.product.name} — Benefits &amp; Drawbacks
              </h3>
              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                  <p className="font-semibold text-emerald-900 flex items-center gap-1.5">
                    <ThumbsUp className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                    Benefits
                  </p>
                  <ul className="space-y-1 text-slate-700">
                    {benefitsA.map((b) => (
                      <li key={b}>· {b}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200 space-y-1.5">
                  <p className="font-semibold text-amber-950 flex items-center gap-1.5">
                    <ThumbsDown className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                    Drawbacks &amp; Trade-offs
                  </p>
                  <ul className="space-y-1 text-slate-700">
                    {drawbacksA.map((d) => (
                      <li key={d}>· {d}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-xs">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                {productB.product.name} — Benefits &amp; Drawbacks
              </h3>
              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                  <p className="font-semibold text-emerald-900 flex items-center gap-1.5">
                    <ThumbsUp className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                    Benefits
                  </p>
                  <ul className="space-y-1 text-slate-700">
                    {benefitsB.map((b) => (
                      <li key={b}>· {b}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200 space-y-1.5">
                  <p className="font-semibold text-amber-950 flex items-center gap-1.5">
                    <ThumbsDown className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                    Drawbacks &amp; Trade-offs
                  </p>
                  <ul className="space-y-1 text-slate-700">
                    {drawbacksB.map((d) => (
                      <li key={d}>· {d}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </section>

          {/* Shared vs Unique Ingredients */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 shadow-xs">
              <h3 className="font-display text-sm font-semibold text-emerald-800">
                Shared Ingredients ({activeComparison.sharedIngredients.length})
              </h3>
              {activeComparison.sharedIngredients.length > 0 ? (
                <ul className="space-y-1 text-xs text-slate-700 max-h-56 overflow-y-auto">
                  {activeComparison.sharedIngredients.map((item) => (
                    <li key={item}>· {item}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-500">No overlapping ingredients detected.</p>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 shadow-xs">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Unique to {productA.product.name} ({activeComparison.uniqueToA.length})
              </h3>
              <ul className="space-y-1 text-xs text-slate-700 max-h-56 overflow-y-auto">
                {activeComparison.uniqueToA.map((item) => (
                  <li key={item}>· {item}</li>
                ))}
              </ul>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 shadow-xs">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Unique to {productB.product.name} ({activeComparison.uniqueToB.length})
              </h3>
              <ul className="space-y-1 text-xs text-slate-700 max-h-56 overflow-y-auto">
                {activeComparison.uniqueToB.map((item) => (
                  <li key={item}>· {item}</li>
                ))}
              </ul>
            </div>
          </section>

          {/* Function, Allergen, Sensitivity & Differences */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-xs">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Function &amp; Allergen Comparison
              </h3>
              <div className="space-y-3 text-xs">
                <div>
                  <span className="font-semibold text-slate-500 block mb-1">Primary Functions</span>
                  <p className="text-slate-700 leading-relaxed">{activeComparison.functionComparison}</p>
                </div>
                <div>
                  <span className="font-semibold text-slate-500 block mb-1">Declared Allergens</span>
                  <p className="text-slate-700 leading-relaxed">{activeComparison.allergenComparison}</p>
                </div>
                <div>
                  <span className="font-semibold text-slate-500 block mb-1">Sensitivity Triggers</span>
                  <p className="text-slate-700 leading-relaxed">{activeComparison.sensitivityComparison}</p>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-xs">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Key Differences &amp; Missing Info
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-700 leading-relaxed">
                {activeComparison.importantDifferences.map((diff) => (
                  <li key={diff}>· {diff}</li>
                ))}
              </ul>

              {activeComparison.missingOrUncertainInfo.length > 0 && (
                <div className="pt-3 border-t border-slate-200 space-y-1.5">
                  <span className="text-xs font-semibold text-slate-500 block">
                    Missing / Uncertain Packaging Details
                  </span>
                  <ul className="space-y-1 text-xs text-slate-600">
                    {activeComparison.missingOrUncertainInfo.slice(0, 6).map((info) => (
                      <li key={info}>· {info}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
