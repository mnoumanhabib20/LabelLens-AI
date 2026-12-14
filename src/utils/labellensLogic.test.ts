import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDeterministicComparison,
  DEFAULT_PREFERENCES,
  parseManualIngredientList,
  validateAndNormalizeReport,
} from './labellensLogic';
import type { ProductReport } from '../types/labellens';

function makeMockReport(overrides: Partial<ProductReport>): ProductReport {
  return {
    id: 'mock-1',
    createdAt: '2026-12-14T00:00:00.000Z',
    extractedText: '',
    product: {
      name: 'Mock Product',
      brand: 'Mock Brand',
      category: 'Skincare & Cosmetics',
      product_type: 'Cleanser',
      purpose: 'Cleanses skin gently.',
      target_use: 'Daily facial cleansing',
      intended_consumer: 'General skincare users',
      confidence: 'High',
    },
    ingredients: [],
    allergens: {
      explicitly_declared: [],
      potential_sensitivity_triggers: [],
      uncertain_information: [],
    },
    product_insights: {
      main_functional_ingredients: ['Glycerin'],
      potential_strengths: [],
      limitations: [],
      missing_information: [],
    },
    marketing_claims: [],
    technical_terms: [],
    overall_summary: 'Summary.',
    ...overrides,
  };
}

test('parseManualIngredientList preserves parenthetical sub-ingredients and cleans prefixes', () => {
  const input =
    'Ingredients: Water, Almonds (Sliced & Whole), Glycerin; Niacinamide\nCitric Acid.';
  const result = parseManualIngredientList(input);
  assert.deepEqual(result, [
    'Water',
    'Almonds (Sliced & Whole)',
    'Glycerin',
    'Niacinamide',
    'Citric Acid',
  ]);
});

test('validateAndNormalizeReport handles malformed or partial Gemini payloads safely', () => {
  const report = validateAndNormalizeReport(
    {
      product: { name: 'Gentle Wash' },
      ingredients: [
        { name: 'Glycerin', concern_level: 'Low concern based on available information' },
        { name: 'Parfum', concern_level: 'Possible sensitivity consideration' },
      ],
    },
    { brand: 'Fallback Brand', category: 'Skincare & Cosmetics' }
  );

  assert.equal(report.product.name, 'Gentle Wash');
  assert.equal(report.product.brand, 'Fallback Brand');
  assert.equal(report.ingredients.length, 2);
  assert.equal(
    report.ingredients[0].concern_level,
    'Low concern based on available information'
  );
  assert.equal(
    report.ingredients[1].concern_level,
    'Possible sensitivity consideration'
  );
});

test('computeDeterministicComparison finds shared and unique ingredients accurately', () => {
  const productA = makeMockReport({
    id: 'a',
    product: {
      name: 'Aqua Cleanser',
      brand: 'PureLab',
      category: 'Skincare & Cosmetics',
      product_type: 'Facial Cleanser',
      purpose: 'Gentle cleansing',
      target_use: 'Face',
      intended_consumer: 'All skin types',
      confidence: 'High',
    },
    ingredients: [
      {
        name: 'Water',
        purpose: 'Solvent',
        simple_explanation: 'Base liquid.',
        why_manufacturers_use_it: 'Dissolves ingredients.',
        category: 'Solvent',
        potential_benefits: [],
        concerns: [],
        usage_considerations: [],
        concern_level: 'Low concern based on available information',
        confidence: 'High',
      },
      {
        name: 'Glycerin',
        purpose: 'Humectant',
        simple_explanation: 'Attracts moisture.',
        why_manufacturers_use_it: 'Prevents dryness.',
        category: 'Humectant',
        potential_benefits: [],
        concerns: [],
        usage_considerations: [],
        concern_level: 'Low concern based on available information',
        confidence: 'High',
      },
      {
        name: 'Niacinamide',
        purpose: 'Skin Conditioning',
        simple_explanation: 'Vitamin B3.',
        why_manufacturers_use_it: 'Supports barrier.',
        category: 'Active',
        potential_benefits: [],
        concerns: [],
        usage_considerations: [],
        concern_level: 'Low concern based on available information',
        confidence: 'High',
      },
    ],
  });

  const productB = makeMockReport({
    id: 'b',
    product: {
      name: 'Velvet Cleanser',
      brand: 'GlowCo',
      category: 'Skincare & Cosmetics',
      product_type: 'Facial Cleanser',
      purpose: 'Foaming scented cleansing',
      target_use: 'Face',
      intended_consumer: 'General consumers',
      confidence: 'High',
    },
    ingredients: [
      {
        name: 'Aqua (Water)',
        purpose: 'Solvent',
        simple_explanation: 'Base liquid.',
        why_manufacturers_use_it: 'Solvent.',
        category: 'Solvent',
        potential_benefits: [],
        concerns: [],
        usage_considerations: [],
        concern_level: 'Low concern based on available information',
        confidence: 'High',
      },
      {
        name: 'Glycerin',
        purpose: 'Humectant',
        simple_explanation: 'Moisture binder.',
        why_manufacturers_use_it: 'Hydration.',
        category: 'Humectant',
        potential_benefits: [],
        concerns: [],
        usage_considerations: [],
        concern_level: 'Low concern based on available information',
        confidence: 'High',
      },
      {
        name: 'Parfum (Fragrance)',
        purpose: 'Fragrance',
        simple_explanation: 'Adds scent.',
        why_manufacturers_use_it: 'Consumer aroma.',
        category: 'Fragrance',
        potential_benefits: [],
        concerns: ['Potential skin sensitizer'],
        usage_considerations: ['Patch test if fragrance-sensitive'],
        concern_level: 'Possible sensitivity consideration',
        confidence: 'High',
      },
    ],
  });

  const baseComp = computeDeterministicComparison(productA, productB, DEFAULT_PREFERENCES);
  assert.deepEqual(baseComp.sharedIngredients, ['Glycerin']);
  assert.deepEqual(baseComp.uniqueToA, ['Water', 'Niacinamide']);
  assert.deepEqual(baseComp.uniqueToB, ['Aqua (Water)', 'Parfum (Fragrance)']);
  assert.equal(baseComp.verdict.recommendedSide, 'Balanced');

  const fragFreeComp = computeDeterministicComparison(productA, productB, {
    ...DEFAULT_PREFERENCES,
    fragranceFree: true,
  });
  assert.equal(fragFreeComp.verdict.recommendedSide, 'A');
  assert.equal(fragFreeComp.preferenceAlignment[0].productAStatus, 'match');
  assert.equal(fragFreeComp.preferenceAlignment[0].productBStatus, 'consideration');
});

test('computeDeterministicComparison respects avoidedAllergens preference', () => {
  const productA = makeMockReport({
    id: 'a',
    product: {
      name: 'Oat Bar',
      brand: 'GrainCo',
      category: 'Food & Beverages',
      product_type: 'Snack',
      purpose: 'Energy snack',
      target_use: 'Food',
      intended_consumer: 'General',
      confidence: 'High',
    },
    allergens: {
      explicitly_declared: ['Almonds'],
      potential_sensitivity_triggers: [],
      uncertain_information: [],
    },
  });

  const productB = makeMockReport({
    id: 'b',
    product: {
      name: 'Seed Bar',
      brand: 'PureCo',
      category: 'Food & Beverages',
      product_type: 'Snack',
      purpose: 'Energy snack',
      target_use: 'Food',
      intended_consumer: 'General',
      confidence: 'High',
    },
    allergens: {
      explicitly_declared: [],
      potential_sensitivity_triggers: [],
      uncertain_information: [],
    },
  });

  const comp = computeDeterministicComparison(productA, productB, {
    ...DEFAULT_PREFERENCES,
    avoidedAllergens: ['Almond'],
  });
  assert.equal(comp.verdict.recommendedSide, 'B');
  assert.equal(comp.preferenceAlignment[0].productAStatus, 'consideration');
  assert.equal(comp.preferenceAlignment[0].productBStatus, 'match');
});
