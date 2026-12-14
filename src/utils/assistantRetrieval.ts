import type {
  ComparisonRecord,
  FavoriteItem,
  ProductReport,
  SavedProduct,
} from '../types/labellens';
import type { RetrievedUserRecord } from './api';

export interface GlobalSearchMatch {
  kind: 'analysis' | 'savedProduct' | 'comparison' | 'ingredient';
  id: string;
  title: string;
  subtitle: string;
  badge?: string;
}

const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'as',
  'at',
  'be',
  'by',
  'contain',
  'contains',
  'do',
  'does',
  'for',
  'from',
  'have',
  'has',
  'in',
  'is',
  'it',
  'my',
  'of',
  'on',
  'or',
  'product',
  'products',
  'that',
  'the',
  'this',
  'to',
  'what',
  'which',
  'with',
]);

function tokenizeQuery(raw: string): string[] {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

function scoreText(haystack: string, tokens: string[], rawQuery: string): number {
  const lower = haystack.toLowerCase();
  let score = 0;
  if (rawQuery && lower.includes(rawQuery)) {
    score += 10;
  }
  for (const token of tokens) {
    if (lower.includes(token)) {
      score += 3;
    }
  }
  return score;
}

export function retrieveRelevantUserRecords(params: {
  question: string;
  analyses: ProductReport[];
  savedProducts: SavedProduct[];
  comparisons: ComparisonRecord[];
  favorites: FavoriteItem[];
  limit?: number;
}): RetrievedUserRecord[] {
  const { question, analyses, savedProducts, comparisons, favorites, limit = 10 } = params;
  const cleanQuestion = question.trim().toLowerCase();
  if (!cleanQuestion) return [];

  const tokens = tokenizeQuery(cleanQuestion);
  const candidates: Array<{ score: number; record: RetrievedUserRecord }> = [];

  for (const report of analyses) {
    const ingredientsText = report.ingredients.map((i) => i.name).join(', ');
    const allergensText = [
      ...report.allergens.explicitly_declared,
      ...report.allergens.potential_sensitivity_triggers,
    ].join(', ');
    const summary = [
      `Brand: ${report.product.brand}`,
      `Category: ${report.product.category}`,
      `Purpose: ${report.product.purpose}`,
      `Ingredients: ${ingredientsText || 'None listed'}`,
      `Declared allergens: ${report.allergens.explicitly_declared.join(', ') || 'None'}`,
      `Sensitivity triggers: ${report.allergens.potential_sensitivity_triggers.join(', ') || 'None'}`,
      report.notes ? `User notes: ${report.notes}` : '',
      `Summary: ${report.overall_summary}`,
    ]
      .filter(Boolean)
      .join(' | ');

    const searchable = `${report.product.name} ${report.title || ''} ${report.product.brand} ${report.product.category} ${ingredientsText} ${allergensText} ${report.notes || ''} ${report.overall_summary}`;
    const score = scoreText(searchable, tokens, cleanQuestion);
    candidates.push({
      score,
      record: {
        type: 'analysis',
        id: report.id,
        title: report.title || report.product.name,
        summary,
      },
    });
  }

  for (const product of savedProducts) {
    const searchable = `${product.name} ${product.brand} ${product.category} ${product.ingredients.join(', ')} ${product.notes}`;
    const score = scoreText(searchable, tokens, cleanQuestion);
    candidates.push({
      score,
      record: {
        type: 'savedProduct',
        id: product.id,
        title: product.name,
        summary: `Brand: ${product.brand} | Category: ${product.category} | Ingredients: ${product.ingredients.join(', ') || 'Not analyzed yet'}${product.notes ? ` | Notes: ${product.notes}` : ''}`,
      },
    });
  }

  for (const comp of comparisons) {
    const searchable = `${comp.title} ${comp.productAName} ${comp.productBName} ${comp.summary.verdict.headline} ${comp.summary.sharedIngredients.join(', ')}`;
    const score = scoreText(searchable, tokens, cleanQuestion);
    candidates.push({
      score,
      record: {
        type: 'comparison',
        id: comp.id,
        title: comp.title,
        summary: `${comp.productAName} vs ${comp.productBName} | Verdict: ${comp.summary.verdict.headline} | Shared: ${comp.summary.sharedIngredients.join(', ') || 'None'}`,
      },
    });
  }

  for (const fav of favorites) {
    const searchable = `${fav.name} ${fav.purpose || ''} ${fav.category || ''} ${fav.explanation || ''}`;
    const score = scoreText(searchable, tokens, cleanQuestion);
    candidates.push({
      score,
      record: {
        type: 'favorite',
        id: fav.id,
        title: fav.name,
        summary: `${fav.kind === 'ingredient' ? 'Favorite Ingredient' : 'Favorite Product'} | ${fav.purpose || ''} ${fav.explanation || ''}`.trim(),
      },
    });
  }

  const matched = candidates.filter((c) => c.score > 0).sort((a, b) => b.score - a.score);
  if (matched.length > 0) {
    return matched.slice(0, limit).map((c) => c.record);
  }

  // For broad questions without specific keyword matches, provide up to 5 recent records
  return candidates.slice(0, Math.min(5, limit)).map((c) => c.record);
}

export function searchAcrossUserRecords(params: {
  query: string;
  analyses: ProductReport[];
  savedProducts: SavedProduct[];
  comparisons: ComparisonRecord[];
  favorites: FavoriteItem[];
  limit?: number;
}): GlobalSearchMatch[] {
  const { query, analyses, savedProducts, comparisons, favorites, limit = 20 } = params;
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const results: GlobalSearchMatch[] = [];

  for (const report of analyses) {
    const name = report.title || report.product.name;
    const ingMatch = report.ingredients.find((i) => i.name.toLowerCase().includes(q));
    const matches =
      name.toLowerCase().includes(q) ||
      report.product.brand.toLowerCase().includes(q) ||
      report.product.category.toLowerCase().includes(q) ||
      Boolean(ingMatch) ||
      report.allergens.explicitly_declared.some((a) => a.toLowerCase().includes(q));

    if (matches) {
      results.push({
        kind: 'analysis',
        id: report.id,
        title: name,
        subtitle: ingMatch
          ? `${report.product.brand} · Contains ${ingMatch.name}`
          : `${report.product.brand} · ${report.product.category}`,
        badge: 'Analysis',
      });
    }
  }

  for (const product of savedProducts) {
    const matches =
      product.name.toLowerCase().includes(q) ||
      product.brand.toLowerCase().includes(q) ||
      product.category.toLowerCase().includes(q) ||
      product.ingredients.some((i) => i.toLowerCase().includes(q));

    if (matches) {
      results.push({
        kind: 'savedProduct',
        id: product.id,
        title: product.name,
        subtitle: `${product.brand} · ${product.category}`,
        badge: 'Saved Product',
      });
    }
  }

  for (const comp of comparisons) {
    const matches =
      comp.title.toLowerCase().includes(q) ||
      comp.productAName.toLowerCase().includes(q) ||
      comp.productBName.toLowerCase().includes(q);

    if (matches) {
      results.push({
        kind: 'comparison',
        id: comp.id,
        title: comp.title,
        subtitle: comp.summary.verdict.headline,
        badge: 'Comparison',
      });
    }
  }

  for (const fav of favorites) {
    if (fav.kind !== 'ingredient') continue;
    const matches =
      fav.name.toLowerCase().includes(q) ||
      (fav.purpose || '').toLowerCase().includes(q) ||
      (fav.explanation || '').toLowerCase().includes(q);

    if (matches) {
      results.push({
        kind: 'ingredient',
        id: fav.id,
        title: fav.name,
        subtitle: fav.purpose || 'Saved Ingredient',
        badge: 'Saved Ingredient',
      });
    }
  }

  return results.slice(0, limit);
}
