'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useActiveSociety } from '@/components/common/ActiveSocietyProvider';
import { SkeletonPage } from '@/components/common/Loaders';
import { Button } from '@/components/ui/button';
import { ApiError, apiRequest } from '@/lib/api';
import { getStoredUser, getToken } from '@/lib/auth';

interface NotificationItem {
  id: string;
  type: 'NOTICE' | 'COMPLAINT' | 'INFO';
  title: string;
  message: string;
  timestamp: string;
  href: string;
}

export function NotificationsView() {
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
  const [filter, setFilter] = useState<'all' | 'unread' | 'read'>('all');

  const { data: items = [], isLoading, error } = useQuery<NotificationItem[]>({
    queryKey: ['society-notifications', resolvedId],
    queryFn: async () => {
      const token = getToken();
      const headers: Record<string, string> = token
        ? { Authorization: `Bearer ${token}` }
        : {};
      const qs = resolvedId ? `?societyId=${resolvedId}` : '';

      const [noticesRes, complaintsRes] = await Promise.allSettled([
        apiRequest<
          { id: number; title: string; content: string; publishedAt: string }[]
        >(`/notices${qs}`, { headers }),
        apiRequest<
          {
            id: number;
            title?: string;
            subject?: string;
            category?: string;
            status?: string;
            createdAt: string;
          }[]
        >(`/complaints${qs}`, { headers }),
      ]);

      const list: NotificationItem[] = [];

      if (noticesRes.status === 'fulfilled') {
        for (const n of noticesRes.value) {
          list.push({
            id: `notice-${n.id}`,
            type: 'NOTICE',
            title: n.title,
            message: n.content,
            timestamp: n.publishedAt,
            href: '/society/notices',
          });
        }
      }

      if (complaintsRes.status === 'fulfilled') {
        for (const c of complaintsRes.value) {
          list.push({
            id: `complaint-${c.id}`,
            type: 'COMPLAINT',
            title: `Complaint #${c.id}${c.category ? ` (${c.category})` : ''}`,
            message: c.title || c.subject || `Status: ${c.status ?? 'open'}`,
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
  });

  function persistRead(next: string[]) {
    setReadIds(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }

  function markRead(id: string) {
    if (readIds.includes(id)) return;
    persistRead([...readIds, id]);
  }

  function markAllRead() {
    persistRead(items.map((i) => i.id));
  }

  const readSet = useMemo(() => new Set(readIds), [readIds]);
  const unreadCount = useMemo(
    () => items.filter((i) => !readSet.has(i.id)).length,
    [items, readSet],
  );
  const readCount = items.length - unreadCount;

  const filtered = useMemo(() => {
    if (filter === 'unread') return items.filter((i) => !readSet.has(i.id));
    if (filter === 'read') return items.filter((i) => readSet.has(i.id));
    return items;
  }, [items, filter, readSet]);

  if (isLoading) return <SkeletonPage />;

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
      >
        {error instanceof ApiError
          ? error.message
          : 'Failed to load notifications.'}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Notifications Center
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Official alerts, complaint tickets, maintenance updates, and community alerts.
          </p>
        </div>

        <Button
          variant="secondary"
          disabled={unreadCount === 0}
          onClick={markAllRead}
          leftIcon={
            <i aria-hidden="true" className="fi fi-rr-check text-xs leading-none" />
          }
        >
          Mark All Read ({unreadCount})
        </Button>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
            filter === 'all'
              ? 'bg-[#0f766e] text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          All ({items.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('unread')}
          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
            filter === 'unread'
              ? 'bg-[#0f766e] text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          Unread ({unreadCount})
        </button>
        <button
          type="button"
          onClick={() => setFilter('read')}
          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
            filter === 'read'
              ? 'bg-[#0f766e] text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          Read ({readCount})
        </button>
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500">
          No notifications found.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const isRead = readSet.has(item.id);
            const isComplaint = item.type === 'COMPLAINT';
            return (
              <div
                key={item.id}
                className={`flex flex-col justify-between gap-3 rounded-xl border bg-white p-4 shadow-sm sm:flex-row sm:items-start ${
                  isRead ? 'border-slate-200' : 'border-l-4 border-l-[#0f766e] border-slate-200'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      isComplaint
                        ? 'bg-red-50 text-red-600'
                        : 'bg-[#0f766e]/15 text-[#14b8a6]'
                    }`}
                  >
                    <i
                      aria-hidden="true"
                      className={`fi ${isComplaint ? 'fi-rr-exclamation' : 'fi-rr-bell'} text-sm leading-none`}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                        {item.type}
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        {item.title}
                      </span>
                      {!isRead && (
                        <span className="h-2 w-2 rounded-full bg-emerald-500" />
                      )}
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                      {item.message}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                      <span>
                        {new Date(item.timestamp).toLocaleString()}
                      </span>
                      <Link
                        href={item.href}
                        onClick={() => markRead(item.id)}
                        className="font-semibold text-[#14b8a6] hover:underline"
                      >
                        Open Details →
                      </Link>
                    </div>
                  </div>
                </div>

                {!isRead && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => markRead(item.id)}
                  >
                    Mark Read
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
