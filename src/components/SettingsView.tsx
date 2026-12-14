import { useEffect, useState } from 'react';
import { Check, Plus, RotateCcw, X } from 'lucide-react';
import { PRODUCT_CATEGORIES } from '../data/samples';
import type { ProductCategory, UserPreferences } from '../types/labellens';
import { DEFAULT_PREFERENCES } from '../utils/labellensLogic';

interface SettingsViewProps {
  preferences: UserPreferences;
  isGuestPreview: boolean;
  onSavePreferences: (prefs: UserPreferences) => Promise<void> | void;
}

const COMMON_ALLERGENS = ['Almonds', 'Peanuts', 'Wheat', 'Soy', 'Milk', 'Coconut', 'Sulfates'];

export function SettingsView({
  preferences,
  isGuestPreview,
  onSavePreferences,
}: SettingsViewProps) {
  const [draft, setDraft] = useState<UserPreferences>(preferences);
  const [allergenInput, setAllergenInput] = useState('');
  const [ingredientInput, setIngredientInput] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(preferences);
  }, [preferences]);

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

  function addAvoidedIngredient(value: string) {
    const clean = value.trim();
    if (!clean) return;
    const current = draft.avoidedIngredients || [];
    if (current.some((a) => a.toLowerCase() === clean.toLowerCase())) {
      setIngredientInput('');
      return;
    }
    setDraft((prev) => ({
      ...prev,
      avoidedIngredients: [...(prev.avoidedIngredients || []), clean],
    }));
    setIngredientInput('');
  }

  function toggleCategory(cat: ProductCategory) {
    setDraft((prev) => ({
      ...prev,
      preferredCategories: prev.preferredCategories.includes(cat)
        ? prev.preferredCategories.filter((c) => c !== cat)
        : [...prev.preferredCategories, cat],
    }));
  }

  async function handleSave() {
    setSaving(true);
    try {
      await onSavePreferences(draft);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Settings &amp; Preferences
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {isGuestPreview
              ? 'Stored locally in your browser. Sign in with Google to sync preferences across devices.'
              : 'Configure your allergen alerts, comparison priorities, and report explanation style.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setDraft(DEFAULT_PREFERENCES)}
          className="h-9 px-3 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-medium text-slate-600 inline-flex items-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reset Defaults</span>
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6 shadow-xs">
        <section className="space-y-3">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Formulation &amp; Comparison Priorities
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              {
                key: 'fragranceFree' as const,
                label: 'Prefer fragrance-free formulations',
                hint: 'Flags Parfum, essential oils, and aromatic compounds in comparisons.',
              },
              {
                key: 'minimalIngredients' as const,
                label: 'Prefer minimal ingredient lists',
                hint: 'Favors shorter, simpler formulations when comparing products.',
              },
              {
                key: 'veganClaimsOnly' as const,
                label: 'Prefer vegan-aligned products',
                hint: 'Flags animal-derived ingredients like beeswax, honey, or lanolin.',
              },
              {
                key: 'budgetConscious' as const,
                label: 'Include budget-conscious reminders',
                hint: 'Prompts unit-price comparison alongside label differences.',
              },
            ].map((item) => (
              <label
                key={item.key}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-3 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={Boolean(draft[item.key])}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, [item.key]: e.target.checked }))
                  }
                  className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                />
                <span>
                  <span className="block text-xs font-semibold text-slate-900">{item.label}</span>
                  <span className="block text-[11px] text-slate-500 mt-0.5">{item.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </section>

        <section className="space-y-3 pt-4 border-t border-slate-200">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Allergens to Avoid
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {COMMON_ALLERGENS.map((item) => {
              const active = draft.avoidedAllergens.some(
                (a) => a.toLowerCase() === item.toLowerCase()
              );
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() =>
                    active
                      ? setDraft((prev) => ({
                          ...prev,
                          avoidedAllergens: prev.avoidedAllergens.filter(
                            (a) => a.toLowerCase() !== item.toLowerCase()
                          ),
                        }))
                      : addAllergen(item)
                  }
                  className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>

          <div className="flex gap-2 max-w-md">
            <input
              type="text"
              value={allergenInput}
              onChange={(e) => setAllergenInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addAllergen(allergenInput);
                }
              }}
              placeholder="Add custom allergen (e.g., Sesame, Latex)..."
              className="flex-1 h-9 px-3 rounded-lg bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-emerald-600 focus:bg-white"
            />
            <button
              type="button"
              onClick={() => addAllergen(allergenInput)}
              className="h-9 px-3 rounded-lg bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add</span>
            </button>
          </div>

          {draft.avoidedAllergens.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {draft.avoidedAllergens.map((allergen) => (
                <span
                  key={allergen}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900"
                >
                  <span>{allergen}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${allergen}`}
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        avoidedAllergens: prev.avoidedAllergens.filter((a) => a !== allergen),
                      }))
                    }
                    className="text-amber-700 hover:text-amber-950"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3 pt-4 border-t border-slate-200">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Specific Ingredients to Avoid
          </h2>
          <div className="flex gap-2 max-w-md">
            <input
              type="text"
              value={ingredientInput}
              onChange={(e) => setIngredientInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addAvoidedIngredient(ingredientInput);
                }
              }}
              placeholder="e.g., Methylisothiazolinone, High Fructose Corn Syrup..."
              className="flex-1 h-9 px-3 rounded-lg bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-emerald-600 focus:bg-white"
            />
            <button
              type="button"
              onClick={() => addAvoidedIngredient(ingredientInput)}
              className="h-9 px-3 rounded-lg bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add</span>
            </button>
          </div>
          {(draft.avoidedIngredients || []).length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {(draft.avoidedIngredients || []).map((ing) => (
                <span
                  key={ing}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-800"
                >
                  <span>{ing}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${ing}`}
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        avoidedIngredients: (prev.avoidedIngredients || []).filter(
                          (item) => item !== ing
                        ),
                      }))
                    }
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3 pt-4 border-t border-slate-200">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Preferred Product Categories
          </h2>
          <div className="flex flex-wrap gap-2">
            {PRODUCT_CATEGORIES.map((c) => {
              const selected = draft.preferredCategories.includes(c.name);
              return (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => toggleCategory(c.name)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    selected
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
        </section>

        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-200">
          <div>
            <label
              htmlFor="explanation-depth"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Ingredient Explanation Depth
            </label>
            <select
              id="explanation-depth"
              value={draft.explanationDepth || 'simple'}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  explanationDepth: e.target.value as 'simple' | 'detailed',
                }))
              }
              className="w-full h-10 px-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
            >
              <option value="simple">Simple &amp; Instant (1 crisp sentence)</option>
              <option value="detailed">Detailed Context (1–2 sentences)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="report-layout"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Default Report Layout
            </label>
            <select
              id="report-layout"
              value={draft.reportLayout || 'detailed'}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  reportLayout: e.target.value as 'detailed' | 'compact',
                  preferredReportLayout: e.target.value as 'detailed' | 'compact',
                }))
              }
              className="w-full h-10 px-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
            >
              <option value="detailed">Detailed Cards</option>
              <option value="compact">Compact Overview</option>
            </select>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.beginnerTerminology !== false}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, beginnerTerminology: e.target.checked }))
              }
              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
            />
            <span>Use beginner-friendly plain English translations</span>
          </label>

          <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.notificationsEnabled !== false}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, notificationsEnabled: e.target.checked }))
              }
              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
            />
            <span>Enable workspace &amp; allergen alert notifications</span>
          </label>
        </section>

        <div className="pt-4 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="h-10 px-5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-2"
          >
            <Check className="w-4 h-4" aria-hidden="true" />
            <span>{saving ? 'Saving...' : 'Save Preferences'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
