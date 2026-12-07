import React, { useState } from 'react';
import { BarChart3 } from 'lucide-react';

interface ChartEmptyProps {
  message: string;
}

const ChartEmpty: React.FC<ChartEmptyProps> = ({ message }) => (
  <div className="h-52 flex flex-col items-center justify-center text-center rounded-xl border border-dashed border-loom-200 dark:border-slate-700 bg-loom-50/60 dark:bg-slate-900/40 px-4">
    <BarChart3 className="w-7 h-7 text-loom-400 dark:text-slate-500 mb-2" />
    <p className="text-xs font-medium text-loom-700 dark:text-slate-400">{message}</p>
  </div>
);

export interface MonthlyBarDatum {
  label: string;
  value: number;
  secondaryValue?: number;
  hint?: string;
}

interface MonthlyBarChartProps {
  data: MonthlyBarDatum[];
  barColor?: string;
  formatValue?: (val: number) => string;
  emptyMessage: string;
}

export const MonthlyBarChart: React.FC<MonthlyBarChartProps> = ({
  data,
  barColor = '#561C24',
  formatValue = (v) => String(v),
  emptyMessage
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!data || data.length === 0 || data.every((d) => d.value === 0)) {
    return <ChartEmpty message={emptyMessage} />;
  }

  const maxVal = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="space-y-3">
      <div className="h-52 flex items-end gap-2 sm:gap-3 pt-6 pb-2 px-2 border-b border-loom-200 dark:border-slate-700/80 relative">
        {data.map((d, idx) => {
          const heightPct = Math.max(4, Math.round((d.value / maxVal) * 100));
          const isHovered = hoveredIdx === idx;
          return (
            <div
              key={`${d.label}-${idx}`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="flex-1 flex flex-col items-center justify-end h-full group relative min-w-[28px]"
            >
              {isHovered && (
                <div className="absolute -top-2 -translate-y-full z-20 px-2.5 py-1.5 rounded-lg bg-loom-900 dark:bg-slate-800 text-white text-[11px] font-bold shadow-craft whitespace-nowrap pointer-events-none">
                  <div>{d.label}: {formatValue(d.value)}</div>
                  {d.hint && <div className="text-[10px] text-amber-300 font-medium">{d.hint}</div>}
                </div>
              )}
              <span className="text-[10px] font-mono font-bold text-loom-800 dark:text-slate-300 mb-1 truncate max-w-full">
                {d.value > 0 ? formatValue(d.value) : '0'}
              </span>
              <div
                style={{
                  height: `${heightPct}%`,
                  background: `linear-gradient(180deg, #6D2932 0%, ${barColor} 100%)`
                }}
                className="w-full max-w-[38px] rounded-t-lg transition-all duration-300 opacity-90 group-hover:opacity-100 shadow-xs"
              />
            </div>
          );
        })}
      </div>
      <div className="flex items-center gap-2 sm:gap-3 px-2">
        {data.map((d, idx) => (
          <div
            key={`lbl-${d.label}-${idx}`}
            className="flex-1 text-center text-[10px] font-semibold text-loom-700 dark:text-slate-400 truncate"
          >
            {d.label}
          </div>
        ))}
      </div>
    </div>
  );
};

export interface LineRateDatum {
  label: string;
  rate: number | null;
  detail?: string;
}

interface MonthlyRateLineChartProps {
  data: LineRateDatum[];
  strokeColor?: string;
  emptyMessage: string;
}

export const MonthlyRateLineChart: React.FC<MonthlyRateLineChartProps> = ({
  data,
  strokeColor = '#6D2932',
  emptyMessage
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const validPoints = data.filter((d) => d.rate !== null);

  if (!data || validPoints.length === 0) {
    return <ChartEmpty message={emptyMessage} />;
  }

  const width = 560;
  const height = 180;
  const padX = 34;
  const padY = 24;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const coords = data.map((d, idx) => {
    const x =
      data.length === 1
        ? padX + plotW / 2
        : padX + (idx / Math.max(1, data.length - 1)) * plotW;
    const rateVal = d.rate !== null ? Math.min(100, Math.max(0, d.rate)) : null;
    const y = rateVal !== null ? padY + plotH - (rateVal / 100) * plotH : null;
    return { ...d, x, y, rateVal };
  });

  const polylinePts = coords
    .filter((c) => c.y !== null)
    .map((c) => `${c.x},${c.y}`)
    .join(' ');

  return (
    <div className="space-y-2 relative">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-48 overflow-visible">
        {[0, 25, 50, 75, 100].map((tick) => {
          const y = padY + plotH - (tick / 100) * plotH;
          return (
            <g key={tick}>
              <line
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke="currentColor"
                className="text-loom-200 dark:text-slate-700"
                strokeDasharray="3 3"
              />
              <text
                x={padX - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-loom-600 dark:fill-slate-400 text-[10px] font-mono"
              >
                {tick}%
              </text>
            </g>
          );
        })}

        {polylinePts && (
          <polyline
            fill="none"
            stroke={strokeColor}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polylinePts}
          />
        )}

        {coords.map((c, idx) =>
          c.y !== null ? (
            <g
              key={`${c.label}-${idx}`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <circle
                cx={c.x}
                cy={c.y}
                r={hoveredIdx === idx ? 6.5 : 4.5}
                fill="#ffffff"
                stroke={strokeColor}
                strokeWidth="2.5"
              />
              <text
                x={c.x}
                y={c.y - 10}
                textAnchor="middle"
                className="fill-loom-900 dark:fill-slate-200 text-[10px] font-bold font-mono"
              >
                {c.rateVal}%
              </text>
            </g>
          ) : null
        )}
      </svg>

      {hoveredIdx !== null && coords[hoveredIdx] && (
        <div className="text-center text-[11px] font-bold text-loom-800 dark:text-amber-300 bg-loom-50 dark:bg-slate-800/80 py-1 px-3 rounded-lg border border-loom-200 dark:border-slate-700">
          {coords[hoveredIdx].label}: {coords[hoveredIdx].rateVal}%{' '}
          {coords[hoveredIdx].detail ? `(${coords[hoveredIdx].detail})` : ''}
        </div>
      )}

      <div className="flex items-center justify-between px-4">
        {data.map((d, idx) => (
          <span
            key={`x-${d.label}-${idx}`}
            className="text-[10px] font-semibold text-loom-700 dark:text-slate-400 truncate"
          >
            {d.label}
          </span>
        ))}
      </div>
    </div>
  );
};

export interface DistributionSegment {
  key: string;
  label: string;
  count: number;
  color: string;
}

interface DistributionDonutChartProps {
  segments: DistributionSegment[];
  centerLabel: string;
  emptyMessage: string;
}

export const DistributionDonutChart: React.FC<DistributionDonutChartProps> = ({
  segments,
  centerLabel,
  emptyMessage
}) => {
  const total = segments.reduce((sum, s) => sum + s.count, 0);
  if (!segments || segments.length === 0 || total === 0) {
    return <ChartEmpty message={emptyMessage} />;
  }

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative w-40 h-40 shrink-0">
        <svg viewBox="0 0 150 150" className="w-full h-full -rotate-90">
          {segments.map((seg) => {
            const pct = seg.count / total;
            const dash = pct * circumference;
            const segOffset = offset;
            offset += dash;
            return (
              <circle
                key={seg.key}
                cx="75"
                cy="75"
                r={radius}
                fill="transparent"
                stroke={seg.color}
                strokeWidth="22"
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={-segOffset}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
          <span className="text-2xl font-black text-slate-900 dark:text-slate-100 font-mono">{total}</span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-loom-700 dark:text-slate-400">
            {centerLabel}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2">
        {segments.map((seg) => {
          const pct = Math.round((seg.count / total) * 100);
          return (
            <div key={seg.key} className="flex items-center justify-between text-xs gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                  {seg.label}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0 font-mono">
                <span className="font-bold text-slate-900 dark:text-slate-100">{seg.count}</span>
                <span className="text-[10px] text-loom-600 dark:text-slate-400 w-9 text-right">
                  {pct}%
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export interface CategoryBarDatum {
  key: string;
  label: string;
  count: number;
  completedCount: number;
  earnings: number;
  color: string;
}

interface ServiceBreakdownBarsProps {
  items: CategoryBarDatum[];
  emptyMessage: string;
  completedLabel: string;
}

export const ServiceBreakdownBars: React.FC<ServiceBreakdownBarsProps> = ({
  items,
  emptyMessage,
  completedLabel
}) => {
  if (!items || items.length === 0) {
    return <ChartEmpty message={emptyMessage} />;
  }

  const maxCount = Math.max(...items.map((i) => i.count), 1);

  return (
    <div className="space-y-3.5">
      {items.map((item) => {
        const widthPct = Math.max(6, Math.round((item.count / maxCount) * 100));
        return (
          <div key={item.key} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-800 dark:text-slate-100">{item.label}</span>
              <span className="font-mono text-[11px] text-loom-700 dark:text-slate-300">
                <strong className="text-slate-900 dark:text-white">{item.count}</strong> •{' '}
                {item.completedCount} {completedLabel} • ₹{item.earnings.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-loom-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${widthPct}%`, backgroundColor: item.color }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
