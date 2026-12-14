import type {
  AlignmentSignal,
  AnalyzedIngredient,
  ComparisonSummary,
  ConcernLevel,
  ExtractionResult,
  IngredientLookupResult,
  MarketingClaimEvaluation,
  PreferenceMatchItem,
  ProductReport,
  UserPreferences,
} from '../types/labellens';

export const DEFAULT_PREFERENCES: UserPreferences = {
  fragranceFree: false,
  avoidedAllergens: [],
  avoidedIngredients: [],
  minimalIngredients: false,
  veganClaimsOnly: false,
  budgetConscious: false,
  preferredCategories: [],
  otherPreferencesNote: '',
  preferredComparisonFocus: 'balanced',
  explanationDepth: 'simple',
  beginnerTerminology: true,
  reportLayout: 'detailed',
  preferredReportLayout: 'detailed',
  notificationsEnabled: true,
};

const FRAGRANCE_MARKERS = [
  'fragrance',
  'parfum',
  'aroma',
  'essential oil',
  'linalool',
  'limonene',
  'geraniol',
  'citronellol',
  'eugenol',
  'coumarin',
  'citral',
  'cinnamal',
  'bergamia',
  'lavandula',
  'cedrus',
  'peel oil',
  'flower oil',
  'leaf oil',
];

const ANIMAL_DERIVED_MARKERS = [
  'honey',
  'beeswax',
  'cera alba',
  'lanolin',
  'carmine',
  'collagen',
  'keratin',
  'milk',
  'whey',
  'casein',
  'egg',
  'gelatin',
  'tallow',
  'squalane (shark)',
  'silk',
  'snail secretion',
];

const VALID_CONCERN_LEVELS: ConcernLevel[] = [
  'Low concern based on available information',
  'Possible sensitivity consideration',
  'Requires additional context',
  'Insufficient information',
];

export function normalizeIngredientName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .replace(/[^a-z0-9\s/-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseManualIngredientList(raw: string): string[] {
  if (!raw || typeof raw !== 'string') return [];

  const cleaned = raw
    .replace(/^ingredients\s*:\s*/i, '')
    .replace(/\r\n/g, '\n')
    .trim();

  if (!cleaned) return [];

  const items: string[] = [];
  let current = '';
  let depth = 0;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    if (ch === '(' || ch === '[') {
      depth += 1;
      current += ch;
    } else if (ch === ')' || ch === ']') {
      depth = Math.max(0, depth - 1);
      current += ch;
    } else if ((ch === ',' || ch === ';' || ch === '\n') && depth === 0) {
      const trimmed = current.trim().replace(/\.$/, '').trim();
      if (trimmed) items.push(trimmed);
      current = '';
    } else {
      current += ch;
    }
  }

  const tail = current.trim().replace(/\.$/, '').trim();
  if (tail) items.push(tail);

  return items;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean);
}

function normalizeConcernLevel(value: unknown): ConcernLevel {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    const exact = VALID_CONCERN_LEVELS.find(
      (level) => level.toLowerCase() === trimmed.toLowerCase()
    );
    if (exact) return exact;
    if (trimmed.toLowerCase().includes('sensitivity')) {
      return 'Possible sensitivity consideration';
    }
    if (trimmed.toLowerCase().includes('context')) {
      return 'Requires additional context';
    }
    if (trimmed.toLowerCase().includes('low')) {
      return 'Low concern based on available information';
    }
  }
  return 'Insufficient information';
}

export function validateAndNormalizeExtraction(raw: unknown): ExtractionResult {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const extractedIngredients = asStringArray(data.extractedIngredients);
  const rawText =
    typeof data.rawExtractedText === 'string' && data.rawExtractedText.trim()
      ? data.rawExtractedText.trim()
      : extractedIngredients.join(', ');

  return {
    productName:
      typeof data.productName === 'string' && data.productName.trim()
        ? data.productName.trim()
        : 'Unknown Product',
    brand:
      typeof data.brand === 'string' && data.brand.trim()
        ? data.brand.trim()
        : 'Unknown Brand',
    category:
      typeof data.category === 'string' && data.category.trim()
        ? data.category.trim()
        : 'Supplements & Other',
    productType:
      typeof data.productType === 'string' && data.productType.trim()
        ? data.productType.trim()
        : 'Consumer Product',
    visibleClaims: asStringArray(data.visibleClaims),
    explicitlyDeclaredAllergens: asStringArray(data.explicitlyDeclaredAllergens),
    extractedIngredients:
      extractedIngredients.length > 0
        ? extractedIngredients
        : parseManualIngredientList(rawText),
    uncertainSegments: asStringArray(data.uncertainSegments),
    rawExtractedText: rawText,
    extractionConfidence:
      typeof data.extractionConfidence === 'string' && data.extractionConfidence.trim()
        ? data.extractionConfidence.trim()
        : 'Partial',
    imageQualityNote:
      typeof data.imageQualityNote === 'string' && data.imageQualityNote.trim()
        ? data.imageQualityNote.trim()
        : 'Verify extracted ingredient spelling against the physical package.',
  };
}

export function validateAndNormalizeReport(
  raw: unknown,
  fallbackMeta?: {
    name?: string;
    brand?: string;
    category?: string;
    extractedText?: string;
    originalExtractedText?: string;
    userCorrected?: boolean;
    imageUrl?: string;
    imageUrls?: string[];
  }
): ProductReport {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rawProduct =
    data.product && typeof data.product === 'object'
      ? (data.product as Record<string, unknown>)
      : {};
  const rawAllergens =
    data.allergens && typeof data.allergens === 'object'
      ? (data.allergens as Record<string, unknown>)
      : {};
  const rawInsights =
    data.product_insights && typeof data.product_insights === 'object'
      ? (data.product_insights as Record<string, unknown>)
      : {};

  const rawIngredients = Array.isArray(data.ingredients) ? data.ingredients : [];
  const ingredients: AnalyzedIngredient[] = rawIngredients
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      name:
        typeof item.name === 'string' && item.name.trim()
          ? item.name.trim()
          : 'Unidentified ingredient',
      purpose:
        typeof item.purpose === 'string' && item.purpose.trim()
          ? item.purpose.trim()
          : 'Purpose not confirmed from visible data',
      simple_explanation:
        typeof item.simple_explanation === 'string' && item.simple_explanation.trim()
          ? item.simple_explanation.trim()
          : 'Plain-language explanation could not be verified for this entry.',
      why_manufacturers_use_it:
        typeof item.why_manufacturers_use_it === 'string' &&
        item.why_manufacturers_use_it.trim()
          ? item.why_manufacturers_use_it.trim()
          : 'Included in the visible formulation list; specific concentration is not disclosed.',
      category:
        typeof item.category === 'string' && item.category.trim()
          ? item.category.trim()
          : 'General Ingredient',
      potential_benefits: asStringArray(item.potential_benefits),
      concerns: asStringArray(item.concerns),
      usage_considerations: asStringArray(item.usage_considerations),
      concern_level: normalizeConcernLevel(item.concern_level),
      confidence:
        typeof item.confidence === 'string' && item.confidence.trim()
          ? item.confidence.trim()
          : 'Moderate',
    }));

  const rawClaims = Array.isArray(data.marketing_claims) ? data.marketing_claims : [];
  const marketing_claims: MarketingClaimEvaluation[] = rawClaims
    .map((entry): MarketingClaimEvaluation | null => {
      if (typeof entry === 'string' && entry.trim()) {
        return {
          claim: entry.trim(),
          claim_type: 'Manufacturer Claim',
          ai_interpretation:
            'Visible packaging claim; verify supporting context against the complete ingredient list.',
          evidence_status: 'Cannot be verified from label alone',
        };
      }
      if (entry && typeof entry === 'object') {
        const obj = entry as Record<string, unknown>;
        const claim = typeof obj.claim === 'string' ? obj.claim.trim() : '';
        if (!claim) return null;
        const status =
          obj.evidence_status === 'Supported by visible ingredients' ||
          obj.evidence_status === 'Partially supported' ||
          obj.evidence_status === 'Cannot be verified from label alone'
            ? obj.evidence_status
            : 'Cannot be verified from label alone';
        return {
          claim,
          claim_type:
            obj.claim_type === 'Label Statement' ? 'Label Statement' : 'Manufacturer Claim',
          ai_interpretation:
            typeof obj.ai_interpretation === 'string' && obj.ai_interpretation.trim()
              ? obj.ai_interpretation.trim()
              : 'Interpreted from visible packaging text.',
          evidence_status: status,
        };
      }
      return null;
    })
    .filter((item): item is MarketingClaimEvaluation => item !== null);

  const rawTerms = Array.isArray(data.technical_terms) ? data.technical_terms : [];
  const technical_terms = rawTerms
    .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
    .map((t) => ({
      term: typeof t.term === 'string' ? t.term.trim() : '',
      plain_english: typeof t.plain_english === 'string' ? t.plain_english.trim() : '',
    }))
    .filter((t) => t.term && t.plain_english);

  const rawExtracted =
    typeof data.rawExtractedText === 'string' && data.rawExtractedText.trim()
      ? data.rawExtractedText.trim()
      : '';
  const extractedText =
    fallbackMeta?.extractedText ||
    rawExtracted ||
    ingredients.map((i) => i.name).join(', ');

  const rawBenefits = asStringArray(rawInsights.benefits);
  const rawStrengths = asStringArray(rawInsights.potential_strengths);
  const mergedBenefits = Array.from(new Set([...rawBenefits, ...rawStrengths]));

  const rawDrawbacks = asStringArray(rawInsights.drawbacks);
  const rawLimitations = asStringArray(rawInsights.limitations);
  const mergedDrawbacks = Array.from(new Set([...rawDrawbacks, ...rawLimitations]));

  return {
    id: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
    isSample: false,
    imageUrl: fallbackMeta?.imageUrl,
    imageUrls: fallbackMeta?.imageUrls,
    originalExtractedText: fallbackMeta?.originalExtractedText || extractedText,
    extractedText,
    userCorrected: Boolean(fallbackMeta?.userCorrected),
    analysisVersion: '2.0',
    product: {
      name:
        typeof rawProduct.name === 'string' && rawProduct.name.trim()
          ? rawProduct.name.trim()
          : fallbackMeta?.name || 'Unknown Product',
      brand:
        typeof rawProduct.brand === 'string' && rawProduct.brand.trim()
          ? rawProduct.brand.trim()
          : fallbackMeta?.brand || 'Unknown Brand',
      category:
        typeof rawProduct.category === 'string' && rawProduct.category.trim()
          ? rawProduct.category.trim()
          : fallbackMeta?.category || 'Supplements & Other',
      product_type:
        typeof rawProduct.product_type === 'string' && rawProduct.product_type.trim()
          ? rawProduct.product_type.trim()
          : 'Packaged Consumer Product',
      purpose:
        typeof rawProduct.purpose === 'string' && rawProduct.purpose.trim()
          ? rawProduct.purpose.trim()
          : typeof rawProduct.intended_purpose === 'string' && rawProduct.intended_purpose.trim()
          ? rawProduct.intended_purpose.trim()
          : 'Purpose not explicitly stated on visible label.',
      target_use:
        typeof rawProduct.target_use === 'string' && rawProduct.target_use.trim()
          ? rawProduct.target_use.trim()
          : typeof rawProduct.likely_target_use === 'string' && rawProduct.likely_target_use.trim()
          ? rawProduct.likely_target_use.trim()
          : 'Refer to packaging directions for intended application.',
      intended_consumer:
        typeof rawProduct.intended_consumer === 'string' && rawProduct.intended_consumer.trim()
          ? rawProduct.intended_consumer.trim()
          : typeof rawProduct.intended_consumer_category === 'string' &&
            rawProduct.intended_consumer_category.trim()
          ? rawProduct.intended_consumer_category.trim()
          : 'General adult consumers unless otherwise labeled.',
      confidence:
        typeof rawProduct.confidence === 'string' && rawProduct.confidence.trim()
          ? rawProduct.confidence.trim()
          : 'Moderate',
    },
    ingredients,
    allergens: {
      explicitly_declared: asStringArray(rawAllergens.explicitly_declared),
      potential_sensitivity_triggers: asStringArray(
        rawAllergens.potential_sensitivity_triggers
      ),
      uncertain_information: asStringArray(rawAllergens.uncertain_information),
    },
    product_insights: {
      main_functional_ingredients: asStringArray(rawInsights.main_functional_ingredients),
      benefits: mergedBenefits,
      drawbacks: mergedDrawbacks,
      potential_strengths: mergedBenefits,
      limitations: mergedDrawbacks,
      missing_information: asStringArray(rawInsights.missing_information),
    },
    marketing_claims,
    technical_terms,
    overall_summary:
      typeof data.overall_summary === 'string' && data.overall_summary.trim()
        ? data.overall_summary.trim()
        : 'Analysis generated from visible label data. Review the full physical package before use.',
  };
}

export function extractProductBenefits(report: ProductReport): string[] {
  const explicit = [
    ...(report.product_insights.benefits || []),
    ...(report.product_insights.potential_strengths || []),
  ];
  const unique = Array.from(new Set(explicit.map((s) => s.trim()).filter(Boolean)));
  if (unique.length > 0) return unique;

  const derived = report.ingredients
    .flatMap((ing) => ing.potential_benefits || [])
    .map((s) => s.trim())
    .filter(Boolean);
  return Array.from(new Set(derived)).slice(0, 4);
}

export function extractProductDrawbacks(report: ProductReport): string[] {
  const explicit = [
    ...(report.product_insights.drawbacks || []),
    ...(report.product_insights.limitations || []),
  ];
  const unique = Array.from(new Set(explicit.map((s) => s.trim()).filter(Boolean)));
  if (unique.length > 0) return unique;

  const derived = [
    ...report.allergens.explicitly_declared.map((a) => `Contains declared allergen: ${a}.`),
    ...report.allergens.potential_sensitivity_triggers.slice(0, 2).map(
      (t) => `Potential sensitivity trigger present: ${t}.`
    ),
    ...report.ingredients.flatMap((ing) => ing.concerns || []).slice(0, 2),
  ]
    .map((s) => s.trim())
    .filter(Boolean);
  return Array.from(new Set(derived)).slice(0, 4);
}

export function validateAndNormalizeIngredientLookup(
  raw: unknown,
  query: string
): IngredientLookupResult {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    name:
      typeof data.name === 'string' && data.name.trim()
        ? data.name.trim()
        : query.trim(),
    otherNames: asStringArray(data.otherNames),
    whatItIs:
      typeof data.whatItIs === 'string' && data.whatItIs.trim()
        ? data.whatItIs.trim()
        : 'Detailed characterization is limited for this query.',
    commonPurpose:
      typeof data.commonPurpose === 'string' && data.commonPurpose.trim()
        ? data.commonPurpose.trim()
        : 'Context-dependent role in consumer formulations.',
    commonUses: asStringArray(data.commonUses),
    potentialBenefits: asStringArray(data.potentialBenefits),
    knownLimitations: asStringArray(data.knownLimitations),
    sensitivitiesAndPrecautions: asStringArray(data.sensitivitiesAndPrecautions),
    uncertaintyNote:
      typeof data.uncertaintyNote === 'string' && data.uncertaintyNote.trim()
        ? data.uncertaintyNote.trim()
        : 'Individual responses vary; verify concentration and formulation context on the specific product label.',
  };
}

export function detectFragranceIngredients(report: ProductReport): string[] {
  const matches = new Set<string>();
  for (const ing of report.ingredients) {
    const lower = ing.name.toLowerCase();
    if (FRAGRANCE_MARKERS.some((marker) => lower.includes(marker))) {
      matches.add(ing.name);
    }
  }
  for (const trig of report.allergens.potential_sensitivity_triggers) {
    const lower = trig.toLowerCase();
    if (
      lower.includes('fragrance') ||
      lower.includes('essential oil') ||
      FRAGRANCE_MARKERS.some((marker) => lower.includes(marker))
    ) {
      matches.add(trig);
    }
  }
  return Array.from(matches);
}

export function detectAvoidedAllergensInReport(
  report: ProductReport,
  avoidedAllergens: string[]
): string[] {
  if (!avoidedAllergens.length) return [];
  const haystack = [
    ...report.ingredients.map((i) => i.name),
    ...report.allergens.explicitly_declared,
    ...report.allergens.potential_sensitivity_triggers,
  ].map((s) => s.toLowerCase());

  const found: string[] = [];
  for (const allergen of avoidedAllergens) {
    const needle = allergen.trim().toLowerCase();
    if (!needle) continue;
    if (haystack.some((entry) => entry.includes(needle))) {
      found.push(allergen);
    }
  }
  return found;
}

export function detectAnimalDerivedIngredients(report: ProductReport): string[] {
  const matches: string[] = [];
  for (const ing of report.ingredients) {
    const lower = ing.name.toLowerCase();
    if (ANIMAL_DERIVED_MARKERS.some((marker) => lower.includes(marker))) {
      matches.push(ing.name);
    }
  }
  return matches;
}

export function hasVeganClaim(report: ProductReport): boolean {
  return report.marketing_claims.some((c) => c.claim.toLowerCase().includes('vegan'));
}

export function computeDeterministicComparison(
  productA: ProductReport,
  productB: ProductReport,
  preferences: UserPreferences
): ComparisonSummary {
  const mapA = new Map<string, string>();
  const mapB = new Map<string, string>();

  for (const ing of productA.ingredients) {
    const norm = normalizeIngredientName(ing.name);
    if (norm && !mapA.has(norm)) mapA.set(norm, ing.name);
  }
  for (const ing of productB.ingredients) {
    const norm = normalizeIngredientName(ing.name);
    if (norm && !mapB.has(norm)) mapB.set(norm, ing.name);
  }

  const sharedIngredients: string[] = [];
  const uniqueToA: string[] = [];
  const uniqueToB: string[] = [];

  for (const [norm, displayName] of mapA.entries()) {
    if (mapB.has(norm)) {
      sharedIngredients.push(displayName);
    } else {
      uniqueToA.push(displayName);
    }
  }
  for (const [norm, displayName] of mapB.entries()) {
    if (!mapA.has(norm)) {
      uniqueToB.push(displayName);
    }
  }

  const preferenceAlignment: PreferenceMatchItem[] = [];
  let scoreA = 0;
  let scoreB = 0;
  const reasoning: string[] = [];

  if (preferences.fragranceFree) {
    const fragA = detectFragranceIngredients(productA);
    const fragB = detectFragranceIngredients(productB);
    const statusA: AlignmentSignal = fragA.length === 0 ? 'match' : 'consideration';
    const statusB: AlignmentSignal = fragB.length === 0 ? 'match' : 'consideration';
    if (statusA === 'match') scoreA += 2;
    else scoreA -= 2;
    if (statusB === 'match') scoreB += 2;
    else scoreB -= 2;

    preferenceAlignment.push({
      preference: 'Fragrance-free preference',
      productAStatus: statusA,
      productADetail:
        fragA.length === 0
          ? 'No fragrance or aromatic essential oil ingredients detected in visible list.'
          : `Contains fragrance/aromatic compounds: ${fragA.join(', ')}.`,
      productBStatus: statusB,
      productBDetail:
        fragB.length === 0
          ? 'No fragrance or aromatic essential oil ingredients detected in visible list.'
          : `Contains fragrance/aromatic compounds: ${fragB.join(', ')}.`,
    });

    if (fragA.length === 0 && fragB.length > 0) {
      reasoning.push(
        `${productA.product.name} aligns with your fragrance-free preference, whereas ${productB.product.name} lists ${fragB.slice(0, 2).join(', ')}.`
      );
    } else if (fragB.length === 0 && fragA.length > 0) {
      reasoning.push(
        `${productB.product.name} aligns with your fragrance-free preference, whereas ${productA.product.name} lists ${fragA.slice(0, 2).join(', ')}.`
      );
    } else if (fragA.length > 0 && fragB.length > 0) {
      reasoning.push(
        `Both products appear to contain fragrance or aromatic essential oil components, which conflicts with a fragrance-free preference.`
      );
    } else {
      reasoning.push(
        `Neither product lists fragrance ingredients in the visible text, though undeclared masking scents cannot be ruled out without full packaging verification.`
      );
    }
  }

  const combinedAvoided = Array.from(
    new Set([
      ...(preferences.avoidedAllergens || []),
      ...(preferences.avoidedIngredients || []),
    ])
  );

  if (combinedAvoided.length > 0) {
    const hitsA = detectAvoidedAllergensInReport(productA, combinedAvoided);
    const hitsB = detectAvoidedAllergensInReport(productB, combinedAvoided);
    const statusA: AlignmentSignal = hitsA.length === 0 ? 'match' : 'consideration';
    const statusB: AlignmentSignal = hitsB.length === 0 ? 'match' : 'consideration';

    if (statusA === 'match') scoreA += 3;
    else scoreA -= 3;
    if (statusB === 'match') scoreB += 3;
    else scoreB -= 3;

    preferenceAlignment.push({
      preference: `Avoid: ${combinedAvoided.join(', ')}`,
      productAStatus: statusA,
      productADetail:
        hitsA.length === 0
          ? 'None of your listed ingredients to avoid were detected in visible text.'
          : `Lists matching avoided items: ${hitsA.join(', ')}.`,
      productBStatus: statusB,
      productBDetail:
        hitsB.length === 0
          ? 'None of your listed ingredients to avoid were detected in visible text.'
          : `Lists matching avoided items: ${hitsB.join(', ')}.`,
    });

    if (hitsA.length === 0 && hitsB.length > 0) {
      reasoning.push(
        `${productB.product.name} contains ${hitsB.join(', ')} from your avoid list; ${productA.product.name} shows no visible match.`
      );
    } else if (hitsB.length === 0 && hitsA.length > 0) {
      reasoning.push(
        `${productA.product.name} contains ${hitsA.join(', ')} from your avoid list; ${productB.product.name} shows no visible match.`
      );
    } else if (hitsA.length > 0 && hitsB.length > 0) {
      reasoning.push(
        `Both products match items on your avoid list (${Array.from(new Set([...hitsA, ...hitsB])).join(', ')}).`
      );
    }
  }

  if (preferences.minimalIngredients) {
    const countA = productA.ingredients.length;
    const countB = productB.ingredients.length;
    const diff = Math.abs(countA - countB);
    let statusA: AlignmentSignal = 'neutral';
    let statusB: AlignmentSignal = 'neutral';

    if (countA < countB && diff >= 2) {
      statusA = 'match';
      statusB = 'consideration';
      scoreA += 1;
      reasoning.push(
        `${productA.product.name} has a shorter visible ingredient list (${countA} vs. ${countB} ingredients), aligning closer to minimal formulation preferences.`
      );
    } else if (countB < countA && diff >= 2) {
      statusB = 'match';
      statusA = 'consideration';
      scoreB += 1;
      reasoning.push(
        `${productB.product.name} has a shorter visible ingredient list (${countB} vs. ${countA} ingredients), aligning closer to minimal formulation preferences.`
      );
    } else {
      reasoning.push(
        `Both formulations have similar ingredient counts (${countA} vs. ${countB}).`
      );
    }

    preferenceAlignment.push({
      preference: 'Minimal ingredient formulation',
      productAStatus: statusA,
      productADetail: `${countA} identified ingredients.`,
      productBStatus: statusB,
      productBDetail: `${countB} identified ingredients.`,
    });
  }

  if (preferences.veganClaimsOnly) {
    const animalA = detectAnimalDerivedIngredients(productA);
    const animalB = detectAnimalDerivedIngredients(productB);
    const claimA = hasVeganClaim(productA);
    const claimB = hasVeganClaim(productB);

    const statusA: AlignmentSignal =
      animalA.length > 0 ? 'consideration' : claimA ? 'match' : 'neutral';
    const statusB: AlignmentSignal =
      animalB.length > 0 ? 'consideration' : claimB ? 'match' : 'neutral';

    if (statusA === 'match') scoreA += 1;
    if (statusA === 'consideration') scoreA -= 1;
    if (statusB === 'match') scoreB += 1;
    if (statusB === 'consideration') scoreB -= 1;

    preferenceAlignment.push({
      preference: 'Vegan-aligned formulation',
      productAStatus: statusA,
      productADetail:
        animalA.length > 0
          ? `Contains potentially animal-derived ingredient: ${animalA.join(', ')}.`
          : claimA
          ? 'Includes visible vegan claim and no animal-derived indicators found.'
          : 'No explicit vegan certification visible; verify sourcing with manufacturer.',
      productBStatus: statusB,
      productBDetail:
        animalB.length > 0
          ? `Contains potentially animal-derived ingredient: ${animalB.join(', ')}.`
          : claimB
          ? 'Includes visible vegan claim and no animal-derived indicators found.'
          : 'No explicit vegan certification visible; verify sourcing with manufacturer.',
    });
  }

  if (preferences.budgetConscious) {
    preferenceAlignment.push({
      preference: 'Budget-conscious focus',
      productAStatus: 'neutral',
      productADetail:
        'Retail price is not printed on ingredient labels; compare unit volume and price at point of sale.',
      productBStatus: 'neutral',
      productBDetail:
        'Retail price is not printed on ingredient labels; compare unit volume and price at point of sale.',
    });
  }

  if (preferenceAlignment.length === 0) {
    preferenceAlignment.push({
      preference: 'General comparison (no personal filters active)',
      productAStatus: 'neutral',
      productADetail: `${productA.ingredients.length} ingredients analyzed · ${productA.allergens.explicitly_declared.length} declared allergens`,
      productBStatus: 'neutral',
      productBDetail: `${productB.ingredients.length} ingredients analyzed · ${productB.allergens.explicitly_declared.length} declared allergens`,
    });
    reasoning.push(
      `With no specific personal preference filters enabled, both products offer distinct formulation profiles across ${sharedIngredients.length} shared and ${uniqueToA.length + uniqueToB.length} unique ingredients.`
    );
  }

  let recommendedSide: ComparisonSummary['verdict']['recommendedSide'] = 'Balanced';
  let headline = 'Both products present trade-offs depending on your priorities.';

  if (scoreA > scoreB) {
    recommendedSide = 'A';
    headline = `${productA.product.name} may better align with your stated preferences.`;
  } else if (scoreB > scoreA) {
    recommendedSide = 'B';
    headline = `${productB.product.name} may better align with your stated preferences.`;
  }

  const missingOrUncertainInfo = Array.from(
    new Set([
      ...productA.product_insights.missing_information.map(
        (m) => `${productA.product.name}: ${m}`
      ),
      ...productB.product_insights.missing_information.map(
        (m) => `${productB.product.name}: ${m}`
      ),
      ...productA.allergens.uncertain_information.map(
        (m) => `${productA.product.name}: ${m}`
      ),
      ...productB.allergens.uncertain_information.map(
        (m) => `${productB.product.name}: ${m}`
      ),
    ])
  );

  const importantDifferences: string[] = [
    `${productA.product.name} lists ${productA.ingredients.length} ingredients (${uniqueToA.length} unique), while ${productB.product.name} lists ${productB.ingredients.length} ingredients (${uniqueToB.length} unique).`,
  ];

  if (productA.product.category !== productB.product.category) {
    importantDifferences.push(
      `Categories differ: ${productA.product.category} vs. ${productB.product.category}.`
    );
  }

  const declaredA = productA.allergens.explicitly_declared;
  const declaredB = productB.allergens.explicitly_declared;
  if (declaredA.length !== declaredB.length || declaredA.join() !== declaredB.join()) {
    importantDifferences.push(
      `Declared allergens differ: ${declaredA.length ? declaredA.join(', ') : 'None declared'} vs. ${declaredB.length ? declaredB.join(', ') : 'None declared'}.`
    );
  }

  return {
    sharedIngredients,
    uniqueToA,
    uniqueToB,
    functionComparison: `${productA.product.name} focuses on ${productA.product_insights.main_functional_ingredients.slice(0, 3).join(', ') || 'its base ingredients'}, while ${productB.product.name} emphasizes ${productB.product_insights.main_functional_ingredients.slice(0, 3).join(', ') || 'its base ingredients'}.`,
    allergenComparison: `${productA.product.name} declares ${declaredA.length ? declaredA.join(', ') : 'no explicit allergens on the visible label'}; ${productB.product.name} declares ${declaredB.length ? declaredB.join(', ') : 'no explicit allergens on the visible label'}.`,
    sensitivityComparison: `${productA.product.name} has ${productA.allergens.potential_sensitivity_triggers.length} potential sensitivity considerations; ${productB.product.name} has ${productB.allergens.potential_sensitivity_triggers.length}.`,
    purposeComparison: `${productA.product.purpose} Compared with: ${productB.product.purpose}`,
    importantDifferences,
    missingOrUncertainInfo,
    preferenceAlignment,
    verdict: {
      recommendedSide,
      headline,
      reasoning,
      caveat:
        'Neither product can be declared universally suitable. Verify the complete physical packaging, concentrations, and any allergy warnings before purchase or use.',
    },
    aiEnhanced: false,
  };
}
