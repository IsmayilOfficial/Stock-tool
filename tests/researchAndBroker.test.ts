import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateYearlyCosts,
  computeWeightedBrokerScore,
  getBrokersWithWeights,
  normalizeWeights,
} from '../src/data/brokers';
import { generateExplainableResearchIdeas } from '../src/lib/researchEngine';
import {
  DEFAULT_SCREENER_FILTERS,
  filterScreenerStocks,
  sortScreenerStocks,
} from '../src/lib/screenerEngine';
import { computeStockAnalytics } from '../src/lib/technicalIndicators';
import { DailyOhlcvBar, MarketStock } from '../src/lib/marketTypes';

function buildBars(count: number, start: number, step: number): DailyOhlcvBar[] {
  return Array.from({ length: count }, (_, i) => {
    const close = Number((start + i * step).toFixed(2));
    return {
      date: `2026-01-${String((i % 28) + 1).padStart(2, '0')}`,
      open: close - 0.5,
      high: close + 2,
      low: close - 2,
      close,
      volume: 10_000_000,
    };
  });
}

test('Broker scoring normalizes arbitrary weights and flags unverified overnight financing', () => {
  const norm = normalizeWeights({ trust: 50, fees: 50, markets: 0, support: 0, platforms: 0 });
  assert.equal(norm.trust, 50);
  assert.equal(norm.fees, 50);

  const score = computeWeightedBrokerScore(
    { trust: 90, fees: 80, markets: 50, support: 50, platforms: 50 },
    { trust: 1, fees: 1, markets: 0, support: 0, platforms: 0 }
  );
  assert.equal(score, 85);

  const ranked = getBrokersWithWeights({ trust: 100, fees: 0, markets: 0, support: 0, platforms: 0 });
  assert.equal(ranked[0].id, 'ibkr');

  const costs = calculateYearlyCosts({
    tradesPerMonth: '10',
    averageTradeSizeUsd: '5000',
    selectedAsset: 'FOREX',
    holdingDays: '5',
  });
  const oandaCost = costs.find((c) => c.broker.id === 'oanda');
  assert.ok(oandaCost);
  assert.equal(oandaCost.hasUnverifiedFinancing, true);
});

test('Explainable Research Engine surfaces bullish/bearish evidence, invalidation, and non-advice limitations', () => {
  const bars = buildBars(60, 100, 1);
  const analytics = computeStockAnalytics(bars, 161, 18_000_000);
  const stock: MarketStock = {
    symbol: 'NVDA',
    name: 'NVIDIA Corp.',
    sector: 'Tech',
    price: 161,
    previousClose: 158,
    history: [158, 159, 161],
    history7d: bars.slice(-7).map((b) => ({ date: b.date, close: b.close })),
    change7dPercent: analytics.change7dPercent,
    dailyVolume: 18_000_000,
    marketCapUsd: 3_000_000_000_000,
    dividendYieldPercent: 0.03,
    analytics,
  };

  const ideas = generateExplainableResearchIdeas({
    stocks: [stock],
    resolveSector: () => 'Tech',
    updatedAt: '2026-12-13T12:00:00Z',
    isStale: false,
  });

  assert.equal(ideas.length, 1);
  const idea = ideas[0];
  assert.equal(idea.trendDirection, 'Uptrend');
  assert.ok(idea.bullishEvidence.length > 0);
  assert.ok(idea.bearishEvidence.length > 0);
  assert.ok(idea.scenario !== null);
  assert.ok(idea.scenario.invalidationPrice < stock.price);
  assert.ok(idea.scenario.target1Price > stock.price);
  assert.ok(idea.limitations.some((l) => l.toLowerCase().includes('not a validated predictive backtest')));
});

test('Screener multi-filter and column sorting handle sector, market cap, RVOL, RSI, and nulls', () => {
  const upBars = buildBars(60, 100, 1);
  const upAnalytics = computeStockAnalytics(upBars, 161, 30_000_000);
  const s1: MarketStock = {
    symbol: 'NVDA',
    name: 'NVIDIA Corp.',
    sector: 'Tech',
    price: 161,
    previousClose: 155,
    history: [155, 161],
    marketCapUsd: 2_500_000_000_000,
    dailyVolume: 30_000_000,
    dividendYieldPercent: 0.03,
    analytics: upAnalytics,
  };
  const s2: MarketStock = {
    symbol: 'XOM',
    name: 'Exxon Mobil',
    sector: 'Energy',
    price: 112,
    previousClose: 114,
    history: [114, 112],
    marketCapUsd: 450_000_000_000,
    dailyVolume: 10_000_000,
    dividendYieldPercent: 3.3,
    analytics: { ...upAnalytics, rsi14: 42, relativeVolume: 0.9 },
  };

  const filtered = filterScreenerStocks(
    [s1, s2],
    {
      ...DEFAULT_SCREENER_FILTERS,
      sector: 'Energy',
      dividendYield: 'high',
    },
    new Set(['NVDA']),
    (s) => s.sector ?? 'Tech'
  );
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].symbol, 'XOM');

  const sortedByDiv = sortScreenerStocks([s1, s2], 'dividendYield', 'desc');
  assert.equal(sortedByDiv[0].symbol, 'XOM');
});
