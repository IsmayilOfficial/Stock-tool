import {
  MarketStock,
  SectorPerformanceSummary,
  StockSector,
  TechnicalIndicators,
} from './marketTypes';

export type TrendDirection = 'Uptrend' | 'Sideways / Range' | 'Downtrend';

export interface ResearchScenario {
  invalidationPrice: number;
  invalidationBasis: string;
  riskPerShare: number;
  riskPercent: number;
  target1Price: number;
  target1Basis: string;
  rewardToTarget1R: number | null;
  target2Price: number;
  target2Basis: string;
  rewardToTarget2R: number | null;
}

export interface ExplainableResearchIdea {
  symbol: string;
  name: string;
  sector: StockSector;
  sectorRank: number;
  price: number;
  dailyChangePercent: number;
  change7dPercent: number | null;
  change30dPercent: number | null;
  dailyVolume: number | null;
  relativeVolume: number | null;
  trendDirection: TrendDirection;
  setupBias: 'Bullish Momentum' | 'Mean Reversion Watch' | 'Neutral / Mixed';
  compositeStrengthScore: number;
  bullishEvidence: string[];
  bearishEvidence: string[];
  indicatorSummary: {
    rsi14: number | null;
    macdHistogram: number | null;
    sma20: number | null;
    sma50: number | null;
    sma200: number | null;
    ema9: number | null;
    ema21: number | null;
    atr14: number | null;
    annualizedVolatilityPercent: number | null;
  };
  scenario: ResearchScenario | null;
  historicalContext: {
    hasSufficientData: boolean;
    dataPoints: number;
    upSessions7d: number;
    totalSessions7d: number;
    change30dPercent: number | null;
    annualizedVolatilityPercent: number | null;
    note: string;
  };
  freshness: {
    updatedAt: string;
    isStale: boolean;
    quoteTimestamp: string | null;
  };
  limitations: string[];
}

function roundTo(val: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(val * f) / f;
}

function classifyTrend(
  price: number,
  analytics: TechnicalIndicators | undefined
): TrendDirection {
  if (!analytics || analytics.sma20 === null || analytics.sma50 === null) {
    const chg30 = analytics?.change30dPercent ?? null;
    if (chg30 !== null && chg30 >= 3) return 'Uptrend';
    if (chg30 !== null && chg30 <= -3) return 'Downtrend';
    return 'Sideways / Range';
  }

  const above20 = price > analytics.sma20;
  const above50 = price > analytics.sma50;
  const maStackedUp = analytics.sma20 > analytics.sma50;
  const maStackedDown = analytics.sma20 < analytics.sma50;

  if (above20 && above50 && maStackedUp) return 'Uptrend';
  if (!above20 && !above50 && maStackedDown) return 'Downtrend';
  return 'Sideways / Range';
}

function computeUpSessions7d(stock: MarketStock): {
  upSessions: number;
  totalSessions: number;
} {
  const pts = stock.history7d ?? [];
  if (pts.length < 2) return { upSessions: 0, totalSessions: 0 };
  let up = 0;
  for (let i = 1; i < pts.length; i++) {
    if (pts[i].close > pts[i - 1].close) up++;
  }
  return { upSessions: up, totalSessions: pts.length - 1 };
}

function buildScenario(
  price: number,
  analytics: TechnicalIndicators | undefined
): ResearchScenario | null {
  if (!analytics || price <= 0) return null;

  const atr = analytics.atr14;
  const sr = analytics.supportResistance;

  let invalidationPrice: number | null = null;
  let invalidationBasis = '';

  if (sr && sr.support1 < price * 0.992) {
    invalidationPrice = sr.support1;
    invalidationBasis = `Near 20D structural Support S1 ($${sr.support1.toFixed(2)})`;
  } else if (atr !== null && atr > 0) {
    invalidationPrice = Math.max(0.01, roundTo(price - 1.5 * atr, 2));
    invalidationBasis = `1.5× ATR(14) volatility buffer below spot ($${atr.toFixed(2)} ATR)`;
  } else if (sr) {
    invalidationPrice = Math.max(0.01, roundTo(sr.swingLow * 0.995, 2));
    invalidationBasis = `20D swing low ($${sr.swingLow.toFixed(2)})`;
  }

  if (invalidationPrice === null || invalidationPrice >= price) return null;

  const riskPerShare = roundTo(price - invalidationPrice, 2);
  if (riskPerShare <= 0) return null;
  const riskPercent = roundTo((riskPerShare / price) * 100, 2);

  const structuralR1 =
    sr && sr.resistance1 > price * 1.005
      ? sr.resistance1
      : roundTo(price + riskPerShare * 1.5, 2);
  const target1Basis =
    sr && sr.resistance1 > price * 1.005
      ? `20D Resistance R1 ($${sr.resistance1.toFixed(2)})`
      : '1.5R symmetric projection';

  const structuralR2 =
    sr && sr.resistance2 > structuralR1 * 1.005
      ? sr.resistance2
      : roundTo(price + riskPerShare * 2.5, 2);
  const target2Basis =
    sr && sr.resistance2 > structuralR1 * 1.005
      ? `20D Resistance R2 ($${sr.resistance2.toFixed(2)})`
      : '2.5R extended projection';

  const rewardToTarget1R = roundTo((structuralR1 - price) / riskPerShare, 2);
  const rewardToTarget2R = roundTo((structuralR2 - price) / riskPerShare, 2);

  return {
    invalidationPrice,
    invalidationBasis,
    riskPerShare,
    riskPercent,
    target1Price: structuralR1,
    target1Basis,
    rewardToTarget1R,
    target2Price: structuralR2,
    target2Basis,
    rewardToTarget2R,
  };
}

export function generateExplainableResearchIdeas(params: {
  stocks: MarketStock[];
  sectorPerformance?: SectorPerformanceSummary[];
  resolveSector: (stock: MarketStock) => StockSector;
  updatedAt: string;
  isStale?: boolean;
}): ExplainableResearchIdea[] {
  const { stocks, sectorPerformance, resolveSector, updatedAt, isStale = false } = params;

  // Determine sector rank by composite 7D + 1D performance
  const sectorRanks = new Map<StockSector, number>();
  if (sectorPerformance && sectorPerformance.length > 0) {
    const sortedSectors = [...sectorPerformance].sort((a, b) => {
      const scoreA = (a.avg7dPercent ?? a.avg1dPercent) * 0.7 + a.avg1dPercent * 0.3;
      const scoreB = (b.avg7dPercent ?? b.avg1dPercent) * 0.7 + b.avg1dPercent * 0.3;
      return scoreB - scoreA;
    });
    sortedSectors.forEach((s, idx) => sectorRanks.set(s.sector, idx + 1));
  }

  return stocks
    .map((stock): ExplainableResearchIdea => {
      const sector = resolveSector(stock);
      const sectorRank = sectorRanks.get(sector) ?? 3;
      const analytics = stock.analytics;

      const dailyChangePercent =
        stock.previousClose > 0
          ? roundTo(((stock.price - stock.previousClose) / stock.previousClose) * 100, 2)
          : 0;
      const change7dPercent = stock.change7dPercent ?? analytics?.change7dPercent ?? null;
      const change30dPercent = analytics?.change30dPercent ?? null;
      const relativeVolume = analytics?.relativeVolume ?? null;
      const trendDirection = classifyTrend(stock.price, analytics);

      const bullishEvidence: string[] = [];
      const bearishEvidence: string[] = [];

      if (sectorRank <= 2) {
        bullishEvidence.push(`Top-tier sector breadth (#${sectorRank} ${sector})`);
      } else if (sectorRank >= 4) {
        bearishEvidence.push(`Lagging sector rotation (#${sectorRank} ${sector})`);
      }

      if (analytics?.sma20 !== null && analytics?.sma20 !== undefined) {
        if (stock.price > analytics.sma20) {
          bullishEvidence.push(
            `Trading above SMA 20 ($${analytics.sma20.toFixed(2)})`
          );
        } else {
          bearishEvidence.push(
            `Trading below SMA 20 ($${analytics.sma20.toFixed(2)})`
          );
        }
      }

      if (analytics?.sma50 !== null && analytics?.sma50 !== undefined) {
        if (stock.price > analytics.sma50) {
          bullishEvidence.push(
            `Holding above 50-day trend baseline ($${analytics.sma50.toFixed(2)})`
          );
        } else {
          bearishEvidence.push(
            `Sub-50-day trend posture (SMA 50 at $${analytics.sma50.toFixed(2)})`
          );
        }
      }

      if (analytics?.sma200 !== null && analytics?.sma200 !== undefined) {
        if (stock.price > analytics.sma200) {
          bullishEvidence.push(
            `Long-term regime constructive (> SMA 200 at $${analytics.sma200.toFixed(2)})`
          );
        } else {
          bearishEvidence.push(
            `Below 200-day moving average ($${analytics.sma200.toFixed(2)})`
          );
        }
      }

      if (analytics?.ema9 !== null && analytics?.ema21 !== null && analytics?.ema9 !== undefined && analytics?.ema21 !== undefined) {
        if (analytics.ema9 > analytics.ema21) {
          bullishEvidence.push(
            `Short-term EMA 9 ($${analytics.ema9.toFixed(2)}) > EMA 21 ($${analytics.ema21.toFixed(2)})`
          );
        } else {
          bearishEvidence.push(
            `Short-term EMA 9 ($${analytics.ema9.toFixed(2)}) < EMA 21 ($${analytics.ema21.toFixed(2)})`
          );
        }
      }

      if (analytics?.rsi14 !== null && analytics?.rsi14 !== undefined) {
        if (analytics.rsi14 >= 52 && analytics.rsi14 <= 68) {
          bullishEvidence.push(`Constructive RSI(14) at ${analytics.rsi14.toFixed(1)} (not overbought)`);
        } else if (analytics.rsi14 > 70) {
          bearishEvidence.push(`RSI(14) elevated at ${analytics.rsi14.toFixed(1)} (>70 overbought risk)`);
        } else if (analytics.rsi14 < 30) {
          bullishEvidence.push(`RSI(14) oversold at ${analytics.rsi14.toFixed(1)} (bounce watch)`);
          bearishEvidence.push(`Persistent downside momentum (RSI ${analytics.rsi14.toFixed(1)})`);
        } else if (analytics.rsi14 < 45) {
          bearishEvidence.push(`Weak momentum reading: RSI(14) at ${analytics.rsi14.toFixed(1)}`);
        }
      }

      if (analytics?.macd) {
        if (analytics.macd.histogram > 0) {
          bullishEvidence.push(
            `Positive MACD histogram (+${analytics.macd.histogram.toFixed(3)})`
          );
        } else {
          bearishEvidence.push(
            `Negative MACD histogram (${analytics.macd.histogram.toFixed(3)})`
          );
        }
      }

      if (relativeVolume !== null) {
        if (relativeVolume >= 1.2) {
          bullishEvidence.push(
            `Institutional participation: ${relativeVolume.toFixed(2)}× 20-day avg volume`
          );
        } else if (relativeVolume < 0.75) {
          bearishEvidence.push(
            `Subdued turnover (${relativeVolume.toFixed(2)}× 20D avg volume) weakens conviction`
          );
        }
      }

      if (
        analytics?.annualizedVolatilityPercent !== null &&
        analytics?.annualizedVolatilityPercent !== undefined &&
        analytics.annualizedVolatilityPercent > 40
      ) {
        bearishEvidence.push(
          `Elevated 30D annualized volatility (${analytics.annualizedVolatilityPercent.toFixed(1)}%) increases stop-out risk`
        );
      }

      if (bullishEvidence.length === 0) {
        bullishEvidence.push('Tracked large-cap liquidity component with verified OHLCV data');
      }
      if (bearishEvidence.length === 0) {
        bearishEvidence.push('Macro headline sensitivity and overnight gap risk remain unhedged');
      }

      const { upSessions, totalSessions } = computeUpSessions7d(stock);
      const dataPoints = analytics?.dataPoints ?? 0;
      const hasSufficientData = dataPoints >= 20;

      const scenario = buildScenario(stock.price, analytics);

      // Heuristic multi-factor rank for sorting research desk ideas (explicitly NOT profitability score)
      let strengthScore = 0;
      if (trendDirection === 'Uptrend') strengthScore += 18;
      if (trendDirection === 'Downtrend') strengthScore -= 12;
      if (analytics?.macd && analytics.macd.histogram > 0) strengthScore += 8;
      if (analytics?.rsi14 !== null && analytics?.rsi14 !== undefined) {
        if (analytics.rsi14 >= 50 && analytics.rsi14 <= 68) strengthScore += 8;
        if (analytics.rsi14 > 74) strengthScore -= 6;
      }
      if (relativeVolume !== null) {
        strengthScore += Math.min(relativeVolume, 2.5) * 6;
      }
      if (change7dPercent !== null) {
        strengthScore += Math.max(-10, Math.min(10, change7dPercent));
      }
      strengthScore += Math.max(0, 5 - sectorRank) * 2;

      const setupBias: ExplainableResearchIdea['setupBias'] =
        analytics?.rsi14 !== null &&
        analytics?.rsi14 !== undefined &&
        analytics.rsi14 <= 34
          ? 'Mean Reversion Watch'
          : trendDirection === 'Uptrend' && bullishEvidence.length > bearishEvidence.length
          ? 'Bullish Momentum'
          : 'Neutral / Mixed';

      const limitations: string[] = [
        'Heuristic quantitative screen based solely on historical price and volume; not a validated predictive backtest.',
        'Does not account for upcoming earnings surprises, options flow, or macro interest-rate shocks.',
      ];
      if (!analytics || analytics.missingIndicators.length > 0) {
        limitations.push(
          `Missing or incomplete indicators: ${
            analytics?.missingIndicators.slice(0, 3).join(', ') ?? 'Historical OHLCV'
          }.`
        );
      }
      if (isStale) {
        limitations.push('Underlying quote cache is flagged stale — verify live bid/ask before execution.');
      }

      return {
        symbol: stock.symbol,
        name: stock.name,
        sector,
        sectorRank,
        price: stock.price,
        dailyChangePercent,
        change7dPercent,
        change30dPercent,
        dailyVolume: stock.dailyVolume ?? null,
        relativeVolume,
        trendDirection,
        setupBias,
        compositeStrengthScore: roundTo(strengthScore, 1),
        bullishEvidence,
        bearishEvidence,
        indicatorSummary: {
          rsi14: analytics?.rsi14 ?? null,
          macdHistogram: analytics?.macd?.histogram ?? null,
          sma20: analytics?.sma20 ?? null,
          sma50: analytics?.sma50 ?? null,
          sma200: analytics?.sma200 ?? null,
          ema9: analytics?.ema9 ?? null,
          ema21: analytics?.ema21 ?? null,
          atr14: analytics?.atr14 ?? null,
          annualizedVolatilityPercent: analytics?.annualizedVolatilityPercent ?? null,
        },
        scenario,
        historicalContext: {
          hasSufficientData,
          dataPoints,
          upSessions7d: upSessions,
          totalSessions7d: totalSessions,
          change30dPercent,
          annualizedVolatilityPercent: analytics?.annualizedVolatilityPercent ?? null,
          note: hasSufficientData
            ? `Derived from ${dataPoints} validated daily trading sessions.`
            : `Insufficient daily history (${dataPoints} sessions; requires >= 20).`,
        },
        freshness: {
          updatedAt,
          isStale,
          quoteTimestamp: stock.intradayQuoteTime ?? null,
        },
        limitations,
      };
    })
    .sort((a, b) => b.compositeStrengthScore - a.compositeStrengthScore);
}
