export type NavView =
  | 'dashboard'
  | 'analyze'
  | 'compare'
  | 'ask'
  | 'products'
  | 'history'
  | 'comparisons'
  | 'ingredients'
  | 'favorites'
  | 'insights'
  | 'notifications'
  | 'settings'
  | 'profile'
  | 'about';

export type ProductCategory =
  | 'Skincare & Cosmetics'
  | 'Food & Beverages'
  | 'Haircare'
  | 'Personal Care'
  | 'Household Cleaning'
  | 'Supplements & Other';

export type ConcernLevel =
  | 'Low concern based on available information'
  | 'Possible sensitivity consideration'
  | 'Requires additional context'
  | 'Insufficient information';

export type ConfidenceLevel = 'High' | 'Moderate' | 'Partial' | 'Uncertain';

export interface AnalyzedIngredient {
  name: string;
  purpose: string;
  simple_explanation: string;
  why_manufacturers_use_it: string;
  category: string;
  potential_benefits: string[];
  concerns: string[];
  usage_considerations: string[];
  concern_level: ConcernLevel;
  confidence: ConfidenceLevel | string;
}

export interface ProductOverviewInfo {
  name: string;
  brand: string;
  category: ProductCategory | string;
  product_type: string;
  purpose: string;
  target_use: string;
  intended_consumer: string;
  confidence: ConfidenceLevel | string;
}

export interface AllergenBreakdown {
  explicitly_declared: string[];
  potential_sensitivity_triggers: string[];
  uncertain_information: string[];
}

export interface ProductInsights {
  main_functional_ingredients: string[];
  benefits?: string[];
  drawbacks?: string[];
  potential_strengths: string[];
  limitations: string[];
  missing_information: string[];
}

export interface MarketingClaimEvaluation {
  claim: string;
  claim_type: 'Manufacturer Claim' | 'Label Statement';
  ai_interpretation: string;
  evidence_status:
    | 'Supported by visible ingredients'
    | 'Partially supported'
    | 'Cannot be verified from label alone';
}

export interface TechnicalTerm {
  term: string;
  plain_english: string;
}

export interface ProductReport {
  id: string;
  ownerId?: string;
  title?: string;
  createdAt: string;
  updatedAt?: string;
  isSample?: boolean;
  sampleLabel?: string;
  imageUrl?: string;
  imageUrls?: string[];
  thumbnailUrl?: string;
  linkedProductId?: string;
  originalExtractedText?: string;
  extractedText: string;
  userCorrected?: boolean;
  notes?: string;
  analysisVersion?: string;
  product: ProductOverviewInfo;
  ingredients: AnalyzedIngredient[];
  allergens: AllergenBreakdown;
  product_insights: ProductInsights;
  marketing_claims: MarketingClaimEvaluation[];
  technical_terms: TechnicalTerm[];
  overall_summary: string;
}

export interface ExtractionResult {
  productName: string;
  brand: string;
  category: ProductCategory | string;
  productType: string;
  visibleClaims: string[];
  explicitlyDeclaredAllergens: string[];
  extractedIngredients: string[];
  uncertainSegments: string[];
  rawExtractedText: string;
  extractionConfidence: ConfidenceLevel | string;
  imageQualityNote: string;
}

export interface UserPreferences {
  fragranceFree: boolean;
  avoidedAllergens: string[];
  avoidedIngredients?: string[];
  minimalIngredients: boolean;
  veganClaimsOnly: boolean;
  budgetConscious: boolean;
  preferredCategories: ProductCategory[];
  otherPreferencesNote?: string;
  preferredComparisonFocus?: 'balanced' | 'allergens' | 'minimal' | 'allergen' | 'sensitive-skin';
  explanationDepth?: 'simple' | 'detailed';
  beginnerTerminology?: boolean;
  reportLayout?: 'detailed' | 'compact';
  preferredReportLayout?: 'detailed' | 'compact';
  notificationsEnabled?: boolean;
}

export type AlignmentSignal = 'match' | 'neutral' | 'consideration';

export interface PreferenceMatchItem {
  preference: string;
  productAStatus: AlignmentSignal;
  productADetail: string;
  productBStatus: AlignmentSignal;
  productBDetail: string;
}

export interface ComparisonSummary {
  sharedIngredients: string[];
  uniqueToA: string[];
  uniqueToB: string[];
  functionComparison: string;
  allergenComparison: string;
  sensitivityComparison: string;
  purposeComparison: string;
  importantDifferences: string[];
  missingOrUncertainInfo: string[];
  preferenceAlignment: PreferenceMatchItem[];
  verdict: {
    recommendedSide: 'A' | 'B' | 'Balanced' | 'Insufficient Info';
    headline: string;
    reasoning: string[];
    caveat: string;
  };
  aiEnhanced?: boolean;
}

export interface IngredientLookupResult {
  name: string;
  otherNames: string[];
  whatItIs: string;
  commonPurpose: string;
  commonUses: string[];
  potentialBenefits: string[];
  knownLimitations: string[];
  sensitivitiesAndPrecautions: string[];
  uncertaintyNote: string;
  isSample?: boolean;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  providerId?: string;
  bio?: string;
  dietaryNotes?: string;
  skinType?: string;
  onboardingCompleted?: boolean;
  createdAt: string;
  updatedAt: string;
  lastActiveAt?: string;
}

export interface SavedProduct {
  id: string;
  ownerId: string;
  name: string;
  brand: string;
  category: ProductCategory | string;
  imageUrl: string;
  ingredients: string[];
  notes: string;
  isFavorite: boolean;
  latestAnalysisId?: string;
  lastAnalyzedAt?: string;
  searchTokens?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ComparisonRecord {
  id: string;
  ownerId: string;
  title: string;
  productAId: string;
  productBId: string;
  productAName: string;
  productBName: string;
  productASnapshot: ProductReport;
  productBSnapshot: ProductReport;
  preferencesSnapshot: UserPreferences;
  summary: ComparisonSummary;
  createdAt: string;
  updatedAt: string;
}

export interface FavoriteItem {
  id: string;
  ownerId: string;
  kind: 'product' | 'ingredient';
  itemId: string;
  name: string;
  purpose?: string;
  category?: string;
  explanation?: string;
  relatedProductIds?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ActivityEntry {
  id: string;
  ownerId: string;
  actionType:
    | 'analysis_created'
    | 'comparison_saved'
    | 'product_saved'
    | 'favorite_added'
    | 'preferences_updated'
    | 'profile_updated';
  title: string;
  subtitle: string;
  targetId?: string;
  imageUrl?: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  ownerId: string;
  type: 'analysis_complete' | 'allergen_alert' | 'comparison_saved' | 'system';
  title: string;
  message: string;
  read: boolean;
  targetView?: NavView;
  targetId?: string;
  createdAt: string;
}

export interface AskAssistantCitation {
  type: 'analysis' | 'savedProduct' | 'comparison' | 'favorite';
  id: string;
  title: string;
}

export interface AskAssistantResponse {
  answer: string;
  factsUsed: string[];
  interpretationNote: string;
  citedItems: AskAssistantCitation[];
  hasSufficientData: boolean;
}

export interface PersonalInsights {
  totalAnalyses: number;
  totalComparisons: number;
  totalSavedProducts: number;
  totalFavorites: number;
  hasSufficientData: boolean;
  mostFrequentIngredients: Array<{ name: string; count: number; percentage: number }>;
  mostAnalyzedCategories: Array<{ category: string; count: number; percentage: number }>;
  analysesOverTime: Array<{ dateLabel: string; count: number }>;
  commonlyFlaggedAllergens: Array<{ allergen: string; count: number }>;
  sharedIngredientPairs: Array<{
    productA: string;
    productB: string;
    sharedCount: number;
    sampleShared: string[];
  }>;
  mostSavedIngredients: Array<{ name: string; productCount: number }>;
}
