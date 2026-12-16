import { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Edit3, RotateCcw, Sparkles } from 'lucide-react';
import { PRODUCT_CATEGORIES, SAMPLE_REPORTS } from '../data/samples';
import type {
  ExtractionResult,
  ProductCategory,
  ProductReport,
  SavedProduct,
  UserPreferences,
} from '../types/labellens';
import {
  analyzeProductLabel,
  extractLabelFromImages,
  isStaticHostApiError,
  quickAnalyzeLabel,
} from '../utils/api';
import {
  API_CONFIG_CHANGED_EVENT,
  hasSavedCustomCredentials,
  isStaticHostWithoutBackend,
} from '../utils/customApiConfig';
import type { ProcessedImage } from '../utils/image';
import { parseManualIngredientList } from '../utils/labellensLogic';
import { AnalysisProgress } from './AnalysisProgress';
import { ProductReportView } from './ProductReportView';
import { QuickApiConnectCard } from './QuickApiConnectCard';
import { UploadZone, type InputMode } from './UploadZone';

interface AnalyzeViewProps {
  mode: InputMode;
  onModeChange: (mode: InputMode) => void;
  selectedImages: ProcessedImage[];
  onImagesChanged: (images: ProcessedImage[]) => void;
  manualIngredients: string;
  onManualIngredientsChange: (value: string) => void;
  manualProductName: string;
  onManualProductNameChange: (value: string) => void;
  manualBrand: string;
  onManualBrandChange: (value: string) => void;
  manualCategory: ProductCategory;
  onManualCategoryChange: (value: ProductCategory) => void;
  savedProducts: SavedProduct[];
  linkedProductId: string;
  onLinkedProductChange: (id: string) => void;
  preferences: UserPreferences;
  isGuestPreview: boolean;
  isProductFavorited: (reportId: string) => boolean;
  isProductSaved: (report: ProductReport) => boolean;
  savedIngredientKeys: Set<string>;
  cloudSavingStatus: 'idle' | 'saving' | 'saved' | 'error';
  onToggleFavoriteProduct: (report: ProductReport) => void;
  onSaveProductToLibrary: (report: ProductReport) => void;
  onToggleFavoriteIngredient: (ingredient: {
    name: string;
    purpose: string;
    category: string;
    explanation: string;
    productId: string;
  }) => void;
  onUpdateNotes: (reportId: string, notes: string) => Promise<void>;
  activeReport: ProductReport | null;
  onReportGenerated: (
    report: ProductReport,
    sourceImages: ProcessedImage[],
    linkedProductId?: string
  ) => void;
  onClearReport: () => void;
  onExplainIngredient: (ingredientName: string, productContext: string) => void;
  onCompareProduct: (report: ProductReport) => void;
  onOpenProfileApi?: () => void;
  pendingExtractionTrigger: number;
}

export function AnalyzeView({
  mode,
  onModeChange,
  selectedImages,
  onImagesChanged,
  manualIngredients,
  onManualIngredientsChange,
  manualProductName,
  onManualProductNameChange,
  manualBrand,
  onManualBrandChange,
  manualCategory,
  onManualCategoryChange,
  savedProducts,
  linkedProductId,
  onLinkedProductChange,
  preferences,
  isGuestPreview,
  isProductFavorited,
  isProductSaved,
  savedIngredientKeys,
  cloudSavingStatus,
  onToggleFavoriteProduct,
  onSaveProductToLibrary,
  onToggleFavoriteIngredient,
  onUpdateNotes,
  activeReport,
  onReportGenerated,
  onClearReport,
  onExplainIngredient,
  onCompareProduct,
  onOpenProfileApi,
  pendingExtractionTrigger,
}: AnalyzeViewProps) {
  const [phase, setPhase] = useState<'input' | 'extracting' | 'review' | 'analyzing' | 'error'>(
    'input'
  );
  const [reviewBeforeReport, setReviewBeforeReport] = useState(false);
  const [extraction, setExtraction] = useState<ExtractionResult | null>(null);
  const [editableName, setEditableName] = useState('');
  const [editableBrand, setEditableBrand] = useState('');
  const [editableCategory, setEditableCategory] = useState<string>('Skincare & Cosmetics');
  const [editableIngredientsText, setEditableIngredientsText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isApiConfigError, setIsApiConfigError] = useState(false);
  const [showInlineConnect, setShowInlineConnect] = useState(false);
  const [needsApiSetup, setNeedsApiSetup] = useState(
    () => isStaticHostWithoutBackend() && !hasSavedCustomCredentials()
  );
  const lastTriggerRef = useRef(0);

  useEffect(() => {
    const syncConfig = () => {
      setNeedsApiSetup(isStaticHostWithoutBackend() && !hasSavedCustomCredentials());
    };
    window.addEventListener(API_CONFIG_CHANGED_EVENT, syncConfig);
    return () => window.removeEventListener(API_CONFIG_CHANGED_EVENT, syncConfig);
  }, []);

  useEffect(() => {
    if (pendingExtractionTrigger > lastTriggerRef.current) {
      lastTriggerRef.current = pendingExtractionTrigger;
      void handleStartExtractionOrManual();
    }
  }, [pendingExtractionTrigger]);

  async function handleStartExtractionOrManual() {
    setErrorMessage(null);
    setIsApiConfigError(false);
    onClearReport();

    const imagePayloads = selectedImages.map((img) => ({
      base64: img.base64,
      mimeType: img.mimeType,
      label: img.label,
    }));

    if (mode === 'image') {
      if (imagePayloads.length === 0) return;

      // Default Instant 1-Pass Scan (single AI round-trip -> immediate report)
      if (!reviewBeforeReport) {
        setPhase('analyzing');
        try {
          const report = await quickAnalyzeLabel({
            images: imagePayloads,
            analysisPreferences: {
              explanationDepth: preferences.explanationDepth || 'simple',
              beginnerTerminology: preferences.beginnerTerminology !== false,
            },
          });

          const primaryThumb = selectedImages[0]?.thumbnailDataUrl;
          onReportGenerated(
            {
              ...report,
              imageUrl: primaryThumb,
              thumbnailUrl: primaryThumb,
              linkedProductId: linkedProductId || undefined,
            },
            selectedImages,
            linkedProductId || undefined
          );
          setPhase('input');
        } catch (err) {
          setIsApiConfigError(isStaticHostApiError(err));
          setErrorMessage(
            err instanceof Error
              ? err.message
              : 'Unable to analyze this label image. You can retry or paste the ingredients manually.'
          );
          setPhase('error');
        }
        return;
      }

      // Optional 2-step flow: extract & let user inspect before generating report
      setPhase('extracting');
      try {
        const result = await extractLabelFromImages(imagePayloads);
        setExtraction(result);
        setEditableName(result.productName);
        setEditableBrand(result.brand);
        setEditableCategory(result.category);
        setEditableIngredientsText(
          result.extractedIngredients.join(', ') || result.rawExtractedText
        );
        setPhase('review');
      } catch (err) {
        setIsApiConfigError(isStaticHostApiError(err));
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Unable to read this label image. You can retry or paste the ingredients manually.'
        );
        setPhase('error');
      }
    } else {
      const parsed = parseManualIngredientList(manualIngredients);
      if (parsed.length === 0) {
        setErrorMessage('Please enter at least one ingredient to analyze.');
        setPhase('error');
        return;
      }

      setPhase('analyzing');
      try {
        const report = await analyzeProductLabel({
          productName: manualProductName.trim() || 'Custom Ingredient List',
          brand: manualBrand.trim() || 'User Provided',
          category: manualCategory,
          extractedIngredients: parsed,
          rawText: manualIngredients,
          analysisPreferences: {
            explanationDepth: preferences.explanationDepth || 'simple',
            beginnerTerminology: preferences.beginnerTerminology !== false,
          },
        });
        onReportGenerated(
          {
            ...report,
            linkedProductId: linkedProductId || undefined,
          },
          [],
          linkedProductId || undefined
        );
        setPhase('input');
      } catch (err) {
        setIsApiConfigError(isStaticHostApiError(err));
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Unable to complete the ingredient report right now.'
        );
        setPhase('error');
      }
    }
  }

  async function handleConfirmAndAnalyze() {
    if (!extraction) return;
    const parsed = parseManualIngredientList(editableIngredientsText);
    if (parsed.length === 0) {
      setErrorMessage('At least one ingredient is required before generating the report.');
      return;
    }

    const originalText = extraction.extractedIngredients.join(', ') || extraction.rawExtractedText;
    const userCorrected = originalText.trim() !== editableIngredientsText.trim();

    setErrorMessage(null);
    setPhase('analyzing');
    try {
      const report = await analyzeProductLabel({
        productName: editableName.trim() || extraction.productName,
        brand: editableBrand.trim() || extraction.brand,
        category: editableCategory || extraction.category,
        productType: extraction.productType,
        visibleClaims: extraction.visibleClaims,
        explicitlyDeclaredAllergens: extraction.explicitlyDeclaredAllergens,
        extractedIngredients: parsed,
        rawText: editableIngredientsText,
        uncertainSegments: extraction.uncertainSegments,
        analysisPreferences: {
          explanationDepth: preferences.explanationDepth || 'simple',
          beginnerTerminology: preferences.beginnerTerminology !== false,
        },
      });
      const primaryThumb = selectedImages[0]?.thumbnailDataUrl;
      onReportGenerated(
        {
          ...report,
          imageUrl: primaryThumb,
          thumbnailUrl: primaryThumb,
          originalExtractedText: originalText,
          userCorrected,
          linkedProductId: linkedProductId || undefined,
        },
        selectedImages,
        linkedProductId || undefined
      );
      setPhase('input');
    } catch (err) {
      setIsApiConfigError(isStaticHostApiError(err));
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to complete the product report.'
      );
      setPhase('error');
    }
  }

  async function handleReanalyzeCorrected(
    correctedText: string,
    productName: string,
    brand: string
  ) {
    const parsed = parseManualIngredientList(correctedText);
    if (parsed.length === 0) return;
    setPhase('analyzing');
    onClearReport();
    try {
      const report = await analyzeProductLabel({
        productName,
        brand,
        category: activeReport?.product.category || manualCategory,
        extractedIngredients: parsed,
        rawText: correctedText,
        analysisPreferences: {
          explanationDepth: preferences.explanationDepth || 'simple',
          beginnerTerminology: preferences.beginnerTerminology !== false,
        },
      });
      onReportGenerated(
        {
          ...report,
          originalExtractedText: activeReport?.originalExtractedText || activeReport?.extractedText,
          userCorrected: true,
          imageUrl: activeReport?.imageUrl,
          imageUrls: activeReport?.imageUrls,
          thumbnailUrl: activeReport?.thumbnailUrl,
          linkedProductId: activeReport?.linkedProductId,
        },
        [],
        activeReport?.linkedProductId
      );
      setPhase('input');
    } catch (err) {
      setIsApiConfigError(isStaticHostApiError(err));
      setErrorMessage(err instanceof Error ? err.message : 'Re-analysis failed.');
      setPhase('error');
    }
  }

  function handleResetToUpload() {
    onClearReport();
    setExtraction(null);
    setErrorMessage(null);
    setPhase('input');
  }

  if (activeReport && phase === 'input') {
    return (
      <ProductReportView
        report={activeReport}
        isGuestPreview={isGuestPreview}
        isProductFavorited={isProductFavorited(activeReport.id)}
        isProductSaved={isProductSaved(activeReport)}
        savedIngredientKeys={savedIngredientKeys}
        defaultLayout={preferences.reportLayout || 'detailed'}
        cloudSavingStatus={cloudSavingStatus}
        onToggleFavoriteProduct={onToggleFavoriteProduct}
        onSaveProductToLibrary={onSaveProductToLibrary}
        onToggleFavoriteIngredient={onToggleFavoriteIngredient}
        onUpdateNotes={onUpdateNotes}
        onReanalyzeCorrected={(txt, name, brand) => void handleReanalyzeCorrected(txt, name, brand)}
        onExplainIngredient={onExplainIngredient}
        onCompareProduct={onCompareProduct}
        onStartNewAnalysis={handleResetToUpload}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Analyze Product Label
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Upload packaging photos or paste ingredients for an instant report with benefits, drawbacks, allergens, and plain-English explanations.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onReportGenerated(SAMPLE_REPORTS[0], [])}
          className="h-9 px-3.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 inline-flex items-center gap-2 transition-colors whitespace-nowrap"
        >
          <Sparkles className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
          <span>Load Sample Report</span>
        </button>
      </div>

      {phase === 'extracting' && (
        <AnalysisProgress
          title="Reading packaging photographs"
          subtitle="Combining visible angles to extract product identity, allergens, and ingredient order."
          initialStage={0}
        />
      )}

      {phase === 'analyzing' && (
        <AnalysisProgress
          title="Generating instant intelligence report"
          subtitle="Analyzing ingredients, product benefits, drawbacks, and allergen notices in one pass."
          initialStage={1}
        />
      )}

      {phase === 'review' && extraction && (
        <section
          aria-labelledby="review-heading"
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-6 shadow-xs"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Label Extraction Complete · Confidence: {extraction.extractionConfidence}</span>
              </div>
              <h2 id="review-heading" className="mt-1 font-display text-lg font-semibold text-slate-900">
                Verify Extracted Details Before Analysis
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {extraction.imageQualityNote}
              </p>
            </div>

            <button
              type="button"
              onClick={handleResetToUpload}
              className="text-xs font-medium text-slate-500 hover:text-slate-900 flex items-center gap-1.5 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Re-upload photo</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="review-name" className="block text-xs font-medium text-slate-600 mb-1.5">
                Product Name
              </label>
              <input
                id="review-name"
                type="text"
                value={editableName}
                onChange={(e) => setEditableName(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-emerald-600 focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="review-brand" className="block text-xs font-medium text-slate-600 mb-1.5">
                Brand
              </label>
              <input
                id="review-brand"
                type="text"
                value={editableBrand}
                onChange={(e) => setEditableBrand(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-emerald-600 focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="review-category" className="block text-xs font-medium text-slate-600 mb-1.5">
                Category
              </label>
              <select
                id="review-category"
                value={editableCategory}
                onChange={(e) => setEditableCategory(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-emerald-600 focus:bg-white"
              >
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat.name} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="review-ingredients" className="text-xs font-medium text-slate-600 flex items-center gap-1.5">
                <Edit3 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                <span>Extracted Ingredients (Editable)</span>
              </label>
              <span className="font-mono text-[11px] text-slate-500">
                {parseManualIngredientList(editableIngredientsText).length} items detected
              </span>
            </div>
            <textarea
              id="review-ingredients"
              rows={5}
              value={editableIngredientsText}
              onChange={(e) => setEditableIngredientsText(e.target.value)}
              className="w-full p-3 rounded-lg bg-slate-50 border border-slate-200 font-mono text-xs text-slate-800 leading-relaxed focus:outline-none focus:border-emerald-600 focus:bg-white"
            />
          </div>

          {errorMessage && (
            <p role="alert" className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {errorMessage}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={handleResetToUpload}
              className="h-10 px-4 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleConfirmAndAnalyze()}
              className="h-10 px-5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
            >
              Confirm &amp; Generate Report
            </button>
          </div>
        </section>
      )}

      {phase === 'error' && (
        <div
          role="alert"
          className="bg-amber-50 border border-amber-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                {isApiConfigError ? 'Connect Your AI API Key to Analyze' : 'Analysis Could Not Be Completed'}
              </h2>
              <p className="text-xs text-slate-700 leading-relaxed">{errorMessage}</p>
            </div>
          </div>

          {isApiConfigError ? (
            <div className="space-y-3">
              <QuickApiConnectCard
                actionLabel="Save Key & Analyze Now"
                onConnected={() => {
                  setNeedsApiSetup(false);
                  void handleStartExtractionOrManual();
                }}
                onOpenProfile={onOpenProfileApi}
              />
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setPhase('input');
                    onReportGenerated(SAMPLE_REPORTS[0], []);
                  }}
                  className="text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                >
                  Explore Sample Report Instead
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3 pl-8">
              <button
                type="button"
                onClick={() => void handleStartExtractionOrManual()}
                className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Retry Analysis</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onModeChange('manual');
                  setPhase('input');
                }}
                className="h-9 px-4 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700"
              >
                Switch to Manual Entry
              </button>
              <button
                type="button"
                onClick={() => {
                  setPhase('input');
                  onReportGenerated(SAMPLE_REPORTS[0], []);
                }}
                className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 px-2"
              >
                Explore Sample Report Instead
              </button>
            </div>
          )}
        </div>
      )}

      {phase === 'input' && needsApiSetup && (
        <div className="space-y-3">
          {!showInlineConnect ? (
            <div className="bg-slate-100/80 border border-slate-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
              <span>
                Static GitHub Pages hosting requires a Hosted Backend URL or your own AI API key.
              </span>
              <button
                type="button"
                onClick={() => setShowInlineConnect(true)}
                className="font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap"
              >
                Connect AI Key
              </button>
            </div>
          ) : (
            <QuickApiConnectCard
              actionLabel="Save Key for Instant Scanning"
              onConnected={() => {
                setNeedsApiSetup(false);
                setShowInlineConnect(false);
              }}
              onOpenProfile={onOpenProfileApi}
            />
          )}
        </div>
      )}

      {(phase === 'input' || phase === 'error') && (
        <UploadZone
          mode={mode}
          onModeChange={onModeChange}
          selectedImages={selectedImages}
          onImagesChanged={onImagesChanged}
          manualIngredients={manualIngredients}
          onManualIngredientsChange={onManualIngredientsChange}
          manualProductName={manualProductName}
          onManualProductNameChange={onManualProductNameChange}
          manualBrand={manualBrand}
          onManualBrandChange={onManualBrandChange}
          manualCategory={manualCategory}
          onManualCategoryChange={onManualCategoryChange}
          savedProducts={savedProducts}
          linkedProductId={linkedProductId}
          onLinkedProductChange={onLinkedProductChange}
          reviewBeforeReport={reviewBeforeReport}
          onReviewBeforeReportChange={setReviewBeforeReport}
          onStartAnalyze={() => void handleStartExtractionOrManual()}
        />
      )}
    </div>
  );
}
