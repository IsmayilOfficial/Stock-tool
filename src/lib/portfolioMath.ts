import { AssetType } from './brokerScoring';
import { MarketStock, StockSector } from './marketTypes';

export type PortfolioAccountType = 'SIMULATED' | 'BROKERAGE_READONLY';
export type PortfolioTransactionType = 'DEPOSIT' | 'WITHDRAW' | 'BUY' | 'SELL';

export interface PortfolioTransaction {
  id: string;
  date: string; // YYYY-MM-DD
  type: PortfolioTransactionType;
  symbol?: string;
  assetType?: AssetType;
  sector?: StockSector | 'Other';
  quantity?: number;
  price?: number;
  amountUsd?: number; // Used for DEPOSIT / WITHDRAW
  feeUsd: number;
  notes: string;
  createdAt: string;
}

export interface PortfolioAccount {
  id: string;
  name: string;
  accountType: PortfolioAccountType;
  description: string;
  createdAt: string;
  transactions: PortfolioTransaction[];
}

export interface ComputedHolding {
  symbol: string;
  assetType: AssetType;
  sector: StockSector | 'Other';
  quantity: number;
  averageCostBasis: number;
  totalCostBasis: number;
  currentPrice: number;
  priceSource: 'LIVE_FEED' | 'COST_BASIS_FALLBACK';
  marketValue: number;
  unrealizedPnlUsd: number;
  unrealizedPnlPercent: number;
  portfolioWeightPercent: number;
  annualizedVolatilityPercent: number | null;
}

export interface RealizedTradeEvent {
  transactionId: string;
  date: string;
  symbol: string;
  quantity: number;
  sellPrice: number;
  averageCostBasis: number;
  feeUsd: number;
  realizedPnlUsd: number;
}

export interface ExposureBreakdownItem {
  label: string;
  valueUsd: number;
  weightPercent: number;
}

export interface PortfolioEquityPoint {
  date: string;
  label: string;
  cumulativeRealizedPlusCashEquity: number;
  netContributed: number;
}

export interface PortfolioRiskMetrics {
  maxSinglePositionSymbol: string | null;
  maxSinglePositionWeightPct: number;
  topSectorName: string | null;
  topSectorWeightPct: number;
  hhiConcentrationIndex: number;
  concentrationLabel: 'Diversified' | 'Moderate' | 'Concentrated' | 'Unallocated';
  weightedAnnualizedVolatilityPct: number | null;
  volatilityCoveragePct: number;
  cashBufferPercent: number;
  maxDrawdownUsd: number;
  maxDrawdownPercent: number;
}

export interface PortfolioValuation {
  cashBalance: number;
  netContributed: number;
  investedCostBasis: number;
  holdingsMarketValue: number;
  totalEquityUsd: number;
  unrealizedPnlUsd: number;
  unrealizedPnlPercent: number;
  realizedPnlUsd: number;
  totalFeesUsd: number;
  totalNetPnlUsd: number;
  totalReturnPercent: number;
  holdings: ComputedHolding[];
  realizedEvents: RealizedTradeEvent[];
  sectorExposure: ExposureBreakdownItem[];
  assetAllocation: ExposureBreakdownItem[];
  risk: PortfolioRiskMetrics;
  equityHistory: PortfolioEquityPoint[];
  accountingWarnings: string[];
}

function roundTo(value: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

export function evaluatePortfolio(
  portfolio: PortfolioAccount,
  liveStocks: MarketStock[],
  resolveSector: (symbol: string) => StockSector
): PortfolioValuation {
  const quoteMap = new Map<string, MarketStock>(
    liveStocks.map((s) => [s.symbol.toUpperCase(), s])
  );

  const sortedTxs = [...portfolio.transactions].sort((a, b) => {
    const d = a.date.localeCompare(b.date);
    if (d !== 0) return d;
    return a.createdAt.localeCompare(b.createdAt);
  });

  interface OpenLotState {
    symbol: string;
    assetType: AssetType;
    sector: StockSector | 'Other';
    quantity: number;
    totalCost: number;
  }

  const openPositions = new Map<string, OpenLotState>();
  const realizedEvents: RealizedTradeEvent[] = [];
  const accountingWarnings: string[] = [];

  let cashBalance = 0;
  let netContributed = 0;
  let realizedPnlUsd = 0;
  let totalFeesUsd = 0;

  const equityHistory: PortfolioEquityPoint[] = [];

  for (const tx of sortedTxs) {
    const fee = Math.max(0, Number.isFinite(tx.feeUsd) ? tx.feeUsd : 0);
    totalFeesUsd += fee;

    if (tx.type === 'DEPOSIT') {
      const amount = Math.max(0, tx.amountUsd ?? 0);
      cashBalance += amount - fee;
      netContributed += amount;
    } else if (tx.type === 'WITHDRAW') {
      const amount = Math.max(0, tx.amountUsd ?? 0);
      if (amount + fee > cashBalance + 1e-6) {
        accountingWarnings.push(
          `${tx.date}: Withdrawal of $${amount.toFixed(2)} exceeded available cash ($${cashBalance.toFixed(2)}).`
        );
      }
      cashBalance -= amount + fee;
      netContributed -= amount;
    } else if (tx.type === 'BUY') {
      const symbol = (tx.symbol ?? '').trim().toUpperCase();
      const qty = Math.max(0, tx.quantity ?? 0);
      const price = Math.max(0, tx.price ?? 0);
      if (!symbol || qty <= 0 || price <= 0) {
        accountingWarnings.push(`${tx.date}: Ignored invalid BUY transaction.`);
        continue;
      }

      const outlay = qty * price + fee;
      if (outlay > cashBalance + 1e-6) {
        accountingWarnings.push(
          `${tx.date}: BUY ${qty} ${symbol} ($${outlay.toFixed(2)}) created negative cash balance.`
        );
      }
      cashBalance -= outlay;

      const existing = openPositions.get(symbol);
      const sector: StockSector | 'Other' =
        tx.sector ??
        (quoteMap.get(symbol)?.sector ?? resolveSector(symbol));
      const assetType: AssetType = tx.assetType ?? 'STOCKS';

      if (existing) {
        existing.quantity += qty;
        existing.totalCost += outlay;
      } else {
        openPositions.set(symbol, {
          symbol,
          assetType,
          sector,
          quantity: qty,
          totalCost: outlay,
        });
      }
    } else if (tx.type === 'SELL') {
      const symbol = (tx.symbol ?? '').trim().toUpperCase();
      const qty = Math.max(0, tx.quantity ?? 0);
      const price = Math.max(0, tx.price ?? 0);
      const existing = openPositions.get(symbol);

      if (!symbol || qty <= 0 || price <= 0) {
        accountingWarnings.push(`${tx.date}: Ignored invalid SELL transaction.`);
        continue;
      }

      if (!existing || existing.quantity <= 0) {
        accountingWarnings.push(
          `${tx.date}: Cannot SELL ${symbol} without an open holding.`
        );
        continue;
      }

      const effectiveSellQty = Math.min(qty, existing.quantity);
      if (qty > existing.quantity + 1e-6) {
        accountingWarnings.push(
          `${tx.date}: SELL quantity (${qty}) for ${symbol} capped at held shares (${existing.quantity}).`
        );
      }

      const avgCost = existing.totalCost / existing.quantity;
      const costOfSold = avgCost * effectiveSellQty;
      const netProceeds = effectiveSellQty * price - fee;
      const pnl = netProceeds - costOfSold;

      cashBalance += netProceeds;
      realizedPnlUsd += pnl;

      existing.quantity -= effectiveSellQty;
      existing.totalCost -= costOfSold;
      if (existing.quantity <= 1e-8) {
        openPositions.delete(symbol);
      }

      realizedEvents.push({
        transactionId: tx.id,
        date: tx.date,
        symbol,
        quantity: roundTo(effectiveSellQty, 4),
        sellPrice: roundTo(price, 4),
        averageCostBasis: roundTo(avgCost, 4),
        feeUsd: roundTo(fee, 2),
        realizedPnlUsd: roundTo(pnl, 2),
      });
    }

    // Track cost-marked equity snapshot at transaction step for drawdown analysis
    const openCostSum = Array.from(openPositions.values()).reduce(
      (sum, lot) => sum + lot.totalCost,
      0
    );
    equityHistory.push({
      date: tx.date,
      label: tx.symbol ? `${tx.type} ${tx.symbol}` : tx.type,
      cumulativeRealizedPlusCashEquity: roundTo(cashBalance + openCostSum, 2),
      netContributed: roundTo(netContributed, 2),
    });
  }

  let holdingsMarketValue = 0;
  let investedCostBasis = 0;

  const rawHoldings = Array.from(openPositions.values()).map((lot) => {
    const quote = quoteMap.get(lot.symbol);
    const avgCost = lot.quantity > 0 ? lot.totalCost / lot.quantity : 0;
    const currentPrice = quote ? quote.price : avgCost;
    const priceSource: ComputedHolding['priceSource'] = quote
      ? 'LIVE_FEED'
      : 'COST_BASIS_FALLBACK';
    const marketValue = lot.quantity * currentPrice;
    const unrealizedPnlUsd = marketValue - lot.totalCost;
    const unrealizedPnlPercent =
      lot.totalCost > 0 ? (unrealizedPnlUsd / lot.totalCost) * 100 : 0;

    holdingsMarketValue += marketValue;
    investedCostBasis += lot.totalCost;

    return {
      symbol: lot.symbol,
      assetType: lot.assetType,
      sector: lot.sector,
      quantity: roundTo(lot.quantity, 4),
      averageCostBasis: roundTo(avgCost, 4),
      totalCostBasis: roundTo(lot.totalCost, 2),
      currentPrice: roundTo(currentPrice, 4),
      priceSource,
      marketValue: roundTo(marketValue, 2),
      unrealizedPnlUsd: roundTo(unrealizedPnlUsd, 2),
      unrealizedPnlPercent: roundTo(unrealizedPnlPercent, 2),
      portfolioWeightPercent: 0, // populated next
      annualizedVolatilityPercent:
        quote?.analytics?.annualizedVolatilityPercent ?? null,
    };
  });

  const totalEquityUsd = cashBalance + holdingsMarketValue;
  const holdings: ComputedHolding[] = rawHoldings
    .map((h) => ({
      ...h,
      portfolioWeightPercent:
        totalEquityUsd > 0 ? roundTo((h.marketValue / totalEquityUsd) * 100, 2) : 0,
    }))
    .sort((a, b) => b.marketValue - a.marketValue);

  const unrealizedPnlUsd = holdingsMarketValue - investedCostBasis;
  const unrealizedPnlPercent =
    investedCostBasis > 0 ? (unrealizedPnlUsd / investedCostBasis) * 100 : 0;
  const totalNetPnlUsd = realizedPnlUsd + unrealizedPnlUsd;
  const totalReturnPercent =
    netContributed > 0 ? ((totalEquityUsd - netContributed) / netContributed) * 100 : 0;

  // Sector & Asset Allocation breakdown (over total equity including cash)
  const sectorBuckets = new Map<string, number>();
  const assetBuckets = new Map<string, number>();

  for (const h of holdings) {
    sectorBuckets.set(
      h.sector,
      (sectorBuckets.get(h.sector) ?? 0) + h.marketValue
    );
    assetBuckets.set(
      h.assetType,
      (assetBuckets.get(h.assetType) ?? 0) + h.marketValue
    );
  }
  if (cashBalance > 0) {
    sectorBuckets.set('Cash', cashBalance);
    assetBuckets.set('CASH', cashBalance);
  }

  const toExposureList = (buckets: Map<string, number>): ExposureBreakdownItem[] =>
    Array.from(buckets.entries())
      .map(([label, valueUsd]) => ({
        label,
        valueUsd: roundTo(valueUsd, 2),
        weightPercent:
          totalEquityUsd > 0 ? roundTo((valueUsd / totalEquityUsd) * 100, 2) : 0,
      }))
      .sort((a, b) => b.valueUsd - a.valueUsd);

  const sectorExposure = toExposureList(sectorBuckets);
  const assetAllocation = toExposureList(assetBuckets);

  // Concentration & Risk metrics across equity holdings
  const maxPosition = holdings[0] ?? null;
  const equityWeightsFraction =
    holdingsMarketValue > 0
      ? holdings.map((h) => h.marketValue / holdingsMarketValue)
      : [];
  const hhi =
    equityWeightsFraction.length > 0
      ? Math.round(
          equityWeightsFraction.reduce((sum, w) => sum + w * w, 0) * 10_000
        )
      : 0;

  const concentrationLabel: PortfolioRiskMetrics['concentrationLabel'] =
    holdings.length === 0
      ? 'Unallocated'
      : hhi > 2500
      ? 'Concentrated'
      : hhi >= 1500
      ? 'Moderate'
      : 'Diversified';

  const nonCashSectors = sectorExposure.filter((s) => s.label !== 'Cash');
  const topSector = nonCashSectors[0] ?? null;

  let weightedVolNumerator = 0;
  let volCoverageValue = 0;
  for (const h of holdings) {
    if (
      typeof h.annualizedVolatilityPercent === 'number' &&
      Number.isFinite(h.annualizedVolatilityPercent)
    ) {
      weightedVolNumerator += h.marketValue * h.annualizedVolatilityPercent;
      volCoverageValue += h.marketValue;
    }
  }
  const weightedAnnualizedVolatilityPct =
    volCoverageValue > 0 ? roundTo(weightedVolNumerator / volCoverageValue, 2) : null;
  const volatilityCoveragePct =
    holdingsMarketValue > 0
      ? roundTo((volCoverageValue / holdingsMarketValue) * 100, 1)
      : 0;

  // Drawdown across net trading P&L curve (equity minus net contributions)
  let peakTradingPnl = 0;
  let maxDrawdownUsd = 0;
  let maxDrawdownPercent = 0;
  const pnlTimeline = [
    ...equityHistory.map((pt) => pt.cumulativeRealizedPlusCashEquity - pt.netContributed),
    totalEquityUsd - netContributed,
  ];

  for (let i = 0; i < pnlTimeline.length; i++) {
    const netPnl = pnlTimeline[i];
    if (netPnl > peakTradingPnl) {
      peakTradingPnl = netPnl;
    }
    const dd = peakTradingPnl - netPnl;
    if (dd > maxDrawdownUsd) {
      maxDrawdownUsd = dd;
      const baseCapital = Math.max(netContributed + peakTradingPnl, 1);
      maxDrawdownPercent = (dd / baseCapital) * 100;
    }
  }

  return {
    cashBalance: roundTo(cashBalance, 2),
    netContributed: roundTo(netContributed, 2),
    investedCostBasis: roundTo(investedCostBasis, 2),
    holdingsMarketValue: roundTo(holdingsMarketValue, 2),
    totalEquityUsd: roundTo(totalEquityUsd, 2),
    unrealizedPnlUsd: roundTo(unrealizedPnlUsd, 2),
    unrealizedPnlPercent: roundTo(unrealizedPnlPercent, 2),
    realizedPnlUsd: roundTo(realizedPnlUsd, 2),
    totalFeesUsd: roundTo(totalFeesUsd, 2),
    totalNetPnlUsd: roundTo(totalNetPnlUsd, 2),
    totalReturnPercent: roundTo(totalReturnPercent, 2),
    holdings,
    realizedEvents: [...realizedEvents].reverse(),
    sectorExposure,
    assetAllocation,
    risk: {
      maxSinglePositionSymbol: maxPosition?.symbol ?? null,
      maxSinglePositionWeightPct: maxPosition?.portfolioWeightPercent ?? 0,
      topSectorName: topSector?.label ?? null,
      topSectorWeightPct: topSector?.weightPercent ?? 0,
      hhiConcentrationIndex: hhi,
      concentrationLabel,
      weightedAnnualizedVolatilityPct,
      volatilityCoveragePct,
      cashBufferPercent:
        totalEquityUsd > 0 ? roundTo((cashBalance / totalEquityUsd) * 100, 2) : 100,
      maxDrawdownUsd: roundTo(maxDrawdownUsd, 2),
      maxDrawdownPercent: roundTo(maxDrawdownPercent, 2),
    },
    equityHistory,
    accountingWarnings,
  };
}

function escapeCsv(val: string): string {
  return `"${val.replace(/\r?\n/g, ' ').replace(/"/g, '""')}"`;
}

export function exportPortfolioTransactionsCsv(
  transactions: PortfolioTransaction[]
): string {
  const headers = [
    'Date',
    'Type',
    'Symbol',
    'AssetClass',
    'Quantity',
    'PriceUSD',
    'AmountUSD',
    'FeeUSD',
    'Notes',
  ];

  const rows = [...transactions]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((tx) =>
      [
        tx.date,
        tx.type,
        tx.symbol ?? '',
        tx.assetType ?? '',
        tx.quantity !== undefined ? String(tx.quantity) : '',
        tx.price !== undefined ? String(tx.price) : '',
        tx.amountUsd !== undefined ? String(tx.amountUsd) : '',
        String(tx.feeUsd ?? 0),
        tx.notes ?? '',
      ]
        .map(escapeCsv)
        .join(',')
    );

  return `\uFEFF${[headers.map(escapeCsv).join(','), ...rows].join('\r\n')}`;
}

export function parsePortfolioTransactionsCsv(csvText: string): {
  transactions: Array<Omit<PortfolioTransaction, 'id' | 'createdAt'>>;
  errors: string[];
} {
  const cleaned = csvText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) {
    return { transactions: [], errors: ['CSV file is empty.'] };
  }

  const lines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return {
      transactions: [],
      errors: ['CSV must include a header row and at least one transaction row.'],
    };
  }

  const parseCsvRow = (line: string): string[] => {
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"' && line[i + 1] === '"') {
          current += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          current += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        cells.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    return cells;
  };

  const transactions: Array<Omit<PortfolioTransaction, 'id' | 'createdAt'>> = [];
  const errors: string[] = [];

  for (let rowIdx = 1; rowIdx < lines.length; rowIdx++) {
    const cols = parseCsvRow(lines[rowIdx]);
    const date = cols[0] ?? '';
    const type = (cols[1] ?? '').toUpperCase() as PortfolioTransactionType;
    const symbol = (cols[2] ?? '').toUpperCase();
    const assetClass = ((cols[3] ?? 'STOCKS').toUpperCase() || 'STOCKS') as AssetType;
    const quantity = Number.parseFloat(cols[4] ?? '');
    const price = Number.parseFloat(cols[5] ?? '');
    const amountUsd = Number.parseFloat(cols[6] ?? '');
    const feeUsd = Math.max(0, Number.parseFloat(cols[7] ?? '0') || 0);
    const notes = cols[8] ?? 'Imported via CSV';

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      errors.push(`Row ${rowIdx + 1}: Invalid date '${date}' (expected YYYY-MM-DD).`);
      continue;
    }

    if (!['DEPOSIT', 'WITHDRAW', 'BUY', 'SELL'].includes(type)) {
      errors.push(`Row ${rowIdx + 1}: Invalid transaction type '${type}'.`);
      continue;
    }

    if (type === 'DEPOSIT' || type === 'WITHDRAW') {
      if (!Number.isFinite(amountUsd) || amountUsd <= 0) {
        errors.push(`Row ${rowIdx + 1}: ${type} requires positive AmountUSD.`);
        continue;
      }
      transactions.push({ date, type, amountUsd, feeUsd, notes });
    } else {
      if (!symbol || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(price) || price <= 0) {
        errors.push(
          `Row ${rowIdx + 1}: ${type} requires valid Symbol, Quantity, and PriceUSD.`
        );
        continue;
      }
      transactions.push({
        date,
        type,
        symbol,
        assetType: ['STOCKS', 'ETF', 'FOREX', 'CRYPTO'].includes(assetClass)
          ? assetClass
          : 'STOCKS',
        quantity,
        price,
        feeUsd,
        notes,
      });
    }
  }

  return { transactions, errors };
}

export function createStarterPortfolios(): PortfolioAccount[] {
  const nowIso = new Date().toISOString();
  return [
    {
      id: 'sim-core-growth',
      name: 'Core US Equities (Simulated)',
      accountType: 'SIMULATED',
      description:
        'Local simulated portfolio tracking large-cap tech and financial positions with full transaction accounting.',
      createdAt: nowIso,
      transactions: [
        {
          id: 'tx-seed-1',
          date: '2026-10-01',
          type: 'DEPOSIT',
          amountUsd: 25000,
          feeUsd: 0,
          notes: 'Initial simulated capital allocation',
          createdAt: nowIso,
        },
        {
          id: 'tx-seed-2',
          date: '2026-10-05',
          type: 'BUY',
          symbol: 'AAPL',
          assetType: 'STOCKS',
          sector: 'Tech',
          quantity: 20,
          price: 222.5,
          feeUsd: 1.0,
          notes: 'Core mega-cap allocation',
          createdAt: nowIso,
        },
        {
          id: 'tx-seed-3',
          date: '2026-10-12',
          type: 'BUY',
          symbol: 'MSFT',
          assetType: 'STOCKS',
          sector: 'Tech',
          quantity: 12,
          price: 416.0,
          feeUsd: 1.0,
          notes: 'Enterprise cloud compounder',
          createdAt: nowIso,
        },
        {
          id: 'tx-seed-4',
          date: '2026-11-03',
          type: 'BUY',
          symbol: 'JPM',
          assetType: 'STOCKS',
          sector: 'Finance',
          quantity: 18,
          price: 221.0,
          feeUsd: 1.0,
          notes: 'Financial sector diversification',
          createdAt: nowIso,
        },
      ],
    },
  ];
}
