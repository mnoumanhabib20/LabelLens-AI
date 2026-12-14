import { type ChangeEvent, type DragEvent, useRef, useState } from 'react';
import {
  Camera,
  FileText,
  ImagePlus,
  Package,
  RotateCw,
  Upload,
  X,
} from 'lucide-react';
import { PRODUCT_CATEGORIES } from '../data/samples';
import type { ProductCategory, SavedProduct } from '../types/labellens';
import {
  processImageFile,
  rotateProcessedImage90,
  type ProcessedImage,
} from '../utils/image';

export type InputMode = 'image' | 'manual';

interface UploadZoneProps {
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
  savedProducts?: SavedProduct[];
  linkedProductId?: string;
  onLinkedProductChange?: (productId: string) => void;
  reviewBeforeReport?: boolean;
  onReviewBeforeReportChange?: (review: boolean) => void;
  onStartAnalyze: () => void;
  isBusy?: boolean;
  compact?: boolean;
}

const MAX_IMAGES = 4;
const ANGLE_SUGGESTIONS = [
  'Front packaging',
  'Ingredients list',
  'Nutrition / Facts panel',
  'Warnings / Usage instructions',
];

export function UploadZone({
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
  savedProducts = [],
  linkedProductId = '',
  onLinkedProductChange,
  reviewBeforeReport = false,
  onReviewBeforeReportChange,
  onStartAnalyze,
  isBusy = false,
  compact = false,
}: UploadZoneProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  async function handleFiles(fileList: FileList | File[]) {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    const remaining = MAX_IMAGES - selectedImages.length;
    if (remaining <= 0) {
      setError(`Up to ${MAX_IMAGES} packaging photographs can be attached per analysis.`);
      return;
    }

    setError(null);
    setProcessing(true);
    try {
      const nextBatch: ProcessedImage[] = [];
      for (const file of incoming.slice(0, remaining)) {
        const defaultLabel =
          ANGLE_SUGGESTIONS[selectedImages.length + nextBatch.length] || 'Product label angle';
        const processed = await processImageFile(file, defaultLabel);
        nextBatch.push(processed);
      }
      onImagesChanged([...selectedImages, ...nextBatch]);
      onModeChange('image');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process selected image(s).');
    } finally {
      setProcessing(false);
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files) {
      void handleFiles(e.target.files);
    }
    e.target.value = '';
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files) {
      void handleFiles(e.dataTransfer.files);
    }
  }

  async function handleRotate(id: string) {
    const target = selectedImages.find((img) => img.id === id);
    if (!target) return;
    const rotated = await rotateProcessedImage90(target);
    onImagesChanged(selectedImages.map((img) => (img.id === id ? rotated : img)));
  }

  function handleRemove(id: string) {
    onImagesChanged(selectedImages.filter((img) => img.id !== id));
  }

  function handleUpdateLabel(id: string, label: string) {
    onImagesChanged(
      selectedImages.map((img) => (img.id === id ? { ...img, label } : img))
    );
  }

  function fillExampleManual() {
    onModeChange('manual');
    onManualProductNameChange('Botanical Multi-Surface Spray');
    onManualBrandChange('Botanical Co.');
    onManualCategoryChange('Household Cleaning');
    onManualIngredientsChange(
      'Aqua, Caprylyl/Capryl Glucosides, Citrus Limon Peel Oil, Lavandula Angustifolia Oil, Melaleuca Alternifolia Oil, Benzisothiazolinone'
    );
    setError(null);
  }

  const canSubmit =
    !isBusy &&
    !processing &&
    (mode === 'image' ? selectedImages.length > 0 : manualIngredients.trim().length > 0);

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Label input method"
          className="inline-flex p-1 rounded-lg bg-slate-100 border border-slate-200"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'image'}
            onClick={() => onModeChange('image')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap ${
              mode === 'image'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ImagePlus className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
            <span>Upload Photos (up to {MAX_IMAGES})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'manual'}
            onClick={() => onModeChange('manual')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap ${
              mode === 'manual'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
            <span>Paste List</span>
          </button>
        </div>

        <div className="flex items-center gap-3">
          {savedProducts.length > 0 && onLinkedProductChange && (
            <label className="flex items-center gap-1.5 text-xs text-slate-600">
              <Package className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              <select
                aria-label="Link analysis to saved product"
                value={linkedProductId}
                onChange={(e) => onLinkedProductChange(e.target.value)}
                className="h-8 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-emerald-600"
              >
                <option value="">New standalone product</option>
                {savedProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    Link: {p.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          <button
            type="button"
            onClick={fillExampleManual}
            className="text-xs font-medium text-emerald-700 hover:text-emerald-800 transition-colors whitespace-nowrap"
          >
            Try sample text
          </button>
        </div>
      </div>

      {mode === 'image' ? (
        <div className="space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/jpeg,image/jpg,image/png,image/webp"
            onChange={handleFileChange}
            className="sr-only"
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="sr-only"
          />

          {selectedImages.length === 0 ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`border border-dashed rounded-xl text-center transition-colors ${
                compact ? 'p-6' : 'p-8 sm:p-10'
              } ${
                dragActive
                  ? 'border-emerald-500 bg-emerald-50'
                  : 'border-slate-300 bg-slate-50/70 hover:border-slate-400'
              }`}
            >
              <div className="mx-auto w-11 h-11 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 mb-4">
                <Upload className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-semibold text-slate-900">
                Drop front &amp; back photos of any product label, ingredients list, or nutrition facts
              </p>
              <p className="mt-1.5 text-xs text-slate-500 max-w-md mx-auto">
                Supports up to {MAX_IMAGES} angles in JPG, JPEG, PNG, or WEBP (max 10 MB each). Images are compressed locally for instant AI analysis.
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={processing}
                  className="h-10 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  {processing ? 'Preparing photos...' : 'Browse Images'}
                </button>
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  disabled={processing}
                  className="h-10 px-4 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Camera className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                  <span>Use Camera</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {selectedImages.map((img, idx) => (
                  <div
                    key={img.id}
                    className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex gap-3 items-start"
                  >
                    <div className="w-20 h-20 rounded-lg overflow-hidden bg-white border border-slate-200 shrink-0">
                      <img
                        src={img.dataUrl}
                        alt={img.label || `Product angle ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-slate-500 truncate">
                          Photo {idx + 1} · {Math.round(img.sizeBytes / 1024)} KB
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleRotate(img.id)}
                            title="Rotate 90 degrees"
                            aria-label="Rotate photo 90 degrees"
                            className="p-1 rounded hover:bg-slate-200 text-slate-500 hover:text-slate-900"
                          >
                            <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemove(img.id)}
                            title="Remove photo"
                            aria-label="Remove photo"
                            className="p-1 rounded hover:bg-rose-50 text-slate-500 hover:text-rose-700"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                      <select
                        aria-label={`Angle label for photo ${idx + 1}`}
                        value={img.label}
                        onChange={(e) => handleUpdateLabel(img.id, e.target.value)}
                        className="w-full h-8 px-2 rounded-md bg-white border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-emerald-600"
                      >
                        {ANGLE_SUGGESTIONS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                        <option value="Other packaging view">Other packaging view</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>

              {selectedImages.length < MAX_IMAGES && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="h-8 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700 flex items-center gap-1.5"
                  >
                    <ImagePlus className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    <span>Add Another Angle ({selectedImages.length}/{MAX_IMAGES})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="h-8 px-3 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-600 flex items-center gap-1.5"
                  >
                    <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Capture Angle</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="manual-product-name"
                className="block text-xs font-medium text-slate-600 mb-1.5"
              >
                Product Name (optional)
              </label>
              <input
                id="manual-product-name"
                type="text"
                value={manualProductName}
                onChange={(e) => onManualProductNameChange(e.target.value)}
                placeholder="e.g., Hydrating Gel Cleanser"
                className="w-full h-10 px-3 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="manual-brand"
                className="block text-xs font-medium text-slate-600 mb-1.5"
              >
                Brand (optional)
              </label>
              <input
                id="manual-brand"
                type="text"
                value={manualBrand}
                onChange={(e) => onManualBrandChange(e.target.value)}
                placeholder="e.g., PureForm"
                className="w-full h-10 px-3 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="manual-category"
                className="block text-xs font-medium text-slate-600 mb-1.5"
              >
                Category
              </label>
              <select
                id="manual-category"
                value={manualCategory}
                onChange={(e) => onManualCategoryChange(e.target.value as ProductCategory)}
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
            <label
              htmlFor="manual-ingredient-list"
              className="block text-xs font-medium text-slate-600 mb-1.5"
            >
              Ingredient List
            </label>
            <textarea
              id="manual-ingredient-list"
              rows={compact ? 4 : 5}
              value={manualIngredients}
              onChange={(e) => onManualIngredientsChange(e.target.value)}
              placeholder="Paste the ingredient list here (e.g., Water, Glycerin, Niacinamide, Phenoxyethanol...)"
              className="w-full p-3 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:bg-white leading-relaxed"
            />
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200">
        <div className="space-y-1">
          <p className="text-xs text-slate-500">
            {mode === 'image'
              ? 'Instant one-pass scan: generates your full report with benefits & drawbacks right away.'
              : 'Separate ingredients with commas, semicolons, or new lines.'}
          </p>
          {mode === 'image' && onReviewBeforeReportChange && (
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={reviewBeforeReport}
                onChange={(e) => onReviewBeforeReportChange(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
              />
              <span>Review &amp; edit extracted text before generating report (2-step)</span>
            </label>
          )}
        </div>

        <button
          type="button"
          disabled={!canSubmit}
          onClick={onStartAnalyze}
          className="h-10 px-5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 disabled:pointer-events-none text-white text-sm font-semibold transition-colors whitespace-nowrap"
        >
          {mode === 'image'
            ? reviewBeforeReport
              ? 'Extract & Review Text'
              : 'Generate Instant Report'
            : 'Generate Instant Report'}
        </button>
      </div>
    </div>
  );
}
