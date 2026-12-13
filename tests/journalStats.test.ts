import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeJournalAnalytics,
  computeSingleTradePnl,
  TradeJournalEntry,
} from '../src/lib/journalStats';

test('computeSingleTradePnl handles LONG and SHORT positions accurately net of fees', () => {
  const longTrade = computeSingleTradePnl({
    side: 'LONG',
    entryPrice: 100,
    exitPrice: 112,
    quantity: 10,
    feesUsd: 4,
  });
  assert.equal(longTrade.grossPnlUsd, 120);
  assert.equal(longTrade.pnlUsd, 116);
  assert.equal(longTrade.pnlPercent, 11.6);

  const shortTrade = computeSingleTradePnl({
    side: 'SHORT',
    entryPrice: 200,
    exitPrice: 185,
    quantity: 10,
    feesUsd: 10,
  });
  assert.equal(shortTrade.grossPnlUsd, 150);
  assert.equal(shortTrade.pnlUsd, 140);
  assert.equal(shortTrade.pnlPercent, 7);
});

test('computeJournalAnalytics verifies win rate, profit factor, expectancy, drawdown, monthly, and strategy stats', () => {
  const entries: TradeJournalEntry[] = [
    {
      id: 'j1',
      symbol: 'NVDA',
      assetType: 'STOCKS',
      side: 'LONG',
      strategy: 'Breakout',
      entryPrice: 100,
      exitPrice: 130,
      quantity: 10,
      feesUsd: 0,
      tradeDate: '2026-01-05',
      entryNote: 'Volume breakout',
      exitNote: 'Scaled out at R2',
      createdAt: '2026-01-05T15:00:00Z',
    }, // +300
    {
      id: 'j2',
      symbol: 'TSLA',
      assetType: 'STOCKS',
      side: 'SHORT',
      strategy: 'Mean Reversion',
      entryPrice: 250,
      exitPrice: 262,
      quantity: 10,
      feesUsd: 5,
      tradeDate: '2026-01-12',
      entryNote: 'Fade overbought extension',
      exitNote: 'Stopped out',
      createdAt: '2026-01-12T15:00:00Z',
    }, // -125
    {
      id: 'j3',
      symbol: 'AAPL',
      assetType: 'STOCKS',
      side: 'LONG',
      strategy: 'Breakout',
      entryPrice: 200,
      exitPrice: 195,
      quantity: 5,
      feesUsd: 0,
      tradeDate: '2026-02-04',
      entryNote: 'Opening drive',
      exitNote: 'Invalidated under S1',
      createdAt: '2026-02-04T15:00:00Z',
    }, // -25 => Peak was 300, trough is 300 - 125 - 25 = 150 => Max DD = $150 (50%)
    {
      id: 'j4',
      symbol: 'MSFT',
      assetType: 'STOCKS',
      side: 'LONG',
      strategy: 'Momentum',
      entryPrice: 400,
      exitPrice: 415,
      quantity: 10,
      feesUsd: 0,
      tradeDate: '2026-02-19',
      entryNote: 'Trend pullback',
      exitNote: 'Target hit',
      createdAt: '2026-02-19T15:00:00Z',
    }, // +150
  ];

  const stats = computeJournalAnalytics(entries);

  assert.equal(stats.totalTrades, 4);
  assert.equal(stats.winCount, 2);
  assert.equal(stats.lossCount, 2);
  assert.equal(stats.winRatePercent, 50);
  // Gross win = 450, gross loss = 150 => Profit factor = 3.0
  assert.equal(stats.grossProfitUsd, 450);
  assert.equal(stats.grossLossUsd, 150);
  assert.equal(stats.profitFactor, 3);
  assert.equal(stats.totalPnlUsd, 300);
  assert.equal(stats.expectancyUsd, 75);
  assert.equal(stats.avgWinUsd, 225);
  assert.equal(stats.avgLossUsd, -75);
  assert.equal(stats.payoffRatio, 3);
  assert.equal(stats.maxDrawdownUsd, 150);
  assert.equal(stats.maxDrawdownPercent, 50);

  // Strategy breakdown check
  const breakout = stats.strategyComparison.find((s) => s.strategy === 'Breakout');
  assert.ok(breakout);
  assert.equal(breakout.tradeCount, 2);
  assert.equal(breakout.netPnlUsd, 275);
  assert.equal(breakout.profitFactor, 12); // 300 / 25

  // Monthly breakdown check (sorted newest first)
  assert.equal(stats.monthlyPerformance.length, 2);
  assert.equal(stats.monthlyPerformance[0].month, '2026-02');
  assert.equal(stats.monthlyPerformance[0].netPnlUsd, 125); // -25 + 150
  assert.equal(stats.monthlyPerformance[1].month, '2026-01');
  assert.equal(stats.monthlyPerformance[1].netPnlUsd, 175); // +300 - 125
});

test('computeJournalAnalytics handles empty and zero-loss journals safely without NaN/Infinity', () => {
  const empty = computeJournalAnalytics([]);
  assert.equal(empty.totalTrades, 0);
  assert.equal(empty.profitFactor, null);
  assert.equal(empty.equitySeries.length, 1);

  const allWins = computeJournalAnalytics([
    {
      id: 'w1',
      symbol: 'AMD',
      assetType: 'STOCKS',
      side: 'LONG',
      entryPrice: 100,
      exitPrice: 110,
      quantity: 10,
      feesUsd: 0,
      tradeDate: '2026-03-01',
      entryNote: '',
      exitNote: '',
      createdAt: '2026-03-01T10:00:00Z',
    },
  ]);
  assert.equal(allWins.profitFactor, null);
  assert.equal(allWins.maxDrawdownUsd, 0);
  assert.equal(allWins.winRatePercent, 100);
});
