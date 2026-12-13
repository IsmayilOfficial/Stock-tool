import { useMemo, useState, type FormEvent } from 'react';
import {
  BarChart3,
  BookOpen,
  Calendar,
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
  JOURNAL_STRATEGIES,
  STOCK_SECTOR_MAP,
  TradeJournalEntry,
  TradeSide,
  computeJournalAnalytics,
  computeSingleTradePnl,
} from '../data/brokers';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { TradeJournalPerformanceChart } from '../components/TradeJournalPerformanceChart';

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
  const [strategy, setStrategy] = useState<string>('Momentum');
  const [entryPrice, setEntryPrice] = useState('');
  const [exitPrice, setExitPrice] = useState('');
  const [quantity, setQuantity] = useState('10');
  const [feesUsd, setFeesUsd] = useState('0');
  const [tradeDate, setTradeDate] = useState(todayIso);
  const [entryNote, setEntryNote] = useState('');
  const [exitNote, setExitNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [outcomeFilter, setOutcomeFilter] = useState<'all' | 'win' | 'loss'>(
    'all'
  );
  const [strategyFilter, setStrategyFilter] = useState<string>('ALL');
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
  const parsedFees = Math.max(0, Number.parseFloat(feesUsd) || 0);
  const hasValidPreview =
    Number.isFinite(parsedEntry) &&
    parsedEntry > 0 &&
    Number.isFinite(parsedExit) &&
    parsedExit > 0 &&
    Number.isFinite(parsedQty) &&
    parsedQty > 0;

  const previewPnl = hasValidPreview
    ? computeSingleTradePnl({
        side,
        entryPrice: parsedEntry,
        exitPrice: parsedExit,
        quantity: parsedQty,
        feesUsd: parsedFees,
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
      strategy: strategy.trim() || 'Discretionary',
      entryPrice: Number(parsedEntry.toFixed(4)),
      exitPrice: Number(parsedExit.toFixed(4)),
      quantity: Number(parsedQty.toFixed(4)),
      feesUsd: Number(parsedFees.toFixed(2)),
      tradeDate: tradeDate || todayIso,
      entryNote: entryNote.trim() || 'No entry note recorded.',
      exitNote: exitNote.trim() || 'No exit note recorded.',
    });

    setEntryPrice('');
    setExitPrice('');
    setFeesUsd('0');
    setEntryNote('');
    setExitNote('');
  };

  const handleFillSample = () => {
    setSymbol('NVDA');
    setAssetType('STOCKS');
    setSide('LONG');
    setStrategy('Pullback');
    setEntryPrice('124.50');
    setExitPrice('131.20');
    setQuantity('25');
    setFeesUsd('2.00');
    setTradeDate(todayIso);
    setEntryNote(
      'Entered on pullback to 10-day EMA after strong data-center guidance and rising volume.'
    );
    setExitNote(
      'Took profits near prior swing resistance ahead of macro inflation print.'
    );
    setFormError(null);
  };

  const analytics = useMemo(() => computeJournalAnalytics(entries), [entries]);

  const availableStrategies = useMemo(
    () =>
      Array.from(
        new Set(analytics.enrichedEntries.map((item) => item.strategy))
      ).sort(),
    [analytics.enrichedEntries]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredEntries = analytics.enrichedEntries.filter(
    ({ entry, strategy: strat, pnlUsd }) => {
      if (outcomeFilter === 'win' && pnlUsd < 0) return false;
      if (outcomeFilter === 'loss' && pnlUsd >= 0) return false;
      if (strategyFilter !== 'ALL' && strat !== strategyFilter) return false;
      if (!normalizedQuery) return true;
      return (
        entry.symbol.toLowerCase().includes(normalizedQuery) ||
        strat.toLowerCase().includes(normalizedQuery) ||
        entry.entryNote.toLowerCase().includes(normalizedQuery) ||
        entry.exitNote.toLowerCase().includes(normalizedQuery)
      );
    }
  );

  return (
    <div className="space-y-6">
      <div className="border-b border-[#1E293B] pb-5">
        <h1 className="font-display text-2xl font-bold text-[#F1F5F9]">
          Trade Journal &amp; Performance Analytics
        </h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Log simulated long/short trades with strategy tags, fees, and entry/exit rationale to track profit factor, expectancy, drawdown, and monthly attribution.
        </p>
      </div>

      {/* Institutional Summary KPIs */}
      <section
        aria-label="Trade Journal Summary"
        className="rounded-xl border border-[#1E293B] bg-[#11161F] overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] bg-[#161D28] px-5 py-3">
          <h2 className="font-display text-sm font-semibold text-[#F1F5F9]">
            Journal Performance Summary
          </h2>
          <p className="font-mono-num text-xs text-[#94A3B8]">
            {analytics.totalTrades > 0
              ? `${analytics.winCount} Winning · ${analytics.lossCount} Losing · Fees $${analytics.totalFeesUsd.toFixed(2)}`
              : 'No simulated trades recorded yet'}
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-6 divide-y lg:divide-y-0 lg:divide-x divide-[#1E293B]">
          <div className="p-4 sm:p-5">
            <p className="text-xs font-medium text-[#94A3B8]">Total Trades</p>
            <p className="mt-1 font-mono-num text-2xl font-bold text-[#F1F5F9]">
              {analytics.totalTrades}
            </p>
            <p className="mt-1 font-mono-num text-xs text-[#64748B]">
              {analytics.totalTrades > 0
                ? `${analytics.winCount} W · ${analytics.lossCount} L`
                : 'Log first trade'}
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <p className="text-xs font-medium text-[#94A3B8]">Win Rate</p>
            <p className="mt-1 font-mono-num text-2xl font-bold text-[#F1F5F9]">
              {analytics.totalTrades > 0
                ? `${analytics.winRatePercent.toFixed(1)}%`
                : '—'}
            </p>
            <p className="mt-1 font-mono-num text-xs text-[#64748B]">
              {analytics.payoffRatio !== null
                ? `Payoff ${analytics.payoffRatio.toFixed(2)}×`
                : 'Profit / Loss ratio'}
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <p className="text-xs font-medium text-[#94A3B8]">Profit Factor</p>
            <p
              className={`mt-1 font-mono-num text-2xl font-bold ${
                analytics.profitFactor === null
                  ? 'text-[#F1F5F9]'
                  : analytics.profitFactor >= 1.5
                  ? 'text-[#34D399]'
                  : analytics.profitFactor >= 1.0
                  ? 'text-[#FBBF24]'
                  : 'text-[#FB7185]'
              }`}
            >
              {analytics.totalTrades === 0
                ? '—'
                : analytics.profitFactor !== null
                ? analytics.profitFactor.toFixed(2)
                : analytics.grossProfitUsd > 0
                ? '∞'
                : '0.00'}
            </p>
            <p className="mt-1 font-mono-num text-xs text-[#64748B]">
              Gross W ÷ Gross L
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <p className="text-xs font-medium text-[#94A3B8]">Expectancy / Trade</p>
            <p
              className={`mt-1 font-mono-num text-2xl font-bold ${
                analytics.totalTrades === 0
                  ? 'text-[#F1F5F9]'
                  : analytics.expectancyUsd >= 0
                  ? 'text-[#34D399]'
                  : 'text-[#FB7185]'
              }`}
            >
              {analytics.totalTrades > 0
                ? formatSignedUsd(analytics.expectancyUsd)
                : '—'}
            </p>
            <p className="mt-1 font-mono-num text-xs text-[#64748B]">
              {analytics.totalTrades > 0
                ? `${analytics.avgPnlPercent >= 0 ? '+' : ''}${analytics.avgPnlPercent.toFixed(2)}% avg ret`
                : 'Mean net P&L'}
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <p className="text-xs font-medium text-[#94A3B8]">Max Drawdown</p>
            <p className="mt-1 font-mono-num text-2xl font-bold text-[#FB7185]">
              {analytics.totalTrades > 0
                ? `-$${analytics.maxDrawdownUsd.toFixed(2)}`
                : '—'}
            </p>
            <p className="mt-1 font-mono-num text-xs text-[#64748B]">
              {analytics.maxDrawdownPercent !== null
                ? `-${analytics.maxDrawdownPercent.toFixed(1)}% from peak`
                : 'Peak-to-trough'}
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <p className="text-xs font-medium text-[#94A3B8]">Net Realized P&amp;L</p>
            <p
              className={`mt-1 font-mono-num text-2xl font-bold ${
                analytics.totalTrades === 0
                  ? 'text-[#F1F5F9]'
                  : analytics.totalPnlUsd >= 0
                  ? 'text-[#34D399]'
                  : 'text-[#FB7185]'
              }`}
            >
              {analytics.totalTrades > 0
                ? formatSignedUsd(analytics.totalPnlUsd)
                : '$0.00'}
            </p>
            <p className="mt-1 font-mono-num text-xs text-[#64748B] truncate">
              {analytics.bestTrade
                ? `Best: ${analytics.bestTrade.entry.symbol} (${formatSignedUsd(analytics.bestTrade.pnlUsd)})`
                : 'Cumulative net'}
            </p>
          </div>
        </div>

        {analytics.totalTrades > 0 && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-[#1E293B] bg-[#161D28]/60 px-5 py-2.5 text-xs text-[#94A3B8] font-mono-num">
            <span>
              Avg Win:{' '}
              <strong className="font-semibold text-[#34D399]">
                {analytics.avgWinUsd !== null
                  ? formatSignedUsd(analytics.avgWinUsd)
                  : '—'}
              </strong>
            </span>
            <span>
              Avg Loss:{' '}
              <strong className="font-semibold text-[#FB7185]">
                {analytics.avgLossUsd !== null
                  ? formatSignedUsd(analytics.avgLossUsd)
                  : '—'}
              </strong>
            </span>
            <span>
              Avg Gain/Loss:{' '}
              <strong
                className={`font-semibold ${
                  analytics.avgPnlUsd >= 0 ? 'text-[#34D399]' : 'text-[#FB7185]'
                }`}
              >
                {formatSignedUsd(analytics.avgPnlUsd)}
              </strong>
            </span>
            {analytics.worstTrade && analytics.worstTrade.pnlUsd < 0 && (
              <span>
                Worst Trade:{' '}
                <strong className="font-semibold text-[#FB7185]">
                  {analytics.worstTrade.entry.symbol} (
                  {formatSignedUsd(analytics.worstTrade.pnlUsd)})
                </strong>
              </span>
            )}
          </div>
        )}
      </section>

      <TradeJournalPerformanceChart
        data={analytics.equitySeries}
        tradeCount={analytics.totalTrades}
        totalPnlUsd={analytics.totalPnlUsd}
      />

      {/* Monthly Performance & Strategy Comparison */}
      {analytics.totalTrades > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section
            aria-label="Strategy Comparison"
            className="rounded-xl border border-[#1E293B] bg-[#11161F] overflow-hidden"
          >
            <div className="flex items-center gap-2 border-b border-[#1E293B] bg-[#161D28] px-5 py-3">
              <BarChart3 className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
              <h2 className="font-display text-sm font-semibold text-[#F1F5F9]">
                Strategy Comparison
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#1E293B] text-left text-[#94A3B8]">
                    <th className="py-2.5 pl-5 pr-3">Strategy</th>
                    <th className="py-2.5 px-3 text-right">Trades</th>
                    <th className="py-2.5 px-3 text-right">Win Rate</th>
                    <th className="py-2.5 px-3 text-right">PF</th>
                    <th className="py-2.5 px-3 text-right">Expectancy</th>
                    <th className="py-2.5 pl-3 pr-5 text-right">Net P&amp;L</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E293B] font-mono-num">
                  {analytics.strategyComparison.map((row) => (
                    <tr key={row.strategy} className="hover:bg-[#161D28]/40">
                      <td className="py-2.5 pl-5 pr-3 font-sans font-semibold text-[#F1F5F9]">
                        {row.strategy}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#94A3B8]">
                        {row.tradeCount}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#F1F5F9]">
                        {row.winRatePercent.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#38BDF8]">
                        {row.profitFactor !== null
                          ? row.profitFactor.toFixed(2)
                          : '∞'}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right ${
                          row.expectancyUsd >= 0
                            ? 'text-[#34D399]'
                            : 'text-[#FB7185]'
                        }`}
                      >
                        {formatSignedUsd(row.expectancyUsd)}
                      </td>
                      <td
                        className={`py-2.5 pl-3 pr-5 text-right font-semibold ${
                          row.netPnlUsd >= 0
                            ? 'text-[#34D399]'
                            : 'text-[#FB7185]'
                        }`}
                      >
                        {formatSignedUsd(row.netPnlUsd)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section
            aria-label="Monthly Performance Breakdown"
            className="rounded-xl border border-[#1E293B] bg-[#11161F] overflow-hidden"
          >
            <div className="flex items-center gap-2 border-b border-[#1E293B] bg-[#161D28] px-5 py-3">
              <Calendar className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
              <h2 className="font-display text-sm font-semibold text-[#F1F5F9]">
                Monthly Performance
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#1E293B] text-left text-[#94A3B8]">
                    <th className="py-2.5 pl-5 pr-3">Month</th>
                    <th className="py-2.5 px-3 text-right">Trades (W/L)</th>
                    <th className="py-2.5 px-3 text-right">Win Rate</th>
                    <th className="py-2.5 px-3 text-right">Avg Ret</th>
                    <th className="py-2.5 pl-3 pr-5 text-right">Net P&amp;L</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E293B] font-mono-num">
                  {analytics.monthlyPerformance.map((row) => (
                    <tr key={row.month} className="hover:bg-[#161D28]/40">
                      <td className="py-2.5 pl-5 pr-3 font-semibold text-[#F1F5F9]">
                        {row.month}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#94A3B8]">
                        {row.tradeCount} ({row.winCount}/{row.lossCount})
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#F1F5F9]">
                        {row.winRatePercent.toFixed(1)}%
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right ${
                          row.avgReturnPercent >= 0
                            ? 'text-[#34D399]'
                            : 'text-[#FB7185]'
                        }`}
                      >
                        {row.avgReturnPercent >= 0 ? '+' : ''}
                        {row.avgReturnPercent.toFixed(2)}%
                      </td>
                      <td
                        className={`py-2.5 pl-3 pr-5 text-right font-semibold ${
                          row.netPnlUsd >= 0
                            ? 'text-[#34D399]'
                            : 'text-[#FB7185]'
                        }`}
                      >
                        {formatSignedUsd(row.netPnlUsd)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Entry Form + Trade Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section
          aria-label="Log Simulated Trade"
          className="lg:col-span-5 rounded-xl border border-[#1E293B] bg-[#11161F] p-5 sm:p-6"
        >
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#1E293B]">
            <h2 className="font-display text-base font-semibold text-[#F1F5F9]">
              Log Simulated Trade
            </h2>
            <button
              type="button"
              onClick={handleFillSample}
              className="text-xs font-semibold text-[#34D399] hover:underline"
            >
              Fill Sample
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="journal-symbol"
                  className="block text-xs font-medium text-[#94A3B8] mb-1.5"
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
                  className="font-mono-num h-10 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3 text-sm font-semibold text-[#F1F5F9] uppercase focus:border-[#10B981] focus:outline-none"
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
                  className="block text-xs font-medium text-[#94A3B8] mb-1.5"
                >
                  Trade Date
                </label>
                <input
                  id="journal-date"
                  type="date"
                  value={tradeDate}
                  onChange={(e) => setTradeDate(e.target.value)}
                  className="font-mono-num h-10 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3 text-sm text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <span className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Direction
                </span>
                <div
                  role="group"
                  aria-label="Trade direction"
                  className="grid grid-cols-2 h-10 rounded-lg border border-[#1E293B] bg-[#0A0E14] p-0.5"
                >
                  <button
                    type="button"
                    onClick={() => setSide('LONG')}
                    aria-pressed={side === 'LONG'}
                    className={`rounded-md text-xs font-semibold transition-colors ${
                      side === 'LONG'
                        ? 'bg-[#10B981]/20 text-[#34D399]'
                        : 'text-[#94A3B8] hover:text-[#F1F5F9]'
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
                        ? 'bg-[#F43F5E]/20 text-[#FB7185]'
                        : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                    }`}
                  >
                    Short
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="journal-asset"
                  className="block text-xs font-medium text-[#94A3B8] mb-1.5"
                >
                  Asset Class
                </label>
                <select
                  id="journal-asset"
                  value={assetType}
                  onChange={(e) => setAssetType(e.target.value as AssetType)}
                  className="h-10 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-2.5 text-sm text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
                >
                  {ALL_ASSETS.map((asset) => (
                    <option key={asset} value={asset}>
                      {ASSET_LABELS[asset]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="journal-strategy"
                  className="block text-xs font-medium text-[#94A3B8] mb-1.5"
                >
                  Strategy Tag
                </label>
                <select
                  id="journal-strategy"
                  value={strategy}
                  onChange={(e) => setStrategy(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-2.5 text-sm text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
                >
                  {JOURNAL_STRATEGIES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label
                  htmlFor="journal-entry-price"
                  className="block text-xs font-medium text-[#94A3B8] mb-1.5"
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
                  className="font-mono-num h-10 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3 text-sm text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="journal-exit-price"
                  className="block text-xs font-medium text-[#94A3B8] mb-1.5"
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
                  className="font-mono-num h-10 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3 text-sm text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="journal-quantity"
                  className="block text-xs font-medium text-[#94A3B8] mb-1.5"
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
                  className="font-mono-num h-10 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3 text-sm text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="journal-fees"
                  className="block text-xs font-medium text-[#94A3B8] mb-1.5"
                >
                  Fees ($)
                </label>
                <input
                  id="journal-fees"
                  type="text"
                  inputMode="decimal"
                  value={feesUsd}
                  onChange={(e) => setFeesUsd(sanitizeDecimal(e.target.value))}
                  placeholder="0.00"
                  className="font-mono-num h-10 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3 text-sm text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
                />
              </div>
            </div>

            {previewPnl && (
              <div className="flex items-center justify-between rounded-lg border border-[#1E293B] bg-[#161D28] px-3 py-2 text-xs font-mono-num">
                <span className="text-[#94A3B8]">Net Simulated Outcome</span>
                <span
                  className={`font-bold ${
                    previewPnl.pnlUsd >= 0
                      ? 'text-[#34D399]'
                      : 'text-[#FB7185]'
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
                className="block text-xs font-medium text-[#94A3B8] mb-1.5"
              >
                Entry Rationale (Why did you enter?)
              </label>
              <textarea
                id="journal-entry-note"
                rows={2}
                value={entryNote}
                onChange={(e) => setEntryNote(e.target.value)}
                placeholder="Setup, catalyst, support/resistance level, or risk-reward thesis..."
                className="w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3 py-2 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#10B981] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="journal-exit-note"
                className="block text-xs font-medium text-[#94A3B8] mb-1.5"
              >
                Exit Rationale (Why did you exit?)
              </label>
              <textarea
                id="journal-exit-note"
                rows={2}
                value={exitNote}
                onChange={(e) => setExitNote(e.target.value)}
                placeholder="Target reached, stop triggered, thesis invalidated, or time stop..."
                className="w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3 py-2 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#10B981] focus:outline-none"
              />
            </div>

            {formError && (
              <p className="text-xs font-medium text-[#FB7185]" role="alert">
                {formError}
              </p>
            )}

            <button
              type="submit"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#10B981] px-4 text-sm font-semibold text-[#06130E] transition-colors hover:bg-[#34D399]"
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
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search symbol, strategy, or rationale notes..."
                aria-label="Search logged trades"
                className="h-10 w-full rounded-lg border border-[#1E293B] bg-[#11161F] pl-9 pr-3 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#10B981] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {availableStrategies.length > 0 && (
                <select
                  aria-label="Filter trades by strategy"
                  value={strategyFilter}
                  onChange={(e) => setStrategyFilter(e.target.value)}
                  className="h-10 rounded-lg border border-[#1E293B] bg-[#11161F] px-2.5 text-xs font-medium text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
                >
                  <option value="ALL">All Strategies</option>
                  {availableStrategies.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              )}

              <div
                role="group"
                aria-label="Filter trades by outcome"
                className="inline-flex h-10 rounded-lg border border-[#1E293B] bg-[#0A0E14] p-0.5 shrink-0"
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
                        ? 'bg-[#161D28] text-[#F1F5F9]'
                        : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {entries.length === 0 ? (
            <div className="rounded-xl border border-[#1E293B] bg-[#11161F] p-8 text-center">
              <BookOpen
                className="mx-auto h-7 w-7 text-[#64748B]"
                aria-hidden="true"
              />
              <p className="mt-3 font-display text-sm font-semibold text-[#F1F5F9]">
                No simulated trades logged yet
              </p>
              <p className="mt-1 max-w-md mx-auto text-xs text-[#94A3B8] leading-relaxed">
                Use the form on the left to record your entry and exit prices, strategy tag, fees, and rationale notes.
              </p>
            </div>
          ) : filteredEntries.length === 0 ? (
            <div className="rounded-xl border border-[#1E293B] bg-[#11161F] p-8 text-center">
              <p className="font-display text-sm font-semibold text-[#F1F5F9]">
                No trades match your current filter
              </p>
              <button
                type="button"
                onClick={() => {
                  setOutcomeFilter('all');
                  setStrategyFilter('ALL');
                  setSearchQuery('');
                }}
                className="mt-3 text-xs font-semibold text-[#34D399] hover:underline"
              >
                Reset Search &amp; Filters
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredEntries.map(
                ({ entry, strategy: strat, pnlUsd, pnlPercent, feesUsd: fee }) => {
                  const isWin = pnlUsd >= 0;
                  const sign = isWin ? '+' : '';

                  return (
                    <article
                      key={entry.id}
                      className="rounded-xl border border-[#1E293B] bg-[#11161F] p-4 sm:p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <h3 className="font-display text-base font-bold text-[#F1F5F9]">
                              {entry.symbol}
                            </h3>
                            <span
                              className={`text-xs font-semibold ${
                                entry.side === 'LONG'
                                  ? 'text-[#34D399]'
                                  : 'text-[#FB7185]'
                              }`}
                            >
                              {entry.side === 'LONG' ? 'Long' : 'Short'}
                            </span>
                            <span className="rounded bg-[#38BDF8]/12 px-1.5 py-0.5 text-[11px] font-medium text-[#38BDF8]">
                              {strat}
                            </span>
                            <span className="text-xs text-[#94A3B8]">
                              {ASSET_LABELS[entry.assetType]}
                            </span>
                            <span className="font-mono-num text-xs text-[#64748B]">
                              {entry.tradeDate}
                            </span>
                          </div>

                          <p className="mt-1 font-mono-num text-xs text-[#94A3B8]">
                            Entry ${entry.entryPrice.toFixed(2)} → Exit $
                            {entry.exitPrice.toFixed(2)} · Qty {entry.quantity}
                            {fee > 0 ? ` · Fee $${fee.toFixed(2)}` : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-right font-mono-num">
                            <p
                              className={`inline-flex items-center gap-1 text-sm font-bold ${
                                isWin ? 'text-[#34D399]' : 'text-[#FB7185]'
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
                                isWin ? 'text-[#34D399]' : 'text-[#FB7185]'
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
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#1E293B] text-[#94A3B8] hover:bg-[#F43F5E]/15 hover:text-[#FB7185] hover:border-[#F43F5E]/30 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#1E293B]">
                        <div className="rounded-lg border border-[#1E293B] bg-[#161D28] px-3 py-2.5">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#94A3B8]">
                            Entry Reason
                          </p>
                          <p className="mt-1 text-xs sm:text-sm text-[#E2E8F0] leading-relaxed">
                            {entry.entryNote}
                          </p>
                        </div>

                        <div className="rounded-lg border border-[#1E293B] bg-[#161D28] px-3 py-2.5">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#94A3B8]">
                            Exit Reason
                          </p>
                          <p className="mt-1 text-xs sm:text-sm text-[#E2E8F0] leading-relaxed">
                            {entry.exitNote}
                          </p>
                        </div>
                      </div>
                    </article>
                  );
                }
              )}
            </div>
          )}
        </section>
      </div>

      <DisclaimerBanner text="Simulated trade journal for personal review and record keeping only. This is not financial advice." />
    </div>
  );
}
