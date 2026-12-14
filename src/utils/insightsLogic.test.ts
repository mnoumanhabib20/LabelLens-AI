import test from 'node:test';
import assert from 'node:assert/strict';
import { computePersonalInsights } from './insightsLogic';
import { retrieveRelevantUserRecords, searchAcrossUserRecords } from './assistantRetrieval';
import type { ProductReport, SavedProduct } from '../types/labellens';

function sampleReport(id: string, name: string, category: string, ingNames: string[], allergens: string[] = []): ProductReport {
  return {
    id,
    createdAt: `2026-12-1${id.length}T10:00:00.000Z`,
    extractedText: ingNames.join(', '),
    product: {
      name,
      brand: 'TestBrand',
      category,
      product_type: 'Test Type',
      purpose: 'Testing insights',
      target_use: 'Daily',
      intended_consumer: 'Adults',
      confidence: 'High',
    },
    ingredients: ingNames.map((n) => ({
      name: n,
      purpose: 'Base',
      simple_explanation: 'Test',
      why_manufacturers_use_it: 'Test',
      category: 'Test',
      potential_benefits: [],
      concerns: [],
      usage_considerations: [],
      concern_level: 'Low concern based on available information',
      confidence: 'High',
    })),
    allergens: {
      explicitly_declared: allergens,
      potential_sensitivity_triggers: [],
      uncertain_information: [],
    },
    product_insights: {
      main_functional_ingredients: ingNames.slice(0, 1),
      potential_strengths: ['Clean base'],
      limitations: ['Limited concentration data'],
      benefits: ['Clean base'],
      drawbacks: ['Limited concentration data'],
      missing_information: [],
    },
    marketing_claims: [],
    technical_terms: [],
    overall_summary: 'Summary',
  };
}

test('computePersonalInsights calculates top ingredients, categories, and shared pairs accurately', () => {
  const r1 = sampleReport('1', 'Cleanser A', 'Skincare & Cosmetics', ['Water', 'Glycerin', 'Niacinamide']);
  const r2 = sampleReport('22', 'Serum B', 'Skincare & Cosmetics', ['Water', 'Glycerin', 'Panthenol'], ['None']);
  const r3 = sampleReport('333', 'Granola C', 'Food & Beverages', ['Oats', 'Almonds'], ['Almonds']);

  const savedProducts: SavedProduct[] = [
    {
      id: 'p1',
      ownerId: 'u1',
      name: 'Cleanser A',
      brand: 'TestBrand',
      category: 'Skincare & Cosmetics',
      imageUrl: '',
      ingredients: ['Water', 'Glycerin'],
      notes: '',
      isFavorite: true,
      createdAt: '2026-12-10T00:00:00.000Z',
      updatedAt: '2026-12-10T00:00:00.000Z',
    },
  ];

  const insights = computePersonalInsights({
    analyses: [r1, r2, r3],
    comparisons: [],
    savedProducts,
    favoritesCount: 2,
  });

  assert.equal(insights.totalAnalyses, 3);
  assert.equal(insights.hasSufficientData, true);
  assert.equal(insights.mostAnalyzedCategories[0].category, 'Skincare & Cosmetics');
  assert.equal(insights.mostAnalyzedCategories[0].count, 2);
  assert.equal(insights.mostFrequentIngredients[0].name, 'Glycerin');
  assert.equal(insights.mostFrequentIngredients[0].count, 2);
  assert.equal(insights.sharedIngredientPairs.length, 1);
  assert.equal(insights.sharedIngredientPairs[0].sharedCount, 2);
  assert.equal(insights.commonlyFlaggedAllergens[0].allergen, 'Almonds');
});

test('retrieveRelevantUserRecords ranks matching analyses first and respects empty queries', () => {
  const r1 = sampleReport('r1', 'Almond Granola', 'Food & Beverages', ['Oats', 'Almonds'], ['Almonds']);
  const r2 = sampleReport('r2', 'Gentle Wash', 'Skincare & Cosmetics', ['Water', 'Glycerin']);

  const retrieved = retrieveRelevantUserRecords({
    question: 'Which product contains almonds?',
    analyses: [r1, r2],
    savedProducts: [],
    comparisons: [],
    favorites: [],
  });

  assert.equal(retrieved[0].id, 'r1');

  const searchResults = searchAcrossUserRecords({
    query: 'glycerin',
    analyses: [r1, r2],
    savedProducts: [],
    comparisons: [],
    favorites: [],
  });
  assert.equal(searchResults.length, 1);
  assert.equal(searchResults[0].id, 'r2');
});
