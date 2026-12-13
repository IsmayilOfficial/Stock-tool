import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  Briefcase,
  Download,
  Info,
  PieChart as PieChartIcon,
  Plus,
  ShieldAlert,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import {
  ALL_ASSETS,
  ASSET_LABELS,
  AssetType,
  MarketStock,
  STOCK_SECTOR_MAP,
  getStockSector,
} from '../data/brokers';
import {
  PortfolioAccount,
  PortfolioTransaction,
  PortfolioTransactionType,
  evaluatePortfolio,
  exportPortfolioTransactionsCsv,
  parsePortfolioTransactionsCsv,
} from '../lib/portfolioMath';

interface PortfolioScreenProps {
  portfolios: PortfolioAccount[];
  activePortfolioId: string;
  stocks: MarketStock[];
  onSelectPortfolio: (id: string) => void;
  onCreatePortfolio: (name: string, description: string, initialCash: number) => void;
  onDeletePortfolio: (id: string) => void;
  onAddTransaction: (
    portfolioId: string,
    tx: Omit<PortfolioTransaction, 'id' | 'createdAt'>
  ) => void;
  onImportTransactions: (
    portfolioId: string,
    txs: Array<Omit<PortfolioTransaction, 'id' | 'createdAt'>>
  ) => void;
  onDeleteTransaction: (portfolioId: string, txId: string) => void;
}

const SYMBOL_SUGGESTIONS = Object.keys(STOCK_SECTOR_MAP);
const ALLOCATION_COLORS = [
  '#10B981',
  '#38BDF8',
  '#F59E0B',
  '#A78BFA',
  '#FB7185',
  '#64748B',
];

function formatUsd(val: number): string {
  return `$${val.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatSignedUsd(val: number): string {
  const sign = val >= 0 ? '+' : '-';
  return `${sign}$${Math.abs(val).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function PortfolioScreen({
  portfolios,
  activePortfolioId,
  stocks,
  onSelectPortfolio,
  onCreatePortfolio,
  onDeletePortfolio,
  onAddTransaction,
  onImportTransactions,
  onDeleteTransaction,
}: PortfolioScreenProps) {
  const activePortfolio =
    portfolios.find((p) => p.id === activePortfolioId) ?? portfolios[0];

  const stockMap = useMemo(
    () => new Map(stocks.map((s) => [s.symbol.toUpperCase(), s])),
    [stocks]
  );

  const valuation = useMemo(
    () =>
      evaluatePortfolio(activePortfolio, stocks, (sym) =>
        getStockSector(sym)
      ),
    [activePortfolio, stocks]
  );

  // Create Portfolio inline toggle
  const [showNewForm, setShowNewForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newInitialCash, setNewInitialCash] = useState('10000');

  // Transaction entry state
  const todayIso = new Date().toISOString().slice(0, 10);
  const [txType, setTxType] = useState<PortfolioTransactionType>('BUY');
  const [txDate, setTxDate] = useState(todayIso);
  const [txSymbol, setTxSymbol] = useState('NVDA');
  const [txAssetType, setTxAssetType] = useState<AssetType>('STOCKS');
  const [txQuantity, setTxQuantity] = useState('10');
  const [txPrice, setTxPrice] = useState('');
  const [txAmountUsd, setTxAmountUsd] = useState('5000');
  const [txFeeUsd, setTxFeeUsd] = useState('1.00');
  const [txNotes, setTxNotes] = useState('');
  const [txError, setTxError] = useState<string | null>(null);
  const [csvFeedback, setCsvFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const sanitizeDecimal = (val: string) => {
    const cleaned = val.replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    return parts.length <= 2 ? cleaned : `${parts[0]}.${parts.slice(1).join('')}`;
  };

  const handleUseLivePrice = () => {
    const sym = txSymbol.trim().toUpperCase();
    const quote = stockMap.get(sym);
    if (quote) {
      setTxPrice(quote.price.toFixed(2));
      setTxError(null);
    }
  };

  const handleCreatePortfolioSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const cash = Math.max(0, Number.parseFloat(newInitialCash) || 0);
    onCreatePortfolio(
      trimmed,
      newDesc.trim() || 'Simulated multi-asset research portfolio.',
      cash
    );
    setNewName('');
    setNewDesc('');
    setNewInitialCash('10000');
    setShowNewForm(false);
  };

  const handleTxSubmit = (e: FormEvent) => {
    e.preventDefault();
    setTxError(null);
    const fee = Math.max(0, Number.parseFloat(txFeeUsd) || 0);
    const dateVal = txDate || todayIso;

    if (txType === 'DEPOSIT' || txType === 'WITHDRAW') {
      const amt = Number.parseFloat(txAmountUsd);
      if (!Number.isFinite(amt) || amt <= 0) {
        setTxError('Enter a cash amount greater than 0.');
        return;
      }
      if (txType === 'WITHDRAW' && amt + fee > valuation.cashBalance) {
        setTxError(
          `Insufficient cash balance ($${valuation.cashBalance.toFixed(2)}) for this withdrawal.`
        );
        return;
      }
      onAddTransaction(activePortfolio.id, {
        date: dateVal,
        type: txType,
        amountUsd: Number(amt.toFixed(2)),
        feeUsd: Number(fee.toFixed(2)),
        notes: txNotes.trim() || `${txType === 'DEPOSIT' ? 'Cash deposit' : 'Cash withdrawal'}`,
      });
      setTxNotes('');
      return;
    }

    const sym = txSymbol.trim().toUpperCase();
    const qty = Number.parseFloat(txQuantity);
    const prc = Number.parseFloat(txPrice);
    if (!sym) {
      setTxError('Enter a ticker symbol.');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setTxError('Enter a valid quantity greater than 0.');
      return;
    }
    if (!Number.isFinite(prc) || prc <= 0) {
      setTxError('Enter a valid execution price greater than 0.');
      return;
    }

    if (txType === 'SELL') {
      const held = valuation.holdings.find((h) => h.symbol === sym);
      if (!held || held.quantity < qty - 1e-6) {
        setTxError(
          `Cannot sell ${qty} shares of ${sym}; open holding is ${held ? held.quantity : 0}.`
        );
        return;
      }
    }

    if (txType === 'BUY' && qty * prc + fee > valuation.cashBalance + 1e-6) {
      setTxError(
        `Insufficient cash balance (${formatUsd(valuation.cashBalance)}) for order outlay (${formatUsd(qty * prc + fee)}). Deposit cash first.`
      );
      return;
    }

    const liveMatch = stockMap.get(sym);
    onAddTransaction(activePortfolio.id, {
      date: dateVal,
      type: txType,
      symbol: sym,
      assetType: txAssetType,
      sector: liveMatch?.sector ?? getStockSector(sym),
      quantity: Number(qty.toFixed(4)),
      price: Number(prc.toFixed(4)),
      feeUsd: Number(fee.toFixed(2)),
      notes: txNotes.trim() || `${txType} ${qty} ${sym} @ $${prc.toFixed(2)}`,
    });
    setTxNotes('');
  };

  const handleExportCsv = () => {
    const csv = exportPortfolioTransactionsCsv(activePortfolio.transactions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute(
      'download',
      `brokerhub-portfolio-${activePortfolio.id}-${todayIso}.csv`
    );
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCsvFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parsePortfolioTransactionsCsv(text);
    if (parsed.transactions.length > 0) {
      onImportTransactions(activePortfolio.id, parsed.transactions);
      setCsvFeedback(
        `Imported ${parsed.transactions.length} transactions.${
          parsed.errors.length > 0
            ? ` Skipped ${parsed.errors.length} invalid rows (${parsed.errors[0]}).`
            : ''
        }`
      );
    } else {
      setCsvFeedback(parsed.errors[0] ?? 'No valid transactions found in CSV.');
    }
    e.target.value = '';
  };

  const sortedTxs = [...activePortfolio.transactions].sort((a, b) => {
    const d = b.date.localeCompare(a.date);
    return d !== 0 ? d : b.createdAt.localeCompare(a.createdAt);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-[#1E293B] pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold text-[#F1F5F9]">
              Portfolio &amp; Risk Workspace
            </h1>
            <span className="rounded border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2 py-0.5 font-mono-num text-[11px] font-semibold uppercase tracking-wide text-[#FBBF24]">
              Simulated Account · Local Ledger
            </span>
          </div>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Transaction-level weighted average cost basis, live mark-to-market valuation, sector exposure, and drawdown analytics. External live brokerage API sync is not connected.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowNewForm((prev) => !prev)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#10B981] px-3.5 text-xs font-semibold text-[#06130E] hover:bg-[#34D399] transition-colors whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New Portfolio</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#161D28] px-3 text-xs font-semibold text-[#F1F5F9] hover:border-[#2B384B] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#161D28] px-3 text-xs font-semibold text-[#F1F5F9] hover:border-[#2B384B] whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
            <span>Import CSV</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleCsvFileChange}
            className="hidden"
            aria-label="Import portfolio transactions CSV"
          />
        </div>
      </div>

      {csvFeedback && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-lg border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-4 py-2.5 text-xs text-[#E0F2FE]"
        >
          <span>{csvFeedback}</span>
          <button
            type="button"
            onClick={() => setCsvFeedback(null)}
            className="font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Portfolio selector strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Select simulated portfolio"
          className="flex flex-wrap items-center gap-2"
        >
          {portfolios.map((p) => {
            const active = p.id === activePortfolio.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPortfolio(p.id)}
                aria-pressed={active}
                className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399]'
                    : 'border-[#1E293B] bg-[#11161F] text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{p.name}</span>
              </button>
            );
          })}
        </div>

        {portfolios.length > 1 && (
          <button
            type="button"
            onClick={() => onDeletePortfolio(activePortfolio.id)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#11161F] px-2.5 text-xs font-medium text-[#94A3B8] hover:border-[#F43F5E]/40 hover:text-[#FB7185]"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Delete Portfolio</span>
          </button>
        )}
      </div>

      {showNewForm && (
        <form
          onSubmit={handleCreatePortfolioSubmit}
          className="rounded-xl border border-[#1E293B] bg-[#11161F] p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
        >
          <div>
            <label
              htmlFor="new-portfolio-name"
              className="block text-xs font-medium text-[#94A3B8] mb-1.5"
            >
              Portfolio Name
            </label>
            <input
              id="new-portfolio-name"
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Momentum Swing Book"
              className="h-10 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3 text-sm text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="new-portfolio-desc"
              className="block text-xs font-medium text-[#94A3B8] mb-1.5"
            >
              Mandate / Description
            </label>
            <input
              id="new-portfolio-desc"
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Strategy focus..."
              className="h-10 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3 text-sm text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="new-portfolio-cash"
              className="block text-xs font-medium text-[#94A3B8] mb-1.5"
            >
              Starting Cash ($ USD)
            </label>
            <input
              id="new-portfolio-cash"
              type="text"
              inputMode="decimal"
              value={newInitialCash}
              onChange={(e) => setNewInitialCash(sanitizeDecimal(e.target.value))}
              className="font-mono-num h-10 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3 text-sm text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="h-10 flex-1 rounded-lg bg-[#10B981] px-4 text-xs font-semibold text-[#06130E] hover:bg-[#34D399]"
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="h-10 rounded-lg border border-[#1E293B] px-3 text-xs font-medium text-[#94A3B8] hover:text-[#F1F5F9]"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Accounting warnings if any */}
      {valuation.accountingWarnings.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-4 text-xs text-[#FDE68A] space-y-1"
        >
          <p className="font-semibold flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
            <span>Ledger Accounting Notices</span>
          </p>
          <ul className="list-disc pl-5 space-y-0.5 font-mono-num">
            {valuation.accountingWarnings.map((w, idx) => (
              <li key={idx}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Top KPI summary */}
      <section
        aria-label="Portfolio valuation summary"
        className="rounded-xl border border-[#1E293B] bg-[#11161F] overflow-hidden"
      >
        <div className="grid grid-cols-2 lg:grid-cols-6 divide-y lg:divide-y-0 lg:divide-x divide-[#1E293B]">
          <div className="p-4 sm:p-5">
            <p className="text-xs text-[#94A3B8]">Total Equity</p>
            <p className="mt-1 font-mono-num text-xl font-bold text-[#F1F5F9]">
              {formatUsd(valuation.totalEquityUsd)}
            </p>
            <p className="mt-0.5 font-mono-num text-[11px] text-[#64748B]">
              Contributed {formatUsd(valuation.netContributed)}
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <p className="text-xs text-[#94A3B8]">Cash Balance</p>
            <p className="mt-1 font-mono-num text-xl font-bold text-[#F1F5F9]">
              {formatUsd(valuation.cashBalance)}
            </p>
            <p className="mt-0.5 font-mono-num text-[11px] text-[#64748B]">
              {valuation.risk.cashBufferPercent.toFixed(1)}% cash buffer
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <p className="text-xs text-[#94A3B8]">Holdings Value</p>
            <p className="mt-1 font-mono-num text-xl font-bold text-[#F1F5F9]">
              {formatUsd(valuation.holdingsMarketValue)}
            </p>
            <p className="mt-0.5 font-mono-num text-[11px] text-[#64748B]">
              Basis {formatUsd(valuation.investedCostBasis)}
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <p className="text-xs text-[#94A3B8]">Unrealized P&amp;L</p>
            <p
              className={`mt-1 font-mono-num text-xl font-bold ${
                valuation.unrealizedPnlUsd >= 0 ? 'text-[#34D399]' : 'text-[#FB7185]'
              }`}
            >
              {formatSignedUsd(valuation.unrealizedPnlUsd)}
            </p>
            <p className="mt-0.5 font-mono-num text-[11px] text-[#94A3B8]">
              {valuation.unrealizedPnlPercent >= 0 ? '+' : ''}
              {valuation.unrealizedPnlPercent.toFixed(2)}%
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <p className="text-xs text-[#94A3B8]">Realized P&amp;L</p>
            <p
              className={`mt-1 font-mono-num text-xl font-bold ${
                valuation.realizedPnlUsd >= 0 ? 'text-[#34D399]' : 'text-[#FB7185]'
              }`}
            >
              {formatSignedUsd(valuation.realizedPnlUsd)}
            </p>
            <p className="mt-0.5 font-mono-num text-[11px] text-[#64748B]">
              Fees paid {formatUsd(valuation.totalFeesUsd)}
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <p className="text-xs text-[#94A3B8]">Total Return</p>
            <p
              className={`mt-1 inline-flex items-center gap-1 font-mono-num text-xl font-bold ${
                valuation.totalReturnPercent >= 0
                  ? 'text-[#34D399]'
                  : 'text-[#FB7185]'
              }`}
            >
              {valuation.totalReturnPercent >= 0 ? (
                <TrendingUp className="h-4 w-4" aria-hidden="true" />
              ) : (
                <TrendingDown className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {valuation.totalReturnPercent >= 0 ? '+' : ''}
                {valuation.totalReturnPercent.toFixed(2)}%
              </span>
            </p>
            <p className="mt-0.5 font-mono-num text-[11px] text-[#94A3B8]">
              Net {formatSignedUsd(valuation.totalNetPnlUsd)}
            </p>
          </div>
        </div>
      </section>

      {/* Risk Monitoring & Exposure Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section
          aria-label="Portfolio Risk & Concentration"
          className="lg:col-span-5 rounded-xl border border-[#1E293B] bg-[#11161F] p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#1E293B]">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-[#F1F5F9]">
                Portfolio Risk &amp; Exposure
              </h2>
            </div>
            <span
              className={`rounded px-2 py-0.5 font-mono-num text-[11px] font-semibold ${
                valuation.risk.concentrationLabel === 'Concentrated'
                  ? 'bg-[#F43F5E]/15 text-[#FB7185]'
                  : valuation.risk.concentrationLabel === 'Moderate'
                  ? 'bg-[#F59E0B]/15 text-[#FBBF24]'
                  : 'bg-[#10B981]/15 text-[#34D399]'
              }`}
            >
              {valuation.risk.concentrationLabel}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 font-mono-num text-xs">
            <div className="rounded-lg border border-[#1E293B] bg-[#161D28] p-3">
              <p className="text-[#94A3B8] font-sans">Largest Position</p>
              <p className="mt-1 text-base font-bold text-[#F1F5F9]">
                {valuation.risk.maxSinglePositionSymbol ?? '—'}{' '}
                <span className="text-[#38BDF8]">
                  ({valuation.risk.maxSinglePositionWeightPct.toFixed(1)}%)
                </span>
              </p>
            </div>

            <div className="rounded-lg border border-[#1E293B] bg-[#161D28] p-3">
              <p className="text-[#94A3B8] font-sans">Top Sector Exposure</p>
              <p className="mt-1 text-base font-bold text-[#F1F5F9]">
                {valuation.risk.topSectorName ?? '—'}{' '}
                <span className="text-[#38BDF8]">
                  ({valuation.risk.topSectorWeightPct.toFixed(1)}%)
                </span>
              </p>
            </div>

            <div className="rounded-lg border border-[#1E293B] bg-[#161D28] p-3">
              <p className="text-[#94A3B8] font-sans">Portfolio Volatility (30D Ann.)</p>
              <p className="mt-1 text-base font-bold text-[#F1F5F9]">
                {valuation.risk.weightedAnnualizedVolatilityPct !== null
                  ? `${valuation.risk.weightedAnnualizedVolatilityPct.toFixed(2)}%`
                  : 'Unavailable'}
              </p>
              <p className="text-[10px] text-[#64748B]">
                Coverage: {valuation.risk.volatilityCoveragePct}% of holdings
              </p>
            </div>

            <div className="rounded-lg border border-[#1E293B] bg-[#161D28] p-3">
              <p className="text-[#94A3B8] font-sans">Max Drawdown (Realized Path)</p>
              <p className="mt-1 text-base font-bold text-[#FB7185]">
                -{formatUsd(valuation.risk.maxDrawdownUsd)}{' '}
                <span className="text-xs">
                  ({valuation.risk.maxDrawdownPercent.toFixed(2)}%)
                </span>
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-[#1E293B] bg-[#0A0E14] p-3 text-[11px] text-[#94A3B8] space-y-1">
            <p className="flex items-center gap-1.5 font-semibold text-[#F1F5F9]">
              <Info className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
              <span>HHI Concentration Index: {valuation.risk.hhiConcentrationIndex}</span>
            </p>
            <p className="leading-relaxed">
              Herfindahl-Hirschman Index sums squared equity weights (0–10,000). &lt;1,500 indicates diversified weights; &gt;2,500 flags heavy single-name concentration. Weighted volatility ignores cross-asset correlation covariance (upper bound).
            </p>
          </div>
        </section>

        <section
          aria-label="Sector Exposure & Cost-Marked Equity Path"
          className="lg:col-span-7 rounded-xl border border-[#1E293B] bg-[#11161F] p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#1E293B]">
            <div className="flex items-center gap-2">
              <PieChartIcon className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-[#F1F5F9]">
                Sector &amp; Capital Allocation
              </h2>
            </div>
            <span className="font-mono-num text-xs text-[#94A3B8]">
              {valuation.holdings.length} open positions + cash
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={valuation.sectorExposure}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 6, bottom: 4 }}
                >
                  <CartesianGrid stroke="#1E293B" horizontal={false} />
                  <XAxis
                    type="number"
                    domain={[0, 100]}
                    tickFormatter={(v: number) => `${v}%`}
                    tick={{ fontSize: 10, fill: '#94A3B8', fontFamily: 'JetBrains Mono' }}
                    axisLine={{ stroke: '#1E293B' }}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={76}
                    tick={{ fontSize: 11, fill: '#F1F5F9' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(val) => `${Number(val).toFixed(1)}%`}
                    contentStyle={{
                      backgroundColor: '#161D28',
                      border: '1px solid #2B384B',
                      borderRadius: '8px',
                      color: '#F1F5F9',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="weightPercent" radius={[0, 4, 4, 0]}>
                    {valuation.sectorExposure.map((entry, idx) => (
                      <Cell
                        key={entry.label}
                        fill={ALLOCATION_COLORS[idx % ALLOCATION_COLORS.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2">
              {valuation.sectorExposure.map((item, idx) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#1E293B] bg-[#161D28] px-3 py-2 text-xs font-mono-num"
                >
                  <span className="flex items-center gap-2 font-sans font-medium text-[#F1F5F9]">
                    <span
                      className="h-2.5 w-2.5 rounded-xs"
                      style={{
                        backgroundColor:
                          ALLOCATION_COLORS[idx % ALLOCATION_COLORS.length],
                      }}
                    />
                    {item.label}
                  </span>
                  <span className="text-[#94A3B8]">
                    {formatUsd(item.valueUsd)}{' '}
                    <strong className="text-[#F1F5F9] ml-1">
                      {item.weightPercent.toFixed(1)}%
                    </strong>
                  </span>
                </div>
              ))}
            </div>
          </div>

          {valuation.equityHistory.length >= 2 && (
            <div className="border-t border-[#1E293B] pt-4">
              <p className="text-xs font-medium text-[#94A3B8] mb-2">
                Transaction Capital &amp; Cost-Basis Progression
              </p>
              <div className="h-36 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={valuation.equityHistory}>
                    <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 10, fill: '#94A3B8' }}
                      axisLine={{ stroke: '#1E293B' }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: '#94A3B8', fontFamily: 'JetBrains Mono' }}
                      tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`}
                      axisLine={false}
                      tickLine={false}
                      width={48}
                    />
                    <Tooltip
                      formatter={(val) => formatUsd(Number(val))}
                      contentStyle={{
                        backgroundColor: '#161D28',
                        border: '1px solid #2B384B',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="cumulativeRealizedPlusCashEquity"
                      name="Portfolio Ledger Value"
                      stroke="#10B981"
                      fill="#10B981"
                      fillOpacity={0.14}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Open Holdings Table */}
      <section
        aria-label="Open Holdings"
        className="rounded-xl border border-[#1E293B] bg-[#11161F] overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] bg-[#161D28] px-5 py-3">
          <h2 className="font-display text-sm font-semibold text-[#F1F5F9]">
            Open Holdings (Weighted Average Cost Basis)
          </h2>
          <span className="font-mono-num text-xs text-[#94A3B8]">
            {valuation.holdings.length} active positions
          </span>
        </div>

        {valuation.holdings.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#94A3B8]">
            No open holdings in this portfolio. Record a BUY transaction below to establish a position.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#1E293B] bg-[#161D28]/60 text-left font-semibold text-[#94A3B8]">
                  <th className="py-3 pl-5 pr-3">Symbol</th>
                  <th className="py-3 px-3">Sector</th>
                  <th className="py-3 px-3 text-right">Qty</th>
                  <th className="py-3 px-3 text-right">Avg Cost</th>
                  <th className="py-3 px-3 text-right">Mark Price</th>
                  <th className="py-3 px-3 text-right">Market Value</th>
                  <th className="py-3 px-3 text-right">Unrealized P&amp;L</th>
                  <th className="py-3 pl-3 pr-5 text-right">Weight</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E293B] font-mono-num">
                {valuation.holdings.map((h) => {
                  const isUp = h.unrealizedPnlUsd >= 0;
                  return (
                    <tr key={h.symbol} className="hover:bg-[#161D28]/50">
                      <td className="py-3 pl-5 pr-3 font-display font-bold text-[#F1F5F9]">
                        {h.symbol}
                      </td>
                      <td className="py-3 px-3 font-sans text-[#94A3B8]">{h.sector}</td>
                      <td className="py-3 px-3 text-right text-[#F1F5F9]">
                        {h.quantity}
                      </td>
                      <td className="py-3 px-3 text-right text-[#94A3B8]">
                        {formatUsd(h.averageCostBasis)}
                      </td>
                      <td className="py-3 px-3 text-right text-[#F1F5F9]">
                        {formatUsd(h.currentPrice)}
                        {h.priceSource === 'COST_BASIS_FALLBACK' && (
                          <span
                            title="Live quote unavailable; marked at cost basis"
                            className="ml-1.5 rounded bg-[#F59E0B]/15 px-1 py-0.5 text-[10px] text-[#FBBF24]"
                          >
                            COST
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-[#F1F5F9]">
                        {formatUsd(h.marketValue)}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-semibold ${
                          isUp ? 'text-[#34D399]' : 'text-[#FB7185]'
                        }`}
                      >
                        {formatSignedUsd(h.unrealizedPnlUsd)} (
                        {isUp ? '+' : ''}
                        {h.unrealizedPnlPercent.toFixed(2)}%)
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right text-[#38BDF8]">
                        {h.portfolioWeightPercent.toFixed(1)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Transaction Ticket + History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section
          aria-label="Record Transaction"
          className="lg:col-span-5 rounded-xl border border-[#1E293B] bg-[#11161F] p-5 space-y-4"
        >
          <h2 className="font-display text-base font-semibold text-[#F1F5F9] border-b border-[#1E293B] pb-3">
            Record Portfolio Transaction
          </h2>

          <form onSubmit={handleTxSubmit} className="space-y-3.5">
            <div className="grid grid-cols-4 gap-1.5 rounded-lg border border-[#1E293B] bg-[#0A0E14] p-1">
              {(['BUY', 'SELL', 'DEPOSIT', 'WITHDRAW'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTxType(t);
                    setTxError(null);
                  }}
                  aria-pressed={txType === t}
                  className={`h-8 rounded text-xs font-semibold transition-colors ${
                    txType === t
                      ? t === 'SELL' || t === 'WITHDRAW'
                        ? 'bg-[#F43F5E]/20 text-[#FB7185]'
                        : 'bg-[#10B981]/20 text-[#34D399]'
                      : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="tx-date"
                  className="block text-xs font-medium text-[#94A3B8] mb-1"
                >
                  Date
                </label>
                <input
                  id="tx-date"
                  type="date"
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                  className="font-mono-num h-10 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="tx-fee"
                  className="block text-xs font-medium text-[#94A3B8] mb-1"
                >
                  Commission / Fee ($)
                </label>
                <input
                  id="tx-fee"
                  type="text"
                  inputMode="decimal"
                  value={txFeeUsd}
                  onChange={(e) => setTxFeeUsd(sanitizeDecimal(e.target.value))}
                  className="font-mono-num h-10 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
                />
              </div>
            </div>

            {txType === 'BUY' || txType === 'SELL' ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="tx-symbol"
                      className="block text-xs font-medium text-[#94A3B8] mb-1"
                    >
                      Symbol
                    </label>
                    <input
                      id="tx-symbol"
                      type="text"
                      list="portfolio-symbol-list"
                      value={txSymbol}
                      onChange={(e) => setTxSymbol(e.target.value.toUpperCase())}
                      className="font-mono-num h-10 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3 text-xs font-bold text-[#F1F5F9] uppercase focus:border-[#10B981] focus:outline-none"
                    />
                    <datalist id="portfolio-symbol-list">
                      {SYMBOL_SUGGESTIONS.map((s) => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label
                      htmlFor="tx-asset"
                      className="block text-xs font-medium text-[#94A3B8] mb-1"
                    >
                      Asset Class
                    </label>
                    <select
                      id="tx-asset"
                      value={txAssetType}
                      onChange={(e) => setTxAssetType(e.target.value as AssetType)}
                      className="h-10 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-2.5 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
                    >
                      {ALL_ASSETS.map((a) => (
                        <option key={a} value={a}>
                          {ASSET_LABELS[a]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="tx-qty"
                      className="block text-xs font-medium text-[#94A3B8] mb-1"
                    >
                      Quantity
                    </label>
                    <input
                      id="tx-qty"
                      type="text"
                      inputMode="decimal"
                      value={txQuantity}
                      onChange={(e) => setTxQuantity(sanitizeDecimal(e.target.value))}
                      className="font-mono-num h-10 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label
                        htmlFor="tx-price"
                        className="text-xs font-medium text-[#94A3B8]"
                      >
                        Price ($)
                      </label>
                      {stockMap.has(txSymbol.trim().toUpperCase()) && (
                        <button
                          type="button"
                          onClick={handleUseLivePrice}
                          className="text-[11px] font-semibold text-[#38BDF8] hover:underline"
                        >
                          Use Live
                        </button>
                      )}
                    </div>
                    <input
                      id="tx-price"
                      type="text"
                      inputMode="decimal"
                      value={txPrice}
                      onChange={(e) => setTxPrice(sanitizeDecimal(e.target.value))}
                      placeholder="140.00"
                      className="font-mono-num h-10 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
                    />
                  </div>
                </div>
              </>
            ) : (
              <div>
                <label
                  htmlFor="tx-amount"
                  className="block text-xs font-medium text-[#94A3B8] mb-1"
                >
                  Cash Amount ($ USD)
                </label>
                <input
                  id="tx-amount"
                  type="text"
                  inputMode="decimal"
                  value={txAmountUsd}
                  onChange={(e) => setTxAmountUsd(sanitizeDecimal(e.target.value))}
                  className="font-mono-num h-10 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="tx-notes"
                className="block text-xs font-medium text-[#94A3B8] mb-1"
              >
                Notes
              </label>
              <input
                id="tx-notes"
                type="text"
                value={txNotes}
                onChange={(e) => setTxNotes(e.target.value)}
                placeholder="Execution rationale..."
                className="h-10 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
              />
            </div>

            {txError && (
              <p className="text-xs font-medium text-[#FB7185]" role="alert">
                {txError}
              </p>
            )}

            <button
              type="submit"
              className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-[#10B981] px-4 text-xs font-semibold text-[#06130E] hover:bg-[#34D399]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Commit Simulated Transaction</span>
            </button>
          </form>
        </section>

        <section
          aria-label="Transaction Ledger"
          className="lg:col-span-7 rounded-xl border border-[#1E293B] bg-[#11161F] overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#1E293B] bg-[#161D28] px-5 py-3">
            <h2 className="font-display text-sm font-semibold text-[#F1F5F9]">
              Transaction History
            </h2>
            <span className="font-mono-num text-xs text-[#94A3B8]">
              {sortedTxs.length} entries
            </span>
          </div>

          <div className="divide-y divide-[#1E293B] max-h-[430px] overflow-y-auto">
            {sortedTxs.length === 0 ? (
              <p className="p-8 text-center text-xs text-[#94A3B8]">
                No transactions logged in this portfolio yet.
              </p>
            ) : (
              sortedTxs.map((tx) => {
                const isCredit = tx.type === 'DEPOSIT' || tx.type === 'SELL';
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 px-5 py-3 text-xs hover:bg-[#161D28]/40"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 font-mono-num">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            isCredit
                              ? 'bg-[#10B981]/15 text-[#34D399]'
                              : 'bg-[#38BDF8]/15 text-[#38BDF8]'
                          }`}
                        >
                          {tx.type}
                        </span>
                        {tx.symbol && (
                          <span className="font-display font-bold text-[#F1F5F9]">
                            {tx.symbol}
                          </span>
                        )}
                        <span className="text-[#64748B]">{tx.date}</span>
                      </div>
                      <p className="mt-1 text-[#94A3B8] truncate">{tx.notes}</p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 font-mono-num">
                      <div className="text-right">
                        {tx.type === 'BUY' || tx.type === 'SELL' ? (
                          <p className="font-semibold text-[#F1F5F9]">
                            {tx.quantity} @ ${tx.price?.toFixed(2)}
                          </p>
                        ) : (
                          <p className="font-semibold text-[#F1F5F9]">
                            {formatUsd(tx.amountUsd ?? 0)}
                          </p>
                        )}
                        {tx.feeUsd > 0 && (
                          <p className="text-[10px] text-[#64748B]">
                            Fee ${tx.feeUsd.toFixed(2)}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteTransaction(activePortfolio.id, tx.id)}
                        aria-label={`Remove ${tx.type} transaction`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#1E293B] text-[#64748B] hover:border-[#F43F5E]/40 hover:text-[#FB7185]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      <DisclaimerBanner text="Simulated local portfolio ledger for educational tracking & risk inspection. Not connected to any live brokerage custody account." />
    </div>
  );
}
