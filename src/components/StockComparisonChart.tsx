import { useEffect, useState } from 'react';
import { ArrowLeftRight, GitCompare, Star } from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MarketStock } from '../data/brokers';

interface StockComparisonChartProps {
  stocks: MarketStock[];
  starredSymbols: string[];
}

interface ComparisonDatum {
  date: string;
  perfA: number | null;
  perfB: number | null;
  priceA: number | null;
  priceB: number | null;
}

function formatAxisDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function formatSignedPct(val: number): string {
  const sign = val >= 0 ? '+' : '';
  return `${sign}${val.toFixed(2)}%`;
}

interface ComparisonTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: ComparisonDatum }>;
  symbolA: string;
  symbolB: string;
}

function ComparisonTooltip({
  active,
  payload,
  symbolA,
  symbolB,
}: ComparisonTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="rounded-lg border border-[#2B384B] bg-[#161D28] px-3.5 py-2.5 shadow-lg space-y-1.5">
      <p className="text-xs font-medium text-[#94A3B8]">
        {formatAxisDate(point.date)} ({point.date})
      </p>
      {point.perfA !== null && point.priceA !== null && (
        <div className="flex items-center justify-between gap-4 font-mono-num text-xs">
          <span className="font-bold text-[#34D399]">{symbolA}</span>
          <span className="font-semibold text-[#F1F5F9]">
            {formatSignedPct(point.perfA)}{' '}
            <span className="text-[#94A3B8] font-normal">
              (${point.priceA.toFixed(2)})
            </span>
          </span>
        </div>
      )}
      {point.perfB !== null && point.priceB !== null && (
        <div className="flex items-center justify-between gap-4 font-mono-num text-xs">
          <span className="font-bold text-[#38BDF8]">{symbolB}</span>
          <span className="font-semibold text-[#F1F5F9]">
            {formatSignedPct(point.perfB)}{' '}
            <span className="text-[#94A3B8] font-normal">
              (${point.priceB.toFixed(2)})
            </span>
          </span>
        </div>
      )}
    </div>
  );
}

export function StockComparisonChart({
  stocks,
  starredSymbols,
}: StockComparisonChartProps) {
  const starredStocks = stocks.filter((s) => starredSymbols.includes(s.symbol));
  const hasTwoStarred = starredStocks.length >= 2;

  const [scope, setScope] = useState<'watchlist' | 'all'>(() =>
    hasTwoStarred ? 'watchlist' : 'all'
  );

  useEffect(() => {
    if (hasTwoStarred) {
      setScope('watchlist');
    } else {
      setScope('all');
    }
  }, [hasTwoStarred]);

  const selectableStocks =
    scope === 'watchlist' && hasTwoStarred ? starredStocks : stocks;

  const [symbolA, setSymbolA] = useState<string>(
    () => starredStocks[0]?.symbol ?? stocks[0]?.symbol ?? 'AAPL'
  );
  const [symbolB, setSymbolB] = useState<string>(
    () =>
      starredStocks[1]?.symbol ??
      stocks.find((s) => s.symbol !== (starredStocks[0]?.symbol ?? stocks[0]?.symbol))
        ?.symbol ??
      'MSFT'
  );

  useEffect(() => {
    if (selectableStocks.length === 0) return;
    const validSymbols = new Set(selectableStocks.map((s) => s.symbol));
    const nextA = validSymbols.has(symbolA) ? symbolA : selectableStocks[0].symbol;
    let nextB = validSymbols.has(symbolB) ? symbolB : selectableStocks[1]?.symbol ?? nextA;

    if (nextA === nextB && selectableStocks.length >= 2) {
      nextB =
        selectableStocks.find((s) => s.symbol !== nextA)?.symbol ?? nextB;
    }

    if (nextA !== symbolA) setSymbolA(nextA);
    if (nextB !== symbolB) setSymbolB(nextB);
  }, [selectableStocks, symbolA, symbolB]);

  const stockA =
    stocks.find((s) => s.symbol === symbolA) ?? selectableStocks[0] ?? null;
  const stockB =
    stocks.find((s) => s.symbol === symbolB) ??
    selectableStocks[1] ??
    selectableStocks[0] ??
    null;

  if (!stockA || !stockB) return null;

  const histA = stockA.history7d ?? [];
  const histB = stockB.history7d ?? [];

  const mapA = new Map(histA.map((p) => [p.date, p.close]));
  const mapB = new Map(histB.map((p) => [p.date, p.close]));

  const allDates = Array.from(
    new Set([...histA.map((p) => p.date), ...histB.map((p) => p.date)])
  ).sort();

  const baseA = histA[0]?.close ?? null;
  const baseB = histB[0]?.close ?? null;

  const chartData: ComparisonDatum[] = allDates.map((date) => {
    const closeA = mapA.get(date) ?? null;
    const closeB = mapB.get(date) ?? null;
    const perfA =
      closeA !== null && baseA !== null && baseA > 0
        ? Number((((closeA - baseA) / baseA) * 100).toFixed(2))
        : null;
    const perfB =
      closeB !== null && baseB !== null && baseB > 0
        ? Number((((closeB - baseB) / baseB) * 100).toFixed(2))
        : null;
    return {
      date,
      perfA,
      perfB,
      priceA: closeA,
      priceB: closeB,
    };
  });

  const lastPointA = chartData.filter((d) => d.perfA !== null).slice(-1)[0];
  const lastPointB = chartData.filter((d) => d.perfB !== null).slice(-1)[0];
  const totalReturnA = lastPointA?.perfA ?? stockA.change7dPercent ?? 0;
  const totalReturnB = lastPointB?.perfB ?? stockB.change7dPercent ?? 0;
  const spread = totalReturnA - totalReturnB;

  const allPerfValues = chartData
    .flatMap((d) => [d.perfA, d.perfB])
    .filter((v): v is number => v !== null);
  const minPerf = allPerfValues.length > 0 ? Math.min(0, ...allPerfValues) : -2;
  const maxPerf = allPerfValues.length > 0 ? Math.max(0, ...allPerfValues) : 2;
  const pad = Math.max((maxPerf - minPerf) * 0.14, 0.5);

  const handleSwap = () => {
    setSymbolA(stockB.symbol);
    setSymbolB(stockA.symbol);
  };

  return (
    <section
      aria-label="7-Day Watchlist Comparison"
      className="rounded-xl border border-[#1E293B] bg-[#11161F] p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <GitCompare className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-[#F1F5F9]">
              7-Day Relative Stock Comparison
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            {hasTwoStarred
              ? `Comparing normalized 7-day returns across your ${starredStocks.length} starred watchlist stocks`
              : 'Star at least 2 stocks in the screener table above to focus this comparison on your watchlist'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {hasTwoStarred && (
            <div
              role="group"
              aria-label="Comparison stock source"
              className="inline-flex h-10 rounded-lg border border-[#1E293B] bg-[#0A0E14] p-0.5"
            >
              <button
                type="button"
                onClick={() => setScope('watchlist')}
                aria-pressed={scope === 'watchlist'}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  scope === 'watchlist'
                    ? 'bg-[#161D28] text-[#34D399]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                <Star
                  className="h-3 w-3 fill-[#FBBF24] text-[#FBBF24]"
                  aria-hidden="true"
                />
                <span>Watchlist ({starredStocks.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setScope('all')}
                aria-pressed={scope === 'all'}
                className={`rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  scope === 'all'
                    ? 'bg-[#161D28] text-[#F1F5F9]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                All ({stocks.length})
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="compare-stock-a" className="sr-only">
              First stock to compare
            </label>
            <select
              id="compare-stock-a"
              value={stockA.symbol}
              onChange={(e) => {
                const next = e.target.value;
                if (next === stockB.symbol && selectableStocks.length >= 2) {
                  setSymbolB(stockA.symbol);
                }
                setSymbolA(next);
              }}
              className="font-mono-num h-10 rounded-lg border border-[#10B981]/40 bg-[#0A0E14] px-3 text-xs font-bold text-[#34D399] focus:border-[#10B981] focus:outline-none"
            >
              {selectableStocks.map((s) => (
                <option key={`a-${s.symbol}`} value={s.symbol}>
                  {s.symbol} — {s.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleSwap}
              aria-label="Swap compared stocks"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#1E293B] bg-[#0A0E14] text-[#94A3B8] hover:border-[#2B384B] hover:text-[#34D399]"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <label htmlFor="compare-stock-b" className="sr-only">
              Second stock to compare
            </label>
            <select
              id="compare-stock-b"
              value={stockB.symbol}
              onChange={(e) => {
                const next = e.target.value;
                if (next === stockA.symbol && selectableStocks.length >= 2) {
                  setSymbolA(stockB.symbol);
                }
                setSymbolB(next);
              }}
              className="font-mono-num h-10 rounded-lg border border-[#38BDF8]/40 bg-[#0A0E14] px-3 text-xs font-bold text-[#38BDF8] focus:border-[#38BDF8] focus:outline-none"
            >
              {selectableStocks.map((s) => (
                <option key={`b-${s.symbol}`} value={s.symbol}>
                  {s.symbol} — {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-lg border border-[#1E293B] bg-[#161D28] p-3.5">
        <div className="flex items-center justify-between sm:block">
          <p className="text-xs font-medium text-[#94A3B8]">
            <span className="inline-block h-2 w-2 rounded-full bg-[#10B981] mr-1.5" aria-hidden="true" />
            {stockA.symbol} (7D Return)
          </p>
          <p
            className={`sm:mt-1 font-mono-num text-sm font-bold ${
              totalReturnA >= 0 ? 'text-[#34D399]' : 'text-[#FB7185]'
            }`}
          >
            {formatSignedPct(totalReturnA)}{' '}
            <span className="text-xs font-normal text-[#94A3B8]">
              (${stockA.price.toFixed(2)})
            </span>
          </p>
        </div>

        <div className="flex items-center justify-between sm:block">
          <p className="text-xs font-medium text-[#94A3B8]">
            <span className="inline-block h-2 w-2 rounded-full bg-[#38BDF8] mr-1.5" aria-hidden="true" />
            {stockB.symbol} (7D Return)
          </p>
          <p
            className={`sm:mt-1 font-mono-num text-sm font-bold ${
              totalReturnB >= 0 ? 'text-[#34D399]' : 'text-[#FB7185]'
            }`}
          >
            {formatSignedPct(totalReturnB)}{' '}
            <span className="text-xs font-normal text-[#94A3B8]">
              (${stockB.price.toFixed(2)})
            </span>
          </p>
        </div>

        <div className="flex items-center justify-between sm:block">
          <p className="text-xs font-medium text-[#94A3B8]">7D Spread</p>
          <p className="sm:mt-1 font-mono-num text-sm font-semibold text-[#F1F5F9]">
            {Math.abs(spread) < 0.01
              ? 'Even (0.00%)'
              : spread > 0
              ? `${stockA.symbol} leads by +${spread.toFixed(2)}%`
              : `${stockB.symbol} leads by +${Math.abs(spread).toFixed(2)}%`}
          </p>
        </div>
      </div>

      {chartData.length < 2 ? (
        <div className="flex h-60 items-center justify-center rounded-lg border border-[#1E293B] bg-[#0A0E14] text-sm text-[#94A3B8]">
          7-day comparative history is unavailable for the selected stocks.
        </div>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartData}
              margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
            >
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
                minTickGap={24}
              />
              <YAxis
                domain={[
                  Number((minPerf - pad).toFixed(2)),
                  Number((maxPerf + pad).toFixed(2)),
                ]}
                tickFormatter={(val: number) =>
                  `${val >= 0 ? '+' : ''}${val.toFixed(1)}%`
                }
                tick={{
                  fontSize: 11,
                  fill: '#94A3B8',
                  fontFamily: 'JetBrains Mono, monospace',
                }}
                axisLine={false}
                tickLine={false}
                width={58}
              />
              <Tooltip
                content={
                  <ComparisonTooltip
                    symbolA={stockA.symbol}
                    symbolB={stockB.symbol}
                  />
                }
              />
              <Legend
                wrapperStyle={{ fontSize: '12px', paddingTop: '8px', color: '#94A3B8' }}
              />
              <ReferenceLine y={0} stroke="#334155" strokeDasharray="4 4" />
              <Line
                type="monotone"
                dataKey="perfA"
                name={`${stockA.symbol} (%)`}
                stroke="#10B981"
                strokeWidth={2.5}
                dot={{ r: 3, fill: '#10B981', strokeWidth: 0 }}
                activeDot={{
                  r: 5,
                  fill: '#10B981',
                  stroke: '#11161F',
                  strokeWidth: 2,
                }}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey="perfB"
                name={`${stockB.symbol} (%)`}
                stroke="#38BDF8"
                strokeWidth={2.5}
                dot={{ r: 3, fill: '#38BDF8', strokeWidth: 0 }}
                activeDot={{
                  r: 5,
                  fill: '#38BDF8',
                  stroke: '#11161F',
                  strokeWidth: 2,
                }}
                connectNulls
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
