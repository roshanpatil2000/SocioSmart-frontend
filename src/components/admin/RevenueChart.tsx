'use client';

import { useEffect, useMemo, useState } from 'react';
import { apiRequest } from '@/lib/api';
import { getToken } from '@/lib/auth';

interface SocietyRow {
  id: number;
  createdAt?: string;
}

interface SubscriptionHistoryRow {
  id: number;
  price?: string | number;
  amount?: string | number;
  createdAt?: string;
  startDate?: string;
}

interface ChartPoint {
  label: string;
  period: string;
  revenue: number;
  onboarded: number;
}

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function formatPeriodLabel(ym: string): string {
  const [y, m] = ym.split('-');
  const idx = Number(m) - 1;
  if (!y || idx < 0 || idx > 11) return ym;
  return `${MONTH_SHORT[idx]} ${y.slice(-2)}`;
}

function formatMoney(value: number, symbol = '₹'): string {
  return `${symbol}${value.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

export function RevenueChart() {
  const [societies, setSocieties] = useState<SocietyRow[]>([]);
  const [subHistory, setSubHistory] = useState<SubscriptionHistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    const token = getToken();
    const headers: Record<string, string> = token
      ? { Authorization: `Bearer ${token}` }
      : {};

    Promise.all([
      apiRequest<SocietyRow[]>('/societies', { headers }).catch(() => []),
      apiRequest<SubscriptionHistoryRow[]>('/subscription-plans/history', {
        headers,
      }).catch(() => []),
    ])
      .then(([socs, history]) => {
        if (!active) return;
        setSocieties(Array.isArray(socs) ? socs : []);
        setSubHistory(Array.isArray(history) ? history : []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const points = useMemo<ChartPoint[]>(() => {
    const map = new Map<string, { revenue: number; onboarded: number }>();
    const ensure = (key: string) => {
      let item = map.get(key);
      if (!item) {
        item = { revenue: 0, onboarded: 0 };
        map.set(key, item);
      }
      return item;
    };

    for (const s of societies) {
      if (!s.createdAt) continue;
      const d = new Date(s.createdAt);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      ensure(key).onboarded += 1;
    }

    for (const h of subHistory) {
      const raw = h.startDate ?? h.createdAt;
      if (!raw) continue;
      const d = new Date(raw);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      ensure(key).revenue += Number(h.price ?? h.amount ?? 0);
    }

    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([period, val]) => ({
        period,
        label: formatPeriodLabel(period),
        revenue: val.revenue,
        onboarded: val.onboarded,
      }));
  }, [societies, subHistory]);

  const maxRevenue = Math.max(1, ...points.map((p) => p.revenue));
  const fiscalYear = new Date().getFullYear();

  const width = 640;
  const height = 220;
  const padL = 56;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const getX = (i: number) => {
    if (points.length <= 1) return padL + plotW / 2;
    return padL + (i / (points.length - 1)) * plotW;
  };
  const getY = (val: number) => padT + plotH - (val / maxRevenue) * plotH;

  const linePath = points
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(p.revenue).toFixed(1)}`,
    )
    .join(' ');

  const areaPath =
    points.length > 0
      ? `${linePath} L ${getX(points.length - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${getX(0).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const activePoint = hoverIdx !== null ? points[hoverIdx] : null;

  return (
    <div className="flex flex-col rounded-lg border border-slate-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] lg:col-span-2">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <i
            aria-hidden="true"
            className="fi fi-rr-chart-histogram text-base leading-none text-[#0f766e]"
          />
          <span>Platform Revenue &amp; Onboarding Trajectory</span>
        </div>
        <span className="rounded-full bg-[#0f766e]/10 px-2.5 py-0.5 text-[0.7rem] font-bold text-[#0f766e]">
          {fiscalYear} Fiscal
        </span>
      </div>

      <div className="relative flex flex-1 flex-col p-4">
        {loading ? (
          <div className="flex h-[240px] items-center justify-center text-xs text-slate-500">
            Loading chart data...
          </div>
        ) : points.length === 0 ? (
          <div className="flex h-[240px] flex-col items-center justify-center text-center">
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-[#0f766e]/10 text-[#0f766e]">
              <i
                aria-hidden="true"
                className="fi fi-rr-chart-histogram text-lg leading-none"
              />
            </div>
            <p className="text-xs font-semibold text-slate-700">No data yet</p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Onboard societies or record subscriptions to populate SaaS trends.
            </p>
          </div>
        ) : (
          <>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#0f766e]" />
                  SaaS Subscription Revenue
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                  <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" />
                  Societies Onboarded
                </span>
              </div>

              {activePoint && (
                <div className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-800">
                  <span className="mr-2 text-slate-500">
                    {activePoint.label}:
                  </span>
                  <span className="mr-2 text-[#0f766e]">
                    {formatMoney(activePoint.revenue)}
                  </span>
                  <span className="text-indigo-500">
                    {activePoint.onboarded} onboarded
                  </span>
                </div>
              )}
            </div>

            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="h-[220px] w-full overflow-visible"
              onMouseLeave={() => setHoverIdx(null)}
            >
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = padT + plotH - t * plotH;
                return (
                  <g key={t}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={width - padR}
                      y2={y}
                      stroke="currentColor"
                      className="text-slate-200"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={padL - 8}
                      y={y + 3}
                      textAnchor="end"
                      className="fill-slate-400 text-[10px]"
                    >
                      {formatMoney(maxRevenue * t)}
                    </text>
                  </g>
                );
              })}

              <path d={areaPath} fill="#0f766e" fillOpacity="0.14" />
              <path
                d={linePath}
                fill="none"
                stroke="#0f766e"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {points.map((p, i) => {
                const cx = getX(i);
                const cy = getY(p.revenue);
                const isHover = hoverIdx === i;
                return (
                  <g
                    key={p.period}
                    onMouseEnter={() => setHoverIdx(i)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={cx - 24}
                      y={padT}
                      width={48}
                      height={plotH}
                      fill="transparent"
                    />
                    {isHover && (
                      <line
                        x1={cx}
                        y1={padT}
                        x2={cx}
                        y2={padT + plotH}
                        stroke="#0f766e"
                        strokeOpacity="0.35"
                        strokeDasharray="2 2"
                      />
                    )}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isHover ? 5 : 3.5}
                      fill="#0f766e"
                      stroke="#fff"
                      strokeWidth="1.5"
                    />
                    <text
                      x={cx}
                      y={height - 10}
                      textAnchor="middle"
                      className="fill-slate-500 text-[10px] font-medium"
                    >
                      {p.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </>
        )}
      </div>
    </div>
  );
}
