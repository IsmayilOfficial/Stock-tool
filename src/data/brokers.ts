import {
  AssetType,
  Broker,
  computeWeightedBrokerScore,
  DEFAULT_SCORING_WEIGHTS,
  normalizeWeights,
  ScoreBreakdown,
  ScoringWeights,
} from '../lib/brokerScoring';

export * from '../lib/brokerScoring';
export * from '../lib/marketTypes';
export * from '../lib/journalStats';

export const DISCLAIMER_TEXT =
  'Research & comparison platform only — fee estimates are illustrative where noted and unverified broker terms are marked explicitly. Not investment advice.';

export const ASSET_LABELS: Record<AssetType, string> = {
  STOCKS: 'Stocks',
  ETF: 'ETF',
  FOREX: 'Forex',
  CRYPTO: 'Crypto',
};

export const ALL_ASSETS: AssetType[] = ['STOCKS', 'ETF', 'FOREX', 'CRYPTO'];

export const STOCK_SECTOR_MAP: Record<string, import('../lib/marketTypes').StockSector> = {
  AAPL: 'Tech',
  MSFT: 'Tech',
  NVDA: 'Tech',
  GOOGL: 'Tech',
  META: 'Tech',
  AVGO: 'Tech',
  NFLX: 'Tech',
  AMD: 'Tech',
  'BRK.B': 'Finance',
  JPM: 'Finance',
  V: 'Finance',
  MA: 'Finance',
  AMZN: 'Consumer',
  TSLA: 'Consumer',
  PG: 'Consumer',
  HD: 'Consumer',
  COST: 'Consumer',
  UNH: 'Healthcare',
  JNJ: 'Healthcare',
  XOM: 'Energy',
};

export function getStockSector(
  symbol: string,
  explicitSector?: import('../lib/marketTypes').StockSector
): import('../lib/marketTypes').StockSector {
  return explicitSector ?? STOCK_SECTOR_MAP[symbol] ?? 'Tech';
}

export interface CalculatorState {
  tradesPerMonth: string;
  averageTradeSizeUsd: string;
  selectedAsset: AssetType;
  holdingDays: string;
}

export interface BrokerCostResult {
  broker: Broker;
  yearlyCostUsd: number;
  supportsAsset: boolean;
  hasUnverifiedFinancing: boolean;
}

export interface QuizState {
  experience: string;
  budget: string;
  whatToTrade: string;
  country: string;
  submitted: boolean;
}

export interface QuizMatch {
  broker: Broker;
  reason: string;
}

export type SpxAlertDirection = 'above' | 'below';

export interface SpxPriceAlert {
  threshold: number;
  direction: SpxAlertDirection;
  triggered: boolean;
  triggeredAtPrice?: number;
}

export interface SpxAlertToast {
  id: number;
  message: string;
  detail: string;
  direction: SpxAlertDirection;
}

export type NotificationAlertSource = 'SPX_ALERT' | 'STARRED_MOVE' | 'PREVIEW';

export interface NotificationHistoryEntry {
  id: string;
  title: string;
  detail: string;
  direction: SpxAlertDirection;
  source: NotificationAlertSource;
  triggeredAt: string;
}

export type CurrencyCode =
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'AZN'
  | 'TRY'
  | 'AED'
  | 'JPY'
  | 'CHF'
  | 'CAD'
  | 'AUD';

export interface CurrencyMeta {
  code: CurrencyCode;
  name: string;
  symbol: string;
  decimals: number;
}

export const CURRENCY_LIST: CurrencyMeta[] = [
  { code: 'USD', name: 'US Dollar', symbol: '$', decimals: 2 },
  { code: 'EUR', name: 'Euro', symbol: '€', decimals: 2 },
  { code: 'GBP', name: 'British Pound', symbol: '£', decimals: 2 },
  { code: 'AZN', name: 'Azerbaijani Manat', symbol: '₼', decimals: 2 },
  { code: 'TRY', name: 'Turkish Lira', symbol: '₺', decimals: 2 },
  { code: 'AED', name: 'UAE Dirham', symbol: 'AED ', decimals: 2 },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥', decimals: 0 },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF ', decimals: 2 },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'CA$', decimals: 2 },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', decimals: 2 },
];

export interface ForexRatesSnapshot {
  base: 'USD';
  rates: Record<CurrencyCode, number>;
  updatedAt: string;
  source: string;
  isStale?: boolean;
}

function makeBroker(
  raw: Omit<Broker, 'score'>
): Broker {
  return {
    ...raw,
    score: Math.round(
      computeWeightedBrokerScore(raw.breakdown, DEFAULT_SCORING_WEIGHTS)
    ),
  };
}

export const BROKERS: Broker[] = [
  makeBroker({
    id: 'ibkr',
    name: 'Interactive Brokers',
    minDepositUsd: 0,
    typicalSpread: '0.1 pips / $0.005/sh (Tiered US)',
    availableInAzerbaijan: true,
    supportedAssets: ['STOCKS', 'ETF', 'FOREX', 'CRYPTO'],
    overview:
      'Global multi-asset broker known for broad exchange routing across 150+ markets, institutional-grade tools (TWS / Client Portal), and competitive margin benchmarks.',
    azerbaijanNotes:
      'Lists Azerbaijan on its public international account availability selector (subject to KYC & compliance review). USD/EUR bank wire transfers are standard.',
    supportedCountries: ['Azerbaijan', 'Turkey', 'UAE', 'USA', 'UK', 'Other'],
    bestFor: 'Active & long-term global investors',
    breakdown: { trust: 98, fees: 97, markets: 98, support: 88, platforms: 91 },
    commissionPercentByAsset: {
      STOCKS: 0.0005,
      ETF: 0.0005,
      FOREX: 0.0002,
      CRYPTO: 0.0018,
    },
    dailyFinancingPercent: 0.00012,
    verification: {
      regulatoryBodies: ['SEC / FINRA (US)', 'FCA (UK)', 'CBI (Ireland)', 'MAS (SG)'],
      jurisdictionStatus: 'Verified Public Policy',
      verificationDate: '2026-10-15',
      sourceUrl: 'https://www.interactivebrokers.com/en/pricing/commissions-home.php',
      commissionModelNote:
        'US stocks tiered pricing starts near $0.0035/share ($0.35 min) or fixed $0.005/share; FX commissions ~0.20 bps.',
      overnightFeeNote:
        'Benchmark reference rate + tiered spread (BM + 0.5% to 1.5% annualized on USD margin balances). Cash accounts pay no overnight fee.',
      fundingOptionsNote: 'Bank wire (SWIFT/SEPA/ACH). Local card funding varies by entity.',
    },
  }),
  makeBroker({
    id: 'ig',
    name: 'IG',
    minDepositUsd: 250,
    typicalSpread: '0.6 pips (EUR/USD avg)',
    availableInAzerbaijan: false,
    supportedAssets: ['STOCKS', 'ETF', 'FOREX', 'CRYPTO'],
    overview:
      'Long-established LSE-listed CFD, forex, and share-dealing broker with deep OTC liquidity and institutional research.',
    azerbaijanNotes:
      'Azerbaijan is not listed in standard retail onboarding countries across FCA/IG International public jurisdiction tables.',
    supportedCountries: ['UAE', 'USA', 'UK', 'Other'],
    bestFor: 'CFD & forex traders in supported regions',
    breakdown: { trust: 97, fees: 91, markets: 96, support: 90, platforms: 91 },
    commissionPercentByAsset: {
      STOCKS: 0.0012,
      ETF: 0.001,
      FOREX: 0.0006,
      CRYPTO: 0.004,
    },
    dailyFinancingPercent: 0.00018,
    verification: {
      regulatoryBodies: ['FCA (UK)', 'CFTC / NFA (US)', 'ASIC (AU)', 'DFSA (UAE)'],
      jurisdictionStatus: 'Verified Public Policy',
      verificationDate: '2026-10-15',
      sourceUrl: 'https://www.ig.com/en/charges-and-fees',
      commissionModelNote:
        'Spread-only on major FX CFDs; share CFDs typically charge minimum ticket commission ($15 US) or custody commission.',
      overnightFeeNote:
        'SONIA/SOFR benchmark +/- 2.5% admin fee divided by 365 daily on leveraged CFD positions.',
      fundingOptionsNote: 'Bank transfer, debit/credit card in supported jurisdictions.',
    },
  }),
  makeBroker({
    id: 'saxo',
    name: 'Saxo',
    minDepositUsd: 500,
    typicalSpread: '0.4 pips (Classic tier)',
    availableInAzerbaijan: null,
    supportedAssets: ['STOCKS', 'ETF', 'FOREX'],
    overview:
      'Multi-asset European investment bank offering SaxoTraderGO/PRO, global equities, bonds, ETFs, options, and FX.',
    azerbaijanNotes:
      'Unverified: Saxo tightened regional retail country eligibility across 2024–2026; prospective residents in Azerbaijan must verify onboarding directly with Saxo Bank international desk.',
    supportedCountries: ['UAE', 'UK', 'Other'],
    bestFor: 'Multi-asset portfolios & modern platform UI',
    breakdown: { trust: 96, fees: 89, markets: 95, support: 89, platforms: 93 },
    commissionPercentByAsset: {
      STOCKS: 0.0008,
      ETF: 0.0008,
      FOREX: 0.0004,
      CRYPTO: 0.0035,
    },
    dailyFinancingPercent: 0.00015,
    verification: {
      regulatoryBodies: ['DFSA (Denmark)', 'FCA (UK)', 'FINMA (CH)', 'MAS (SG)'],
      jurisdictionStatus: 'Partially Verified',
      verificationDate: '2026-10-15',
      sourceUrl: 'https://www.home.saxo/rates-and-conditions/commissions-charges-and-margin-schedule',
      commissionModelNote:
        'Tiered Classic/Platinum/VIP commissions (e.g. 0.08% with $1–$3 min on US equities depending on account tier).',
      overnightFeeNote:
        'Tom/Next swap points + markup for FX; interbank benchmark + markup for leveraged CFDs.',
      fundingOptionsNote: 'SWIFT / SEPA bank wire.',
    },
  }),
  makeBroker({
    id: 'forexcom',
    name: 'FOREX.com',
    minDepositUsd: 100,
    typicalSpread: '0.8 pips (Standard)',
    availableInAzerbaijan: null,
    supportedAssets: ['FOREX', 'STOCKS', 'CRYPTO'],
    overview:
      'StoneX-owned currency and CFD broker featuring MetaTrader 4/5, TradingView connectivity, and RAW spread + commission pricing.',
    azerbaijanNotes:
      'Unverified: Eligibility for Azerbaijan depends on the specific StoneX Cayman/UK offshore entity active at sign-up. Verify directly before funding.',
    supportedCountries: ['Turkey', 'UAE', 'USA', 'UK', 'Other'],
    bestFor: 'Dedicated forex & MetaTrader users',
    breakdown: { trust: 93, fees: 90, markets: 89, support: 91, platforms: 91 },
    commissionPercentByAsset: {
      STOCKS: 0.0014,
      ETF: 0.0014,
      FOREX: 0.0007,
      CRYPTO: 0.0045,
    },
    dailyFinancingPercent: 0.00019,
    verification: {
      regulatoryBodies: ['CFTC / NFA (US)', 'FCA (UK)', 'IIROC (CA)', 'CIMA (KY)'],
      jurisdictionStatus: 'Partially Verified',
      verificationDate: '2026-10-15',
      sourceUrl: 'https://www.forex.com/en/trading-platforms/trading-costs/',
      commissionModelNote:
        'Spread-only Standard account or RAW account ($5 per $100k per side + tight spread).',
      overnightFeeNote: 'Published daily Tom-Next swap rates applied at 17:00 ET.',
      fundingOptionsNote: 'Bank wire, Visa/Mastercard, regional e-wallets (entity-dependent).',
    },
  }),
  makeBroker({
    id: 'oanda',
    name: 'OANDA',
    minDepositUsd: 0,
    typicalSpread: '0.9 pips (Core pricing)',
    availableInAzerbaijan: null,
    supportedAssets: ['FOREX', 'CRYPTO'],
    overview:
      'Established FX broker with $0 minimum deposit, flexible unit sizing down to 1 currency unit, and native TradingView execution.',
    azerbaijanNotes:
      'Unverified: Country acceptance under OANDA Global Markets (BVI) must be confirmed at onboarding.',
    supportedCountries: ['Turkey', 'UAE', 'USA', 'UK', 'Other'],
    bestFor: 'Beginners & flexible FX position sizing',
    breakdown: { trust: 94, fees: 89, markets: 85, support: 90, platforms: 89 },
    commissionPercentByAsset: {
      STOCKS: 0.0015,
      ETF: 0.0015,
      FOREX: 0.0008,
      CRYPTO: 0.005,
    },
    dailyFinancingPercent: null,
    verification: {
      regulatoryBodies: ['CFTC / NFA (US)', 'FCA (UK)', 'MAS (SG)', 'FSC (BVI)'],
      jurisdictionStatus: 'Partially Verified',
      verificationDate: '2026-10-15',
      sourceUrl: 'https://www.oanda.com/us-en/trading/our-charges/',
      commissionModelNote:
        'Spread-only or Core pricing ($5 per $100k notional + reduced spread). Crypto availability varies by entity.',
      overnightFeeNote: 'Unverified standardized schedule across entities (hourly/daily financing rate varies by currency pair).',
      fundingOptionsNote: 'Bank transfer and card funding (region-dependent).',
    },
  }),
  makeBroker({
    id: 'etoro',
    name: 'eToro',
    minDepositUsd: 50,
    typicalSpread: '1.0 pips FX / Commission-free US stocks*',
    availableInAzerbaijan: false,
    supportedAssets: ['STOCKS', 'ETF', 'FOREX', 'CRYPTO'],
    overview:
      'Social multi-asset platform offering fractional shares, CopyTrader portfolios, and simplified mobile investing.',
    azerbaijanNotes:
      'Azerbaijan is currently on eToro’s publicly published list of unsupported jurisdictions for new retail accounts.',
    supportedCountries: ['UAE', 'USA', 'UK', 'Other'],
    bestFor: 'Social trading & beginner stock/crypto users',
    breakdown: { trust: 88, fees: 82, markets: 86, support: 85, platforms: 90 },
    commissionPercentByAsset: {
      STOCKS: 0.0004,
      ETF: 0.0004,
      FOREX: 0.001,
      CRYPTO: 0.01,
    },
    dailyFinancingPercent: 0.00022,
    verification: {
      regulatoryBodies: ['FCA (UK)', 'CySEC (EU)', 'ASIC (AU)', 'FINRA/SIPIC (US)'],
      jurisdictionStatus: 'Verified Public Policy',
      verificationDate: '2026-10-15',
      sourceUrl: 'https://www.etoro.com/customer-service/help/1281273772/is-etoro-available-in-my-country/',
      commissionModelNote:
        '$0/$1/$2 commission structure on real stocks depending on exchange & country; 1% fee on crypto buy/sell + FX conversion fees.',
      overnightFeeNote: 'Applies to leveraged CFD positions; non-leveraged real long stocks incur $0 overnight fee.',
      fundingOptionsNote: 'Bank wire, credit/debit card, PayPal/Skrill (country-dependent); $5 withdrawal fee on non-tier accounts.',
    },
  }),
];

export function getBrokersWithWeights(
  weights: ScoringWeights = DEFAULT_SCORING_WEIGHTS
): Broker[] {
  const normalized = normalizeWeights(weights);
  return BROKERS.map((b) => ({
    ...b,
    score: Math.round(computeWeightedBrokerScore(b.breakdown, normalized)),
  })).sort((a, b) => b.score - a.score);
}

export function calculateYearlyCosts(calc: CalculatorState): BrokerCostResult[] {
  const tradesPerMonth = Math.max(0, Number.parseFloat(calc.tradesPerMonth) || 0);
  const tradeSize = Math.max(0, Number.parseFloat(calc.averageTradeSizeUsd) || 0);
  const holdingDays = Math.max(0, Number.parseFloat(calc.holdingDays) || 0);
  const yearlyTrades = tradesPerMonth * 12;

  return BROKERS.map((broker) => {
    const commRate = broker.commissionPercentByAsset[calc.selectedAsset] ?? 0.001;
    const roundTripTradeCost = tradeSize * commRate * 2;
    const dailyRate = broker.dailyFinancingPercent ?? 0.00018;
    const hasUnverifiedFinancing = broker.dailyFinancingPercent === null && holdingDays > 0;
    let holdingCostPerTrade = 0;
    if (holdingDays > 0 && calc.selectedAsset !== 'STOCKS') {
      holdingCostPerTrade = tradeSize * dailyRate * holdingDays;
    } else if (holdingDays > 0) {
      holdingCostPerTrade = tradeSize * (dailyRate * 0.25) * holdingDays;
    }
    const yearlyCostUsd = yearlyTrades * (roundTripTradeCost + holdingCostPerTrade);
    return {
      broker,
      yearlyCostUsd,
      supportsAsset: broker.supportedAssets.includes(calc.selectedAsset),
      hasUnverifiedFinancing,
    };
  }).sort((a, b) => a.yearlyCostUsd - b.yearlyCostUsd);
}

export function getQuizTop2Brokers(q: QuizState): QuizMatch[] {
  const budgetLimit =
    q.budget === 'Under $100'
      ? 99
      : q.budget === '$100 – $500'
      ? 500
      : q.budget === '$500 – $2,000'
      ? 2000
      : Number.MAX_SAFE_INTEGER;

  const scored = BROKERS.map((broker) => {
    let matchPoints = broker.score;
    const reasons: string[] = [];

    if (broker.supportedCountries.includes(q.country)) {
      matchPoints += 25;
      reasons.push(`Verified eligible in ${q.country}`);
    } else if (q.country === 'Azerbaijan' && broker.availableInAzerbaijan === null) {
      matchPoints -= 10;
      reasons.push('Azerbaijan eligibility unverified');
    } else {
      matchPoints -= 40;
    }

    if (broker.minDepositUsd <= budgetLimit) {
      matchPoints += 15;
      reasons.push(`Fits ${q.budget} budget`);
    } else {
      matchPoints -= 20;
    }

    const assetMatch =
      q.whatToTrade === 'Stocks & ETFs'
        ? broker.supportedAssets.includes('STOCKS')
        : q.whatToTrade === 'Forex'
        ? broker.supportedAssets.includes('FOREX')
        : q.whatToTrade === 'Crypto'
        ? broker.supportedAssets.includes('CRYPTO')
        : broker.supportedAssets.length >= 3;

    if (assetMatch) {
      matchPoints += 15;
      reasons.push(`Supports ${q.whatToTrade}`);
    }

    if (q.experience === 'Beginner' && broker.minDepositUsd <= 100) {
      matchPoints += 8;
    } else if (q.experience === 'Advanced' && broker.breakdown.platforms >= 91) {
      matchPoints += 8;
    }

    return {
      broker,
      matchPoints,
      reason: reasons.slice(0, 3).join(' · ') || broker.bestFor,
    };
  }).sort((a, b) => b.matchPoints - a.matchPoints);

  return scored.slice(0, 2).map(({ broker, reason }) => ({ broker, reason }));
}
