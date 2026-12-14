import type {
  ComparisonRecord,
  PersonalInsights,
  ProductReport,
  SavedProduct,
} from '../types/labellens';
import { normalizeIngredientName } from './labellensLogic';

const IGNORED_ALLERGEN_VALUES = new Set([
  '',
  'none',
  'none declared',
  'none visibly declared',
  'no',
  'n/a',
  'na',
  'unknown',
]);

export function computePersonalInsights(input: {
  analyses: ProductReport[];
  comparisons: ComparisonRecord[];
  savedProducts: SavedProduct[];
  favoritesCount: number;
}): PersonalInsights {
  const { analyses, comparisons, savedProducts, favoritesCount } = input;
  const totalAnalyses = analyses.length;

  const ingredientCounts = new Map<string, { name: string; count: number }>();
  const categoryCounts = new Map<string, number>();
  const dateCounts = new Map<string, number>();
  const allergenCounts = new Map<string, { label: string; count: number }>();

  for (const report of analyses) {
    const cat = report.product.category?.trim() || 'Uncategorized';
    categoryCounts.set(cat, (categoryCounts.get(cat) || 0) + 1);

    const dateKey = (report.createdAt || '').slice(0, 10) || 'Unknown';
    dateCounts.set(dateKey, (dateCounts.get(dateKey) || 0) + 1);

    const seenInReport = new Set<string>();
    for (const ing of report.ingredients) {
      const norm = normalizeIngredientName(ing.name);
      if (!norm || seenInReport.has(norm)) continue;
      seenInReport.add(norm);
      const existing = ingredientCounts.get(norm);
      if (existing) {
        existing.count += 1;
      } else {
        ingredientCounts.set(norm, { name: ing.name.trim(), count: 1 });
      }
    }

    const seenAllergens = new Set<string>();
    for (const allergen of report.allergens.explicitly_declared || []) {
      const clean = allergen.trim();
      const lower = clean.toLowerCase();
      if (IGNORED_ALLERGEN_VALUES.has(lower) || seenAllergens.has(lower)) continue;
      seenAllergens.add(lower);
      const existing = allergenCounts.get(lower);
      if (existing) {
        existing.count += 1;
      } else {
        allergenCounts.set(lower, { label: clean, count: 1 });
      }
    }
  }

  const mostFrequentIngredients = Array.from(ingredientCounts.values())
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 12)
    .map((entry) => ({
      name: entry.name,
      count: entry.count,
      percentage: totalAnalyses > 0 ? Math.round((entry.count / totalAnalyses) * 100) : 0,
    }));

  const mostAnalyzedCategories = Array.from(categoryCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([category, count]) => ({
      category,
      count,
      percentage: totalAnalyses > 0 ? Math.round((count / totalAnalyses) * 100) : 0,
    }));

  const analysesOverTime = Array.from(dateCounts.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([dateLabel, count]) => ({ dateLabel, count }));

  const commonlyFlaggedAllergens = Array.from(allergenCounts.values())
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, 10)
    .map((entry) => ({ allergen: entry.label, count: entry.count }));

  const sharedIngredientPairs: PersonalInsights['sharedIngredientPairs'] = [];
  for (let i = 0; i < analyses.length; i += 1) {
    const reportA = analyses[i];
    const mapA = new Map<string, string>();
    for (const ing of reportA.ingredients) {
      const norm = normalizeIngredientName(ing.name);
      if (norm && !mapA.has(norm)) mapA.set(norm, ing.name.trim());
    }

    for (let j = i + 1; j < analyses.length; j += 1) {
      const reportB = analyses[j];
      const shared: string[] = [];
      const seenShared = new Set<string>();
      for (const ing of reportB.ingredients) {
        const norm = normalizeIngredientName(ing.name);
        if (norm && mapA.has(norm) && !seenShared.has(norm)) {
          seenShared.add(norm);
          shared.push(mapA.get(norm) || ing.name.trim());
        }
      }
      if (shared.length > 0) {
        sharedIngredientPairs.push({
          productA: reportA.product.name,
          productB: reportB.product.name,
          sharedCount: shared.length,
          sampleShared: shared.slice(0, 5),
        });
      }
    }
  }
  sharedIngredientPairs.sort((a, b) => b.sharedCount - a.sharedCount);

  const savedIngCounts = new Map<string, { name: string; productCount: number }>();
  for (const product of savedProducts) {
    const seenInProduct = new Set<string>();
    for (const ingName of product.ingredients || []) {
      const norm = normalizeIngredientName(ingName);
      if (!norm || seenInProduct.has(norm)) continue;
      seenInProduct.add(norm);
      const existing = savedIngCounts.get(norm);
      if (existing) {
        existing.productCount += 1;
      } else {
        savedIngCounts.set(norm, { name: ingName.trim(), productCount: 1 });
      }
    }
  }

  const mostSavedIngredients = Array.from(savedIngCounts.values())
    .sort((a, b) => b.productCount - a.productCount || a.name.localeCompare(b.name))
    .slice(0, 10);

  return {
    totalAnalyses,
    totalComparisons: comparisons.length,
    totalSavedProducts: savedProducts.length,
    totalFavorites: favoritesCount,
    hasSufficientData: totalAnalyses > 0,
    mostFrequentIngredients,
    mostAnalyzedCategories,
    analysesOverTime,
    commonlyFlaggedAllergens,
    sharedIngredientPairs: sharedIngredientPairs.slice(0, 10),
    mostSavedIngredients,
  };
}
