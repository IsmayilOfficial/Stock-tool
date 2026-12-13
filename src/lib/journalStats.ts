import { AssetType } from './brokerScoring';

export type TradeSide = 'LONG' | 'SHORT';

export const JOURNAL_STRATEGIES = [
  'Momentum',
  'Breakout',
  'Pullback',
  'Mean Reversion',
  'Earnings',
  'Discretionary',
] as const;

export type TradeStrategy = (typeof JOURNAL_STRATEGIES)[number] | string;

export interface TradeJournalEntry {
  id: string;
  symbol: string;
  assetType: AssetType;
  side: TradeSide;
  strategy?: TradeStrategy;
  entryPrice: number;
  exitPrice: number;
  quantity: number;
  feesUsd?: number;
  tradeDate: string;
  entryNote: string;
  exitNote: string;
  createdAt: string;
}

export interface ComputedTradeOutcome {
  entry: TradeJournalEntry;
  strategy: string;
  grossPnlUsd: number;
  feesUsd: number;
  pnlUsd: number;
  pnlPercent: number;
  notionalEntryUsd: number;
}

export interface JournalEquityPoint {
  stepKey: string;
  label: string;
  symbol: string | null;
  side: TradeSide | null;
  strategy: string | null;
  tradeDate: string | null;
  tradePnlUsd: number;
  tradePnlPercent: number;
  cumulativePnlUsd: number;
  drawdownFromPeakUsd: number;
}

export interface MonthlyPerformanceRow {
  month: string; // YYYY-MM
  tradeCount: number;
  winCount: number;
  lossCount: number;
  winRatePercent: number;
  netPnlUsd: number;
  avgReturnPercent: number;
}

export interface StrategyPerformanceRow {
  strategy: string;
  tradeCount: number;
  winCount: number;
  lossCount: number;
  winRatePercent: number;
  netPnlUsd: number;
  profitFactor: number | null;
  expectancyUsd: number;
  avgReturnPercent: number;
}

export interface JournalAnalyticsSummary {
  totalTrades: number;
  winCount: number;
  lossCount: number;
  winRatePercent: number;
  totalPnlUsd: number;
  totalFeesUsd: number;
  grossProfitUsd: number;
  grossLossUsd: number; // positive magnitude
  profitFactor: number | null;
  avgPnlUsd: number;
  avgPnlPercent: number;
  avgWinUsd: number | null;
  avgLossUsd: number | null; // negative number
  payoffRatio: number | null;
  expectancyUsd: number;
  maxDrawdownUsd: number;
  maxDrawdownPercent: number | null;
  bestTrade: ComputedTradeOutcome | null;
  worstTrade: ComputedTradeOutcome | null;
  enrichedEntries: ComputedTradeOutcome[];
  equitySeries: JournalEquityPoint[];
  monthlyPerformance: MonthlyPerformanceRow[];
  strategyComparison: StrategyPerformanceRow[];
}

function roundTo(val: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(val * f) / f;
}

export function computeSingleTradePnl(entry: {
  side: TradeSide;
  entryPrice: number;
  exitPrice: number;
  quantity: number;
  feesUsd?: number;
}): {
  grossPnlUsd: number;
  feesUsd: number;
  pnlUsd: number;
  pnlPercent: number;
  notionalEntryUsd: number;
} {
  const diff =
    entry.side === 'LONG'
      ? entry.exitPrice - entry.entryPrice
      : entry.entryPrice - entry.exitPrice;
  const grossPnlUsd = diff * entry.quantity;
  const feesUsd = Math.max(0, Number.isFinite(entry.feesUsd) ? (entry.feesUsd as number) : 0);
  const pnlUsd = grossPnlUsd - feesUsd;
  const notionalEntryUsd = entry.entryPrice * entry.quantity;
  const pnlPercent = notionalEntryUsd > 0 ? (pnlUsd / notionalEntryUsd) * 100 : 0;

  return {
    grossPnlUsd: roundTo(grossPnlUsd, 2),
    feesUsd: roundTo(feesUsd, 2),
    pnlUsd: roundTo(pnlUsd, 2),
    pnlPercent: roundTo(pnlPercent, 2),
    notionalEntryUsd: roundTo(notionalEntryUsd, 2),
  };
}

export function computeJournalAnalytics(
  entries: TradeJournalEntry[]
): JournalAnalyticsSummary {
  const enrichedEntries: ComputedTradeOutcome[] = entries.map((entry) => ({
    entry,
    strategy: entry.strategy?.trim() || 'Discretionary',
    ...computeSingleTradePnl(entry),
  }));

  const totalTrades = enrichedEntries.length;
  const winningTrades = enrichedEntries.filter((t) => t.pnlUsd > 0);
  const losingTrades = enrichedEntries.filter((t) => t.pnlUsd < 0);
  const breakevenOrWin = enrichedEntries.filter((t) => t.pnlUsd >= 0);

  const winCount = breakevenOrWin.length;
  const lossCount = losingTrades.length;
  const winRatePercent = totalTrades > 0 ? roundTo((winCount / totalTrades) * 100, 2) : 0;

  const totalPnlUsd = roundTo(
    enrichedEntries.reduce((acc, t) => acc + t.pnlUsd, 0),
    2
  );
  const totalFeesUsd = roundTo(
    enrichedEntries.reduce((acc, t) => acc + t.feesUsd, 0),
    2
  );

  const grossProfitUsd = roundTo(
    winningTrades.reduce((acc, t) => acc + t.pnlUsd, 0),
    2
  );
  const grossLossUsd = roundTo(
    Math.abs(losingTrades.reduce((acc, t) => acc + t.pnlUsd, 0)),
    2
  );

  const profitFactor =
    grossLossUsd > 0
      ? roundTo(grossProfitUsd / grossLossUsd, 2)
      : null;

  const avgPnlUsd = totalTrades > 0 ? roundTo(totalPnlUsd / totalTrades, 2) : 0;
  const avgPnlPercent =
    totalTrades > 0
      ? roundTo(
          enrichedEntries.reduce((acc, t) => acc + t.pnlPercent, 0) / totalTrades,
          2
        )
      : 0;

  const avgWinUsd =
    winningTrades.length > 0
      ? roundTo(grossProfitUsd / winningTrades.length, 2)
      : null;
  const avgLossUsd =
    losingTrades.length > 0
      ? roundTo(-grossLossUsd / losingTrades.length, 2)
      : null;

  const payoffRatio =
    avgWinUsd !== null && avgLossUsd !== null && avgLossUsd < 0
      ? roundTo(avgWinUsd / Math.abs(avgLossUsd), 2)
      : null;

  // Mathematical Expectancy = (WinProb * AvgWin) + (LossProb * AvgLoss) === totalPnlUsd / totalTrades
  const expectancyUsd =
    totalTrades > 0 ? roundTo(totalPnlUsd / totalTrades, 2) : 0;

  const bestTrade =
    totalTrades > 0
      ? [...enrichedEntries].sort((a, b) => b.pnlUsd - a.pnlUsd)[0]
      : null;
  const worstTrade =
    totalTrades > 0
      ? [...enrichedEntries].sort((a, b) => a.pnlUsd - b.pnlUsd)[0]
      : null;

  const chronological = [...enrichedEntries].sort((a, b) => {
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
      strategy: null,
      tradeDate: null,
      tradePnlUsd: 0,
      tradePnlPercent: 0,
      cumulativePnlUsd: 0,
      drawdownFromPeakUsd: 0,
    },
  ];

  let runningCumulative = 0;
  let peakCumulative = 0;
  let maxDrawdownUsd = 0;
  let maxDrawdownPercent: number | null = null;

  chronological.forEach((item, index) => {
    runningCumulative = roundTo(runningCumulative + item.pnlUsd, 2);
    if (runningCumulative > peakCumulative) {
      peakCumulative = runningCumulative;
    }
    const drawdown = roundTo(Math.max(0, peakCumulative - runningCumulative), 2);
    if (drawdown > maxDrawdownUsd) {
      maxDrawdownUsd = drawdown;
      if (peakCumulative > 0) {
        maxDrawdownPercent = roundTo((drawdown / peakCumulative) * 100, 2);
      }
    }

    equitySeries.push({
      stepKey: item.entry.id,
      label: `#${index + 1}`,
      symbol: item.entry.symbol,
      side: item.entry.side,
      strategy: item.strategy,
      tradeDate: item.entry.tradeDate,
      tradePnlUsd: item.pnlUsd,
      tradePnlPercent: item.pnlPercent,
      cumulativePnlUsd: runningCumulative,
      drawdownFromPeakUsd: drawdown,
    });
  });

  // Monthly performance grouping
  const monthBuckets = new Map<string, ComputedTradeOutcome[]>();
  for (const item of chronological) {
    const month = item.entry.tradeDate.slice(0, 7) || 'Unknown';
    const arr = monthBuckets.get(month) ?? [];
    arr.push(item);
    monthBuckets.set(month, arr);
  }
  const monthlyPerformance: MonthlyPerformanceRow[] = Array.from(
    monthBuckets.entries()
  )
    .map(([month, items]) => {
      const wins = items.filter((i) => i.pnlUsd >= 0).length;
      const losses = items.length - wins;
      const net = roundTo(items.reduce((s, i) => s + i.pnlUsd, 0), 2);
      const avgRet = roundTo(
        items.reduce((s, i) => s + i.pnlPercent, 0) / items.length,
        2
      );
      return {
        month,
        tradeCount: items.length,
        winCount: wins,
        lossCount: losses,
        winRatePercent: roundTo((wins / items.length) * 100, 1),
        netPnlUsd: net,
        avgReturnPercent: avgRet,
      };
    })
    .sort((a, b) => b.month.localeCompare(a.month));

  // Strategy comparison grouping
  const strategyBuckets = new Map<string, ComputedTradeOutcome[]>();
  for (const item of chronological) {
    const arr = strategyBuckets.get(item.strategy) ?? [];
    arr.push(item);
    strategyBuckets.set(item.strategy, arr);
  }
  const strategyComparison: StrategyPerformanceRow[] = Array.from(
    strategyBuckets.entries()
  )
    .map(([strategy, items]) => {
      const wins = items.filter((i) => i.pnlUsd >= 0).length;
      const losses = items.length - wins;
      const grossWin = items
        .filter((i) => i.pnlUsd > 0)
        .reduce((s, i) => s + i.pnlUsd, 0);
      const grossLoss = Math.abs(
        items.filter((i) => i.pnlUsd < 0).reduce((s, i) => s + i.pnlUsd, 0)
      );
      const net = roundTo(items.reduce((s, i) => s + i.pnlUsd, 0), 2);
      const avgRet = roundTo(
        items.reduce((s, i) => s + i.pnlPercent, 0) / items.length,
        2
      );

      return {
        strategy,
        tradeCount: items.length,
        winCount: wins,
        lossCount: losses,
        winRatePercent: roundTo((wins / items.length) * 100, 1),
        netPnlUsd: net,
        profitFactor: grossLoss > 0 ? roundTo(grossWin / grossLoss, 2) : null,
        expectancyUsd: roundTo(net / items.length, 2),
        avgReturnPercent: avgRet,
      };
    })
    .sort((a, b) => b.netPnlUsd - a.netPnlUsd);

  return {
    totalTrades,
    winCount,
    lossCount,
    winRatePercent,
    totalPnlUsd,
    totalFeesUsd,
    grossProfitUsd,
    grossLossUsd,
    profitFactor,
    avgPnlUsd,
    avgPnlPercent,
    avgWinUsd,
    avgLossUsd,
    payoffRatio,
    expectancyUsd,
    maxDrawdownUsd,
    maxDrawdownPercent,
    bestTrade,
    worstTrade,
    enrichedEntries,
    equitySeries,
    monthlyPerformance,
    strategyComparison,
  };
}
