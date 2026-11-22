import { useState, type FormEvent } from 'react';
import {
  BookOpen,
  Plus,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  ALL_ASSETS,
  ASSET_LABELS,
  AssetType,
  STOCK_SECTOR_MAP,
  TradeJournalEntry,
  TradeSide,
} from '../data/brokers';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import {
  JournalEquityPoint,
  TradeJournalPerformanceChart,
} from '../components/TradeJournalPerformanceChart';

interface TradeJournalScreenProps {
  entries: TradeJournalEntry[];
  onAddEntry: (entry: Omit<TradeJournalEntry, 'id' | 'createdAt'>) => void;
  onDeleteEntry: (id: string) => void;
}

const SYMBOL_SUGGESTIONS = [
  'SPX',
  ...Object.keys(STOCK_SECTOR_MAP),
  'EUR/USD',
  'BTC/USD',
];

function computeTradePnl(entry: {
  side: TradeSide;
  entryPrice: number;
  exitPrice: number;
  quantity: number;
}): { pnlUsd: number; pnlPercent: number } {
  const diff =
    entry.side === 'LONG'
      ? entry.exitPrice - entry.entryPrice
      : entry.entryPrice - entry.exitPrice;
  const pnlUsd = diff * entry.quantity;
  const pnlPercent =
    entry.entryPrice > 0 ? (diff / entry.entryPrice) * 100 : 0;
  return { pnlUsd, pnlPercent };
}

function formatSignedUsd(value: number): string {
  const sign = value >= 0 ? '+' : '-';
  return `${sign}$${Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function TradeJournalScreen({
  entries,
  onAddEntry,
  onDeleteEntry,
}: TradeJournalScreenProps) {
  const todayIso = new Date().toISOString().slice(0, 10);

  const [symbol, setSymbol] = useState('AAPL');
  const [assetType, setAssetType] = useState<AssetType>('STOCKS');
  const [side, setSide] = useState<TradeSide>('LONG');
  const [entryPrice, setEntryPrice] = useState('');
  const [exitPrice, setExitPrice] = useState('');
  const [quantity, setQuantity] = useState('10');
  const [tradeDate, setTradeDate] = useState(todayIso);
  const [entryNote, setEntryNote] = useState('');
  const [exitNote, setExitNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [outcomeFilter, setOutcomeFilter] = useState<'all' | 'win' | 'loss'>(
    'all'
  );
  const [searchQuery, setSearchQuery] = useState('');

  const sanitizeDecimal = (val: string) => {
    const cleaned = val.replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    if (parts.length <= 2) return cleaned;
    return `${parts[0]}.${parts.slice(1).join('')}`;
  };

  const parsedEntry = Number.parseFloat(entryPrice);
  const parsedExit = Number.parseFloat(exitPrice);
  const parsedQty = Number.parseFloat(quantity);
  const hasValidPreview =
    Number.isFinite(parsedEntry) &&
    parsedEntry > 0 &&
    Number.isFinite(parsedExit) &&
    parsedExit > 0 &&
    Number.isFinite(parsedQty) &&
    parsedQty > 0;

  const previewPnl = hasValidPreview
    ? computeTradePnl({
        side,
        entryPrice: parsedEntry,
        exitPrice: parsedExit,
        quantity: parsedQty,
      })
    : null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const normalizedSymbol = symbol.trim().toUpperCase();
    if (!normalizedSymbol) {
      setFormError('Enter a ticker or instrument symbol (e.g. AAPL, NVDA).');
      return;
    }
    if (!Number.isFinite(parsedEntry) || parsedEntry <= 0) {
      setFormError('Enter a valid entry price greater than 0.');
      return;
    }
    if (!Number.isFinite(parsedExit) || parsedExit <= 0) {
      setFormError('Enter a valid exit price greater than 0.');
      return;
    }
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      setFormError('Enter a valid position size / quantity greater than 0.');
      return;
    }
    if (!entryNote.trim() && !exitNote.trim()) {
      setFormError(
        'Add at least one note explaining why you entered or exited the position.'
      );
      return;
    }

    setFormError(null);
    onAddEntry({
      symbol: normalizedSymbol,
      assetType,
      side,
      entryPrice: Number(parsedEntry.toFixed(4)),
      exitPrice: Number(parsedExit.toFixed(4)),
      quantity: Number(parsedQty.toFixed(4)),
      tradeDate: tradeDate || todayIso,
      entryNote: entryNote.trim() || 'No entry note recorded.',
      exitNote: exitNote.trim() || 'No exit note recorded.',
    });

    setEntryPrice('');
    setExitPrice('');
    setEntryNote('');
    setExitNote('');
  };

  const handleFillSample = () => {
    setSymbol('NVDA');
    setAssetType('STOCKS');
    setSide('LONG');
    setEntryPrice('124.50');
    setExitPrice('131.20');
    setQuantity('25');
    setTradeDate(todayIso);
    setEntryNote(
      'Entered on pullback to 10-day EMA after strong data-center guidance and rising volume.'
    );
    setExitNote(
      'Took profits near prior swing resistance ahead of macro inflation print.'
    );
    setFormError(null);
  };

  const enrichedEntries = entries.map((entry) => ({
    entry,
    ...computeTradePnl(entry),
  }));

  const totalPnlUsd = enrichedEntries.reduce((acc, item) => acc + item.pnlUsd, 0);
  const winningTrades = enrichedEntries.filter((item) => item.pnlUsd >= 0);
  const losingTrades = enrichedEntries.filter((item) => item.pnlUsd < 0);
  const winCount = winningTrades.length;
  const lossCount = losingTrades.length;
  const winRate =
    enrichedEntries.length > 0 ? (winCount / enrichedEntries.length) * 100 : 0;
  const avgPnlUsd =
    enrichedEntries.length > 0 ? totalPnlUsd / enrichedEntries.length : 0;
  const avgPnlPercent =
    enrichedEntries.length > 0
      ? enrichedEntries.reduce((acc, item) => acc + item.pnlPercent, 0) /
        enrichedEntries.length
      : 0;
  const avgWinUsd =
    winCount > 0
      ? winningTrades.reduce((acc, item) => acc + item.pnlUsd, 0) / winCount
      : null;
  const avgLossUsd =
    lossCount > 0
      ? losingTrades.reduce((acc, item) => acc + item.pnlUsd, 0) / lossCount
      : null;
  const bestTrade =
    enrichedEntries.length > 0
      ? [...enrichedEntries].sort((a, b) => b.pnlUsd - a.pnlUsd)[0]
      : null;
  const worstTrade =
    enrichedEntries.length > 0
      ? [...enrichedEntries].sort((a, b) => a.pnlUsd - b.pnlUsd)[0]
      : null;

  const chronologicalTrades = [...enrichedEntries].sort((a, b) => {
    const dateDiff = a.entry.tradeDate.localeCompare(b.entry.tradeDate);
    if (dateDiff !== 0) return dateDiff;
    return a.entry.createdAt.localeCompare(b.entry.createdAt);
  });

  const equitySeries: JournalEquityPoint[] = [
    {
      stepKey: 'start',
      label: 'Start',
      symbol: null,
      side: null,
      tradeDate: null,
      tradePnlUsd: 0,
      tradePnlPercent: 0,
      cumulativePnlUsd: 0,
    },
  ];
  let runningCumulativePnl = 0;
  chronologicalTrades.forEach((item, index) => {
    runningCumulativePnl += item.pnlUsd;
    equitySeries.push({
      stepKey: item.entry.id,
      label: `#${index + 1}`,
      symbol: item.entry.symbol,
      side: item.entry.side,
      tradeDate: item.entry.tradeDate,
      tradePnlUsd: Number(item.pnlUsd.toFixed(2)),
      tradePnlPercent: Number(item.pnlPercent.toFixed(2)),
      cumulativePnlUsd: Number(runningCumulativePnl.toFixed(2)),
    });
  });

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredEntries = enrichedEntries.filter(({ entry, pnlUsd }) => {
    if (outcomeFilter === 'win' && pnlUsd < 0) return false;
    if (outcomeFilter === 'loss' && pnlUsd >= 0) return false;
    if (!normalizedQuery) return true;
    return (
      entry.symbol.toLowerCase().includes(normalizedQuery) ||
      entry.entryNote.toLowerCase().includes(normalizedQuery) ||
      entry.exitNote.toLowerCase().includes(normalizedQuery)
    );
  });

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E2E6EA] pb-5">
        <h1 className="font-display text-2xl font-bold text-[#121820]">
          Trade Journal
        </h1>
        <p className="mt-1 text-sm text-[#5A6573]">
          Log simulated trades with entry and exit rationale to track performance and review past decisions.
        </p>
      </div>

      <section
        aria-label="Trade Journal Summary"
        className="rounded-xl border border-[#E2E6EA] bg-white overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E6EA] bg-[#F7F8FA] px-5 py-3">
          <h2 className="font-display text-sm font-semibold text-[#121820]">
            Journal Summary
          </h2>
          <p className="font-mono-num text-xs text-[#5A6573]">
            {entries.length > 0
              ? `${winCount} Winning · ${lossCount} Losing`
              : 'No simulated trades recorded yet'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          <div className="p-5">
            <p className="text-xs font-medium text-[#5A6573]">Total Trades</p>
            <p className="mt-1.5 font-mono-num text-2xl font-bold text-[#121820]">
              {entries.length}
            </p>
            <p className="mt-1 font-mono-num text-xs text-[#5A6573]">
              {entries.length > 0
                ? `${winCount} W · ${lossCount} L`
                : 'Log a trade below'}
            </p>
          </div>

          <div className="p-5 border-t border-[#E2E6EA] sm:border-t-0 sm:border-l">
            <p className="text-xs font-medium text-[#5A6573]">Win Rate</p>
            <p className="mt-1.5 font-mono-num text-2xl font-bold text-[#121820]">
              {entries.length > 0 ? `${winRate.toFixed(1)}%` : '—'}
            </p>
            <p className="mt-1 font-mono-num text-xs text-[#5A6573]">
              {entries.length > 0
                ? `${winCount} of ${entries.length} profitable`
                : 'Calculated after first entry'}
            </p>
          </div>

          <div className="p-5 border-t border-[#E2E6EA] lg:border-t-0 lg:border-l">
            <p className="text-xs font-medium text-[#5A6573]">
              Average Gain/Loss
            </p>
            <p
              className={`mt-1.5 inline-flex items-center gap-1.5 font-mono-num text-2xl font-bold ${
                entries.length === 0
                  ? 'text-[#121820]'
                  : avgPnlUsd >= 0
                  ? 'text-[#0B6B4A]'
                  : 'text-[#C62828]'
              }`}
            >
              {entries.length > 0 &&
                (avgPnlUsd >= 0 ? (
                  <TrendingUp className="h-5 w-5 shrink-0" aria-hidden="true" />
                ) : (
                  <TrendingDown className="h-5 w-5 shrink-0" aria-hidden="true" />
                ))}
              <span>
                {entries.length > 0 ? formatSignedUsd(avgPnlUsd) : '—'}
              </span>
            </p>
            <p className="mt-1 font-mono-num text-xs text-[#5A6573]">
              {entries.length > 0
                ? `${avgPnlPercent >= 0 ? '+' : ''}${avgPnlPercent.toFixed(2)}% avg return`
                : 'Mean P&L per trade'}
            </p>
          </div>

          <div className="p-5 border-t border-[#E2E6EA] sm:border-l lg:border-t-0">
            <p className="text-xs font-medium text-[#5A6573]">
              Net Simulated P&amp;L
            </p>
            <p
              className={`mt-1.5 font-mono-num text-2xl font-bold ${
                entries.length === 0
                  ? 'text-[#121820]'
                  : totalPnlUsd >= 0
                  ? 'text-[#0B6B4A]'
                  : 'text-[#C62828]'
              }`}
            >
              {entries.length > 0 ? formatSignedUsd(totalPnlUsd) : '$0.00'}
            </p>
            <p className="mt-1 font-mono-num text-xs text-[#5A6573] truncate">
              {bestTrade
                ? `Best: ${bestTrade.entry.symbol} (${formatSignedUsd(bestTrade.pnlUsd)})`
                : 'Cumulative P&L'}
            </p>
          </div>
        </div>

        {entries.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[#E2E6EA] bg-[#F7F8FA]/60 px-5 py-2.5 text-xs text-[#5A6573] font-mono-num">
            <span>
              Avg Win:{' '}
              <strong className="font-semibold text-[#0B6B4A]">
                {avgWinUsd !== null ? formatSignedUsd(avgWinUsd) : '—'}
              </strong>
            </span>
            <span className="text-[#CBD2D9]" aria-hidden="true">·</span>
            <span>
              Avg Loss:{' '}
              <strong className="font-semibold text-[#C62828]">
                {avgLossUsd !== null ? formatSignedUsd(avgLossUsd) : '—'}
              </strong>
            </span>
            {worstTrade && worstTrade.pnlUsd < 0 && (
              <>
                <span className="text-[#CBD2D9]" aria-hidden="true">·</span>
                <span>
                  Worst Trade:{' '}
                  <strong className="font-semibold text-[#C62828]">
                    {worstTrade.entry.symbol} ({formatSignedUsd(worstTrade.pnlUsd)})
                  </strong>
                </span>
              </>
            )}
          </div>
        )}
      </section>

      <TradeJournalPerformanceChart
        data={equitySeries}
        tradeCount={entries.length}
        totalPnlUsd={totalPnlUsd}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section
          aria-label="Log Simulated Trade"
          className="lg:col-span-5 rounded-xl border border-[#E2E6EA] bg-white p-5 sm:p-6"
        >
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#E2E6EA]">
            <h2 className="font-display text-base font-semibold text-[#121820]">
              Log Simulated Trade
            </h2>
            <button
              type="button"
              onClick={handleFillSample}
              className="text-xs font-semibold text-[#0B6B4A] hover:underline"
            >
              Fill Sample
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="journal-symbol"
                  className="block text-xs font-medium text-[#5A6573] mb-1.5"
                >
                  Symbol
                </label>
                <input
                  id="journal-symbol"
                  type="text"
                  list="journal-symbol-list"
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                  placeholder="e.g. AAPL"
                  className="font-mono-num h-10 w-full rounded-lg border border-[#E2E6EA] bg-white px-3 text-sm font-semibold text-[#121820] uppercase focus:border-[#0B6B4A] focus:outline-none"
                />
                <datalist id="journal-symbol-list">
                  {SYMBOL_SUGGESTIONS.map((sym) => (
                    <option key={sym} value={sym} />
                  ))}
                </datalist>
              </div>

              <div>
                <label
                  htmlFor="journal-date"
                  className="block text-xs font-medium text-[#5A6573] mb-1.5"
                >
                  Trade Date
                </label>
                <input
                  id="journal-date"
                  type="date"
                  value={tradeDate}
                  onChange={(e) => setTradeDate(e.target.value)}
                  className="font-mono-num h-10 w-full rounded-lg border border-[#E2E6EA] bg-white px-3 text-sm text-[#121820] focus:border-[#0B6B4A] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <span className="block text-xs font-medium text-[#5A6573] mb-1.5">
                  Direction
                </span>
                <div
                  role="group"
                  aria-label="Trade direction"
                  className="grid grid-cols-2 h-10 rounded-lg border border-[#E2E6EA] bg-[#F7F8FA] p-0.5"
                >
                  <button
                    type="button"
                    onClick={() => setSide('LONG')}
                    aria-pressed={side === 'LONG'}
                    className={`rounded-md text-xs font-semibold transition-colors ${
                      side === 'LONG'
                        ? 'bg-white text-[#0B6B4A] shadow-xs'
                        : 'text-[#5A6573] hover:text-[#121820]'
                    }`}
                  >
                    Long
                  </button>
                  <button
                    type="button"
                    onClick={() => setSide('SHORT')}
                    aria-pressed={side === 'SHORT'}
                    className={`rounded-md text-xs font-semibold transition-colors ${
                      side === 'SHORT'
                        ? 'bg-white text-[#C62828] shadow-xs'
                        : 'text-[#5A6573] hover:text-[#121820]'
                    }`}
                  >
                    Short
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="journal-asset"
                  className="block text-xs font-medium text-[#5A6573] mb-1.5"
                >
                  Asset Class
                </label>
                <select
                  id="journal-asset"
                  value={assetType}
                  onChange={(e) => setAssetType(e.target.value as AssetType)}
                  className="h-10 w-full rounded-lg border border-[#E2E6EA] bg-white px-3 text-sm text-[#121820] focus:border-[#0B6B4A] focus:outline-none"
                >
                  {ALL_ASSETS.map((asset) => (
                    <option key={asset} value={asset}>
                      {ASSET_LABELS[asset]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label
                  htmlFor="journal-entry-price"
                  className="block text-xs font-medium text-[#5A6573] mb-1.5"
                >
                  Entry ($)
                </label>
                <input
                  id="journal-entry-price"
                  type="text"
                  inputMode="decimal"
                  value={entryPrice}
                  onChange={(e) =>
                    setEntryPrice(sanitizeDecimal(e.target.value))
                  }
                  placeholder="185.00"
                  className="font-mono-num h-10 w-full rounded-lg border border-[#E2E6EA] bg-white px-3 text-sm text-[#121820] focus:border-[#0B6B4A] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="journal-exit-price"
                  className="block text-xs font-medium text-[#5A6573] mb-1.5"
                >
                  Exit ($)
                </label>
                <input
                  id="journal-exit-price"
                  type="text"
                  inputMode="decimal"
                  value={exitPrice}
                  onChange={(e) =>
                    setExitPrice(sanitizeDecimal(e.target.value))
                  }
                  placeholder="193.50"
                  className="font-mono-num h-10 w-full rounded-lg border border-[#E2E6EA] bg-white px-3 text-sm text-[#121820] focus:border-[#0B6B4A] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="journal-quantity"
                  className="block text-xs font-medium text-[#5A6573] mb-1.5"
                >
                  Qty
                </label>
                <input
                  id="journal-quantity"
                  type="text"
                  inputMode="decimal"
                  value={quantity}
                  onChange={(e) =>
                    setQuantity(sanitizeDecimal(e.target.value))
                  }
                  placeholder="10"
                  className="font-mono-num h-10 w-full rounded-lg border border-[#E2E6EA] bg-white px-3 text-sm text-[#121820] focus:border-[#0B6B4A] focus:outline-none"
                />
              </div>
            </div>

            {previewPnl && (
              <div className="flex items-center justify-between rounded-lg border border-[#E2E6EA] bg-[#F7F8FA] px-3 py-2 text-xs font-mono-num">
                <span className="text-[#5A6573]">Simulated Outcome</span>
                <span
                  className={`font-bold ${
                    previewPnl.pnlUsd >= 0
                      ? 'text-[#0B6B4A]'
                      : 'text-[#C62828]'
                  }`}
                >
                  {formatSignedUsd(previewPnl.pnlUsd)} (
                  {previewPnl.pnlPercent >= 0 ? '+' : ''}
                  {previewPnl.pnlPercent.toFixed(2)}%)
                </span>
              </div>
            )}

            <div>
              <label
                htmlFor="journal-entry-note"
                className="block text-xs font-medium text-[#5A6573] mb-1.5"
              >
                Entry Rationale (Why did you enter?)
              </label>
              <textarea
                id="journal-entry-note"
                rows={2}
                value={entryNote}
                onChange={(e) => setEntryNote(e.target.value)}
                placeholder="Setup, catalyst, support/resistance level, or risk-reward thesis..."
                className="w-full rounded-lg border border-[#E2E6EA] bg-white px-3 py-2 text-sm text-[#121820] placeholder:text-[#9AA5B1] focus:border-[#0B6B4A] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="journal-exit-note"
                className="block text-xs font-medium text-[#5A6573] mb-1.5"
              >
                Exit Rationale (Why did you exit?)
              </label>
              <textarea
                id="journal-exit-note"
                rows={2}
                value={exitNote}
                onChange={(e) => setExitNote(e.target.value)}
                placeholder="Target reached, stop triggered, thesis invalidated, or time stop..."
                className="w-full rounded-lg border border-[#E2E6EA] bg-white px-3 py-2 text-sm text-[#121820] placeholder:text-[#9AA5B1] focus:border-[#0B6B4A] focus:outline-none"
              />
            </div>

            {formError && (
              <p className="text-xs font-medium text-[#C62828]" role="alert">
                {formError}
              </p>
            )}

            <button
              type="submit"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0B6B4A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#09593D]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Log Trade</span>
            </button>
          </form>
        </section>

        <section
          aria-label="Logged Simulated Trades"
          className="lg:col-span-7 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9AA5B1]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by symbol or entry/exit notes..."
                aria-label="Search logged trades"
                className="h-10 w-full rounded-lg border border-[#E2E6EA] bg-white pl-9 pr-3 text-sm text-[#121820] placeholder:text-[#9AA5B1] focus:border-[#0B6B4A] focus:outline-none"
              />
            </div>

            <div
              role="group"
              aria-label="Filter trades by outcome"
              className="inline-flex h-10 rounded-lg border border-[#E2E6EA] bg-[#F7F8FA] p-0.5 shrink-0 self-start sm:self-auto"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'win', label: 'Winners' },
                  { id: 'loss', label: 'Losers' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setOutcomeFilter(tab.id)}
                  aria-pressed={outcomeFilter === tab.id}
                  className={`rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                    outcomeFilter === tab.id
                      ? 'bg-white text-[#121820] shadow-xs'
                      : 'text-[#5A6573] hover:text-[#121820]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {entries.length === 0 ? (
            <div className="rounded-xl border border-[#E2E6EA] bg-white p-8 text-center">
              <BookOpen
                className="mx-auto h-7 w-7 text-[#9AA5B1]"
                aria-hidden="true"
              />
              <p className="mt-3 font-display text-sm font-semibold text-[#121820]">
                No simulated trades logged yet
              </p>
              <p className="mt-1 max-w-md mx-auto text-xs text-[#5A6573] leading-relaxed">
                Use the form on the left to record your entry and exit prices along with notes on why you entered or closed each position.
              </p>
            </div>
          ) : filteredEntries.length === 0 ? (
            <div className="rounded-xl border border-[#E2E6EA] bg-white p-8 text-center">
              <p className="font-display text-sm font-semibold text-[#121820]">
                No trades match your current filter
              </p>
              <button
                type="button"
                onClick={() => {
                  setOutcomeFilter('all');
                  setSearchQuery('');
                }}
                className="mt-3 text-xs font-semibold text-[#0B6B4A] hover:underline"
              >
                Reset Search &amp; Filters
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredEntries.map(({ entry, pnlUsd, pnlPercent }) => {
                const isWin = pnlUsd >= 0;
                const sign = isWin ? '+' : '';

                return (
                  <article
                    key={entry.id}
                    className="rounded-xl border border-[#E2E6EA] bg-white p-4 sm:p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <h3 className="font-display text-base font-bold text-[#121820]">
                            {entry.symbol}
                          </h3>
                          <span
                            className={`text-xs font-semibold ${
                              entry.side === 'LONG'
                                ? 'text-[#0B6B4A]'
                                : 'text-[#C62828]'
                            }`}
                          >
                            {entry.side === 'LONG' ? 'Long' : 'Short'}
                          </span>
                          <span className="text-[#CBD2D9]" aria-hidden="true">·</span>
                          <span className="text-xs text-[#5A6573]">
                            {ASSET_LABELS[entry.assetType]}
                          </span>
                          <span className="text-[#CBD2D9]" aria-hidden="true">·</span>
                          <span className="font-mono-num text-xs text-[#5A6573]">
                            {entry.tradeDate}
                          </span>
                        </div>

                        <p className="mt-1 font-mono-num text-xs text-[#5A6573]">
                          Entry ${entry.entryPrice.toFixed(2)} → Exit $
                          {entry.exitPrice.toFixed(2)} · Qty {entry.quantity}
                        </p>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right font-mono-num">
                          <p
                            className={`inline-flex items-center gap-1 text-sm font-bold ${
                              isWin ? 'text-[#0B6B4A]' : 'text-[#C62828]'
                            }`}
                          >
                            {isWin ? (
                              <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>{formatSignedUsd(pnlUsd)}</span>
                          </p>
                          <p
                            className={`text-xs font-medium ${
                              isWin ? 'text-[#0B6B4A]' : 'text-[#C62828]'
                            }`}
                          >
                            {sign}
                            {pnlPercent.toFixed(2)}%
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => onDeleteEntry(entry.id)}
                          aria-label={`Delete ${entry.symbol} trade entry`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E6EA] text-[#5A6573] hover:bg-[#FEF2F2] hover:text-[#C62828] hover:border-[#C62828]/30 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#E2E6EA]">
                      <div className="rounded-lg bg-[#F7F8FA] px-3 py-2.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5A6573]">
                          Entry Reason
                        </p>
                        <p className="mt-1 text-xs sm:text-sm text-[#121820] leading-relaxed">
                          {entry.entryNote}
                        </p>
                      </div>

                      <div className="rounded-lg bg-[#F7F8FA] px-3 py-2.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5A6573]">
                          Exit Reason
                        </p>
                        <p className="mt-1 text-xs sm:text-sm text-[#121820] leading-relaxed">
                          {entry.exitNote}
                        </p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <DisclaimerBanner text="Simulated trade journal for personal review and record keeping only. This is not financial advice." />
    </div>
  );
}
