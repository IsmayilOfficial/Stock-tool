import { TrendingUp } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { JournalEquityPoint } from '../data/brokers';

interface TradeJournalPerformanceChartProps {
  data: JournalEquityPoint[];
  tradeCount: number;
  totalPnlUsd: number;
}

function formatSignedUsd(value: number): string {
  const sign = value >= 0 ? '+' : '-';
  return `${sign}$${Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatAxisUsd(value: number): string {
  if (value === 0) return '$0';
  const sign = value > 0 ? '+' : '-';
  const abs = Math.abs(value);
  if (abs >= 1000) {
    return `${sign}$${(abs / 1000).toFixed(abs >= 10000 ? 0 : 1)}k`;
  }
  return `${sign}$${abs.toFixed(0)}`;
}

interface TooltipPayloadItem {
  payload?: JournalEquityPoint;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
}

function CustomPerformanceTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  if (!point.symbol) {
    return (
      <div className="rounded-lg border border-[#2B384B] bg-[#161D28] px-3.5 py-2.5 shadow-lg">
        <p className="text-xs font-medium text-[#94A3B8]">Starting Baseline</p>
        <p className="mt-0.5 font-mono-num text-sm font-bold text-[#F1F5F9]">
          $0.00
        </p>
      </div>
    );
  }

  const isTradeWin = point.tradePnlUsd >= 0;
  const isCumWin = point.cumulativePnlUsd >= 0;

  return (
    <div className="rounded-lg border border-[#2B384B] bg-[#161D28] px-3.5 py-2.5 shadow-lg space-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#94A3B8]">
        <span className="font-mono-num font-semibold text-[#F1F5F9]">
          {point.label}
        </span>
        <span aria-hidden="true">·</span>
        <span className="font-display font-bold text-[#F1F5F9]">
          {point.symbol}
        </span>
        <span aria-hidden="true">·</span>
        <span>{point.side === 'LONG' ? 'Long' : 'Short'}</span>
        {point.strategy && (
          <>
            <span aria-hidden="true">·</span>
            <span className="text-[#38BDF8]">{point.strategy}</span>
          </>
        )}
        {point.tradeDate && (
          <>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">{point.tradeDate}</span>
          </>
        )}
      </div>

      <div className="flex items-center justify-between gap-4 font-mono-num text-xs">
        <span className="text-[#94A3B8]">Net Trade P&amp;L</span>
        <span
          className={`font-semibold ${
            isTradeWin ? 'text-[#34D399]' : 'text-[#FB7185]'
          }`}
        >
          {formatSignedUsd(point.tradePnlUsd)} (
          {point.tradePnlPercent >= 0 ? '+' : ''}
          {point.tradePnlPercent.toFixed(2)}%)
        </span>
      </div>

      <div className="flex items-center justify-between gap-4 border-t border-[#1E293B] pt-1 font-mono-num text-xs">
        <span className="text-[#94A3B8]">Cumulative Equity</span>
        <span
          className={`font-bold ${
            isCumWin ? 'text-[#34D399]' : 'text-[#FB7185]'
          }`}
        >
          {formatSignedUsd(point.cumulativePnlUsd)}
        </span>
      </div>
    </div>
  );
}

export function TradeJournalPerformanceChart({
  data,
  tradeCount,
  totalPnlUsd,
}: TradeJournalPerformanceChartProps) {
  const values = data.map((d) => d.cumulativePnlUsd);
  const minVal = values.length > 0 ? Math.min(...values, 0) : 0;
  const maxVal = values.length > 0 ? Math.max(...values, 0) : 0;
  const range = maxVal - minVal;
  const padding = Math.max(range * 0.14, 25);
  const domainMin = Math.floor(minVal - (minVal < 0 ? padding : padding * 0.3));
  const domainMax = Math.ceil(maxVal + (maxVal > 0 ? padding : padding * 0.3));

  const zeroOffset =
    maxVal <= 0 ? 0 : minVal >= 0 ? 1 : maxVal / (maxVal - minVal);

  const showPointDots = tradeCount <= 24;

  return (
    <section
      aria-label="Performance Overview"
      className="rounded-xl border border-[#1E293B] bg-[#11161F] overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] bg-[#161D28] px-5 py-3">
        <h2 className="font-display text-sm font-semibold text-[#F1F5F9]">
          Performance Overview &amp; Equity Curve
        </h2>
        <p className="font-mono-num text-xs text-[#94A3B8]">
          {tradeCount > 0 ? (
            <>
              Net Cumulative P&amp;L ({tradeCount}{' '}
              {tradeCount === 1 ? 'trade' : 'trades'}){' '}
              <span className="text-[#64748B]" aria-hidden="true">
                ·
              </span>{' '}
              <strong
                className={`font-semibold ${
                  totalPnlUsd >= 0 ? 'text-[#34D399]' : 'text-[#FB7185]'
                }`}
              >
                {formatSignedUsd(totalPnlUsd)}
              </strong>
            </>
          ) : (
            'Cumulative Net Equity Curve'
          )}
        </p>
      </div>

      <div className="p-5">
        {tradeCount === 0 ? (
          <div className="flex h-52 flex-col items-center justify-center rounded-lg border border-dashed border-[#2B384B] bg-[#0A0E14] px-4 text-center">
            <TrendingUp
              className="h-6 w-6 text-[#64748B]"
              aria-hidden="true"
            />
            <p className="mt-2.5 font-display text-sm font-semibold text-[#F1F5F9]">
              No cumulative performance data yet
            </p>
            <p className="mt-1 max-w-md text-xs text-[#94A3B8] leading-relaxed">
              Log your first simulated trade below to plot cumulative gain/loss over your chronological trade sequence.
            </p>
          </div>
        ) : (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={data}
                margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient
                    id="journalCumulativeFill"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#10B981" stopOpacity={0.25} />
                    <stop
                      offset={zeroOffset}
                      stopColor="#10B981"
                      stopOpacity={0.04}
                    />
                    <stop
                      offset={zeroOffset}
                      stopColor="#F43F5E"
                      stopOpacity={0.04}
                    />
                    <stop offset="100%" stopColor="#F43F5E" stopOpacity={0.25} />
                  </linearGradient>
                  <linearGradient
                    id="journalCumulativeStroke"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#10B981" />
                    <stop offset={zeroOffset} stopColor="#10B981" />
                    <stop offset={zeroOffset} stopColor="#F43F5E" />
                    <stop offset="100%" stopColor="#F43F5E" />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke="#1E293B"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{
                    fontSize: 11,
                    fill: '#94A3B8',
                    fontFamily: 'JetBrains Mono, monospace',
                  }}
                  axisLine={{ stroke: '#1E293B' }}
                  tickLine={false}
                  minTickGap={20}
                />
                <YAxis
                  domain={[domainMin, domainMax]}
                  tickFormatter={formatAxisUsd}
                  tick={{
                    fontSize: 11,
                    fill: '#94A3B8',
                    fontFamily: 'JetBrains Mono, monospace',
                  }}
                  axisLine={false}
                  tickLine={false}
                  width={64}
                />
                <Tooltip content={<CustomPerformanceTooltip />} />
                <ReferenceLine
                  y={0}
                  stroke="#475569"
                  strokeDasharray="4 4"
                />
                <Area
                  type="monotone"
                  dataKey="cumulativePnlUsd"
                  stroke="url(#journalCumulativeStroke)"
                  strokeWidth={2.25}
                  fillOpacity={1}
                  fill="url(#journalCumulativeFill)"
                  dot={(dotProps: {
                    cx?: number;
                    cy?: number;
                    payload?: JournalEquityPoint;
                    index?: number;
                  }) => {
                    if (
                      !showPointDots ||
                      typeof dotProps.cx !== 'number' ||
                      typeof dotProps.cy !== 'number'
                    ) {
                      return (
                        <g key={dotProps.payload?.stepKey ?? dotProps.index} />
                      );
                    }
                    const point = dotProps.payload;
                    const strokeColor = !point?.symbol
                      ? '#94A3B8'
                      : point.cumulativePnlUsd >= 0
                      ? '#10B981'
                      : '#F43F5E';
                    return (
                      <circle
                        key={point?.stepKey ?? dotProps.index}
                        cx={dotProps.cx}
                        cy={dotProps.cy}
                        r={3.5}
                        fill="#0A0E14"
                        stroke={strokeColor}
                        strokeWidth={2}
                      />
                    );
                  }}
                  activeDot={{
                    r: 5,
                    fill: totalPnlUsd >= 0 ? '#10B981' : '#F43F5E',
                    stroke: '#0A0E14',
                    strokeWidth: 2,
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
}
