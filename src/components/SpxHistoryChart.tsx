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
import { HistoricalPoint } from '../data/brokers';

interface SpxHistoryChartProps {
  data: HistoricalPoint[];
  isPositive: boolean;
}

function formatAxisDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

interface TooltipPayloadItem {
  payload?: HistoricalPoint;
  value?: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
}

function CustomTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="rounded-lg border border-[#2B384B] bg-[#161D28] px-3 py-2 shadow-lg">
      <p className="text-xs font-medium text-[#94A3B8]">
        {formatAxisDate(point.date)} ({point.date})
      </p>
      <p className="mt-0.5 font-mono-num text-sm font-bold text-[#F1F5F9]">
        {point.close.toLocaleString('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}
      </p>
    </div>
  );
}

export function SpxHistoryChart({ data, isPositive }: SpxHistoryChartProps) {
  if (data.length === 0) {
    return (
      <div className="flex h-60 items-center justify-center rounded-lg border border-[#1E293B] bg-[#0A0E14] text-sm text-[#94A3B8]">
        30-day historical data unavailable.
      </div>
    );
  }

  const closes = data.map((d) => d.close);
  const minVal = Math.min(...closes);
  const maxVal = Math.max(...closes);
  const padding = Math.max((maxVal - minVal) * 0.12, 15);
  const domainMin = Math.floor(minVal - padding);
  const domainMax = Math.ceil(maxVal + padding);
  const baseline = data[0].close;

  const strokeColor = isPositive ? '#10B981' : '#F43F5E';
  const gradientId = isPositive ? 'spx30dPositive' : 'spx30dNegative';

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={strokeColor} stopOpacity={0.25} />
              <stop offset="95%" stopColor={strokeColor} stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid
            stroke="#1E293B"
            strokeDasharray="3 3"
            vertical={false}
          />
          <XAxis
            dataKey="date"
            tickFormatter={formatAxisDate}
            tick={{ fontSize: 11, fill: '#94A3B8' }}
            axisLine={{ stroke: '#1E293B' }}
            tickLine={false}
            minTickGap={28}
          />
          <YAxis
            domain={[domainMin, domainMax]}
            tickFormatter={(val: number) =>
              val.toLocaleString('en-US', { maximumFractionDigits: 0 })
            }
            tick={{ fontSize: 11, fill: '#94A3B8', fontFamily: 'JetBrains Mono, monospace' }}
            axisLine={false}
            tickLine={false}
            width={58}
          />
          <Tooltip content={<CustomTooltip />} />
          <ReferenceLine
            y={baseline}
            stroke="#334155"
            strokeDasharray="4 4"
          />
          <Area
            type="monotone"
            dataKey="close"
            stroke={strokeColor}
            strokeWidth={2.25}
            fillOpacity={1}
            fill={`url(#${gradientId})`}
            activeDot={{ r: 4, fill: strokeColor, stroke: '#11161F', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
