import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAtr,
  calculateBollingerBands,
  calculateEma,
  calculateHistoricalVolatility,
  calculateMacd,
  calculateRsi,
  calculateSectorPerformance,
  calculateSma,
  calculateSupportResistance,
  computeStockAnalytics,
} from '../src/lib/technicalIndicators';
import { DailyOhlcvBar, MarketStock } from '../src/lib/marketTypes';

function buildLinearBars(count: number, startPrice = 100, step = 1): DailyOhlcvBar[] {
  const bars: DailyOhlcvBar[] = [];
  for (let i = 0; i < count; i++) {
    const close = Number((startPrice + i * step).toFixed(2));
    bars.push({
      date: `2026-01-${String((i % 28) + 1).padStart(2, '0')}`,
      open: close - 0.5,
      high: close + 2,
      low: close - 2,
      close,
      volume: 1_000_000 + i * 10_000,
    });
  }
  return bars;
}

test('SMA and EMA return null on insufficient bars and match exact averages on sufficient bars', () => {
  assert.equal(calculateSma([10, 20, 30], 5), null);
  assert.equal(calculateSma([10, 20, 30, 40, 50], 5), 30);

  // Constant series => EMA equals constant value
  const constant = Array.from({ length: 30 }, () => 55.25);
  assert.equal(calculateEma(constant, 9), 55.25);
  assert.equal(calculateEma(constant, 21), 55.25);
  assert.equal(calculateEma([10, 20], 9), null);
});

test('RSI handles monotonic uptrend (100), flat (50), downtrend (0), and alternating mixed returns', () => {
  const rising = Array.from({ length: 20 }, (_, i) => 100 + i);
  assert.equal(calculateRsi(rising, 14), 100);

  const falling = Array.from({ length: 20 }, (_, i) => 200 - i);
  assert.equal(calculateRsi(falling, 14), 0);

  const flat = Array.from({ length: 20 }, () => 100);
  assert.equal(calculateRsi(flat, 14), 50);

  const mixed = [100, 102, 101, 104, 103, 105, 102, 106, 107, 105, 108, 110, 109, 111, 112, 110];
  const rsi = calculateRsi(mixed, 14);
  assert.ok(rsi !== null && rsi > 50 && rsi < 90, `Expected bullish mid-range RSI, got ${rsi}`);
});

test('MACD requires >= 34 sessions and emits positive line & histogram on steady uptrend', () => {
  assert.equal(calculateMacd(Array.from({ length: 30 }, (_, i) => 100 + i)), null);

  const uptrend = Array.from({ length: 60 }, (_, i) => 100 + i * 0.8 + (i > 45 ? (i - 45) * 0.4 : 0));
  const macd = calculateMacd(uptrend);
  assert.ok(macd !== null);
  assert.ok(macd.macdLine > 0);
  assert.ok(macd.histogram > 0);
});

test('Bollinger Bands upper > middle > lower and %B is bounded near 1.0 on breakouts', () => {
  const closes = Array.from({ length: 20 }, (_, i) => 100 + i);
  const bb = calculateBollingerBands(closes, 20, 2);
  assert.ok(bb !== null);
  assert.ok(bb.upper > bb.middle && bb.middle > bb.lower);
  assert.equal(bb.middle, 109.5);
  assert.ok(bb.percentB > 0.8);
});

test('ATR(14) equals constant bar true range when high-low is uniform without gaps', () => {
  const bars: DailyOhlcvBar[] = Array.from({ length: 20 }, (_, i) => ({
    date: `2026-02-${String(i + 1).padStart(2, '0')}`,
    open: 100,
    high: 103,
    low: 99,
    close: 101,
    volume: 1_000_000,
  }));
  const atr = calculateAtr(bars, 14);
  assert.equal(atr, 4);
});

test('Historical Volatility returns 0 for constant closes and positive annualized % for oscillating closes', () => {
  assert.equal(calculateHistoricalVolatility(Array.from({ length: 35 }, () => 120), 30), 0);

  const oscillating = Array.from({ length: 35 }, (_, i) => (i % 2 === 0 ? 100 : 102));
  const hv = calculateHistoricalVolatility(oscillating, 30);
  assert.ok(hv !== null && hv > 10 && hv < 40, `Unexpected volatility ${hv}`);
});

test('Support/Resistance orders S2 <= S1 < R1 <= R2 inside 20D lookback', () => {
  const bars = buildLinearBars(25, 100, 1.2);
  const sr = calculateSupportResistance(bars, 20);
  assert.ok(sr !== null);
  assert.ok(sr.support2 <= sr.support1);
  assert.ok(sr.support1 < sr.resistance1);
  assert.ok(sr.resistance1 <= sr.resistance2);
  assert.equal(sr.lookbackDays, 20);
});

test('computeStockAnalytics explicitly reports missing long-window indicators when only 30 bars exist', () => {
  const bars30 = buildLinearBars(30, 50, 0.5);
  const analytics = computeStockAnalytics(bars30, 66, 2_500_000);
  assert.ok(analytics.sma20 !== null);
  assert.equal(analytics.sma50, null);
  assert.equal(analytics.sma200, null);
  assert.ok(analytics.missingIndicators.some((m) => m.includes('SMA 50')));
  assert.ok(analytics.missingIndicators.some((m) => m.includes('SMA 200')));
  assert.ok(analytics.relativeVolume !== null && analytics.relativeVolume > 1);
});

test('calculateSectorPerformance aggregates breadth, 1D return, and RVOL cleanly', () => {
  const mockStocks: MarketStock[] = [
    {
      symbol: 'AAPL',
      name: 'Apple',
      sector: 'Tech',
      price: 204,
      previousClose: 200,
      history: [200, 204],
      change7dPercent: 4,
      analytics: { ...computeStockAnalytics(buildLinearBars(40), 204, 2_000_000), relativeVolume: 1.4, annualizedVolatilityPercent: 22 },
    },
    {
      symbol: 'MSFT',
      name: 'Microsoft',
      sector: 'Tech',
      price: 396,
      previousClose: 400,
      history: [400, 396],
      change7dPercent: 2,
      analytics: { ...computeStockAnalytics(buildLinearBars(40), 396, 1_500_000), relativeVolume: 1.0, annualizedVolatilityPercent: 18 },
    },
  ];
  const sectors = calculateSectorPerformance(mockStocks, (s) => s.sector ?? 'Tech');
  const tech = sectors.find((s) => s.sector === 'Tech');
  assert.ok(tech);
  assert.equal(tech.stockCount, 2);
  assert.equal(tech.advancingCount, 1);
  assert.equal(tech.avg1dPercent, 0.5); // (+2% + -1%) / 2
  assert.equal(tech.avg7dPercent, 3);
  assert.equal(tech.medianRvol, 1.2);
  assert.equal(tech.avgVolatilityPercent, 20);
});
