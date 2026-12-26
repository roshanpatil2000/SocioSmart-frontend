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
  societyId?: number;
  society?: { id?: number };
  priceApplied?: string | number;
  newStartDate?: string;
  createdAt?: string;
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
  return `${MONTH_SHORT[idx]} ${y}`;
}

function formatAxisNumber(value: number): string {
  return Math.round(value).toLocaleString('en-IN');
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

    // Keep only the latest subscription value per society per month
    const latestByMonthSociety = new Map<
      string,
      Map<number, { id: number; price: number }>
    >();

    for (const h of subHistory) {
      const raw = h.newStartDate ?? h.createdAt;
      if (!raw) continue;
      const d = new Date(raw);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const socId = h.societyId ?? h.society?.id ?? 0;
      let socMap = latestByMonthSociety.get(key);
      if (!socMap) {
        socMap = new Map();
        latestByMonthSociety.set(key, socMap);
      }
      const prev = socMap.get(socId);
      if (!prev || h.id >= prev.id) {
        socMap.set(socId, { id: h.id, price: Number(h.priceApplied ?? 0) });
      }
    }

    for (const [key, socMap] of latestByMonthSociety.entries()) {
      const entry = ensure(key);
      for (const item of socMap.values()) {
        entry.revenue += item.price;
      }
    }

    // Always render the last 6 months, defaulting months without data to 0
    const now = new Date();
    const last6: ChartPoint[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const val = map.get(key) ?? { revenue: 0, onboarded: 0 };
      last6.push({
        period: key,
        label: formatPeriodLabel(key),
        revenue: val.revenue,
        onboarded: val.onboarded,
      });
    }
    return last6;
  }, [societies, subHistory]);

  const maxRevenue = Math.max(1, ...points.map((p) => p.revenue));
  const fiscalYear = new Date().getFullYear();

  const width = 900;
  const height = 340;
  const padL = 52;
  const padR = 14;
  const padT = 14;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const getX = (i: number) => {
    if (points.length <= 1) return padL + plotW / 2;
    return padL + (i / (points.length - 1)) * plotW;
  };
  const getY = (val: number) => padT + plotH - (val / maxRevenue) * plotH;

  // Smooth cubic Bézier path matching Chart.js tension
  const linePath = useMemo(() => {
    if (points.length === 0) return '';
    if (points.length === 1) {
      return `M ${getX(0).toFixed(1)} ${getY(points[0].revenue).toFixed(1)}`;
    }
    const coords = points.map((p, i) => ({
      x: getX(i),
      y: getY(p.revenue),
    }));
    let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
    for (let i = 0; i < coords.length - 1; i++) {
      const p0 = coords[i];
      const p1 = coords[i + 1];
      const cpX = (p0.x + p1.x) / 2;
      d += ` C ${cpX.toFixed(1)} ${p0.y.toFixed(1)}, ${cpX.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
    }
    return d;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points, maxRevenue]);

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

      <div className="relative flex flex-1 flex-col p-3">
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
            <div className="relative flex-1 w-full">
              {activePoint && hoverIdx !== null && (
                <div
                  className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-lg border border-slate-700 bg-slate-950/95 px-3 py-2 text-[11px] text-white shadow-xl"
                  style={{
                    left: `${(getX(hoverIdx) / width) * 100}%`,
                    top: `${Math.max(12, (getY(activePoint.revenue) / height) * 100 - 4)}%`,
                  }}
                >
                  <div className="font-bold text-white">{activePoint.label}</div>
                  <div className="mt-1 flex items-center gap-1.5 whitespace-nowrap text-slate-200">
                    <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[#0d9488]" />
                    <span>
                      Monthly SaaS Revenue (₹):{' '}
                      <strong className="text-white">
                        {formatAxisNumber(activePoint.revenue)}
                      </strong>
                    </span>
                  </div>
                </div>
              )}

              <svg
                viewBox={`0 0 ${width} ${height}`}
                preserveAspectRatio="none"
                className="h-full min-h-[280px] w-full overflow-visible"
                onMouseLeave={() => setHoverIdx(null)}
              >
                <defs>
                  <linearGradient id="mrrAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0d9488" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#0d9488" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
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
                        strokeOpacity="0.16"
                        className="text-slate-400"
                      />
                      <text
                        x={padL - 10}
                        y={y + 3}
                        textAnchor="end"
                        className="fill-slate-400 text-[10px]"
                      >
                        {formatAxisNumber(maxRevenue * t)}
                      </text>
                    </g>
                  );
                })}

                <path d={areaPath} fill="url(#mrrAreaGrad)" />
                <path
                  d={linePath}
                  fill="none"
                  stroke="#0d9488"
                  strokeWidth="2"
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
                        x={cx - 32}
                        y={padT}
                        width={64}
                        height={plotH}
                        fill="transparent"
                      />
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isHover ? 5.5 : 3.5}
                        fill="#0d9488"
                      />
                      <text
                        x={cx}
                        y={height - 10}
                        textAnchor="middle"
                        className="fill-slate-400 text-[10px] font-medium"
                      >
                        {p.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
