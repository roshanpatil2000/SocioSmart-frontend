'use client';

import { useEffect, useMemo, useState } from 'react';
import { apiRequest } from '@/lib/api';
import { getToken } from '@/lib/auth';

type ChartTab = 'cashflow' | 'saas';

interface MonthlyFinanceRow {
  periodMonth: string;
  totalInflow: number;
  totalExpense: number;
  netBalance: number;
}

interface ReportResponse {
  selectedSociety?: { currencySymbol?: string } | null;
  rows?: MonthlyFinanceRow[];
}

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
  primary: number;
  secondary: number;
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
  const [tab, setTab] = useState<ChartTab>('cashflow');
  const [cashflowRows, setCashflowRows] = useState<MonthlyFinanceRow[]>([]);
  const [societies, setSocieties] = useState<SocietyRow[]>([]);
  const [subHistory, setSubHistory] = useState<SubscriptionHistoryRow[]>([]);
  const [symbol, setSymbol] = useState('₹');
  const [loading, setLoading] = useState(true);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    const token = getToken();
    const headers: Record<string, string> = token
      ? { Authorization: `Bearer ${token}` }
      : {};

    Promise.all([
      apiRequest<ReportResponse>('/billing/reports?report=monthly_finance', {
        headers,
      }).catch(() => null),
      apiRequest<SocietyRow[]>('/societies', { headers }).catch(() => []),
      apiRequest<SubscriptionHistoryRow[]>('/subscription-plans/history', {
        headers,
      }).catch(() => []),
    ])
      .then(([report, socs, history]) => {
        if (!active) return;
        if (report?.selectedSociety?.currencySymbol) {
          setSymbol(report.selectedSociety.currencySymbol);
        }
        setCashflowRows(report?.rows ?? []);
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

  const cashflowPoints = useMemo<ChartPoint[]>(() => {
    return [...cashflowRows]
      .sort((a, b) => a.periodMonth.localeCompare(b.periodMonth))
      .map((r) => ({
        period: r.periodMonth,
        label: formatPeriodLabel(r.periodMonth),
        primary: Number(r.totalInflow ?? 0),
        secondary: Number(r.totalExpense ?? 0),
      }));
  }, [cashflowRows]);

  const saasPoints = useMemo<ChartPoint[]>(() => {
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
        primary: val.revenue,
        secondary: val.onboarded,
      }));
  }, [societies, subHistory]);

  const points = tab === 'cashflow' ? cashflowPoints : saasPoints;
  const maxPrimary = Math.max(
    1,
    ...points.map((p) => Math.max(p.primary, tab === 'cashflow' ? p.secondary : 0)),
  );

  // SVG dimensions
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

  const getY = (val: number) => padT + plotH - (val / maxPrimary) * plotH;

  const buildLinePath = (vals: number[]) =>
    vals
      .map((v, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(v).toFixed(1)}`)
      .join(' ');

  const buildAreaPath = (vals: number[]) => {
    if (!vals.length) return '';
    const line = buildLinePath(vals);
    const lastX = getX(vals.length - 1).toFixed(1);
    const firstX = getX(0).toFixed(1);
    const baseY = (padT + plotH).toFixed(1);
    return `${line} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;
  };

  const primaryColor = tab === 'cashflow' ? '#10b981' : '#0f766e';
  const secondaryColor = tab === 'cashflow' ? '#f59e0b' : '#6366f1';
  const activePoint = hoverIdx !== null ? points[hoverIdx] : null;

  return (
    <div className="flex flex-col rounded-lg border border-slate-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] lg:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <i
            aria-hidden="true"
            className="fi fi-rr-chart-histogram text-base leading-none text-[#0f766e]"
          />
          <span>Platform Revenue &amp; Onboarding Trajectory</span>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setTab('cashflow');
              setHoverIdx(null);
            }}
            className={`rounded-md px-2.5 py-1 transition ${
              tab === 'cashflow'
                ? 'bg-[#0f766e] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Society Cashflow
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('saas');
              setHoverIdx(null);
            }}
            className={`rounded-md px-2.5 py-1 transition ${
              tab === 'saas'
                ? 'bg-[#0f766e] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            SaaS Revenue
          </button>
        </div>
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
              {tab === 'cashflow'
                ? 'Record payments or expenses to populate monthly cashflow.'
                : 'Onboard societies or record subscriptions to populate SaaS trends.'}
            </p>
          </div>
        ) : (
          <>
            {/* Legend + Hover Readout */}
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: primaryColor }}
                  />
                  {tab === 'cashflow' ? 'Inflow' : 'Subscription Revenue'}
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: secondaryColor }}
                  />
                  {tab === 'cashflow' ? 'Expenses' : 'Societies Onboarded'}
                </span>
              </div>

              {activePoint && (
                <div className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-800">
                  <span className="mr-2 text-slate-500">
                    {activePoint.label}:
                  </span>
                  <span className="mr-2" style={{ color: primaryColor }}>
                    {formatMoney(activePoint.primary, symbol)}
                  </span>
                  <span style={{ color: secondaryColor }}>
                    {tab === 'cashflow'
                      ? formatMoney(activePoint.secondary, symbol)
                      : `${activePoint.secondary} onboarded`}
                  </span>
                </div>
              )}
            </div>

            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="h-[220px] w-full overflow-visible"
              onMouseLeave={() => setHoverIdx(null)}
            >
              {/* Horizontal grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = padT + plotH - t * plotH;
                const val = maxPrimary * t;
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
                      {formatMoney(val, symbol)}
                    </text>
                  </g>
                );
              })}

              {/* Primary area & line */}
              <path
                d={buildAreaPath(points.map((p) => p.primary))}
                fill={primaryColor}
                fillOpacity="0.12"
              />
              <path
                d={buildLinePath(points.map((p) => p.primary))}
                fill="none"
                stroke={primaryColor}
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {/* Secondary line (expenses on cashflow tab) */}
              {tab === 'cashflow' && (
                <>
                  <path
                    d={buildAreaPath(points.map((p) => p.secondary))}
                    fill={secondaryColor}
                    fillOpacity="0.08"
                  />
                  <path
                    d={buildLinePath(points.map((p) => p.secondary))}
                    fill="none"
                    stroke={secondaryColor}
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                </>
              )}

              {/* Points & X-axis labels */}
              {points.map((p, i) => {
                const cx = getX(i);
                const cy1 = getY(p.primary);
                const cy2 = getY(p.secondary);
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
                        stroke={primaryColor}
                        strokeOpacity="0.35"
                        strokeDasharray="2 2"
                      />
                    )}
                    <circle
                      cx={cx}
                      cy={cy1}
                      r={isHover ? 5 : 3.5}
                      fill={primaryColor}
                      stroke="#fff"
                      strokeWidth="1.5"
                    />
                    {tab === 'cashflow' && (
                      <circle
                        cx={cx}
                        cy={cy2}
                        r={isHover ? 5 : 3.5}
                        fill={secondaryColor}
                        stroke="#fff"
                        strokeWidth="1.5"
                      />
                    )}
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
