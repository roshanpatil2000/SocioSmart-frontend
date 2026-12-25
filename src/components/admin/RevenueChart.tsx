'use client';

import { useEffect, useRef } from 'react';
import {
  Chart,
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Filler,
  Tooltip,
} from 'chart.js';

Chart.register(
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Filler,
  Tooltip,
);

const DEFAULT_LABELS = [
  'Apr 2026',
  'May 2026',
  'Jun 2026',
  'Jul 2026',
  'Aug 2026',
  'Sep 2026',
];

const DEFAULT_VALUES = [6500, 9500, 12000, 14500, 16997, 16997];

export function RevenueChart() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const isDark =
      document.documentElement.getAttribute('data-theme') === 'dark';

    const chart = new Chart(canvas, {
      type: 'line',
      data: {
        labels: DEFAULT_LABELS,
        datasets: [
          {
            label: 'Monthly SaaS Revenue (₹)',
            data: DEFAULT_VALUES,
            borderColor: '#0f766e',
            backgroundColor: 'rgba(15, 118, 110, 0.1)',
            fill: true,
            tension: 0.3,
            borderWidth: 2.5,
            pointBackgroundColor: '#0f766e',
            pointRadius: 3.5,
            pointHoverRadius: 5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) =>
                ` ₹ ${Number(ctx.parsed.y ?? 0).toLocaleString()}`,
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              color: isDark ? '#94a3b8' : '#64748b',
              callback: (val) => `₹${Number(val).toLocaleString()}`,
            },
            grid: {
              color: isDark
                ? 'rgba(148, 163, 184, 0.12)'
                : 'rgba(156, 163, 175, 0.18)',
            },
          },
          x: {
            ticks: {
              color: isDark ? '#94a3b8' : '#64748b',
            },
            grid: { display: false },
          },
        },
      },
    });

    return () => chart.destroy();
  }, []);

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
          2026 Fiscal &bull; Sample
        </span>
      </div>
      <div className="relative h-[260px] flex-1 p-5">
        <canvas ref={canvasRef} />
      </div>
    </div>
  );
}
