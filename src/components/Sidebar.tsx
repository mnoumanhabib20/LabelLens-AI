import {
  BarChart3,
  Bell,
  BookOpen,
  Clock,
  FlaskConical,
  GitCompareArrows,
  Heart,
  History,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  ScanLine,
  Search,
  Settings,
  SlidersHorizontal,
  UserCircle2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { NavView, UserProfile } from '../types/labellens';

interface SidebarProps {
  activeView: NavView;
  onNavigate: (view: NavView) => void;
  onOpenSearch: () => void;
  onOpenGlobalSearch: () => void;
  userProfile: UserProfile | null;
  isGuestPreview: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  counts: {
    analyses: number;
    comparisons: number;
    savedProducts: number;
    favorites: number;
    unreadNotifications: number;
  };
}

interface NavItem {
  id: NavView;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
  section: 'core' | 'library' | 'insights';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard, section: 'core' },
  { id: 'analyze', label: 'Analyze Product', shortLabel: 'Analyze', icon: ScanLine, section: 'core' },
  { id: 'compare', label: 'Compare Products', shortLabel: 'Compare', icon: GitCompareArrows, section: 'core' },
  { id: 'ask', label: 'Ask LabelLens', shortLabel: 'Ask AI', icon: MessageSquare, section: 'core' },

  { id: 'products', label: 'My Products', shortLabel: 'Products', icon: Package, section: 'library' },
  { id: 'history', label: 'Analysis History', shortLabel: 'History', icon: History, section: 'library' },
  { id: 'comparisons', label: 'Comparison History', shortLabel: 'Saved Cmp', icon: Clock, section: 'library' },
  { id: 'ingredients', label: 'My Ingredients', shortLabel: 'Ingredients', icon: FlaskConical, section: 'library' },
  { id: 'favorites', label: 'Favorites', shortLabel: 'Favorites', icon: Heart, section: 'library' },

  { id: 'insights', label: 'My Insights', shortLabel: 'Insights', icon: BarChart3, section: 'insights' },
  { id: 'notifications', label: 'Notifications', shortLabel: 'Alerts', icon: Bell, section: 'insights' },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings, section: 'insights' },
  { id: 'profile', label: 'Profile', shortLabel: 'Profile', icon: UserCircle2, section: 'insights' },
];

export function Sidebar({
  activeView,
  onNavigate,
  onOpenSearch,
  onOpenGlobalSearch,
  userProfile,
  isGuestPreview,
  onSignIn,
  onSignOut,
  counts,
}: SidebarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  function renderNavButton(item: NavItem) {
    const Icon = item.icon;
    const isActive = activeView === item.id;
    let badge = 0;
    if (item.id === 'history') badge = counts.analyses;
    else if (item.id === 'products') badge = counts.savedProducts;
    else if (item.id === 'comparisons') badge = counts.comparisons;
    else if (item.id === 'favorites') badge = counts.favorites;
    else if (item.id === 'notifications') badge = counts.unreadNotifications;

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => {
          onNavigate(item.id);
          setMobileMenuOpen(false);
        }}
        aria-current={isActive ? 'page' : undefined}
        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
          isActive
            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-transparent'
        }`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{item.label}</span>
        </span>
        {badge > 0 && (
          <span
            className={`font-mono text-[11px] tabular-nums px-1.5 py-0.5 rounded-md ${
              item.id === 'notifications' && counts.unreadNotifications > 0
                ? 'bg-emerald-600 text-white'
                : 'text-slate-500'
            }`}
          >
            {badge}
          </span>
        )}
      </button>
    );
  }

  const coreItems = NAV_ITEMS.filter((i) => i.section === 'core');
  const libraryItems = NAV_ITEMS.filter((i) => i.section === 'library');
  const insightsItems = NAV_ITEMS.filter((i) => i.section === 'insights');

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-white border-r border-slate-200 no-print">
        <div className="px-5 py-5 border-b border-slate-200 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded-md"
          >
            <span className="block font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
              LabelLens AI
            </span>
            <span className="mt-0.5 block text-[11px] text-slate-500">
              Know What&apos;s Inside
            </span>
          </button>
        </div>

        <nav aria-label="Main navigation" className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
          <div>
            <p className="px-3 mb-1.5 text-[11px] font-medium text-slate-400">Workspace</p>
            <div className="space-y-0.5">{coreItems.map(renderNavButton)}</div>
          </div>

          <div>
            <p className="px-3 mb-1.5 text-[11px] font-medium text-slate-400">Library &amp; History</p>
            <div className="space-y-0.5">{libraryItems.map(renderNavButton)}</div>
          </div>

          <div>
            <p className="px-3 mb-1.5 text-[11px] font-medium text-slate-400">Insights &amp; Account</p>
            <div className="space-y-0.5">{insightsItems.map(renderNavButton)}</div>
          </div>

          <div className="pt-3 border-t border-slate-200 space-y-0.5">
            <button
              type="button"
              onClick={onOpenSearch}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>Ingredient Search</span>
            </button>
          </div>
        </nav>

        <div className="p-3 border-t border-slate-200">
          {userProfile && !isGuestPreview ? (
            <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className="flex items-center gap-2.5 min-w-0 text-left"
              >
                {userProfile.photoURL ? (
                  <img
                    src={userProfile.photoURL}
                    alt={userProfile.displayName}
                    className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <UserCircle2 className="w-8 h-8 text-slate-400 shrink-0" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate">
                    {userProfile.displayName || 'LabelLens User'}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">{userProfile.email}</p>
                </div>
              </button>
              <button
                type="button"
                onClick={onSignOut}
                title="Sign out"
                aria-label="Sign out"
                className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="w-full h-9 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign In with Google</span>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Compact Header */}
      <header className="lg:hidden sticky top-0 z-30 h-14 px-4 flex items-center justify-between bg-white/95 backdrop-blur-md border-b border-slate-200 no-print">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open menu"
            className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap"
          >
            LabelLens AI
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenGlobalSearch}
            aria-label="Open global search"
            className="h-9 px-3 flex items-center gap-1.5 rounded-lg text-xs font-medium text-slate-700 bg-slate-100 border border-slate-200 whitespace-nowrap"
          >
            <Search className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
            <span>Search</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('notifications')}
            aria-label="Notifications"
            className="relative h-9 w-9 flex items-center justify-center rounded-lg text-slate-700 bg-slate-100 border border-slate-200"
          >
            <Bell className="w-4 h-4" aria-hidden="true" />
            {counts.unreadNotifications > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center">
                {counts.unreadNotifications}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] bg-white h-full flex flex-col border-r border-slate-200 shadow-xl">
            <div className="px-4 py-4 border-b border-slate-200 flex items-center justify-between">
              <span className="font-display text-base font-bold text-slate-900">
                LabelLens AI
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 px-3 py-4 space-y-4 overflow-y-auto">
              <div className="space-y-0.5">{coreItems.map(renderNavButton)}</div>
              <div className="pt-3 border-t border-slate-200 space-y-0.5">
                {libraryItems.map(renderNavButton)}
              </div>
              <div className="pt-3 border-t border-slate-200 space-y-0.5">
                {insightsItems.map(renderNavButton)}
              </div>
              <div className="pt-3 border-t border-slate-200 space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenSearch();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  <BookOpen className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                  <span>Ingredient Dictionary</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigate('settings');
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  <SlidersHorizontal className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                  <span>Preferences</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 px-2 grid grid-cols-5 items-center bg-white/95 backdrop-blur-md border-t border-slate-200 no-print"
      >
        {NAV_ITEMS.filter((i) =>
          ['dashboard', 'analyze', 'compare', 'products', 'ask'].includes(i.id)
        ).map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`h-11 flex flex-col items-center justify-center gap-0.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                isActive ? 'text-emerald-700' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
