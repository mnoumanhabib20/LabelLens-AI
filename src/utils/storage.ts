import type { ProductReport, UserPreferences } from '../types/labellens';
import { DEFAULT_PREFERENCES } from './labellensLogic';

const HISTORY_KEY = 'labellens_analysis_history_v1';
const PREFERENCES_KEY = 'labellens_user_preferences_v1';
const MAX_HISTORY_ITEMS = 25;

export function loadHistory(): ProductReport[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ProductReport =>
        Boolean(item && typeof item === 'object' && typeof item.id === 'string' && item.product)
    );
  } catch {
    return [];
  }
}

export function saveHistory(reports: ProductReport[]): void {
  try {
    const trimmed = reports.slice(0, MAX_HISTORY_ITEMS);
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed));
  } catch {
    // If localStorage quota is exceeded due to thumbnails, drop imageUrl on older items
    try {
      const compact = reports.slice(0, MAX_HISTORY_ITEMS).map((r, idx) =>
        idx > 2 && r.imageUrl?.startsWith('data:')
          ? { ...r, imageUrl: undefined }
          : r
      );
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(compact));
    } catch {
      // Ignore unrecoverable storage quota errors
    }
  }
}

export function addReportToHistory(report: ProductReport): ProductReport[] {
  const current = loadHistory().filter((item) => item.id !== report.id);
  const next = [report, ...current];
  saveHistory(next);
  return next;
}

export function removeReportFromHistory(id: string): ProductReport[] {
  const next = loadHistory().filter((item) => item.id !== id);
  saveHistory(next);
  return next;
}

export function clearAllHistory(): ProductReport[] {
  try {
    window.localStorage.removeItem(HISTORY_KEY);
  } catch {
    // ignore
  }
  return [];
}

export function loadPreferences(): UserPreferences {
  try {
    const raw = window.localStorage.getItem(PREFERENCES_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      fragranceFree: Boolean(parsed.fragranceFree),
      avoidedAllergens: Array.isArray(parsed.avoidedAllergens)
        ? parsed.avoidedAllergens.filter((a): a is string => typeof a === 'string')
        : [],
      minimalIngredients: Boolean(parsed.minimalIngredients),
      veganClaimsOnly: Boolean(parsed.veganClaimsOnly),
      budgetConscious: Boolean(parsed.budgetConscious),
      preferredCategories: Array.isArray(parsed.preferredCategories)
        ? parsed.preferredCategories
        : [],
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: UserPreferences): void {
  try {
    window.localStorage.setItem(PREFERENCES_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}
