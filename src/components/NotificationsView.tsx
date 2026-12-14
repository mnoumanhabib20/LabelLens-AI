import { AlertTriangle, ArrowRight, Bell, Check, CheckCheck, Trash2 } from 'lucide-react';
import type { NavView, NotificationItem } from '../types/labellens';

interface NotificationsViewProps {
  notifications: NotificationItem[];
  onMarkRead: (id: string) => Promise<void> | void;
  onMarkAllRead: () => Promise<void> | void;
  onDeleteNotification: (id: string) => Promise<void> | void;
  onOpenTarget: (view: NavView, targetId?: string) => void;
}

export function NotificationsView({
  notifications,
  onMarkRead,
  onMarkAllRead,
  onDeleteNotification,
  onOpenTarget,
}: NotificationsViewProps) {
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Alerts for completed analyses, declared allergen notices, and saved workspace updates.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => void onMarkAllRead()}
            className="h-9 px-3.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5"
          >
            <CheckCheck className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
            <span>Mark All Read ({unreadCount})</span>
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3 shadow-xs">
          <Bell className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-900">All caught up</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            You&apos;ll see notifications here when cloud analyses finish or declared allergens are detected.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {notifications.map((notif) => (
            <div
              key={notif.id}
              className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                notif.read
                  ? 'bg-white border-slate-200'
                  : 'bg-emerald-50/40 border-emerald-200'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    notif.type === 'allergen_alert'
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  {notif.type === 'allergen_alert' ? (
                    <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Bell className="w-4 h-4" aria-hidden="true" />
                  )}
                </div>

                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-slate-900">{notif.title}</h2>
                    {!notif.read && (
                      <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-slate-600">{notif.message}</p>
                  <p className="text-[11px] text-slate-400">
                    {new Date(notif.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 pl-11 sm:pl-0">
                {notif.targetView && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!notif.read) void onMarkRead(notif.id);
                      onOpenTarget(notif.targetView!, notif.targetId);
                    }}
                    className="h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium inline-flex items-center gap-1"
                  >
                    <span>View</span>
                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}

                {!notif.read && (
                  <button
                    type="button"
                    onClick={() => void onMarkRead(notif.id)}
                    aria-label="Mark as read"
                    className="h-8 w-8 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-500 flex items-center justify-center"
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void onDeleteNotification(notif.id)}
                  aria-label="Delete notification"
                  className="h-8 w-8 rounded-lg border border-slate-200 hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
