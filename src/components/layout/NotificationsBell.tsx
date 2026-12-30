'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useActiveSociety } from '@/components/common/ActiveSocietyProvider';
import { apiRequest } from '@/lib/api';
import { getStoredUser, getToken } from '@/lib/auth';

interface BellItem {
  id: string;
  title: string;
  timestamp: string;
  href: string;
}

export function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const { activeSocietyId, isSuperAdmin } = useActiveSociety();
  const user = getStoredUser();
  const resolvedId =
    !isSuperAdmin && user?.societyId
      ? user.societyId
      : activeSocietyId ?? null;

  const storageKey = `sm_read_notifications_${resolvedId ?? 'default'}`;
  const [readIds, setReadIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const { data: items = [] } = useQuery<BellItem[]>({
    queryKey: ['society-notifications-bell', resolvedId],
    queryFn: async () => {
      const token = getToken();
      if (!token) return [];
      const headers = { Authorization: `Bearer ${token}` };
      const qs = resolvedId ? `?societyId=${resolvedId}` : '';
      const [noticesRes, complaintsRes] = await Promise.allSettled([
        apiRequest<{ id: number; title: string; publishedAt: string }[]>(
          `/notices${qs}`,
          { headers },
        ),
        apiRequest<
          { id: number; title?: string; category?: string; createdAt: string }[]
        >(`/complaints${qs}`, { headers }),
      ]);
      const list: BellItem[] = [];
      if (noticesRes.status === 'fulfilled') {
        for (const n of noticesRes.value) {
          list.push({
            id: `notice-${n.id}`,
            title: n.title,
            timestamp: n.publishedAt,
            href: '/society/notices',
          });
        }
      }
      if (complaintsRes.status === 'fulfilled') {
        for (const c of complaintsRes.value) {
          list.push({
            id: `complaint-${c.id}`,
            title: c.title || `Complaint #${c.id}`,
            timestamp: c.createdAt,
            href: '/society/complaints',
          });
        }
      }
      return list.sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
      );
    },
    staleTime: 30_000,
  });

  const readSet = useMemo(() => new Set(readIds), [readIds]);
  const unreadCount = useMemo(
    () => items.filter((i) => !readSet.has(i.id)).length,
    [items, readSet],
  );
  const latestFive = items.slice(0, 5);

  function markRead(id: string) {
    if (readSet.has(id)) return;
    const next = [...readIds, id];
    setReadIds(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        aria-label="Notifications"
        onClick={() => setOpen((v) => !v)}
        className="relative flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
      >
        <i
          aria-hidden="true"
          className="fi fi-rr-bell text-[0.95rem] leading-none"
        />
        {unreadCount > 0 && (
          <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500" />
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-11 z-50 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <span className="text-xs font-bold text-slate-900">
              Notifications
            </span>
            <span className="rounded-full bg-[#0f766e]/15 px-2 py-0.5 text-[10px] font-bold text-[#14b8a6]">
              {unreadCount} New
            </span>
          </div>

          <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
            {latestFive.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-slate-500">
                No notifications yet.
              </p>
            ) : (
              latestFive.map((item) => {
                const isUnread = !readSet.has(item.id);
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => {
                      markRead(item.id);
                      setOpen(false);
                    }}
                    className="flex items-start gap-2.5 px-4 py-2.5 transition hover:bg-slate-50"
                  >
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        isUnread ? 'bg-emerald-500' : 'bg-transparent'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {new Date(item.timestamp).toLocaleString()}
                      </p>
                    </div>
                  </Link>
                );
              })
            )}
          </div>

          <Link
            href="/society/notifications"
            onClick={() => setOpen(false)}
            className="block border-t border-slate-200 px-4 py-2.5 text-center text-xs font-semibold text-[#14b8a6] transition hover:bg-slate-50"
          >
            View All Notifications →
          </Link>
        </div>
      )}
    </div>
  );
}
