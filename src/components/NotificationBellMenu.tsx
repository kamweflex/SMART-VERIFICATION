import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  CheckCircle2,
  CircleAlert,
  Info,
} from 'lucide-react';
import { formatDateTime } from '../lib/api.ts';

export interface BackendNotificationRow {
  id: number;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

interface NotificationBellMenuProps {
  serverNotifications: BackendNotificationRow[];
  onMarkServerRead: () => Promise<void> | void;
  onRefreshServer?: () => Promise<void> | void;
  footerLabel?: string;
  onFooterClick?: () => void;
}

// ONLY Deposit notifications and Messages from Admin are allowed in the Notification Bell.
// Frontend button clicks, settings saves, verifications, and purchases NEVER appear here.
const DEPOSIT_NOTIFICATION_PATTERN =
  /\b(wallet funded|deposit|wallet credited)\b/i;
const ADMIN_MESSAGE_PATTERN =
  /\b(message from admin|admin message|admin announcement|admin notice|admin update|by admin|wallet adjusted by admin|low provider balance)\b/i;

export function isAllowedBellNotification(title: string, message: string): boolean {
  const combined = `${title} ${message}`;
  return DEPOSIT_NOTIFICATION_PATTERN.test(combined) || ADMIN_MESSAGE_PATTERN.test(combined);
}

function normalizeKind(raw: string): 'success' | 'error' | 'warning' | 'info' {
  const lower = raw.toLowerCase();
  if (lower === 'success') return 'success';
  if (lower === 'error' || lower === 'failed') return 'error';
  if (lower === 'warning' || lower === 'warn') return 'warning';
  return 'info';
}

export const NotificationBellMenu: React.FC<NotificationBellMenuProps> = ({
  serverNotifications,
  onMarkServerRead,
  onRefreshServer,
  footerLabel,
  onFooterClick,
}) => {
  const [open, setOpen] = useState(false);
  const [marking, setMarking] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const filtered = useMemo(() => {
    return serverNotifications
      .filter((n) => isAllowedBellNotification(n.title, n.message))
      .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0))
      .slice(0, 50);
  }, [serverNotifications]);

  const unreadCount = useMemo(
    () => filtered.filter((item) => !item.isRead).length,
    [filtered],
  );

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next && onRefreshServer) {
      void onRefreshServer();
    }
  };

  const handleMarkAllRead = async () => {
    setMarking(true);
    try {
      if (filtered.some((n) => !n.isRead)) {
        await onMarkServerRead();
      }
    } finally {
      setMarking(false);
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        data-no-spinner="true"
        onClick={handleToggle}
        aria-label="Open notifications"
        aria-expanded={open}
        className="relative inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#083D1F] min-h-[40px]"
      >
        <Bell className="h-4 w-4" />
        <span
          className={`inline-flex min-w-[1.25rem] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
            unreadCount > 0
              ? 'bg-[#0D5C2F] text-white'
              : 'bg-slate-100 text-slate-500'
          }`}
        >
          {unreadCount}
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="fixed right-3 top-16 z-50 w-[min(23rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/15 sm:absolute sm:right-0 sm:top-full sm:mt-2"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-4 py-3">
            <div>
              <h2 className="font-display text-sm font-bold text-[#083D1F]">Notifications</h2>
              <p className="text-[11px] text-slate-500">Deposits &amp; admin messages</p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                data-no-spinner="true"
                disabled={marking}
                onClick={() => void handleMarkAllRead()}
                className="inline-flex items-center gap-1 rounded-lg bg-[#EEF6F1] px-2.5 py-1.5 text-[11px] font-semibold text-[#0D5C2F] hover:bg-[#dceee3] disabled:opacity-60"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark read
              </button>
            )}
          </div>

          <div className="max-h-[24rem] divide-y divide-slate-100 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="px-5 py-8 text-center">
                <Bell className="mx-auto h-7 w-7 text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-600">No notifications yet</p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Only deposit confirmations and messages from admin appear here.
                </p>
              </div>
            ) : (
              filtered.map((item) => {
                const kind = normalizeKind(item.type);
                const isDeposit = DEPOSIT_NOTIFICATION_PATTERN.test(`${item.title} ${item.message}`);
                const icon =
                  kind === 'success' ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : kind === 'warning' ? (
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                  ) : kind === 'error' ? (
                    <CircleAlert className="h-4 w-4 text-red-600" />
                  ) : (
                    <Info className="h-4 w-4 text-sky-600" />
                  );

                return (
                  <div
                    key={item.id}
                    className={`flex items-start gap-3 px-4 py-3 text-left transition-colors ${
                      item.isRead ? 'bg-white' : 'bg-[#EEF6F1]/55'
                    }`}
                  >
                    <span className="mt-0.5 shrink-0">{icon}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-bold text-[#083D1F] leading-snug">
                          {item.title}
                        </p>
                        {!item.isRead && (
                          <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#0D5C2F]" />
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600 leading-snug break-words">
                        {item.message}
                      </p>
                      <p className="mt-1 text-[10px] font-medium text-slate-400">
                        {formatDateTime(item.createdAt)} · {isDeposit ? 'Deposit' : 'Admin'}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {footerLabel && onFooterClick && (
            <button
              type="button"
              data-no-spinner="true"
              onClick={() => {
                setOpen(false);
                onFooterClick();
              }}
              className="w-full border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-center text-xs font-semibold text-[#0D5C2F] hover:bg-[#EEF6F1]"
            >
              {footerLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
