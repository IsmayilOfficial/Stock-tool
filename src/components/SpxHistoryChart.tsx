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
import { SpxHistoricalPoint } from '../data/brokers';

interface SpxHistoryChartProps {
  data: SpxHistoricalPoint[];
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
  payload?: SpxHistoricalPoint;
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
    <div className="rounded-lg border border-[#E2E6EA] bg-white px-3 py-2 shadow-sm">
      <p className="text-xs font-medium text-[#5A6573]">
        {formatAxisDate(point.date)} ({point.date})
      </p>
      <p className="mt-0.5 font-mono-num text-sm font-bold text-[#121820]">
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
      <div className="flex h-60 items-center justify-center rounded-lg border border-[#E2E6EA] bg-[#F7F8FA] text-sm text-[#5A6573]">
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

  const strokeColor = isPositive ? '#0B6B4A' : '#C62828';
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
              <stop offset="5%" stopColor={strokeColor} stopOpacity={0.18} />
              <stop offset="95%" stopColor={strokeColor} stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid
            stroke="#E2E6EA"
            strokeDasharray="3 3"
            vertical={false}
          />
          <XAxis
            dataKey="date"
            tickFormatter={formatAxisDate}
            tick={{ fontSize: 11, fill: '#5A6573' }}
            axisLine={{ stroke: '#E2E6EA' }}
            tickLine={false}
            minTickGap={28}
          />
          <YAxis
            domain={[domainMin, domainMax]}
            tickFormatter={(val: number) =>
              val.toLocaleString('en-US', { maximumFractionDigits: 0 })
            }
            tick={{ fontSize: 11, fill: '#5A6573', fontFamily: 'JetBrains Mono, monospace' }}
            axisLine={false}
            tickLine={false}
            width={58}
          />
          <Tooltip content={<CustomTooltip />} />
          <ReferenceLine
            y={baseline}
            stroke="#CBD2D9"
            strokeDasharray="4 4"
          />
          <Area
            type="monotone"
            dataKey="close"
            stroke={strokeColor}
            strokeWidth={2.25}
            fillOpacity={1}
            fill={`url(#${gradientId})`}
            activeDot={{ r: 4, fill: strokeColor, stroke: '#FFFFFF', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
