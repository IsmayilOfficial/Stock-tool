import { useEffect, useState } from 'react';
import { ArrowLeftRight, Grid, Star } from 'lucide-react';
import { MarketStock } from '../data/brokers';

interface CorrelationMatrixProps {
  stocks: MarketStock[];
  starredSymbols: string[];
  onToggleStar: (symbol: string) => void;
}

interface CorrelationResult {
  r: number | null;
  sampleCount: number;
  dates: string[];
}

function compute7DayPriceCorrelation(
  stockA: MarketStock,
  stockB: MarketStock
): CorrelationResult {
  const histA = stockA.history7d ?? [];
  const histB = stockB.history7d ?? [];

  if (stockA.symbol === stockB.symbol) {
    return {
      r: histA.length >= 2 ? 1 : null,
      sampleCount: histA.length,
      dates: histA.map((p) => p.date),
    };
  }

  const mapA = new Map(histA.map((p) => [p.date, p.close]));
  const mapB = new Map(histB.map((p) => [p.date, p.close]));

  const commonDates = histA
    .map((p) => p.date)
    .filter((date) => mapB.has(date))
    .sort();

  const n = commonDates.length;
  if (n < 2) {
    return { r: null, sampleCount: n, dates: commonDates };
  }

  const xs = commonDates.map((d) => mapA.get(d) as number);
  const ys = commonDates.map((d) => mapB.get(d) as number);

  const meanX = xs.reduce((acc, v) => acc + v, 0) / n;
  const meanY = ys.reduce((acc, v) => acc + v, 0) / n;

  let numerator = 0;
  let sumSqX = 0;
  let sumSqY = 0;

  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    numerator += dx * dy;
    sumSqX += dx * dx;
    sumSqY += dy * dy;
  }

  const denominator = Math.sqrt(sumSqX * sumSqY);
  if (denominator === 0 || !Number.isFinite(denominator)) {
    return { r: null, sampleCount: n, dates: commonDates };
  }

  const rawR = numerator / denominator;
  const clamped = Math.max(-1, Math.min(1, rawR));
  return {
    r: Number(clamped.toFixed(2)),
    sampleCount: n,
    dates: commonDates,
  };
}

function describeCorrelation(r: number | null): {
  label: string;
  insight: string;
  textClass: string;
  barClass: string;
} {
  if (r === null) {
    return {
      label: 'Unavailable',
      insight: 'Insufficient overlapping 7-day closing data to calculate correlation.',
      textClass: 'text-[#94A3B8]',
      barClass: 'bg-[#64748B]',
    };
  }

  const abs = Math.abs(r);
  if (r >= 0.7) {
    return {
      label: 'Strong Positive',
      insight: 'Prices moved closely in the same direction over the last 7 days.',
      textClass: 'text-[#34D399]',
      barClass: 'bg-[#10B981]',
    };
  }
  if (r >= 0.35) {
    return {
      label: 'Moderate Positive',
      insight: 'Moderate tendency to move together across recent sessions.',
      textClass: 'text-[#34D399]',
      barClass: 'bg-[#059669]',
    };
  }
  if (abs < 0.35) {
    return {
      label: 'Low / Uncorrelated',
      insight: 'Little linear relationship in 7-day price movements; helps reduce concentration.',
      textClass: 'text-[#F1F5F9]',
      barClass: 'bg-[#38BDF8]',
    };
  }
  if (r <= -0.7) {
    return {
      label: 'Strong Negative',
      insight: 'Prices moved strongly in opposite directions over the last 7 days.',
      textClass: 'text-[#FB7185]',
      barClass: 'bg-[#F43F5E]',
    };
  }
  return {
    label: 'Moderate Negative',
    insight: 'Moderate inverse price movement across recent sessions.',
    textClass: 'text-[#FB7185]',
    barClass: 'bg-[#E11D48]',
  };
}

function getMatrixCellClasses(
  r: number | null,
  isDiagonal: boolean,
  isSelectedPair: boolean
): string {
  const selectedRing = isSelectedPair
    ? 'ring-2 ring-inset ring-[#38BDF8]'
    : '';

  if (isDiagonal) {
    return `bg-[#161D28] text-[#64748B] ${selectedRing}`;
  }
  if (r === null) {
    return `bg-[#0A0E14] text-[#475569] ${selectedRing}`;
  }
  if (r >= 0.7) {
    return `bg-[#10B981]/25 text-[#6EE7B7] font-bold ${selectedRing}`;
  }
  if (r >= 0.35) {
    return `bg-[#10B981]/12 text-[#34D399] font-semibold ${selectedRing}`;
  }
  if (r <= -0.7) {
    return `bg-[#F43F5E]/25 text-[#FDA4AF] font-bold ${selectedRing}`;
  }
  if (r <= -0.35) {
    return `bg-[#F43F5E]/12 text-[#FB7185] font-semibold ${selectedRing}`;
  }
  return `bg-[#0A0E14] text-[#94A3B8] ${selectedRing}`;
}

function formatCorrelation(r: number | null): string {
  if (r === null) return '—';
  const sign = r > 0 ? '+' : '';
  return `${sign}${r.toFixed(2)}`;
}

const STARTER_SYMBOLS = ['AAPL', 'MSFT', 'NVDA', 'JPM'];

export function CorrelationMatrix({
  stocks,
  starredSymbols,
  onToggleStar,
}: CorrelationMatrixProps) {
  const starredStocks = stocks.filter((s) => starredSymbols.includes(s.symbol));
  const hasWatchlistPair = starredStocks.length >= 2;

  const [symbolA, setSymbolA] = useState<string>(
    () => starredStocks[0]?.symbol ?? ''
  );
  const [symbolB, setSymbolB] = useState<string>(
    () => starredStocks[1]?.symbol ?? ''
  );

  useEffect(() => {
    if (starredStocks.length < 2) {
      setSymbolA(starredStocks[0]?.symbol ?? '');
      setSymbolB('');
      return;
    }

    const valid = new Set(starredStocks.map((s) => s.symbol));
    const nextA = valid.has(symbolA) ? symbolA : starredStocks[0].symbol;
    let nextB = valid.has(symbolB)
      ? symbolB
      : starredStocks.find((s) => s.symbol !== nextA)?.symbol ??
        starredStocks[1].symbol;

    if (nextA === nextB) {
      nextB =
        starredStocks.find((s) => s.symbol !== nextA)?.symbol ?? nextB;
    }

    if (nextA !== symbolA) setSymbolA(nextA);
    if (nextB !== symbolB) setSymbolB(nextB);
  }, [starredStocks, symbolA, symbolB]);

  const handleQuickPopulateWatchlist = () => {
    const existingSet = new Set(starredSymbols);
    const available = stocks.map((s) => s.symbol);
    const candidates = STARTER_SYMBOLS.filter((sym) => available.includes(sym));
    const fallback = available.slice(0, 4);
    const targets = (candidates.length >= 2 ? candidates : fallback).filter(
      (sym) => !existingSet.has(sym)
    );

    const needed = Math.max(0, 4 - existingSet.size);
    targets.slice(0, Math.max(2, needed)).forEach((sym) => {
      onToggleStar(sym);
    });
  };

  const stockA =
    starredStocks.find((s) => s.symbol === symbolA) ?? starredStocks[0] ?? null;
  const stockB =
    starredStocks.find((s) => s.symbol === symbolB) ??
    starredStocks[1] ??
    null;

  const pairCorrelation =
    stockA && stockB ? compute7DayPriceCorrelation(stockA, stockB) : null;
  const descriptor = describeCorrelation(pairCorrelation?.r ?? null);

  const handleSwap = () => {
    if (!stockA || !stockB) return;
    setSymbolA(stockB.symbol);
    setSymbolB(stockA.symbol);
  };

  const gaugePositionPercent =
    pairCorrelation?.r !== null && pairCorrelation !== null
      ? ((pairCorrelation.r + 1) / 2) * 100
      : 50;

  return (
    <section
      aria-label="Watchlist 7-Day Correlation Matrix"
      className="rounded-xl border border-[#1E293B] bg-[#11161F] p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Grid className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-[#F1F5F9]">
              Watchlist Correlation Matrix
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            7-day Pearson price correlation (−1.00 to +1.00) across your starred watchlist stocks
          </p>
        </div>

        {hasWatchlistPair && stockA && stockB && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label htmlFor="corr-stock-a" className="sr-only">
              First watchlist stock for correlation
            </label>
            <select
              id="corr-stock-a"
              value={stockA.symbol}
              onChange={(e) => {
                const next = e.target.value;
                if (next === stockB.symbol && starredStocks.length >= 2) {
                  setSymbolB(stockA.symbol);
                }
                setSymbolA(next);
              }}
              className="font-mono-num h-10 rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3 text-xs font-bold text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
            >
              {starredStocks.map((s) => (
                <option key={`corr-a-${s.symbol}`} value={s.symbol}>
                  {s.symbol} — {s.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleSwap}
              aria-label="Swap selected watchlist stocks"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#1E293B] bg-[#0A0E14] text-[#94A3B8] hover:border-[#2B384B] hover:text-[#34D399]"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <label htmlFor="corr-stock-b" className="sr-only">
              Second watchlist stock for correlation
            </label>
            <select
              id="corr-stock-b"
              value={stockB.symbol}
              onChange={(e) => {
                const next = e.target.value;
                if (next === stockA.symbol && starredStocks.length >= 2) {
                  setSymbolA(stockB.symbol);
                }
                setSymbolB(next);
              }}
              className="font-mono-num h-10 rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3 text-xs font-bold text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
            >
              {starredStocks.map((s) => (
                <option key={`corr-b-${s.symbol}`} value={s.symbol}>
                  {s.symbol} — {s.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {!hasWatchlistPair || !stockA || !stockB || !pairCorrelation ? (
        <div className="rounded-xl border border-dashed border-[#2B384B] bg-[#0A0E14] p-7 text-center">
          <Star
            className="mx-auto h-6 w-6 text-[#FBBF24]"
            aria-hidden="true"
          />
          <p className="mt-2.5 font-display text-sm font-semibold text-[#F1F5F9]">
            {starredStocks.length === 1
              ? `1 stock in watchlist (${starredStocks[0].symbol}) — star 1 more to compute correlation`
              : 'Star at least 2 stocks to unlock your Watchlist Correlation Matrix'}
          </p>
          <p className="mt-1 max-w-lg mx-auto text-xs text-[#94A3B8] leading-relaxed">
            Use the star toggle in the Screener table or Market Heatmap above to build your watchlist, or load sample stocks to inspect their 7-day price correlation.
          </p>
          <button
            type="button"
            onClick={handleQuickPopulateWatchlist}
            className="mt-4 inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#10B981] px-4 text-xs font-semibold text-[#06130E] hover:bg-[#34D399] transition-colors"
          >
            <Star className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Sample Watchlist Stocks</span>
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 rounded-xl border border-[#1E293B] bg-[#161D28] p-4">
            <div className="lg:col-span-5 flex flex-col justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-[#94A3B8]">
                  Selected Pair · {stockA.symbol} &amp; {stockB.symbol}
                </p>
                <div className="mt-1 flex items-baseline gap-2.5">
                  <span
                    className={`font-mono-num text-3xl font-bold ${descriptor.textClass}`}
                  >
                    {formatCorrelation(pairCorrelation.r)}
                  </span>
                  <span className={`text-sm font-semibold ${descriptor.textClass}`}>
                    {descriptor.label}
                  </span>
                </div>
              </div>
              <p className="font-mono-num text-xs text-[#94A3B8]">
                {pairCorrelation.sampleCount >= 2
                  ? `Calculated across ${pairCorrelation.sampleCount} aligned daily closes (${pairCorrelation.dates[0]} to ${pairCorrelation.dates[pairCorrelation.dates.length - 1]})`
                  : 'Insufficient aligned 7-day price points'}
              </p>
            </div>

            <div className="lg:col-span-7 flex flex-col justify-center gap-2.5 lg:border-l lg:border-[#1E293B] lg:pl-5">
              <div className="flex items-center justify-between font-mono-num text-[11px] text-[#94A3B8]">
                <span>−1.00 (Inverse)</span>
                <span>0.00 (Uncorrelated)</span>
                <span>+1.00 (Identical)</span>
              </div>
              <div
                className="relative h-2.5 w-full rounded-full bg-[#1E293B]"
                aria-hidden="true"
              >
                <div
                  className="absolute top-0 bottom-0 left-1/2 w-px bg-[#64748B]"
                />
                {pairCorrelation.r !== null && (
                  <div
                    className={`absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#0A0E14] shadow-sm ${descriptor.barClass}`}
                    style={{ left: `${gaugePositionPercent}%` }}
                  />
                )}
              </div>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                {descriptor.insight}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
              <span>
                Pairwise 7-day matrix ({starredStocks.length} watchlist{' '}
                {starredStocks.length === 1 ? 'stock' : 'stocks'})
              </span>
              <span>Click any off-diagonal cell to inspect that pair</span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#1E293B]">
              <table className="w-full border-collapse text-xs font-mono-num">
                <thead>
                  <tr className="bg-[#161D28] text-[#F1F5F9]">
                    <th className="sticky left-0 z-10 border-b border-r border-[#1E293B] bg-[#161D28] px-3 py-2.5 text-left font-display font-semibold text-[#94A3B8]">
                      Ticker
                    </th>
                    {starredStocks.map((colStock) => (
                      <th
                        key={`col-${colStock.symbol}`}
                        scope="col"
                        className={`border-b border-[#1E293B] px-3 py-2.5 text-center font-display font-bold whitespace-nowrap ${
                          colStock.symbol === stockA.symbol ||
                          colStock.symbol === stockB.symbol
                            ? 'text-[#34D399]'
                            : 'text-[#F1F5F9]'
                        }`}
                      >
                        {colStock.symbol}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {starredStocks.map((rowStock, rowIdx) => (
                    <tr
                      key={`row-${rowStock.symbol}`}
                      className={
                        rowIdx < starredStocks.length - 1
                          ? 'border-b border-[#1E293B]'
                          : ''
                      }
                    >
                      <th
                        scope="row"
                        className={`sticky left-0 z-10 border-r border-[#1E293B] bg-[#161D28] px-3 py-2.5 text-left font-display font-bold whitespace-nowrap ${
                          rowStock.symbol === stockA.symbol ||
                          rowStock.symbol === stockB.symbol
                            ? 'text-[#34D399]'
                            : 'text-[#F1F5F9]'
                        }`}
                      >
                        {rowStock.symbol}
                      </th>

                      {starredStocks.map((colStock) => {
                        const isDiagonal = rowStock.symbol === colStock.symbol;
                        const cellCorr = compute7DayPriceCorrelation(
                          rowStock,
                          colStock
                        );
                        const isSelectedPair =
                          !isDiagonal &&
                          ((rowStock.symbol === stockA.symbol &&
                            colStock.symbol === stockB.symbol) ||
                            (rowStock.symbol === stockB.symbol &&
                              colStock.symbol === stockA.symbol));
                        const cellClass = getMatrixCellClasses(
                          cellCorr.r,
                          isDiagonal,
                          isSelectedPair
                        );

                        if (isDiagonal) {
                          return (
                            <td
                              key={`${rowStock.symbol}-${colStock.symbol}`}
                              className={`px-3 py-2.5 text-center whitespace-nowrap ${cellClass}`}
                            >
                              1.00
                            </td>
                          );
                        }

                        return (
                          <td
                            key={`${rowStock.symbol}-${colStock.symbol}`}
                            className={`p-0 text-center whitespace-nowrap ${cellClass}`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setSymbolA(rowStock.symbol);
                                setSymbolB(colStock.symbol);
                              }}
                              aria-label={`Select ${rowStock.symbol} and ${colStock.symbol} correlation (${formatCorrelation(cellCorr.r)})`}
                              className="w-full px-3 py-2.5 text-center transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#10B981]"
                            >
                              {formatCorrelation(cellCorr.r)}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
