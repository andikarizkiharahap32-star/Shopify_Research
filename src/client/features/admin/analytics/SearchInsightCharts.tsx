import React, { useState } from 'react';
import { ArrowRight } from '@phosphor-icons/react';
import type { TopQueryMetric, ZeroResultQueryMetric } from '../../../../shared/types';

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

/** 1. Clean Smooth Area/Line Chart for Top Searches */
export const TopSearchesAreaChart: React.FC<{
  data: TopQueryMetric[];
  onSelectQuery: (query: string) => void;
}> = ({ data, onSelectQuery }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return <div className="text-[13px] text-[#64748B] py-6">No search volume recorded yet.</div>;
  }

  const width = 320;
  const height = 148;
  const padLeft = 28;
  const padRight = 14;
  const padTop = 16;
  const padBottom = 24;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const maxVal = Math.max(10, ...data.map((d) => d.searches));
  const yCeiling = Math.ceil(maxVal / 10) * 10;

  const points = data.map((item, idx) => {
    const x =
      data.length === 1
        ? padLeft + chartW / 2
        : padLeft + (idx / (data.length - 1)) * chartW;
    const y = padTop + chartH - (item.searches / yCeiling) * chartH;
    return { x, y, item };
  });

  const linePath = buildSmoothPath(points);
  const areaPath = `${linePath} L ${points[points.length - 1].x} ${padTop + chartH} L ${points[0].x} ${padTop + chartH} Z`;
  const gridTicks = [0, 0.5, 1];

  return (
    <div className="space-y-4">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-[148px] overflow-visible">
        <defs>
          <linearGradient id="topSearchAreaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2563EB" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#2563EB" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines */}
        {gridTicks.map((ratio) => {
          const y = padTop + chartH - ratio * chartH;
          const labelVal = Math.round(yCeiling * ratio);
          return (
            <g key={ratio}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
                strokeWidth={1}
              />
              <text
                x={padLeft - 6}
                y={y + 3.5}
                textAnchor="end"
                className="fill-[#94A3B8] text-[10px]"
              >
                {labelVal}
              </text>
            </g>
          );
        })}

        {/* Area & Smooth Line */}
        <path d={areaPath} fill="url(#topSearchAreaFill)" />
        <path
          d={linePath}
          fill="none"
          stroke="#2563EB"
          strokeWidth={2.25}
          strokeLinecap="round"
        />

        {/* Interactive Nodes + X-axis labels */}
        {points.map((pt, idx) => {
          const active = hoveredIdx === idx;
          const shortLabel =
            pt.item.query.length > 10 ? `${pt.item.query.slice(0, 9)}…` : pt.item.query;
          return (
            <g
              key={pt.item.query}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={() => onSelectQuery(pt.item.query)}
            >
              <circle
                cx={pt.x}
                cy={pt.y}
                r={active ? 6 : 4}
                fill="#FFFFFF"
                stroke="#2563EB"
                strokeWidth={active ? 2.5 : 2}
              />
              {active && (
                <g transform={`translate(${pt.x}, ${Math.max(12, pt.y - 14)})`}>
                  <rect
                    x={-20}
                    y={-12}
                    width={40}
                    height={18}
                    rx={4}
                    fill="#0F172A"
                  />
                  <text
                    x={0}
                    y={0}
                    textAnchor="middle"
                    className="fill-white text-[10px] font-semibold"
                  >
                    {pt.item.searches}
                  </text>
                </g>
              )}
              <text
                x={pt.x}
                y={height - 4}
                textAnchor="middle"
                className={`text-[10px] ${active ? 'fill-[#1D4ED8] font-semibold' : 'fill-[#64748B]'}`}
              >
                {shortLabel}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Clean Interactive Legend */}
      <div className="divide-y divide-[#F1F5F9] border-t border-[#F1F5F9]">
        {data.map((row, idx) => (
          <button
            key={row.query}
            type="button"
            onMouseEnter={() => setHoveredIdx(idx)}
            onMouseLeave={() => setHoveredIdx(null)}
            onClick={() => onSelectQuery(row.query)}
            className={`w-full py-2 px-1.5 flex items-center justify-between gap-2 text-left text-[13px] rounded transition cursor-pointer ${
              hoveredIdx === idx ? 'bg-[#EFF6FF]/70 text-[#1D4ED8]' : 'text-[#0F172A] hover:bg-[#F8FAFC]'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-[#2563EB] shrink-0" />
              <span className="font-medium truncate">{row.query}</span>
            </span>
            <span className="text-[12px] font-semibold text-[#475569] whitespace-nowrap">
              {row.searches} searches
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};

const DONUT_COLORS = ['#EF4444', '#F97316', '#F59E0B', '#64748B'];

/** 2. Clean Donut Chart for Zero-Result Searches */
export const ZeroResultsDonutChart: React.FC<{
  data: ZeroResultQueryMetric[];
  onCreateSynonym: (query: string) => void;
}> = ({ data, onCreateSynonym }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return <div className="text-[13px] text-[#64748B] py-6">Zero dead-end searches found.</div>;
  }

  const total = data.reduce((sum, d) => sum + d.searches, 0) || 1;
  const radius = 50;
  const strokeWidth = 16;
  const circumference = 2 * Math.PI * radius;

  let cumulativePercent = 0;
  const segments = data.map((item, idx) => {
    const pct = item.searches / total;
    const dashLength = Math.max(0, pct * circumference - 3);
    const dashOffset = -cumulativePercent * circumference;
    cumulativePercent += pct;
    return {
      item,
      pct,
      dashLength,
      dashOffset,
      color: DONUT_COLORS[idx % DONUT_COLORS.length],
    };
  });

  const activeSeg = hoveredIdx !== null ? segments[hoveredIdx] : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-center py-1">
        <div className="relative w-[144px] h-[144px]">
          <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
            <circle
              cx={70}
              cy={70}
              r={radius}
              fill="none"
              stroke="#F1F5F9"
              strokeWidth={strokeWidth}
            />
            {segments.map((seg, idx) => {
              const isActive = hoveredIdx === idx;
              return (
                <circle
                  key={seg.item.query}
                  cx={70}
                  cy={70}
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={isActive ? strokeWidth + 3 : strokeWidth}
                  strokeDasharray={`${seg.dashLength} ${circumference}`}
                  strokeDashoffset={seg.dashOffset}
                  strokeLinecap="butt"
                  className="transition-all duration-150 cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onClick={() => onCreateSynonym(seg.item.query)}
                />
              );
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-3">
            <span className="text-[20px] font-bold text-[#0F172A] leading-none">
              {activeSeg ? activeSeg.item.searches : total}
            </span>
            <span className="text-[11px] font-medium text-[#64748B] mt-1 truncate max-w-[84px]">
              {activeSeg ? activeSeg.item.query : 'missed'}
            </span>
          </div>
        </div>
      </div>

      {/* Clickable Synonym Legend */}
      <div className="divide-y divide-[#F1F5F9] border-t border-[#F1F5F9]">
        {segments.map((seg, idx) => (
          <button
            key={seg.item.query}
            type="button"
            onMouseEnter={() => setHoveredIdx(idx)}
            onMouseLeave={() => setHoveredIdx(null)}
            onClick={() => onCreateSynonym(seg.item.query)}
            className={`w-full py-2 px-1.5 flex items-center justify-between gap-2 text-left text-[13px] rounded transition cursor-pointer group ${
              hoveredIdx === idx ? 'bg-[#FEF2F2]/70' : 'hover:bg-[#F8FAFC]'
            }`}
            title="Click to create a synonym group for this zero-result query"
          >
            <span className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: seg.color }}
              />
              <span className="font-medium text-[#2563EB] group-hover:underline truncate">
                {seg.item.query}
              </span>
            </span>
            <span className="text-[12px] font-semibold text-[#475569] whitespace-nowrap inline-flex items-center gap-1">
              <span>{seg.item.searches}</span>
              <ArrowRight size={12} className="text-[#2563EB] opacity-0 group-hover:opacity-100 transition" />
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};

/** 3. Clean Line & Point Chart for Low-Click Searches */
export const LowClicksLineChart: React.FC<{
  data: TopQueryMetric[];
  onSelectQuery: (query: string) => void;
}> = ({ data, onSelectQuery }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return <div className="text-[13px] text-[#64748B] py-6">No low-click queries recorded.</div>;
  }

  const width = 320;
  const height = 148;
  const padLeft = 28;
  const padRight = 14;
  const padTop = 16;
  const padBottom = 24;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const maxClicks = Math.max(10, ...data.map((d) => d.clicks));
  const yCeiling = Math.ceil(maxClicks / 5) * 5;

  const points = data.map((item, idx) => {
    const x =
      data.length === 1
        ? padLeft + chartW / 2
        : padLeft + (idx / (data.length - 1)) * chartW;
    const y = padTop + chartH - (item.clicks / yCeiling) * chartH;
    return { x, y, item };
  });

  const linePath = buildSmoothPath(points);
  const areaPath = `${linePath} L ${points[points.length - 1].x} ${padTop + chartH} L ${points[0].x} ${padTop + chartH} Z`;
  const gridTicks = [0, 0.5, 1];

  return (
    <div className="space-y-4">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-[148px] overflow-visible">
        <defs>
          <linearGradient id="lowClickAreaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#059669" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#059669" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {gridTicks.map((ratio) => {
          const y = padTop + chartH - ratio * chartH;
          const labelVal = Math.round(yCeiling * ratio);
          return (
            <g key={ratio}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
                strokeWidth={1}
              />
              <text
                x={padLeft - 6}
                y={y + 3.5}
                textAnchor="end"
                className="fill-[#94A3B8] text-[10px]"
              >
                {labelVal}
              </text>
            </g>
          );
        })}

        <path d={areaPath} fill="url(#lowClickAreaFill)" />
        <path
          d={linePath}
          fill="none"
          stroke="#059669"
          strokeWidth={2.25}
          strokeLinecap="round"
        />

        {points.map((pt, idx) => {
          const active = hoveredIdx === idx;
          const shortLabel =
            pt.item.query.length > 10 ? `${pt.item.query.slice(0, 9)}…` : pt.item.query;
          return (
            <g
              key={pt.item.query}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={() => onSelectQuery(pt.item.query)}
            >
              <circle
                cx={pt.x}
                cy={pt.y}
                r={active ? 6 : 4}
                fill="#FFFFFF"
                stroke="#059669"
                strokeWidth={active ? 2.5 : 2}
              />
              <text
                x={pt.x}
                y={height - 4}
                textAnchor="middle"
                className={`text-[10px] ${active ? 'fill-[#059669] font-semibold' : 'fill-[#64748B]'}`}
              >
                {shortLabel}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Clean Clickable Legend */}
      <div className="divide-y divide-[#F1F5F9] border-t border-[#F1F5F9]">
        {data.map((row, idx) => (
          <button
            key={row.query}
            type="button"
            onMouseEnter={() => setHoveredIdx(idx)}
            onMouseLeave={() => setHoveredIdx(null)}
            onClick={() => onSelectQuery(row.query)}
            className={`w-full py-2 px-1.5 flex items-center justify-between gap-2 text-left text-[13px] rounded transition cursor-pointer ${
              hoveredIdx === idx ? 'bg-[#ECFDF5]/80 text-[#059669]' : 'text-[#0F172A] hover:bg-[#F8FAFC]'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-[#059669] shrink-0" />
              <span className="font-medium truncate">{row.query}</span>
            </span>
            <span className="text-[12px] font-semibold text-[#475569] whitespace-nowrap">
              {row.clicks} clicks
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
