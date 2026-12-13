export type AssetType = 'STOCKS' | 'ETF' | 'FOREX' | 'CRYPTO';

export interface ScoreBreakdown {
  trust: number;
  fees: number;
  markets: number;
  support: number;
  platforms: number;
}

export interface ScoringWeights {
  trust: number;
  fees: number;
  markets: number;
  support: number;
  platforms: number;
}

export const DEFAULT_SCORING_WEIGHTS: ScoringWeights = {
  trust: 35,
  fees: 25,
  markets: 20,
  support: 10,
  platforms: 10,
};

export interface BrokerVerificationMeta {
  regulatoryBodies: string[];
  jurisdictionStatus: 'Verified Public Policy' | 'Partially Verified' | 'Unverified';
  verificationDate: string;
  sourceUrl: string;
  commissionModelNote: string;
  overnightFeeNote: string;
  fundingOptionsNote: string;
}

export interface Broker {
  id: string;
  name: string;
  score: number;
  minDepositUsd: number;
  typicalSpread: string;
  availableInAzerbaijan: boolean | null; // null => Unverified
  supportedAssets: AssetType[];
  overview: string;
  azerbaijanNotes: string;
  supportedCountries: string[];
  bestFor: string;
  breakdown: ScoreBreakdown;
  commissionPercentByAsset: Record<AssetType, number>;
  dailyFinancingPercent: number | null; // null => Unverified
  verification: BrokerVerificationMeta;
}

export function normalizeWeights(weights: ScoringWeights): ScoringWeights {
  const safe = {
    trust: Math.max(0, weights.trust),
    fees: Math.max(0, weights.fees),
    markets: Math.max(0, weights.markets),
    support: Math.max(0, weights.support),
    platforms: Math.max(0, weights.platforms),
  };
  const total =
    safe.trust + safe.fees + safe.markets + safe.support + safe.platforms;
  if (total <= 0) {
    return DEFAULT_SCORING_WEIGHTS;
  }
  return {
    trust: (safe.trust / total) * 100,
    fees: (safe.fees / total) * 100,
    markets: (safe.markets / total) * 100,
    support: (safe.support / total) * 100,
    platforms: (safe.platforms / total) * 100,
  };
}

export function computeWeightedBrokerScore(
  breakdown: ScoreBreakdown,
  weights: ScoringWeights = DEFAULT_SCORING_WEIGHTS
): number {
  const norm = normalizeWeights(weights);
  const score =
    (breakdown.trust * norm.trust +
      breakdown.fees * norm.fees +
      breakdown.markets * norm.markets +
      breakdown.support * norm.support +
      breakdown.platforms * norm.platforms) /
    100;
  return Number(score.toFixed(1));
}
