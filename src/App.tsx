import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { CheckCircle2, LogIn, Search, Sparkles } from 'lucide-react';
import { AnalyzeView } from './components/AnalyzeView';
import { AskAssistantView } from './components/AskAssistantView';
import { AuthView } from './components/AuthView';
import { CompareView } from './components/CompareView';
import { ComparisonHistoryView } from './components/ComparisonHistoryView';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FavoritesView } from './components/FavoritesView';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { HistoryView } from './components/HistoryView';
import { IngredientSearchDrawer } from './components/IngredientSearchDrawer';
import { MyIngredientsView } from './components/MyIngredientsView';
import { MyInsightsView } from './components/MyInsightsView';
import { MyProductsView } from './components/MyProductsView';
import { NotificationsView } from './components/NotificationsView';
import { ProfileView } from './components/ProfileView';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import type { InputMode } from './components/UploadZone';
import { SAMPLE_REPORTS } from './data/samples';
import { auth, isFirebaseConfigured } from './firebase';
import {
  deleteAccountWithCleanup,
  ensureUserProfileDocument,
  signInWithGoogle,
  signOutUser,
  updateUserDisplayName,
} from './services/authService';
import {
  createNotification,
  deleteAnalysisRecord,
  deleteComparisonRecord,
  deleteFavoriteItem,
  deleteMultipleAnalyses,
  deleteNotification,
  deleteSavedProduct,
  exportAllUserAccountData,
  fetchAnalysesPage,
  fetchComparisonsPage,
  fetchDashboardCounts,
  fetchFavorites,
  fetchNotifications,
  fetchRecentActivity,
  fetchSavedProducts,
  fetchUserPreferences,
  markAllNotificationsRead,
  markNotificationRead,
  recordActivity,
  renameComparisonRecord,
  saveAnalysisRecord,
  saveComparisonRecord,
  saveFavoriteItem,
  saveProductToLibrary,
  saveUserPreferencesDoc,
  updateAnalysisRecord,
  updateSavedProduct,
} from './services/firestoreService';
import { uploadLabelImages } from './services/storageService';
import type {
  ActivityEntry,
  ComparisonRecord,
  FavoriteItem,
  IngredientLookupResult,
  NavView,
  NotificationItem,
  ProductCategory,
  ProductReport,
  SavedProduct,
  UserPreferences,
  UserProfile,
} from './types/labellens';
import type { GlobalSearchMatch } from './utils/assistantRetrieval';
import { exportAccountDataAsJson } from './utils/exportReport';
import type { ProcessedImage } from './utils/image';
import { normalizeIngredientName } from './utils/labellensLogic';
import {
  addReportToHistory,
  loadHistory,
  loadPreferences,
  removeReportFromHistory,
  savePreferences,
} from './utils/storage';
import type { QueryDocumentSnapshot } from 'firebase/firestore';

function WorkspaceApp() {
  // Authentication state
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isGuestPreview, setIsGuestPreview] = useState(false);

  // Navigation & Draft State
  const [activeView, setActiveView] = useState<NavView>('dashboard');
  const [inputMode, setInputMode] = useState<InputMode>('image');
  const [selectedImages, setSelectedImages] = useState<ProcessedImage[]>([]);
  const [manualIngredients, setManualIngredients] = useState('');
  const [manualProductName, setManualProductName] = useState('');
  const [manualBrand, setManualBrand] = useState('');
  const [manualCategory, setManualCategory] = useState<ProductCategory>('Skincare & Cosmetics');
  const [linkedProductId, setLinkedProductId] = useState('');
  const [extractionTrigger, setExtractionTrigger] = useState(0);

  // User Cloud / Local Data
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences>(() => loadPreferences());
  const [analyses, setAnalyses] = useState<ProductReport[]>(() => loadHistory());
  const [analysesCursor, setAnalysesCursor] = useState<QueryDocumentSnapshot | null>(null);
  const [hasMoreAnalyses, setHasMoreAnalyses] = useState(false);
  const [loadingMoreAnalyses, setLoadingMoreAnalyses] = useState(false);

  const [comparisons, setComparisons] = useState<ComparisonRecord[]>([]);
  const [savedProducts, setSavedProducts] = useState<SavedProduct[]>([]);
  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [dashboardCounts, setDashboardCounts] = useState({
    analyses: 0,
    comparisons: 0,
    savedProducts: 0,
    favorites: 0,
  });

  // Active Views & Drawers
  const [activeReport, setActiveReport] = useState<ProductReport | null>(null);
  const [cloudSavingStatus, setCloudSavingStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [compareProductA, setCompareProductA] = useState<ProductReport | null>(null);
  const [compareProductB, setCompareProductB] = useState<ProductReport | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchContext, setSearchContext] = useState<string | undefined>(undefined);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!toastMessage) return;
    const id = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(id);
  }, [toastMessage]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeView, activeReport?.id]);

  // Listen to Firebase Auth State
  useEffect(() => {
    if (!isFirebaseConfigured) {
      setAuthReady(true);
      return;
    }

    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        setIsGuestPreview(false);
        void loadUserWorkspace(user);
      } else {
        setUserProfile(null);
        setComparisons([]);
        setSavedProducts([]);
        setFavorites([]);
        setActivity([]);
        setNotifications([]);
      }
    });

    return () => unsub();
  }, []);

  async function loadUserWorkspace(user: User) {
    try {
      const profile = await ensureUserProfileDocument(user);
      setUserProfile(profile);

      const [
        cloudPrefs,
        analysesPage,
        compPage,
        productsList,
        favsList,
        actList,
        notifList,
        counts,
      ] = await Promise.all([
        fetchUserPreferences(user.uid),
        fetchAnalysesPage(user.uid, 20),
        fetchComparisonsPage(user.uid, 20),
        fetchSavedProducts(user.uid, 60),
        fetchFavorites(user.uid, 80),
        fetchRecentActivity(user.uid, 20),
        fetchNotifications(user.uid, 30),
        fetchDashboardCounts(user.uid),
      ]);

      setPreferences(cloudPrefs);
      savePreferences(cloudPrefs);
      setAnalyses(analysesPage.items);
      setAnalysesCursor(analysesPage.lastDoc);
      setHasMoreAnalyses(analysesPage.hasMore);
      setComparisons(compPage.items);
      setSavedProducts(productsList);
      setFavorites(favsList);
      setActivity(actList);
      setNotifications(notifList);
      setDashboardCounts(counts);
    } catch (err) {
      console.error('Error loading user workspace:', err);
      setToastMessage('Signed in, though some cloud workspace records could not be loaded.');
    }
  }

  async function handleGoogleSignIn() {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to complete Google Sign-In.'
      );
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSignOut() {
    await signOutUser();
    setIsGuestPreview(false);
    setActiveReport(null);
    setActiveView('dashboard');
  }

  const savedIngredientKeys = useMemo(() => {
    const keys = new Set<string>();
    favorites
      .filter((f) => f.kind === 'ingredient')
      .forEach((f) => keys.add(normalizeIngredientName(f.name)));
    return keys;
  }, [favorites]);

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  // Instant Report Display + Asynchronous Non-Blocking Cloud Sync
  async function handleReportGenerated(
    report: ProductReport,
    sourceImages: ProcessedImage[],
    linkedProdId?: string
  ) {
    // 1. Show full report IMMEDIATELY without waiting on Firebase Storage or Firestore!
    setActiveReport(report);

    if (report.isSample) return;

    if (!firebaseUser || isGuestPreview) {
      const updated = addReportToHistory(report);
      setAnalyses(updated);
      setToastMessage(`Saved "${report.product.name}" to local browser history.`);
      return;
    }

    const uid = firebaseUser.uid;
    setCloudSavingStatus('saving');

    void (async () => {
      try {
        let imageUrls: string[] = [];
        let uploadedThumb = '';
        if (sourceImages.length > 0) {
          try {
            const media = await uploadLabelImages(uid, sourceImages);
            imageUrls = media.imageUrls;
            uploadedThumb = media.thumbnailUrl;
          } catch {
            imageUrls = [];
          }
        }

        const primaryThumbnail =
          uploadedThumb || sourceImages[0]?.thumbnailDataUrl || report.thumbnailUrl || report.imageUrl || '';

        const saved = await saveAnalysisRecord(uid, {
          ...report,
          imageUrls: imageUrls.length > 0 ? imageUrls : report.imageUrls,
          thumbnailUrl: primaryThumbnail,
          imageUrl: imageUrls[0] || primaryThumbnail || report.imageUrl,
          linkedProductId: linkedProdId || report.linkedProductId,
        });

        setAnalyses((prev) => [saved, ...prev.filter((a) => a.id !== saved.id)]);
        setActiveReport((prev) => (prev && prev.id === report.id ? saved : prev));
        setDashboardCounts((c) => ({ ...c, analyses: c.analyses + 1 }));

        if (linkedProdId) {
          const existingProd = savedProducts.find((p) => p.id === linkedProdId);
          if (existingProd) {
            await updateSavedProduct(uid, linkedProdId, {
              latestAnalysisId: saved.id,
              lastAnalyzedAt: saved.createdAt,
              ingredients: saved.ingredients.map((i) => i.name),
            });
            setSavedProducts((prev) =>
              prev.map((p) =>
                p.id === linkedProdId
                  ? {
                      ...p,
                      latestAnalysisId: saved.id,
                      lastAnalyzedAt: saved.createdAt,
                      ingredients: saved.ingredients.map((i) => i.name),
                    }
                  : p
              )
            );
          }
        }

        const [act, notif] = await Promise.all([
          recordActivity(uid, {
            actionType: 'analysis_created',
            title: `Analyzed ${saved.product.name}`,
            subtitle: `${saved.product.category} · ${saved.ingredients.length} ingredients`,
            targetId: saved.id,
            imageUrl: saved.thumbnailUrl || saved.imageUrl,
          }),
          preferences.notificationsEnabled !== false
            ? createNotification(uid, {
                type:
                  saved.allergens.explicitly_declared.length > 0
                    ? 'allergen_alert'
                    : 'analysis_complete',
                title:
                  saved.allergens.explicitly_declared.length > 0
                    ? `Allergen Notice: ${saved.product.name}`
                    : `Analysis Saved: ${saved.product.name}`,
                message:
                  saved.allergens.explicitly_declared.length > 0
                    ? `Detected declared allergens: ${saved.allergens.explicitly_declared.join(', ')}.`
                    : `${saved.ingredients.length} ingredients analyzed and saved to your cloud workspace.`,
                targetView: 'analyze',
                targetId: saved.id,
              })
            : Promise.resolve(null),
        ]);

        setActivity((prev) => [act, ...prev].slice(0, 20));
        if (notif) setNotifications((prev) => [notif, ...prev]);
        setCloudSavingStatus('saved');
      } catch (err) {
        console.error('Failed saving analysis to Firestore:', err);
        setCloudSavingStatus('error');
        setToastMessage('Report ready, though cloud sync could not complete.');
      }
    })();
  }

  async function handleSavePreferences(next: UserPreferences) {
    setPreferences(next);
    savePreferences(next);
    if (firebaseUser && !isGuestPreview) {
      await saveUserPreferencesDoc(firebaseUser.uid, next);
      const act = await recordActivity(firebaseUser.uid, {
        actionType: 'preferences_updated',
        title: 'Updated personal preferences',
        subtitle: `${next.avoidedAllergens.length} avoided allergens configured`,
      });
      setActivity((prev) => [act, ...prev].slice(0, 20));
    }
    setToastMessage('Preferences saved.');
  }

  async function handleToggleFavoriteProduct(report: ProductReport) {
    if (!firebaseUser || isGuestPreview) return;
    const uid = firebaseUser.uid;
    const favId = `fav_prod_${report.id}`;
    const existing = favorites.find((f) => f.id === favId);

    if (existing) {
      await deleteFavoriteItem(uid, favId);
      setFavorites((prev) => prev.filter((f) => f.id !== favId));
      setDashboardCounts((c) => ({ ...c, favorites: Math.max(0, c.favorites - 1) }));
      setToastMessage(`Removed "${report.product.name}" from Favorites.`);
    } else {
      const created = await saveFavoriteItem(uid, {
        id: favId,
        kind: 'product',
        itemId: report.id,
        name: report.product.name,
        category: report.product.category,
        purpose: report.product.purpose,
      });
      setFavorites((prev) => [created, ...prev]);
      setDashboardCounts((c) => ({ ...c, favorites: c.favorites + 1 }));
      const act = await recordActivity(uid, {
        actionType: 'favorite_added',
        title: `Favorited ${report.product.name}`,
        subtitle: report.product.category,
        targetId: report.id,
      });
      setActivity((prev) => [act, ...prev].slice(0, 20));
      setToastMessage(`Added "${report.product.name}" to Favorites.`);
    }
  }

  async function handleSaveProductToLibrary(report: ProductReport) {
    if (!firebaseUser || isGuestPreview) return;
    const uid = firebaseUser.uid;
    const existing = savedProducts.find(
      (p) =>
        p.latestAnalysisId === report.id ||
        p.name.toLowerCase() === report.product.name.toLowerCase()
    );
    if (existing) {
      await updateSavedProduct(uid, existing.id, {
        latestAnalysisId: report.id,
        lastAnalyzedAt: report.createdAt,
        ingredients: report.ingredients.map((i) => i.name),
      });
      setSavedProducts((prev) =>
        prev.map((p) =>
          p.id === existing.id
            ? {
                ...p,
                latestAnalysisId: report.id,
                lastAnalyzedAt: report.createdAt,
                ingredients: report.ingredients.map((i) => i.name),
              }
            : p
        )
      );
      setToastMessage(`Updated "${report.product.name}" in My Products.`);
      return;
    }

    const created = await saveProductToLibrary(uid, {
      name: report.product.name,
      brand: report.product.brand,
      category: report.product.category,
      imageUrl: report.thumbnailUrl || report.imageUrl || '',
      ingredients: report.ingredients.map((i) => i.name),
      notes: report.notes || '',
      isFavorite: false,
      latestAnalysisId: report.id,
      lastAnalyzedAt: report.createdAt,
    });
    setSavedProducts((prev) => [created, ...prev]);
    setDashboardCounts((c) => ({ ...c, savedProducts: c.savedProducts + 1 }));

    const [act, notif] = await Promise.all([
      recordActivity(uid, {
        actionType: 'product_saved',
        title: `Saved ${created.name} to Library`,
        subtitle: created.category,
        targetId: created.id,
      }),
      preferences.notificationsEnabled !== false
        ? createNotification(uid, {
            type: 'system',
            title: 'Product Saved to Library',
            message: `${created.name} is now organized in My Products.`,
            targetView: 'products',
            targetId: created.id,
          })
        : Promise.resolve(null),
    ]);
    setActivity((prev) => [act, ...prev].slice(0, 20));
    if (notif) setNotifications((prev) => [notif, ...prev]);
    setToastMessage(`Saved "${report.product.name}" to My Products.`);
  }

  async function handleToggleFavoriteIngredient(ing: {
    name: string;
    purpose: string;
    category: string;
    explanation: string;
    productId: string;
  }) {
    if (!firebaseUser || isGuestPreview) return;
    const uid = firebaseUser.uid;
    const norm = normalizeIngredientName(ing.name);
    const favId = `fav_ing_${norm.replace(/[^a-z0-9]+/g, '_')}`;
    const existing = favorites.find(
      (f) => f.kind === 'ingredient' && normalizeIngredientName(f.name) === norm
    );

    if (existing) {
      await deleteFavoriteItem(uid, existing.id);
      setFavorites((prev) => prev.filter((f) => f.id !== existing.id));
      setDashboardCounts((c) => ({ ...c, favorites: Math.max(0, c.favorites - 1) }));
      setToastMessage(`Removed ${ing.name} from My Ingredients.`);
    } else {
      const created = await saveFavoriteItem(uid, {
        id: favId,
        kind: 'ingredient',
        itemId: norm,
        name: ing.name,
        purpose: ing.purpose,
        category: ing.category,
        explanation: ing.explanation,
        relatedProductIds: ing.productId ? [ing.productId] : [],
      });
      setFavorites((prev) => [created, ...prev]);
      setDashboardCounts((c) => ({ ...c, favorites: c.favorites + 1 }));
      setToastMessage(`Saved ${ing.name} to My Ingredients.`);
    }
  }

  async function handleSaveLookupIngredient(lookup: IngredientLookupResult) {
    await handleToggleFavoriteIngredient({
      name: lookup.name,
      purpose: lookup.commonPurpose,
      category: 'Dictionary Reference',
      explanation: lookup.whatItIs,
      productId: '',
    });
  }

  function handleSelectGlobalMatch(match: GlobalSearchMatch) {
    if (match.kind === 'analysis') {
      const found = analyses.find((a) => a.id === match.id);
      if (found) {
        setActiveReport(found);
        setActiveView('analyze');
      }
    } else if (match.kind === 'savedProduct') {
      setActiveView('products');
    } else if (match.kind === 'comparison') {
      const found = comparisons.find((c) => c.id === match.id);
      if (found) {
        setCompareProductA(found.productASnapshot);
        setCompareProductB(found.productBSnapshot);
        setActiveView('compare');
      } else {
        setActiveView('comparisons');
      }
    } else if (match.kind === 'ingredient') {
      setSearchQuery(match.title);
      setSearchContext(undefined);
      setSearchOpen(true);
    }
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center space-y-3">
          <Sparkles className="w-6 h-6 text-emerald-600 animate-pulse mx-auto" aria-hidden="true" />
          <p className="text-xs text-slate-600">Loading LabelLens AI workspace...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser && !isGuestPreview) {
    return (
      <AuthView
        authLoading={authLoading}
        authError={authError}
        onGoogleSignIn={() => handleGoogleSignIn()}
        onEnterSamplePreview={(sample) => {
          setIsGuestPreview(true);
          if (sample) {
            setActiveReport(sample);
            setActiveView('analyze');
          } else {
            setActiveView('dashboard');
          }
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      <Sidebar
        activeView={activeView}
        onNavigate={(view) => {
          if (view === 'analyze' && activeView !== 'analyze') {
            setActiveReport(null);
          }
          setActiveView(view);
        }}
        onOpenSearch={() => {
          setSearchQuery('');
          setSearchContext(undefined);
          setSearchOpen(true);
        }}
        onOpenGlobalSearch={() => setGlobalSearchOpen(true)}
        userProfile={userProfile}
        isGuestPreview={isGuestPreview}
        onSignIn={() => void handleGoogleSignIn()}
        onSignOut={() => void handleSignOut()}
        counts={{
          analyses: dashboardCounts.analyses || analyses.length,
          comparisons: dashboardCounts.comparisons || comparisons.length,
          savedProducts: dashboardCounts.savedProducts || savedProducts.length,
          favorites: dashboardCounts.favorites || favorites.length,
          unreadNotifications,
        }}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop Top Utility Bar */}
        <div className="hidden lg:flex items-center justify-between px-8 h-14 border-b border-slate-200 bg-white sticky top-0 z-20 no-print">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-slate-800">LabelLens AI</span>
            <span>/</span>
            <span className="capitalize">{activeView}</span>
            {isGuestPreview && (
              <span className="ml-2 text-amber-700 font-medium">
                · Sample Preview Mode (Sign in to save to cloud)
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setGlobalSearchOpen(true)}
              className="h-9 px-3.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs text-slate-600 flex items-center gap-2"
            >
              <Search className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              <span>Search products &amp; ingredients</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveReport(null);
                setActiveView('analyze');
              }}
              className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
            >
              New Scan
            </button>

            {isGuestPreview && (
              <button
                type="button"
                onClick={() => void handleGoogleSignIn()}
                className="h-9 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>

        <main className="flex-1 min-w-0 pb-24 lg:pb-12">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
            <ErrorBoundary>
              {activeView === 'dashboard' && (
                <DashboardView
                  userProfile={userProfile}
                  isGuestPreview={isGuestPreview}
                  counts={dashboardCounts}
                  recentAnalyses={analyses}
                  savedProducts={savedProducts}
                  favorites={favorites}
                  recentActivity={activity}
                  onNavigate={setActiveView}
                  onOpenReport={(report) => {
                    setActiveReport(report);
                    setActiveView('analyze');
                  }}
                  onStartSampleComparison={() => {
                    setCompareProductA(SAMPLE_REPORTS[0]);
                    setCompareProductB(SAMPLE_REPORTS[1]);
                    setActiveView('compare');
                  }}
                  onSignIn={() => void handleGoogleSignIn()}
                />
              )}

              {activeView === 'analyze' && (
                <AnalyzeView
                  mode={inputMode}
                  onModeChange={setInputMode}
                  selectedImages={selectedImages}
                  onImagesChanged={setSelectedImages}
                  manualIngredients={manualIngredients}
                  onManualIngredientsChange={setManualIngredients}
                  manualProductName={manualProductName}
                  onManualProductNameChange={setManualProductName}
                  manualBrand={manualBrand}
                  onManualBrandChange={setManualBrand}
                  manualCategory={manualCategory}
                  onManualCategoryChange={setManualCategory}
                  savedProducts={savedProducts}
                  linkedProductId={linkedProductId}
                  onLinkedProductChange={setLinkedProductId}
                  preferences={preferences}
                  isGuestPreview={isGuestPreview}
                  isProductFavorited={(id) =>
                    favorites.some((f) => f.kind === 'product' && f.itemId === id)
                  }
                  isProductSaved={(rep) =>
                    savedProducts.some(
                      (p) =>
                        p.latestAnalysisId === rep.id ||
                        p.name.toLowerCase() === rep.product.name.toLowerCase()
                    )
                  }
                  savedIngredientKeys={savedIngredientKeys}
                  cloudSavingStatus={cloudSavingStatus}
                  onToggleFavoriteProduct={(rep) => void handleToggleFavoriteProduct(rep)}
                  onSaveProductToLibrary={(rep) => void handleSaveProductToLibrary(rep)}
                  onToggleFavoriteIngredient={(ing) => void handleToggleFavoriteIngredient(ing)}
                  onUpdateNotes={async (reportId, notes) => {
                    if (!firebaseUser) return;
                    await updateAnalysisRecord(firebaseUser.uid, reportId, { notes });
                    setAnalyses((prev) =>
                      prev.map((a) => (a.id === reportId ? { ...a, notes } : a))
                    );
                    setActiveReport((prev) => (prev && prev.id === reportId ? { ...prev, notes } : prev));
                    setToastMessage('Notes updated.');
                  }}
                  activeReport={activeReport}
                  onReportGenerated={(rep, imgs, prodId) =>
                    void handleReportGenerated(rep, imgs, prodId)
                  }
                  onClearReport={() => {
                    setCloudSavingStatus('idle');
                    setActiveReport(null);
                  }}
                  onExplainIngredient={(name, ctx) => {
                    setSearchQuery(name);
                    setSearchContext(ctx);
                    setSearchOpen(true);
                  }}
                  onCompareProduct={(rep) => {
                    setCompareProductA(rep);
                    if (!compareProductB || compareProductB.id === rep.id) {
                      setCompareProductB(
                        SAMPLE_REPORTS.find((s) => s.id !== rep.id) || SAMPLE_REPORTS[1]
                      );
                    }
                    setActiveView('compare');
                  }}
                  pendingExtractionTrigger={extractionTrigger}
                />
              )}

              {activeView === 'compare' && (
                <CompareView
                  history={analyses}
                  preferences={preferences}
                  productA={compareProductA}
                  productB={compareProductB}
                  isGuestPreview={isGuestPreview}
                  onSelectProductA={setCompareProductA}
                  onSelectProductB={setCompareProductB}
                  onSaveComparisonToCloud={async ({ productA, productB, summary }) => {
                    if (!firebaseUser) return;
                    const created = await saveComparisonRecord(firebaseUser.uid, {
                      title: `${productA.product.name} vs ${productB.product.name}`,
                      productA,
                      productB,
                      preferences,
                      summary,
                    });
                    setComparisons((prev) => [created, ...prev]);
                    setDashboardCounts((c) => ({ ...c, comparisons: c.comparisons + 1 }));
                    const [act, notif] = await Promise.all([
                      recordActivity(firebaseUser.uid, {
                        actionType: 'comparison_saved',
                        title: `Compared ${created.title}`,
                        subtitle: summary.verdict.headline,
                        targetId: created.id,
                      }),
                      preferences.notificationsEnabled !== false
                        ? createNotification(firebaseUser.uid, {
                            type: 'comparison_saved',
                            title: 'Comparison Saved',
                            message: `${created.title} saved to Comparison History.`,
                            targetView: 'comparisons',
                            targetId: created.id,
                          })
                        : Promise.resolve(null),
                    ]);
                    setActivity((prev) => [act, ...prev].slice(0, 20));
                    if (notif) setNotifications((prev) => [notif, ...prev]);
                    setToastMessage('Comparison saved to cloud.');
                  }}
                  onOpenPreferences={() => setActiveView('settings')}
                />
              )}

              {activeView === 'ask' && (
                <AskAssistantView
                  analyses={analyses}
                  savedProducts={savedProducts}
                  comparisons={comparisons}
                  favorites={favorites}
                  preferences={preferences}
                  isGuestPreview={isGuestPreview}
                  onOpenReport={(rep) => {
                    setActiveReport(rep);
                    setActiveView('analyze');
                  }}
                  onGoToAnalyze={() => {
                    setActiveReport(null);
                    setActiveView('analyze');
                  }}
                />
              )}

              {activeView === 'products' && (
                <MyProductsView
                  products={savedProducts}
                  analyses={analyses}
                  isGuestPreview={isGuestPreview}
                  onAddProduct={async (prod) => {
                    if (!firebaseUser) return;
                    const created = await saveProductToLibrary(firebaseUser.uid, {
                      ...prod,
                      imageUrl: '',
                      ingredients: [],
                      isFavorite: false,
                    });
                    setSavedProducts((prev) => [created, ...prev]);
                    setDashboardCounts((c) => ({ ...c, savedProducts: c.savedProducts + 1 }));
                    setToastMessage(`Added "${created.name}" to My Products.`);
                  }}
                  onUpdateProduct={async (productId, updates) => {
                    if (!firebaseUser) return;
                    await updateSavedProduct(firebaseUser.uid, productId, updates);
                    setSavedProducts((prev) =>
                      prev.map((p) => (p.id === productId ? { ...p, ...updates } : p))
                    );
                    setToastMessage('Product updated.');
                  }}
                  onDeleteProduct={async (productId) => {
                    if (!firebaseUser) return;
                    await deleteSavedProduct(firebaseUser.uid, productId);
                    setSavedProducts((prev) => prev.filter((p) => p.id !== productId));
                    setDashboardCounts((c) => ({
                      ...c,
                      savedProducts: Math.max(0, c.savedProducts - 1),
                    }));
                    setToastMessage('Product deleted.');
                  }}
                  onOpenReport={(rep) => {
                    setActiveReport(rep);
                    setActiveView('analyze');
                  }}
                  onGoToAnalyze={() => {
                    setActiveReport(null);
                    setActiveView('analyze');
                  }}
                />
              )}

              {activeView === 'history' && (
                <HistoryView
                  history={analyses}
                  isGuestPreview={isGuestPreview}
                  hasMoreCloud={hasMoreAnalyses}
                  loadingMore={loadingMoreAnalyses}
                  onLoadMoreCloud={async () => {
                    if (!firebaseUser || !analysesCursor) return;
                    setLoadingMoreAnalyses(true);
                    try {
                      const next = await fetchAnalysesPage(firebaseUser.uid, 20, analysesCursor);
                      setAnalyses((prev) => [...prev, ...next.items]);
                      setAnalysesCursor(next.lastDoc);
                      setHasMoreAnalyses(next.hasMore);
                    } finally {
                      setLoadingMoreAnalyses(false);
                    }
                  }}
                  onOpenReport={(rep) => {
                    setActiveReport(rep);
                    setActiveView('analyze');
                  }}
                  onCompareReport={(rep) => {
                    setCompareProductA(rep);
                    if (!compareProductB || compareProductB.id === rep.id) {
                      setCompareProductB(
                        SAMPLE_REPORTS.find((s) => s.id !== rep.id) || SAMPLE_REPORTS[1]
                      );
                    }
                    setActiveView('compare');
                  }}
                  onRenameReport={async (id, nextTitle) => {
                    if (firebaseUser && !isGuestPreview) {
                      await updateAnalysisRecord(firebaseUser.uid, id, { title: nextTitle });
                    }
                    setAnalyses((prev) =>
                      prev.map((a) => (a.id === id ? { ...a, title: nextTitle } : a))
                    );
                    setToastMessage('Analysis renamed.');
                  }}
                  onDeleteReport={async (id) => {
                    if (firebaseUser && !isGuestPreview) {
                      await deleteAnalysisRecord(firebaseUser.uid, id);
                      setAnalyses((prev) => prev.filter((a) => a.id !== id));
                      setDashboardCounts((c) => ({ ...c, analyses: Math.max(0, c.analyses - 1) }));
                    } else {
                      setAnalyses(removeReportFromHistory(id));
                    }
                    setToastMessage('Analysis removed.');
                  }}
                  onDeleteSelected={async (ids) => {
                    if (firebaseUser && !isGuestPreview) {
                      await deleteMultipleAnalyses(firebaseUser.uid, ids);
                      const idSet = new Set(ids);
                      setAnalyses((prev) => prev.filter((a) => !idSet.has(a.id)));
                      setDashboardCounts((c) => ({
                        ...c,
                        analyses: Math.max(0, c.analyses - ids.length),
                      }));
                    } else {
                      ids.forEach((id) => removeReportFromHistory(id));
                      setAnalyses(loadHistory());
                    }
                    setToastMessage(`Deleted ${ids.length} analyses.`);
                  }}
                  onGoToAnalyze={() => {
                    setActiveReport(null);
                    setActiveView('analyze');
                  }}
                />
              )}

              {activeView === 'comparisons' && (
                <ComparisonHistoryView
                  comparisons={comparisons}
                  onReopenComparison={(comp) => {
                    setCompareProductA(comp.productASnapshot);
                    setCompareProductB(comp.productBSnapshot);
                    setActiveView('compare');
                  }}
                  onRenameComparison={async (id, title) => {
                    if (!firebaseUser) return;
                    await renameComparisonRecord(firebaseUser.uid, id, title);
                    setComparisons((prev) =>
                      prev.map((c) => (c.id === id ? { ...c, title } : c))
                    );
                    setToastMessage('Comparison renamed.');
                  }}
                  onDeleteComparison={async (id) => {
                    if (!firebaseUser) return;
                    await deleteComparisonRecord(firebaseUser.uid, id);
                    setComparisons((prev) => prev.filter((c) => c.id !== id));
                    setDashboardCounts((c) => ({
                      ...c,
                      comparisons: Math.max(0, c.comparisons - 1),
                    }));
                    setToastMessage('Comparison removed.');
                  }}
                  onNewComparison={() => setActiveView('compare')}
                />
              )}

              {activeView === 'ingredients' && (
                <MyIngredientsView
                  favoriteIngredients={favorites.filter((f) => f.kind === 'ingredient')}
                  analyses={analyses}
                  onLookupIngredient={(name) => {
                    setSearchQuery(name);
                    setSearchContext(undefined);
                    setSearchOpen(true);
                  }}
                  onRemoveFavoriteIngredient={async (favId) => {
                    if (!firebaseUser) return;
                    await deleteFavoriteItem(firebaseUser.uid, favId);
                    setFavorites((prev) => prev.filter((f) => f.id !== favId));
                    setDashboardCounts((c) => ({
                      ...c,
                      favorites: Math.max(0, c.favorites - 1),
                    }));
                  }}
                  onOpenReport={(rep) => {
                    setActiveReport(rep);
                    setActiveView('analyze');
                  }}
                />
              )}

              {activeView === 'favorites' && (
                <FavoritesView
                  favorites={favorites}
                  savedProducts={savedProducts}
                  analyses={analyses}
                  onOpenReport={(rep) => {
                    setActiveReport(rep);
                    setActiveView('analyze');
                  }}
                  onLookupIngredient={(name) => {
                    setSearchQuery(name);
                    setSearchContext(undefined);
                    setSearchOpen(true);
                  }}
                  onRemoveFavorite={async (favId) => {
                    if (!firebaseUser) return;
                    await deleteFavoriteItem(firebaseUser.uid, favId);
                    setFavorites((prev) => prev.filter((f) => f.id !== favId));
                    setDashboardCounts((c) => ({
                      ...c,
                      favorites: Math.max(0, c.favorites - 1),
                    }));
                  }}
                  onGoToAnalyze={() => {
                    setActiveReport(null);
                    setActiveView('analyze');
                  }}
                />
              )}

              {activeView === 'insights' && (
                <MyInsightsView
                  analyses={analyses}
                  comparisons={comparisons}
                  savedProducts={savedProducts}
                  favoritesCount={favorites.length}
                  onGoToAnalyze={() => {
                    setActiveReport(null);
                    setActiveView('analyze');
                  }}
                />
              )}

              {activeView === 'notifications' && (
                <NotificationsView
                  notifications={notifications}
                  onMarkRead={async (id) => {
                    if (!firebaseUser) return;
                    await markNotificationRead(firebaseUser.uid, id);
                    setNotifications((prev) =>
                      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
                    );
                  }}
                  onMarkAllRead={async () => {
                    if (!firebaseUser) return;
                    const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);
                    await markAllNotificationsRead(firebaseUser.uid, unreadIds);
                    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
                  }}
                  onDeleteNotification={async (id) => {
                    if (!firebaseUser) return;
                    await deleteNotification(firebaseUser.uid, id);
                    setNotifications((prev) => prev.filter((n) => n.id !== id));
                  }}
                  onOpenTarget={(view, targetId) => {
                    if (view === 'analyze' && targetId) {
                      const rep = analyses.find((a) => a.id === targetId);
                      if (rep) setActiveReport(rep);
                    }
                    setActiveView(view);
                  }}
                />
              )}

              {activeView === 'settings' && (
                <SettingsView
                  preferences={preferences}
                  isGuestPreview={isGuestPreview}
                  onSavePreferences={handleSavePreferences}
                />
              )}

              {activeView === 'profile' && (
                <ProfileView
                  userProfile={userProfile}
                  isGuestPreview={isGuestPreview}
                  onUpdateDisplayName={async (nextName) => {
                    if (!firebaseUser) return;
                    const updated = await updateUserDisplayName(firebaseUser, nextName);
                    setUserProfile(updated);
                    setToastMessage('Display name updated.');
                  }}
                  onExportAllData={async () => {
                    if (!firebaseUser) return;
                    const payload = await exportAllUserAccountData(firebaseUser.uid, userProfile);
                    exportAccountDataAsJson(payload);
                    setToastMessage('Account data exported.');
                  }}
                  onSignOut={() => handleSignOut()}
                  onDeleteAccount={async () => {
                    if (!firebaseUser) return;
                    await deleteAccountWithCleanup(firebaseUser);
                    setUserProfile(null);
                    setAnalyses([]);
                    setSavedProducts([]);
                    setComparisons([]);
                    setFavorites([]);
                  }}
                  onSignIn={() => handleGoogleSignIn()}
                />
              )}
            </ErrorBoundary>
          </div>
        </main>
      </div>

      <IngredientSearchDrawer
        isOpen={searchOpen}
        initialQuery={searchQuery}
        productContext={searchContext}
        canSaveIngredient={!isGuestPreview && Boolean(firebaseUser)}
        savedIngredientKeys={savedIngredientKeys}
        onSaveIngredient={(lookup) => void handleSaveLookupIngredient(lookup)}
        onClose={() => setSearchOpen(false)}
      />

      <GlobalSearchModal
        isOpen={globalSearchOpen}
        onClose={() => setGlobalSearchOpen(false)}
        analyses={analyses}
        savedProducts={savedProducts}
        comparisons={comparisons}
        favorites={favorites}
        onSelectMatch={handleSelectGlobalMatch}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 lg:bottom-6 right-4 sm:right-6 z-40 bg-slate-900 text-white rounded-lg px-4 py-2.5 shadow-lg flex items-center gap-2 text-xs font-medium no-print"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
