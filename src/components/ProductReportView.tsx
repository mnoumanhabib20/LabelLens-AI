import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookmarkCheck,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  FileJson,
  GitCompareArrows,
  Heart,
  HelpCircle,
  Info,
  Package,
  Printer,
  Search,
  ShieldAlert,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import type { ConcernLevel, ProductReport } from '../types/labellens';
import { exportReportAsJson, exportReportAsPdf } from '../utils/exportReport';
import {
  extractProductBenefits,
  extractProductDrawbacks,
  normalizeIngredientName,
} from '../utils/labellensLogic';

interface ProductReportViewProps {
  report: ProductReport;
  isGuestPreview?: boolean;
  isProductFavorited?: boolean;
  isProductSaved?: boolean;
  savedIngredientKeys?: Set<string>;
  defaultLayout?: 'detailed' | 'compact';
  cloudSavingStatus?: 'idle' | 'saving' | 'saved' | 'error';
  onToggleFavoriteProduct?: (report: ProductReport) => void;
  onSaveProductToLibrary?: (report: ProductReport) => void;
  onToggleFavoriteIngredient?: (ingredient: {
    name: string;
    purpose: string;
    category: string;
    explanation: string;
    productId: string;
  }) => void;
  onUpdateNotes?: (reportId: string, notes: string) => Promise<void> | void;
  onReanalyzeCorrected?: (correctedText: string, productName: string, brand: string) => void;
  onExplainIngredient: (ingredientName: string, productContext: string) => void;
  onCompareProduct: (report: ProductReport) => void;
  onStartNewAnalysis: () => void;
}

function getConcernVisual(level: ConcernLevel) {
  switch (level) {
    case 'Low concern based on available information':
      return {
        icon: CheckCircle2,
        textColor: 'text-emerald-700',
        borderColor: 'border-emerald-200',
        bgColor: 'bg-emerald-50',
      };
    case 'Possible sensitivity consideration':
      return {
        icon: AlertTriangle,
        textColor: 'text-amber-800',
        borderColor: 'border-amber-200',
        bgColor: 'bg-amber-50',
      };
    case 'Requires additional context':
      return {
        icon: Info,
        textColor: 'text-sky-800',
        borderColor: 'border-sky-200',
        bgColor: 'bg-sky-50',
      };
    default:
      return {
        icon: HelpCircle,
        textColor: 'text-slate-600',
        borderColor: 'border-slate-200',
        bgColor: 'bg-slate-50',
      };
  }
}

export function ProductReportView({
  report,
  isGuestPreview = false,
  isProductFavorited = false,
  isProductSaved = false,
  savedIngredientKeys,
  defaultLayout = 'detailed',
  cloudSavingStatus = 'idle',
  onToggleFavoriteProduct,
  onSaveProductToLibrary,
  onToggleFavoriteIngredient,
  onUpdateNotes,
  onReanalyzeCorrected,
  onExplainIngredient,
  onCompareProduct,
  onStartNewAnalysis,
}: ProductReportViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [concernFilter, setConcernFilter] = useState<'all' | 'attention' | 'low'>('all');
  const [expandedIngredients, setExpandedIngredients] = useState<Record<string, boolean>>({});
  const [showRawExtraction, setShowRawExtraction] = useState(false);
  const [layoutMode, setLayoutMode] = useState<'detailed' | 'compact'>(defaultLayout);

  const [editingText, setEditingText] = useState(false);
  const [correctedText, setCorrectedText] = useState(report.extractedText);
  const [notesDraft, setNotesDraft] = useState(report.notes || '');
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesSavedBanner, setNotesSavedBanner] = useState(false);

  const productBenefits = useMemo(() => extractProductBenefits(report), [report]);
  const productDrawbacks = useMemo(() => extractProductDrawbacks(report), [report]);

  const filteredIngredients = useMemo(() => {
    return report.ingredients.filter((ing) => {
      const matchesQuery =
        !searchQuery.trim() ||
        ing.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ing.purpose.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ing.simple_explanation.toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchesQuery) return false;
      if (concernFilter === 'low') {
        return ing.concern_level === 'Low concern based on available information';
      }
      if (concernFilter === 'attention') {
        return ing.concern_level !== 'Low concern based on available information';
      }
      return true;
    });
  }, [report.ingredients, searchQuery, concernFilter]);

  function toggleExpand(name: string) {
    setExpandedIngredients((prev) => ({ ...prev, [name]: !prev[name] }));
  }

  async function handleSaveNotes() {
    if (!onUpdateNotes || report.isSample) return;
    setSavingNotes(true);
    try {
      await onUpdateNotes(report.id, notesDraft);
      setNotesSavedBanner(true);
      window.setTimeout(() => setNotesSavedBanner(false), 2000);
    } finally {
      setSavingNotes(false);
    }
  }

  const primaryImage = report.imageUrl || report.thumbnailUrl || report.imageUrls?.[0];

  return (
    <div className="space-y-6">
      {report.isSample && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-2 no-print">
          <div className="flex items-center gap-2.5 text-xs text-amber-900">
            <Info className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
            <span>
              <strong>Sample Demonstration Report</strong> — Pre-built preview showing report structure, benefits, and drawbacks.
            </span>
          </div>
          <button
            type="button"
            onClick={onStartNewAnalysis}
            className="text-xs font-semibold text-amber-900 underline underline-offset-4 hover:text-amber-700 whitespace-nowrap"
          >
            Scan a real label
          </button>
        </div>
      )}

      {/* Product Overview & Actions */}
      <section aria-labelledby="report-overview-heading" className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs">
        <div className="flex flex-col md:flex-row gap-6">
          <div className="w-full md:w-48 shrink-0 space-y-2">
            <div className="w-full h-44 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center">
              {primaryImage ? (
                <img
                  src={primaryImage}
                  alt={report.product.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-slate-400">
                  <Package className="w-8 h-8" aria-hidden="true" />
                  <span className="text-xs">Text Analysis</span>
                </div>
              )}
            </div>
            {report.imageUrls && report.imageUrls.length > 1 && (
              <div className="grid grid-cols-4 gap-1.5">
                {report.imageUrls.slice(0, 4).map((url, idx) => (
                  <img
                    key={url}
                    src={url}
                    alt={`${report.product.name} angle ${idx + 1}`}
                    className="w-full h-10 rounded object-cover border border-slate-200"
                  />
                ))}
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span>{report.product.brand}</span>
                  <span>·</span>
                  <span>{report.product.category}</span>
                  <span>·</span>
                  <span>{report.ingredients.length} ingredients</span>
                  <span>·</span>
                  <span>Confidence: {report.product.confidence}</span>
                  {!report.isSample && cloudSavingStatus === 'saving' && (
                    <span className="text-emerald-700 font-medium">· Syncing to cloud...</span>
                  )}
                  {!report.isSample && cloudSavingStatus === 'saved' && (
                    <span className="text-emerald-700 font-medium">· Saved to cloud</span>
                  )}
                </div>
                <h1
                  id="report-overview-heading"
                  className="mt-1 font-display text-2xl font-bold text-slate-900 tracking-tight"
                >
                  {report.product.name}
                </h1>
                <p className="mt-1 text-sm font-medium text-emerald-700">
                  {report.product.product_type}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 no-print">
                {!report.isSample && !isGuestPreview && onToggleFavoriteProduct && (
                  <button
                    type="button"
                    onClick={() => onToggleFavoriteProduct(report)}
                    aria-pressed={isProductFavorited}
                    className={`h-9 px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                      isProductFavorited
                        ? 'bg-rose-50 border-rose-200 text-rose-700'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${isProductFavorited ? 'fill-rose-600 text-rose-600' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{isProductFavorited ? 'Favorited' : 'Favorite'}</span>
                  </button>
                )}

                {!report.isSample && !isGuestPreview && onSaveProductToLibrary && (
                  <button
                    type="button"
                    onClick={() => onSaveProductToLibrary(report)}
                    className="h-9 px-3 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <BookmarkCheck className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    <span>{isProductSaved ? 'Saved in Library' : 'Save to My Products'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onCompareProduct(report)}
                  className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <GitCompareArrows className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Compare</span>
                </button>
                <button
                  type="button"
                  onClick={onStartNewAnalysis}
                  className="h-9 px-3.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium transition-colors whitespace-nowrap"
                >
                  New Scan
                </button>
              </div>
            </div>

            <p className="text-sm text-slate-700 leading-relaxed">{report.product.purpose}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200 text-xs">
              <div>
                <span className="text-slate-400 block">Likely Target Use</span>
                <span className="mt-0.5 block text-slate-800">{report.product.target_use}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Intended Consumer Category</span>
                <span className="mt-0.5 block text-slate-800">{report.product.intended_consumer}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200 no-print">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => exportReportAsPdf(report)}
                  className="h-8 px-3 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700 flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  <span>Export PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="h-8 px-3 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700 flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportReportAsJson(report)}
                  className="h-8 px-3 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700 flex items-center gap-1.5"
                >
                  <FileJson className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                  <span>JSON</span>
                </button>
              </div>

              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200 text-xs">
                <button
                  type="button"
                  onClick={() => setLayoutMode('detailed')}
                  className={`px-2.5 py-1 rounded-md font-medium ${
                    layoutMode === 'detailed' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Detailed
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutMode('compact')}
                  className={`px-2.5 py-1 rounded-md font-medium ${
                    layoutMode === 'compact' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Compact
                </button>
              </div>
            </div>

            {report.extractedText && (
              <div className="pt-1 space-y-2">
                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setShowRawExtraction((v) => !v)}
                    className="text-xs font-medium text-slate-500 hover:text-slate-800 inline-flex items-center gap-1.5"
                  >
                    <span>Inspect extracted ingredient text</span>
                    {showRawExtraction ? (
                      <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                  {!report.isSample && onReanalyzeCorrected && (
                    <button
                      type="button"
                      onClick={() => {
                        setCorrectedText(report.extractedText);
                        setEditingText((v) => !v);
                        setShowRawExtraction(true);
                      }}
                      className="text-xs font-medium text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1 no-print"
                    >
                      <Edit3 className="w-3 h-3" aria-hidden="true" />
                      <span>Edit &amp; Re-analyze Text</span>
                    </button>
                  )}
                </div>

                {showRawExtraction && !editingText && (
                  <p className="p-3 rounded-lg bg-slate-50 border border-slate-200 font-mono text-xs text-slate-700 leading-relaxed">
                    {report.extractedText}
                  </p>
                )}

                {editingText && onReanalyzeCorrected && (
                  <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3 no-print">
                    <label className="block text-xs font-medium text-slate-700">
                      Correct extracted ingredient text and re-run instant AI analysis:
                    </label>
                    <textarea
                      rows={3}
                      value={correctedText}
                      onChange={(e) => setCorrectedText(e.target.value)}
                      className="w-full p-2.5 rounded-lg bg-white border border-slate-300 font-mono text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingText(false)}
                        className="h-8 px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-600 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingText(false);
                          onReanalyzeCorrected(
                            correctedText,
                            report.product.name,
                            report.product.brand
                          );
                        }}
                        className="h-8 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                      >
                        Re-analyze Corrected List
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Product Benefits & Drawbacks (Prominent Balanced Assessment) */}
      <section aria-labelledby="benefits-drawbacks-heading" className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
        <div>
          <h2 id="benefits-drawbacks-heading" className="font-display text-lg font-semibold text-slate-900">
            Product Benefits &amp; Drawbacks
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Balanced strengths and practical limitations grounded in the visible label ingredients and declarations.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-4 space-y-3">
            <h3 className="text-sm font-semibold text-emerald-900 flex items-center gap-2">
              <ThumbsUp className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              <span>Product Benefits</span>
            </h3>
            {productBenefits.length > 0 ? (
              <ul className="space-y-2 text-xs text-slate-800 leading-relaxed">
                {productBenefits.map((benefit) => (
                  <li key={benefit} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-600">
                No specific functional benefits could be verified beyond general product category use.
              </p>
            )}
          </div>

          <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-4 space-y-3">
            <h3 className="text-sm font-semibold text-amber-950 flex items-center gap-2">
              <ThumbsDown className="w-4 h-4 text-amber-700" aria-hidden="true" />
              <span>Product Drawbacks &amp; Trade-offs</span>
            </h3>
            {productDrawbacks.length > 0 ? (
              <ul className="space-y-2 text-xs text-slate-800 leading-relaxed">
                {productDrawbacks.map((drawback) => (
                  <li key={drawback} className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{drawback}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-600">
                No major drawbacks flagged in the visible text; confirm concentration details on packaging.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Allergen & Sensitivity Summary */}
      <section aria-labelledby="allergen-heading" className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="w-4 h-4 text-amber-600" aria-hidden="true" />
            <h2 id="allergen-heading" className="font-display text-lg font-semibold text-slate-900">
              Allergen &amp; Sensitivity Information
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            Absence of detected triggers does not guarantee allergen-free status
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 space-y-2">
            <h3 className="text-xs font-semibold text-amber-800">Explicitly Declared on Packaging</h3>
            {report.allergens.explicitly_declared.length > 0 ? (
              <ul className="space-y-1.5 text-xs text-slate-800">
                {report.allergens.explicitly_declared.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">
                No allergens were explicitly listed in a separate &ldquo;Contains&rdquo; statement in the visible text.
              </p>
            )}
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 space-y-2">
            <h3 className="text-xs font-semibold text-sky-800">Potential Sensitivity Triggers</h3>
            {report.allergens.potential_sensitivity_triggers.length > 0 ? (
              <ul className="space-y-1.5 text-xs text-slate-800">
                {report.allergens.potential_sensitivity_triggers.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Info className="w-3.5 h-3.5 text-sky-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">
                No common aromatic fragrance or sensitizing botanical markers identified in visible ingredients.
              </p>
            )}
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 space-y-2">
            <h3 className="text-xs font-semibold text-slate-700">Requiring Verification / Uncertain</h3>
            {report.allergens.uncertain_information.length > 0 ? (
              <ul className="space-y-1.5 text-xs text-slate-700">
                {report.allergens.uncertain_information.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <HelpCircle className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">
                Verify shared-equipment warnings and manufacturing notes directly on the physical packaging.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Ingredient-by-Ingredient Breakdown */}
      <section aria-labelledby="ingredients-heading" className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 id="ingredients-heading" className="font-display text-lg font-semibold text-slate-900">
              Ingredient Breakdown
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Showing {filteredIngredients.length} of {report.ingredients.length} identified ingredients · Click any row for full context
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter ingredients..."
                aria-label="Filter analyzed ingredients"
                className="h-8 pl-8 pr-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:bg-white w-44"
              />
            </div>

            <div className="inline-flex rounded-lg bg-slate-100 border border-slate-200 p-0.5 text-xs">
              {(['all', 'attention', 'low'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setConcernFilter(tab)}
                  className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap ${
                    concernFilter === tab
                      ? 'bg-white text-slate-900 font-medium shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab === 'all' ? 'All' : tab === 'attention' ? 'Needs Attention' : 'Low Concern'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
          {filteredIngredients.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No ingredients match the current filter.
            </div>
          ) : (
            filteredIngredients.map((ing, idx) => {
              const visual = getConcernVisual(ing.concern_level);
              const ConcernIcon = visual.icon;
              const isExpanded = Boolean(expandedIngredients[ing.name]);
              const isSaved = savedIngredientKeys?.has(normalizeIngredientName(ing.name));

              return (
                <div key={`${ing.name}-${idx}`} className="bg-white">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleExpand(ing.name)}
                      aria-expanded={isExpanded}
                      className="flex-1 text-left px-4 py-3.5 hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-mono text-[11px] tabular-nums text-slate-400">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="font-display text-sm font-semibold text-slate-900">
                            {ing.name}
                          </span>
                          <span className="text-xs text-slate-500">
                            {ing.purpose} · {ing.category}
                          </span>
                        </div>
                        {layoutMode === 'detailed' && (
                          <p className="text-xs text-slate-600 pl-6 leading-relaxed">
                            {ing.simple_explanation}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-3 pl-6 sm:pl-0 shrink-0">
                        <span className={`inline-flex items-center gap-1.5 text-xs ${visual.textColor}`}>
                          <ConcernIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span className="hidden md:inline">{ing.concern_level}</span>
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-slate-400" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400" aria-hidden="true" />
                        )}
                      </div>
                    </button>

                    {!isGuestPreview && onToggleFavoriteIngredient && (
                      <button
                        type="button"
                        onClick={() =>
                          onToggleFavoriteIngredient({
                            name: ing.name,
                            purpose: ing.purpose,
                            category: ing.category,
                            explanation: ing.simple_explanation,
                            productId: report.id,
                          })
                        }
                        title={isSaved ? 'Remove from My Ingredients' : 'Save ingredient'}
                        aria-label={isSaved ? `Remove ${ing.name}` : `Save ${ing.name}`}
                        className="mt-3.5 mr-3 p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-rose-600 shrink-0 no-print"
                      >
                        <Heart
                          className={`w-3.5 h-3.5 ${isSaved ? 'fill-rose-600 text-rose-600' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                    )}
                  </div>

                  {isExpanded && (
                    <div className="px-4 pb-5 pt-2 pl-10 bg-slate-50/70 border-t border-slate-200 space-y-4">
                      {layoutMode === 'compact' && (
                        <p className="text-xs text-slate-700 leading-relaxed">
                          {ing.simple_explanation}
                        </p>
                      )}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        <div>
                          <span className="font-semibold text-slate-500 block mb-1">
                            Why Manufacturers Use It
                          </span>
                          <p className="text-slate-800 leading-relaxed">{ing.why_manufacturers_use_it}</p>
                        </div>

                        <div className={`rounded-lg p-3 border ${visual.bgColor} ${visual.borderColor}`}>
                          <span className={`font-semibold block mb-1 ${visual.textColor}`}>
                            {ing.concern_level} (Confidence: {ing.confidence})
                          </span>
                          <p className="text-slate-800 leading-relaxed">
                            {ing.concerns.length > 0
                              ? ing.concerns.join(' ')
                              : 'No specific hazard flagged from visible label data alone.'}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        <div>
                          <span className="font-semibold text-slate-500 block mb-1">
                            Potential Benefits
                          </span>
                          <ul className="space-y-1 text-slate-700">
                            {ing.potential_benefits.length > 0 ? (
                              ing.potential_benefits.map((b) => <li key={b}>· {b}</li>)
                            ) : (
                              <li>· Supports primary product structure or stability.</li>
                            )}
                          </ul>
                        </div>

                        <div>
                          <span className="font-semibold text-slate-500 block mb-1">
                            Usage Considerations
                          </span>
                          <ul className="space-y-1 text-slate-700">
                            {ing.usage_considerations.length > 0 ? (
                              ing.usage_considerations.map((u) => <li key={u}>· {u}</li>)
                            ) : (
                              <li>· Follow standard package usage directions.</li>
                            )}
                          </ul>
                        </div>
                      </div>

                      <div className="pt-1 no-print">
                        <button
                          type="button"
                          onClick={() => onExplainIngredient(ing.name, report.product.name)}
                          className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1.5"
                        >
                          <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Look up full plain-English profile for {ing.name}</span>
                          <ArrowRight className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Marketing Claims & Technical Terms */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section aria-labelledby="claims-heading" className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
          <h2 id="claims-heading" className="font-display text-lg font-semibold text-slate-900">
            Marketing Claims vs. Ingredient Evidence
          </h2>
          {report.marketing_claims.length > 0 ? (
            <div className="space-y-3">
              {report.marketing_claims.map((claim, idx) => (
                <div
                  key={`${claim.claim}-${idx}`}
                  className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">&ldquo;{claim.claim}&rdquo;</span>
                    <span className="text-[11px] font-medium text-emerald-700">
                      {claim.evidence_status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{claim.ai_interpretation}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              No explicit marketing claims were included or detected in the supplied text.
            </p>
          )}
        </section>

        <section aria-labelledby="terms-heading" className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
          <h2 id="terms-heading" className="font-display text-lg font-semibold text-slate-900">
            Technical Terms in Plain English
          </h2>
          {report.technical_terms.length > 0 ? (
            <dl className="space-y-3">
              {report.technical_terms.map((item) => (
                <div
                  key={item.term}
                  className="p-3.5 rounded-lg bg-slate-50 border border-slate-200"
                >
                  <dt className="text-xs font-semibold text-emerald-700">{item.term}</dt>
                  <dd className="mt-1 text-xs text-slate-700 leading-relaxed">{item.plain_english}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-xs text-slate-500">
              Click any ingredient above or open Ingredient Search for plain-English chemical translations.
            </p>
          )}
        </section>
      </div>

      {/* Summary & Missing Info + Notes */}
      <section aria-labelledby="summary-heading" className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-5">
        <div className="space-y-2">
          <h2 id="summary-heading" className="font-display text-lg font-semibold text-slate-900">
            Overall Report Summary
          </h2>
          <p className="text-sm text-slate-700 leading-relaxed">{report.overall_summary}</p>
        </div>

        <div className="pt-4 border-t border-slate-200 space-y-2">
          <h3 className="text-xs font-semibold text-slate-500">Missing or Unverified Packaging Info</h3>
          <ul className="space-y-1.5 text-xs text-slate-600">
            {report.product_insights.missing_information.map((item) => (
              <li key={item}>· {item}</li>
            ))}
          </ul>
        </div>

        {!report.isSample && !isGuestPreview && onUpdateNotes && (
          <div className="pt-4 border-t border-slate-200 space-y-2 no-print">
            <div className="flex items-center justify-between">
              <label htmlFor="report-personal-notes" className="text-xs font-semibold text-slate-700">
                Personal Notes (Saved to Cloud)
              </label>
              {notesSavedBanner && (
                <span className="inline-flex items-center gap-1 text-xs text-emerald-700 font-medium">
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  Notes saved
                </span>
              )}
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <textarea
                id="report-personal-notes"
                rows={2}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                placeholder="Add personal reminders (e.g., 'Worked well for dry skin', 'Avoid repurchase due to essential oils')..."
                className="flex-1 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:bg-white"
              />
              <button
                type="button"
                disabled={savingNotes}
                onClick={() => void handleSaveNotes()}
                className="h-9 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold shrink-0 self-start"
              >
                {savingNotes ? 'Saving...' : 'Save Notes'}
              </button>
            </div>
          </div>
        )}

        <p className="pt-4 border-t border-slate-200 text-xs text-slate-500">
          Informational transparency only — this summary does not constitute medical advice or safety certification. Always inspect physical packaging before use.
        </p>
      </section>
    </div>
  );
}
