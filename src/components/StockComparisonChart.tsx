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
    <div className="rounded-lg border border-[#E2E6EA] bg-white px-3.5 py-2.5 shadow-sm space-y-1.5">
      <p className="text-xs font-medium text-[#5A6573]">
        {formatAxisDate(point.date)} ({point.date})
      </p>
      {point.perfA !== null && point.priceA !== null && (
        <div className="flex items-center justify-between gap-4 font-mono-num text-xs">
          <span className="font-bold text-[#0B6B4A]">{symbolA}</span>
          <span className="font-semibold text-[#121820]">
            {formatSignedPct(point.perfA)}{' '}
            <span className="text-[#5A6573] font-normal">
              (${point.priceA.toFixed(2)})
            </span>
          </span>
        </div>
      )}
      {point.perfB !== null && point.priceB !== null && (
        <div className="flex items-center justify-between gap-4 font-mono-num text-xs">
          <span className="font-bold text-[#1D4ED8]">{symbolB}</span>
          <span className="font-semibold text-[#121820]">
            {formatSignedPct(point.perfB)}{' '}
            <span className="text-[#5A6573] font-normal">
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
    let nextA = validSymbols.has(symbolA) ? symbolA : selectableStocks[0].symbol;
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
      className="rounded-xl border border-[#E2E6EA] bg-white p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <GitCompare className="h-4 w-4 text-[#0B6B4A]" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-[#121820]">
              7-Day Stock Comparison
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#5A6573]">
            {hasTwoStarred
              ? `Comparing normalized 7-day returns across your ${starredStocks.length} starred watchlist stocks`
              : 'Star at least 2 stocks in the table below to filter this comparison to your watchlist'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {hasTwoStarred && (
            <div
              role="group"
              aria-label="Comparison stock source"
              className="inline-flex h-10 rounded-lg border border-[#E2E6EA] bg-[#F7F8FA] p-0.5"
            >
              <button
                type="button"
                onClick={() => setScope('watchlist')}
                aria-pressed={scope === 'watchlist'}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  scope === 'watchlist'
                    ? 'bg-white text-[#0B6B4A] shadow-xs'
                    : 'text-[#5A6573] hover:text-[#121820]'
                }`}
              >
                <Star
                  className="h-3 w-3 fill-[#F59E0B] text-[#D97706]"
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
                    ? 'bg-white text-[#121820] shadow-xs'
                    : 'text-[#5A6573] hover:text-[#121820]'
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
              className="font-mono-num h-10 rounded-lg border border-[#0B6B4A]/40 bg-white px-3 text-xs font-bold text-[#0B6B4A] focus:border-[#0B6B4A] focus:outline-none"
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
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E2E6EA] bg-[#F7F8FA] text-[#5A6573] hover:bg-[#E6F3EE] hover:text-[#0B6B4A]"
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
              className="font-mono-num h-10 rounded-lg border border-[#1D4ED8]/40 bg-white px-3 text-xs font-bold text-[#1D4ED8] focus:border-[#1D4ED8] focus:outline-none"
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

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-lg border border-[#E2E6EA] bg-[#F7F8FA] p-3.5">
        <div className="flex items-center justify-between sm:block">
          <p className="text-xs font-medium text-[#5A6573]">
            <span className="inline-block h-2 w-2 rounded-full bg-[#0B6B4A] mr-1.5" aria-hidden="true" />
            {stockA.symbol} (7D Return)
          </p>
          <p
            className={`sm:mt-1 font-mono-num text-sm font-bold ${
              totalReturnA >= 0 ? 'text-[#0B6B4A]' : 'text-[#C62828]'
            }`}
          >
            {formatSignedPct(totalReturnA)}{' '}
            <span className="text-xs font-normal text-[#5A6573]">
              (${stockA.price.toFixed(2)})
            </span>
          </p>
        </div>

        <div className="flex items-center justify-between sm:block">
          <p className="text-xs font-medium text-[#5A6573]">
            <span className="inline-block h-2 w-2 rounded-full bg-[#1D4ED8] mr-1.5" aria-hidden="true" />
            {stockB.symbol} (7D Return)
          </p>
          <p
            className={`sm:mt-1 font-mono-num text-sm font-bold ${
              totalReturnB >= 0 ? 'text-[#0B6B4A]' : 'text-[#C62828]'
            }`}
          >
            {formatSignedPct(totalReturnB)}{' '}
            <span className="text-xs font-normal text-[#5A6573]">
              (${stockB.price.toFixed(2)})
            </span>
          </p>
        </div>

        <div className="flex items-center justify-between sm:block">
          <p className="text-xs font-medium text-[#5A6573]">7D Spread</p>
          <p className="sm:mt-1 font-mono-num text-sm font-semibold text-[#121820]">
            {Math.abs(spread) < 0.01
              ? 'Even (0.00%)'
              : spread > 0
              ? `${stockA.symbol} leads by +${spread.toFixed(2)}%`
              : `${stockB.symbol} leads by +${Math.abs(spread).toFixed(2)}%`}
          </p>
        </div>
      </div>

      {chartData.length < 2 ? (
        <div className="flex h-60 items-center justify-center rounded-lg border border-[#E2E6EA] bg-[#F7F8FA] text-sm text-[#5A6573]">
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
                  fill: '#5A6573',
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
                wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
              />
              <ReferenceLine y={0} stroke="#CBD2D9" strokeDasharray="4 4" />
              <Line
                type="monotone"
                dataKey="perfA"
                name={`${stockA.symbol} (%)`}
                stroke="#0B6B4A"
                strokeWidth={2.5}
                dot={{ r: 3, fill: '#0B6B4A', strokeWidth: 0 }}
                activeDot={{
                  r: 5,
                  fill: '#0B6B4A',
                  stroke: '#FFFFFF',
                  strokeWidth: 2,
                }}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey="perfB"
                name={`${stockB.symbol} (%)`}
                stroke="#1D4ED8"
                strokeWidth={2.5}
                dot={{ r: 3, fill: '#1D4ED8', strokeWidth: 0 }}
                activeDot={{
                  r: 5,
                  fill: '#1D4ED8',
                  stroke: '#FFFFFF',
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
