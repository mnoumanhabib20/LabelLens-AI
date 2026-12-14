import { useMemo, useState } from 'react';
import { ArrowRight, Heart, Package, Plus, Search, Trash2, X } from 'lucide-react';
import { PRODUCT_CATEGORIES } from '../data/samples';
import type { ProductCategory, ProductReport, SavedProduct } from '../types/labellens';

interface MyProductsViewProps {
  products: SavedProduct[];
  analyses: ProductReport[];
  isGuestPreview: boolean;
  onAddProduct: (product: {
    name: string;
    brand: string;
    category: ProductCategory;
    notes: string;
  }) => Promise<void> | void;
  onUpdateProduct: (productId: string, updates: Partial<SavedProduct>) => Promise<void> | void;
  onDeleteProduct: (productId: string) => Promise<void> | void;
  onOpenReport: (report: ProductReport) => void;
  onGoToAnalyze: () => void;
}

export function MyProductsView({
  products,
  analyses,
  isGuestPreview,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onOpenReport,
  onGoToAnalyze,
}: MyProductsViewProps) {
  const [query, setQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Skincare & Cosmetics');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.ingredients.some((i) => i.toLowerCase().includes(q))
    );
  }, [products, query]);

  async function handleCreate() {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onAddProduct({
        name: name.trim(),
        brand: brand.trim() || 'Unknown Brand',
        category,
        notes: notes.trim(),
      });
      setName('');
      setBrand('');
      setNotes('');
      setShowAddForm(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            My Products
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Organize everyday household, skincare, and pantry products linked to their latest label analyses.
          </p>
        </div>

        {!isGuestPreview && (
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            {showAddForm ? <X className="w-3.5 h-3.5" aria-hidden="true" /> : <Plus className="w-3.5 h-3.5" aria-hidden="true" />}
            <span>{showAddForm ? 'Close Form' : 'Add Product'}</span>
          </button>
        )}
      </div>

      {isGuestPreview && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900">
          Sign in with Google to save and organize your personal product library across devices.
        </div>
      )}

      {showAddForm && !isGuestPreview && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-xs">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Add Product to Library
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Product name *"
              aria-label="Product name"
              className="h-10 px-3 rounded-lg bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-emerald-600 focus:bg-white"
            />
            <input
              type="text"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="Brand"
              aria-label="Brand"
              className="h-10 px-3 rounded-lg bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-emerald-600 focus:bg-white"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ProductCategory)}
              aria-label="Category"
              className="h-10 px-3 rounded-lg bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-emerald-600 focus:bg-white"
            >
              {PRODUCT_CATEGORIES.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Personal notes (optional)"
            aria-label="Personal notes"
            className="w-full h-10 px-3 rounded-lg bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-emerald-600 focus:bg-white"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="h-9 px-3.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving || !name.trim()}
              onClick={() => void handleCreate()}
              className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold"
            >
              {saving ? 'Saving...' : 'Save Product'}
            </button>
          </div>
        </div>
      )}

      {products.length > 0 && (
        <div className="relative max-w-md">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter your products..."
            aria-label="Filter saved products"
            className="w-full h-10 pl-9 pr-3 rounded-lg bg-white border border-slate-200 text-sm focus:outline-none focus:border-emerald-600"
          />
        </div>
      )}

      {products.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4 shadow-xs">
          <Package className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-slate-900">Your product library is empty</p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Save any analyzed product from its report view, or add products manually to track reformulations.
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
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
          No saved products match &ldquo;{query}&rdquo;.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((prod) => {
            const linkedReport = prod.latestAnalysisId
              ? analyses.find((a) => a.id === prod.latestAnalysisId)
              : undefined;

            return (
              <div
                key={prod.id}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 shadow-xs flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="font-display text-base font-semibold text-slate-900 truncate">
                        {prod.name}
                      </h2>
                      <p className="text-xs text-slate-500 truncate">
                        {prod.brand} · {prod.category}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdateProduct(prod.id, { isFavorite: !prod.isFavorite })
                      }
                      aria-label={prod.isFavorite ? 'Remove favorite flag' : 'Mark favorite'}
                      className={`p-1.5 rounded-lg border ${
                        prod.isFavorite
                          ? 'bg-rose-50 border-rose-200 text-rose-600'
                          : 'bg-white border-slate-200 text-slate-400 hover:text-rose-600'
                      }`}
                    >
                      <Heart className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {prod.ingredients.length > 0 && (
                    <p className="text-xs text-slate-600 line-clamp-2">
                      Ingredients: {prod.ingredients.slice(0, 8).join(', ')}
                      {prod.ingredients.length > 8 ? ` (+${prod.ingredients.length - 8} more)` : ''}
                    </p>
                  )}

                  {prod.notes && (
                    <p className="text-xs text-slate-500 italic bg-slate-50 rounded-lg px-2.5 py-1.5">
                      {prod.notes}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  {linkedReport ? (
                    <button
                      type="button"
                      onClick={() => onOpenReport(linkedReport)}
                      className="h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium inline-flex items-center gap-1.5"
                    >
                      <span>Open Latest Report</span>
                      <ArrowRight className="w-3 h-3" aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onGoToAnalyze}
                      className="h-8 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium"
                    >
                      Scan Label
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => void onDeleteProduct(prod.id)}
                    aria-label={`Delete ${prod.name}`}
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
