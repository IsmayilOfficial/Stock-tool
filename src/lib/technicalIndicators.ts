import {
  BollingerBandsResult,
  DailyOhlcvBar,
  MacdResult,
  MarketStock,
  SectorPerformanceSummary,
  STOCK_SECTORS,
  StockSector,
  SupportResistanceLevels,
  TechnicalIndicators,
} from './marketTypes';

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function isValidPositive(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val > 0;
}

/**
 * Simple Moving Average over the last `period` closes.
 */
export function calculateSma(closes: number[], period: number): number | null {
  if (period <= 0 || closes.length < period) return null;
  const slice = closes.slice(-period);
  if (slice.some((v) => !Number.isFinite(v))) return null;
  const sum = slice.reduce((acc, v) => acc + v, 0);
  return roundTo(sum / period, 2);
}

/**
 * Full EMA series seeded with the initial `period`-bar SMA.
 */
export function calculateEmaSeries(closes: number[], period: number): number[] {
  if (period <= 0 || closes.length < period) return [];
  if (closes.some((v) => !Number.isFinite(v))) return [];

  const k = 2 / (period + 1);
  const initialSma =
    closes.slice(0, period).reduce((acc, v) => acc + v, 0) / period;
  const series: number[] = [initialSma];

  let prev = initialSma;
  for (let i = period; i < closes.length; i++) {
    const next = closes[i] * k + prev * (1 - k);
    series.push(next);
    prev = next;
  }

  return series;
}

export function calculateEma(closes: number[], period: number): number | null {
  const series = calculateEmaSeries(closes, period);
  if (series.length === 0) return null;
  return roundTo(series[series.length - 1], 2);
}

/**
 * Wilder's Relative Strength Index (RSI) over `period` bars.
 * Requires at least `period + 1` closes.
 */
export function calculateRsi(
  closes: number[],
  period = 14
): number | null {
  if (period <= 0 || closes.length < period + 1) return null;
  if (closes.some((v) => !Number.isFinite(v))) return null;

  let avgGain = 0;
  let avgLoss = 0;

  for (let i = 1; i <= period; i++) {
    const delta = closes[i] - closes[i - 1];
    if (delta >= 0) {
      avgGain += delta;
    } else {
      avgLoss += Math.abs(delta);
    }
  }

  avgGain /= period;
  avgLoss /= period;

  for (let i = period + 1; i < closes.length; i++) {
    const delta = closes[i] - closes[i - 1];
    const gain = delta > 0 ? delta : 0;
    const loss = delta < 0 ? Math.abs(delta) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }

  if (avgLoss === 0 && avgGain === 0) return 50;
  if (avgLoss === 0) return 100;

  const rs = avgGain / avgLoss;
  const rsi = 100 - 100 / (1 + rs);
  return roundTo(Math.max(0, Math.min(100, rsi)), 2);
}

/**
 * Moving Average Convergence Divergence (12, 26, 9).
 * Requires at least 34 closes (26 for slow EMA + 9 - 1 for signal EMA).
 */
export function calculateMacd(
  closes: number[],
  fastPeriod = 12,
  slowPeriod = 26,
  signalPeriod = 9
): MacdResult | null {
  if (
    fastPeriod <= 0 ||
    slowPeriod <= fastPeriod ||
    signalPeriod <= 0 ||
    closes.length < slowPeriod + signalPeriod - 1
  ) {
    return null;
  }

  const fastSeries = calculateEmaSeries(closes, fastPeriod);
  const slowSeries = calculateEmaSeries(closes, slowPeriod);
  if (fastSeries.length === 0 || slowSeries.length === 0) return null;

  // fastSeries index `i + (slowPeriod - fastPeriod)` aligns with slowSeries[i]
  const offset = slowPeriod - fastPeriod;
  const macdSeries: number[] = [];
  for (let i = 0; i < slowSeries.length; i++) {
    const fastVal = fastSeries[i + offset];
    const slowVal = slowSeries[i];
    if (fastVal === undefined || slowVal === undefined) return null;
    macdSeries.push(fastVal - slowVal);
  }

  if (macdSeries.length < signalPeriod) return null;
  const signalSeries = calculateEmaSeries(macdSeries, signalPeriod);
  if (signalSeries.length === 0) return null;

  const macdLine = macdSeries[macdSeries.length - 1];
  const signalLine = signalSeries[signalSeries.length - 1];
  const histogram = macdLine - signalLine;

  return {
    macdLine: roundTo(macdLine, 3),
    signalLine: roundTo(signalLine, 3),
    histogram: roundTo(histogram, 3),
  };
}

/**
 * Bollinger Bands (population std dev over trailing `period` closes).
 */
export function calculateBollingerBands(
  closes: number[],
  period = 20,
  numStdDev = 2
): BollingerBandsResult | null {
  if (period <= 1 || closes.length < period) return null;
  const slice = closes.slice(-period);
  if (slice.some((v) => !Number.isFinite(v))) return null;

  const mean = slice.reduce((acc, v) => acc + v, 0) / period;
  const variance =
    slice.reduce((acc, v) => acc + (v - mean) ** 2, 0) / period;
  const stdDev = Math.sqrt(variance);

  const upper = mean + numStdDev * stdDev;
  const lower = mean - numStdDev * stdDev;
  const lastClose = slice[slice.length - 1];
  const bandWidth = upper - lower;
  const bandwidthPercent = mean > 0 ? (bandWidth / mean) * 100 : 0;
  const percentB = bandWidth > 0 ? (lastClose - lower) / bandWidth : 0.5;

  return {
    upper: roundTo(upper, 2),
    middle: roundTo(mean, 2),
    lower: roundTo(lower, 2),
    bandwidthPercent: roundTo(bandwidthPercent, 2),
    percentB: roundTo(percentB, 3),
  };
}

/**
 * Average True Range (Wilder smoothing) using verified High/Low/Close bars.
 * Falls back to skipping bars without valid high/low; requires `period + 1` valid bars.
 */
export function calculateAtr(
  bars: DailyOhlcvBar[],
  period = 14
): number | null {
  const validBars = bars.filter(
    (b) =>
      isValidPositive(b.high) &&
      isValidPositive(b.low) &&
      isValidPositive(b.close)
  );
  if (period <= 0 || validBars.length < period + 1) return null;

  const trueRanges: number[] = [];
  for (let i = 1; i < validBars.length; i++) {
    const curr = validBars[i];
    const prevClose = validBars[i - 1].close;
    const high = curr.high as number;
    const low = curr.low as number;
    const tr = Math.max(
      high - low,
      Math.abs(high - prevClose),
      Math.abs(low - prevClose)
    );
    trueRanges.push(tr);
  }

  if (trueRanges.length < period) return null;
  let atr =
    trueRanges.slice(0, period).reduce((acc, v) => acc + v, 0) / period;
  for (let i = period; i < trueRanges.length; i++) {
    atr = (atr * (period - 1) + trueRanges[i]) / period;
  }

  return roundTo(atr, 2);
}

/**
 * 20-day trailing average daily volume (excluding today's incomplete session if overlapping, or trailing valid bars).
 */
export function calculateAverageVolume(
  bars: DailyOhlcvBar[],
  period = 20
): number | null {
  const volumes = bars
    .map((b) => b.volume)
    .filter((v): v is number => isValidPositive(v));
  if (volumes.length < Math.min(period, 10)) return null;
  const window = volumes.slice(-period);
  const avg = window.reduce((acc, v) => acc + v, 0) / window.length;
  return Math.round(avg);
}

/**
 * Annualized Historical Volatility (%) using log returns over trailing `window` sessions.
 * Uses sample standard deviation (N - 1) * sqrt(252) * 100.
 */
export function calculateHistoricalVolatility(
  closes: number[],
  window = 30
): number | null {
  if (window < 5 || closes.length < window + 1) return null;
  const slice = closes.slice(-(window + 1));
  if (slice.some((v) => !isValidPositive(v))) return null;

  const logReturns: number[] = [];
  for (let i = 1; i < slice.length; i++) {
    logReturns.push(Math.log(slice[i] / slice[i - 1]));
  }
  const n = logReturns.length;
  if (n < 2) return null;

  const mean = logReturns.reduce((acc, r) => acc + r, 0) / n;
  const sampleVariance =
    logReturns.reduce((acc, r) => acc + (r - mean) ** 2, 0) / (n - 1);
  const dailyStdDev = Math.sqrt(sampleVariance);
  const annualizedPct = dailyStdDev * Math.sqrt(252) * 100;

  return roundTo(annualizedPct, 2);
}

/**
 * Pivot-based and swing-range Support / Resistance over the trailing `lookbackDays` sessions.
 */
export function calculateSupportResistance(
  bars: DailyOhlcvBar[],
  lookbackDays = 20
): SupportResistanceLevels | null {
  if (bars.length < 5) return null;
  const recent = bars.slice(-lookbackDays);

  const highs = recent.map((b) => (isValidPositive(b.high) ? b.high : b.close));
  const lows = recent.map((b) => (isValidPositive(b.low) ? b.low : b.close));
  const swingHigh = Math.max(...highs);
  const swingLow = Math.min(...lows);
  const latest = recent[recent.length - 1];
  const latestHigh = isValidPositive(latest.high) ? latest.high : latest.close;
  const latestLow = isValidPositive(latest.low) ? latest.low : latest.close;

  // Classic Floor Pivot derived from trailing range composite for structural S/R zones
  const pivot = (swingHigh + swingLow + latest.close) / 3;
  const range = Math.max(swingHigh - swingLow, latestHigh - latestLow, 0.01);

  const support1 = Math.max(0.01, 2 * pivot - swingHigh);
  const support2 = Math.max(0.01, pivot - range);
  const resistance1 = 2 * pivot - swingLow;
  const resistance2 = pivot + range;

  return {
    pivot: roundTo(pivot, 2),
    support1: roundTo(Math.min(support1, swingLow + range * 0.25), 2),
    support2: roundTo(Math.min(support2, swingLow), 2),
    resistance1: roundTo(Math.max(resistance1, swingHigh - range * 0.25), 2),
    resistance2: roundTo(Math.max(resistance2, swingHigh), 2),
    swingLow: roundTo(swingLow, 2),
    swingHigh: roundTo(swingHigh, 2),
    lookbackDays: recent.length,
  };
}

export function calculatePercentChangeOverSessions(
  closes: number[],
  sessionsBack: number
): number | null {
  if (sessionsBack <= 0 || closes.length <= sessionsBack) return null;
  const base = closes[closes.length - 1 - sessionsBack];
  const latest = closes[closes.length - 1];
  if (!isValidPositive(base) || !isValidPositive(latest)) return null;
  return roundTo(((latest - base) / base) * 100, 2);
}

/**
 * Full technical analytics bundle calculated strictly from validated historical daily OHLCV bars.
 * Never fabricates values when bars are insufficient; records missing items explicitly.
 */
export function computeStockAnalytics(
  bars: DailyOhlcvBar[],
  livePrice?: number | null,
  liveDailyVolume?: number | null
): TechnicalIndicators {
  const validBars = bars.filter((b) => isValidPositive(b.close));
  const closes = validBars.map((b) => b.close);

  const sma20 = calculateSma(closes, 20);
  const sma50 = calculateSma(closes, 50);
  const sma200 = calculateSma(closes, 200);

  const ema9 = calculateEma(closes, 9);
  const ema21 = calculateEma(closes, 21);
  const ema50 = calculateEma(closes, 50);

  const rsi14 = calculateRsi(closes, 14);
  const macd = calculateMacd(closes, 12, 26, 9);
  const bollinger20 = calculateBollingerBands(closes, 20, 2);
  const atr14 = calculateAtr(validBars, 14);

  const referencePrice = isValidPositive(livePrice)
    ? livePrice
    : closes[closes.length - 1] ?? null;
  const atrPercent =
    atr14 !== null && isValidPositive(referencePrice)
      ? roundTo((atr14 / referencePrice) * 100, 2)
      : null;

  const avgVolume20d = calculateAverageVolume(validBars, 20);
  const effectiveVolume = isValidPositive(liveDailyVolume)
    ? liveDailyVolume
    : validBars[validBars.length - 1]?.volume ?? null;
  const relativeVolume =
    isValidPositive(effectiveVolume) && isValidPositive(avgVolume20d)
      ? roundTo(effectiveVolume / avgVolume20d, 2)
      : null;

  // Approximate 7 calendar days (~5 trading sessions) & 30 calendar days (~21 trading sessions)
  const change7dPercent = calculatePercentChangeOverSessions(closes, 5);
  const change30dPercent = calculatePercentChangeOverSessions(closes, 21);
  const roc14Percent = calculatePercentChangeOverSessions(closes, 14);

  const annualizedVolatilityPercent = calculateHistoricalVolatility(closes, 30);
  const supportResistance = calculateSupportResistance(validBars, 20);

  const missingIndicators: string[] = [];
  if (sma20 === null) missingIndicators.push('SMA 20 (needs >= 20 daily closes)');
  if (sma50 === null) missingIndicators.push('SMA 50 (needs >= 50 daily closes)');
  if (sma200 === null) missingIndicators.push('SMA 200 (needs >= 200 daily closes)');
  if (ema9 === null) missingIndicators.push('EMA 9');
  if (ema21 === null) missingIndicators.push('EMA 21');
  if (ema50 === null) missingIndicators.push('EMA 50');
  if (rsi14 === null) missingIndicators.push('RSI 14');
  if (macd === null) missingIndicators.push('MACD (12, 26, 9)');
  if (bollinger20 === null) missingIndicators.push('Bollinger Bands (20, 2)');
  if (atr14 === null) missingIndicators.push('ATR 14 (needs >= 15 OHLC bars)');
  if (relativeVolume === null) missingIndicators.push('Relative Volume (needs 20d avg volume)');
  if (annualizedVolatilityPercent === null) {
    missingIndicators.push('30D Historical Volatility');
  }
  if (supportResistance === null) missingIndicators.push('Support & Resistance');

  return {
    sma20,
    sma50,
    sma200,
    ema9,
    ema21,
    ema50,
    rsi14,
    macd,
    bollinger20,
    atr14,
    atrPercent,
    avgVolume20d,
    relativeVolume,
    change7dPercent,
    change30dPercent,
    roc14Percent,
    annualizedVolatilityPercent,
    supportResistance,
    dataPoints: closes.length,
    calculationPeriods: {
      sma: [20, 50, 200],
      ema: [9, 21, 50],
      rsi: 14,
      macd: [12, 26, 9],
      bollinger: [20, 2],
      atr: 14,
      rvolWindow: 20,
      volatilityWindow: 30,
      supportResistanceWindow: 20,
    },
    missingIndicators,
  };
}

function getMedian(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const raw =
    sorted.length % 2 === 0
      ? (sorted[mid - 1] + sorted[mid]) / 2
      : sorted[mid];
  return roundTo(raw, 2);
}

/**
 * Aggregates verified sector breadth, 1D/7D/30D returns, RVOL, and volatility across tracked equities.
 */
export function calculateSectorPerformance(
  stocks: MarketStock[],
  resolveSector: (stock: MarketStock) => StockSector
): SectorPerformanceSummary[] {
  return STOCK_SECTORS.map((sector) => {
    const members = stocks.filter((s) => resolveSector(s) === sector);
    if (members.length === 0) {
      return {
        sector,
        stockCount: 0,
        advancingCount: 0,
        avg1dPercent: 0,
        avg7dPercent: null,
        avg30dPercent: null,
        medianRvol: null,
        avgVolatilityPercent: null,
      };
    }

    const dailyMoves = members.map((s) =>
      s.previousClose > 0 ? ((s.price - s.previousClose) / s.previousClose) * 100 : 0
    );
    const advancingCount = dailyMoves.filter((m) => m >= 0).length;
    const avg1dPercent = roundTo(
      dailyMoves.reduce((sum, m) => sum + m, 0) / members.length,
      2
    );

    const moves7d = members
      .map((s) => s.change7dPercent ?? s.analytics?.change7dPercent ?? null)
      .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    const avg7dPercent =
      moves7d.length > 0
        ? roundTo(moves7d.reduce((sum, v) => sum + v, 0) / moves7d.length, 2)
        : null;

    const moves30d = members
      .map((s) => s.analytics?.change30dPercent ?? null)
      .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    const avg30dPercent =
      moves30d.length > 0
        ? roundTo(moves30d.reduce((sum, v) => sum + v, 0) / moves30d.length, 2)
        : null;

    const rvols = members
      .map((s) => s.analytics?.relativeVolume ?? null)
      .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    const medianRvol = getMedian(rvols);

    const vols = members
      .map((s) => s.analytics?.annualizedVolatilityPercent ?? null)
      .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    const avgVolatilityPercent =
      vols.length > 0
        ? roundTo(vols.reduce((sum, v) => sum + v, 0) / vols.length, 2)
        : null;

    return {
      sector,
      stockCount: members.length,
      advancingCount,
      avg1dPercent,
      avg7dPercent,
      avg30dPercent,
      medianRvol,
      avgVolatilityPercent,
    };
  });
}
