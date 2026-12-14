import { useEffect, useState } from 'react';
import { Download, LogIn, LogOut, ShieldAlert, Trash2, UserCircle2 } from 'lucide-react';
import { isFirebaseConfigured } from '../firebase';
import type { UserProfile } from '../types/labellens';

interface ProfileViewProps {
  userProfile: UserProfile | null;
  isGuestPreview: boolean;
  onUpdateDisplayName: (nextName: string) => Promise<void> | void;
  onExportAllData: () => Promise<void> | void;
  onSignOut: () => Promise<void> | void;
  onDeleteAccount: () => Promise<void> | void;
  onSignIn: () => Promise<void> | void;
}

export function ProfileView({
  userProfile,
  isGuestPreview,
  onUpdateDisplayName,
  onExportAllData,
  onSignOut,
  onDeleteAccount,
  onSignIn,
}: ProfileViewProps) {
  const [displayName, setDisplayName] = useState(userProfile?.displayName || '');
  const [savingName, setSavingName] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setDisplayName(userProfile?.displayName || '');
  }, [userProfile?.displayName]);

  if (isGuestPreview || !userProfile) {
    return (
      <div className="space-y-6 max-w-2xl">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Profile &amp; Account
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            You are currently using Sample Preview mode with browser-local storage.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-xs">
          <div className="flex items-center gap-3">
            <UserCircle2 className="w-10 h-10 text-slate-400" aria-hidden="true" />
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Guest Preview Session
              </h2>
              <p className="text-xs text-slate-500">
                {isFirebaseConfigured
                  ? 'Sign in with Google to unlock cloud sync, saved products, and cross-device history.'
                  : 'Cloud authentication is not configured in this static preview deployment.'}
              </p>
            </div>
          </div>

          {isFirebaseConfigured && (
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="h-10 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-2"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>Sign In with Google</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          Profile &amp; Account
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your account identity, export your LabelLens records, or sign out.
        </p>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 shadow-xs">
        <div className="flex items-center gap-4">
          {userProfile.photoURL ? (
            <img
              src={userProfile.photoURL}
              alt={userProfile.displayName}
              className="w-14 h-14 rounded-full object-cover border border-slate-200"
            />
          ) : (
            <UserCircle2 className="w-14 h-14 text-slate-400" aria-hidden="true" />
          )}
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold text-slate-900 truncate">
              {userProfile.displayName}
            </h2>
            <p className="text-xs text-slate-500 truncate">{userProfile.email}</p>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 space-y-2 max-w-md">
          <label htmlFor="profile-display-name" className="block text-xs font-medium text-slate-700">
            Display Name
          </label>
          <div className="flex gap-2">
            <input
              id="profile-display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="flex-1 h-10 px-3 rounded-lg bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-emerald-600 focus:bg-white"
            />
            <button
              type="button"
              disabled={savingName || !displayName.trim()}
              onClick={async () => {
                setSavingName(true);
                try {
                  await onUpdateDisplayName(displayName);
                } finally {
                  setSavingName(false);
                }
              }}
              className="h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold"
            >
              {savingName ? 'Saving...' : 'Update'}
            </button>
          </div>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-xs">
        <h2 className="font-display text-base font-semibold text-slate-900">
          Data Portability &amp; Session
        </h2>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={exporting}
            onClick={async () => {
              setExporting(true);
              try {
                await onExportAllData();
              } finally {
                setExporting(false);
              }
            }}
            className="h-9 px-4 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 inline-flex items-center gap-2"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
            <span>{exporting ? 'Exporting...' : 'Export All Account Data (JSON)'}</span>
          </button>

          <button
            type="button"
            onClick={() => void onSignOut()}
            className="h-9 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-2"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </section>

      <section className="bg-rose-50/60 border border-rose-200 rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2 text-rose-800">
          <ShieldAlert className="w-4 h-4" aria-hidden="true" />
          <h2 className="font-display text-sm font-semibold">Danger Zone</h2>
        </div>
        <p className="text-xs text-rose-900/80">
          Permanently delete your LabelLens account and all saved analyses, products, comparisons, and preferences.
        </p>
        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="h-9 px-4 rounded-lg bg-white hover:bg-rose-100 border border-rose-300 text-xs font-semibold text-rose-700 inline-flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Delete Account</span>
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={deleting}
              onClick={async () => {
                setDeleting(true);
                try {
                  await onDeleteAccount();
                } finally {
                  setDeleting(false);
                }
              }}
              className="h-9 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold"
            >
              {deleting ? 'Deleting...' : 'Confirm Permanent Deletion'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
