import { useEffect, useState } from 'react';
import { Plus, SlidersHorizontal, X } from 'lucide-react';
import { PRODUCT_CATEGORIES } from '../data/samples';
import type { ProductCategory, UserPreferences } from '../types/labellens';
import { DEFAULT_PREFERENCES } from '../utils/labellensLogic';

interface PreferencesModalProps {
  isOpen: boolean;
  preferences: UserPreferences;
  onSave: (prefs: UserPreferences) => void;
  onClose: () => void;
}

const COMMON_ALLERGENS = ['Almonds', 'Peanuts', 'Wheat', 'Soy', 'Milk', 'Coconut', 'Sulfates'];

export function PreferencesModal({
  isOpen,
  preferences,
  onSave,
  onClose,
}: PreferencesModalProps) {
  const [draft, setDraft] = useState<UserPreferences>(preferences);
  const [allergenInput, setAllergenInput] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setDraft(preferences);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, preferences, onClose]);

  if (!isOpen) return null;

  function addAllergen(value: string) {
    const clean = value.trim();
    if (!clean) return;
    if (draft.avoidedAllergens.some((a) => a.toLowerCase() === clean.toLowerCase())) {
      setAllergenInput('');
      return;
    }
    setDraft((prev) => ({
      ...prev,
      avoidedAllergens: [...prev.avoidedAllergens, clean],
    }));
    setAllergenInput('');
  }

  function removeAllergen(name: string) {
    setDraft((prev) => ({
      ...prev,
      avoidedAllergens: prev.avoidedAllergens.filter((a) => a !== name),
    }));
  }

  function toggleCategory(cat: ProductCategory) {
    setDraft((prev) => ({
      ...prev,
      preferredCategories: prev.preferredCategories.includes(cat)
        ? prev.preferredCategories.filter((c) => c !== cat)
        : [...prev.preferredCategories, cat],
    }));
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="preferences-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs"
    >
      <div className="w-full max-w-xl bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col max-h-[90vh] shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            <h2
              id="preferences-modal-title"
              className="font-display text-base font-semibold text-slate-900"
            >
              Personal Preferences
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preferences"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          <p className="text-xs text-slate-600 leading-relaxed">
            Configure your personal product priorities. LabelLens AI uses these rules when scoring comparisons and highlighting ingredient considerations.
          </p>

          <div className="space-y-3">
            <label className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer hover:bg-slate-100/70">
              <input
                type="checkbox"
                checked={draft.fragranceFree}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, fragranceFree: e.target.checked }))
                }
                className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
              />
              <div>
                <span className="block text-sm font-medium text-slate-900">Fragrance-free products</span>
                <span className="block text-xs text-slate-500">
                  Flag added parfum, synthetic fragrance, and aromatic essential oils in comparisons.
                </span>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer hover:bg-slate-100/70">
              <input
                type="checkbox"
                checked={draft.minimalIngredients}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, minimalIngredients: e.target.checked }))
                }
                className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
              />
              <div>
                <span className="block text-sm font-medium text-slate-900">Minimal ingredient formulations</span>
                <span className="block text-xs text-slate-500">
                  Favor shorter, simpler ingredient lists when comparing comparable products.
                </span>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer hover:bg-slate-100/70">
              <input
                type="checkbox"
                checked={draft.veganClaimsOnly}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, veganClaimsOnly: e.target.checked }))
                }
                className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
              />
              <div>
                <span className="block text-sm font-medium text-slate-900">Vegan-aligned formulations</span>
                <span className="block text-xs text-slate-500">
                  Flag common animal-derived indicators such as honey, beeswax, or lanolin.
                </span>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer hover:bg-slate-100/70">
              <input
                type="checkbox"
                checked={draft.budgetConscious}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, budgetConscious: e.target.checked }))
                }
                className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
              />
              <div>
                <span className="block text-sm font-medium text-slate-900">Budget-conscious reminders</span>
                <span className="block text-xs text-slate-500">
                  Prompt unit-price checks when retail price is missing from packaging labels.
                </span>
              </div>
            </label>
          </div>

          <div className="space-y-3">
            <label htmlFor="avoid-ingredient-input" className="block text-xs font-semibold text-slate-600">
              Specific Allergens or Ingredients to Avoid
            </label>

            <div className="flex gap-2">
              <input
                id="avoid-ingredient-input"
                type="text"
                value={allergenInput}
                onChange={(e) => setAllergenInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addAllergen(allergenInput);
                  }
                }}
                placeholder="Type ingredient or allergen (e.g., Almonds, SLS)..."
                className="flex-1 h-9 px-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:bg-white"
              />
              <button
                type="button"
                onClick={() => addAllergen(allergenInput)}
                className="h-9 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-medium text-slate-700 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add</span>
              </button>
            </div>

            {draft.avoidedAllergens.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {draft.avoidedAllergens.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-50 border border-amber-200 text-xs text-amber-800"
                  >
                    <span>{item}</span>
                    <button
                      type="button"
                      onClick={() => removeAllergen(item)}
                      aria-label={`Remove ${item}`}
                      className="text-amber-700 hover:text-amber-950"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-1.5 pt-1">
              {COMMON_ALLERGENS.filter((c) => !draft.avoidedAllergens.includes(c)).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => addAllergen(item)}
                  className="text-[11px] px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700"
                >
                  + {item}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <span className="block text-xs font-semibold text-slate-600">
              Preferred Product Categories
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PRODUCT_CATEGORIES.map((cat) => {
                const selected = draft.preferredCategories.includes(cat.name);
                return (
                  <button
                    key={cat.name}
                    type="button"
                    onClick={() => toggleCategory(cat.name)}
                    className={`px-3 py-2 rounded-lg border text-xs text-left transition-colors ${
                      selected
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800 font-medium'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setDraft(DEFAULT_PREFERENCES)}
            className="text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            Reset defaults
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onSave(draft);
                onClose();
              }}
              className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
            >
              Save Preferences
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
