export const DISCLAIMER_TEXT =
  'Illustrative data only — not real. This is not financial advice.';

export type AssetType = 'STOCKS' | 'ETF' | 'FOREX' | 'CRYPTO';

export const ASSET_LABELS: Record<AssetType, string> = {
  STOCKS: 'Stocks',
  ETF: 'ETF',
  FOREX: 'Forex',
  CRYPTO: 'Crypto',
};

export const ALL_ASSETS: AssetType[] = ['STOCKS', 'ETF', 'FOREX', 'CRYPTO'];

export interface ScoreBreakdown {
  trust: number;
  fees: number;
  markets: number;
  support: number;
  platforms: number;
}

export interface Broker {
  id: string;
  name: string;
  score: number;
  minDepositUsd: number;
  typicalSpread: string;
  availableInAzerbaijan: boolean;
  supportedAssets: AssetType[];
  overview: string;
  azerbaijanNotes: string;
  supportedCountries: string[];
  bestFor: string;
  breakdown: ScoreBreakdown;
  commissionPercentByAsset: Record<AssetType, number>;
  dailyFinancingPercent: number;
}

export type StockSector =
  | 'Tech'
  | 'Finance'
  | 'Consumer'
  | 'Healthcare'
  | 'Energy';

export const STOCK_SECTORS: StockSector[] = [
  'Tech',
  'Finance',
  'Consumer',
  'Healthcare',
  'Energy',
];

export const STOCK_SECTOR_MAP: Record<string, StockSector> = {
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

export function getStockSector(symbol: string, explicitSector?: StockSector): StockSector {
  return explicitSector ?? STOCK_SECTOR_MAP[symbol] ?? 'Tech';
}

export interface MarketStock {
  symbol: string;
  name: string;
  sector?: StockSector;
  price: number;
  previousClose: number;
  history: number[];
  history7d?: SpxHistoricalPoint[];
  change7dPercent?: number | null;
  dividendYieldPercent?: number | null;
  marketCapUsd?: number | null;
  dailyVolume?: number | null;
}

export interface SpxHistoricalPoint {
  date: string;
  close: number;
}

export interface MarketSnapshot {
  spx: {
    price: number;
    previousClose: number;
    history: number[];
    history30d: SpxHistoricalPoint[];
    marketState: string;
  };
  stocks: MarketStock[];
  updatedAt: string;
  source: string;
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
}

export type TradeSide = 'LONG' | 'SHORT';

export interface TradeJournalEntry {
  id: string;
  symbol: string;
  assetType: AssetType;
  side: TradeSide;
  entryPrice: number;
  exitPrice: number;
  quantity: number;
  tradeDate: string;
  entryNote: string;
  exitNote: string;
  createdAt: string;
}

export const BROKERS: Broker[] = [
  {
    id: 'ibkr',
    name: 'Interactive Brokers',
    score: 96,
    minDepositUsd: 0,
    typicalSpread: '0.1 pips / $0.005/sh',
    availableInAzerbaijan: true,
    supportedAssets: ['STOCKS', 'ETF', 'FOREX', 'CRYPTO'],
    overview:
      'Global multi-asset broker known for broad market access, institutional-grade tools, and low margin rates.',
    azerbaijanNotes:
      'Accepts residents of Azerbaijan via international entity. USD/EUR bank wire funding is commonly used; local card funding may vary.',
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
  },
  {
    id: 'ig',
    name: 'IG',
    score: 94,
    minDepositUsd: 250,
    typicalSpread: '0.6 pips',
    availableInAzerbaijan: false,
    supportedAssets: ['STOCKS', 'ETF', 'FOREX', 'CRYPTO'],
    overview:
      'Well-established global CFD and forex provider offering thousands of markets and strong educational resources.',
    azerbaijanNotes:
      'Currently not onboarding retail accounts from Azerbaijan in this illustrative profile. Check eligible jurisdictions.',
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
  },
  {
    id: 'saxo',
    name: 'Saxo',
    score: 93,
    minDepositUsd: 500,
    typicalSpread: '0.4 pips',
    availableInAzerbaijan: true,
    supportedAssets: ['STOCKS', 'ETF', 'FOREX'],
    overview:
      'Multi-asset bank and broker offering sleek proprietary platforms, bonds, ETFs, stocks, and FX.',
    azerbaijanNotes:
      'Available for qualifying Azerbaijan clients through international onboarding. Bank wire transfers in USD or EUR are standard.',
    supportedCountries: ['Azerbaijan', 'UAE', 'UK', 'Other'],
    bestFor: 'Multi-asset portfolios & modern platform UI',
    breakdown: { trust: 96, fees: 89, markets: 95, support: 89, platforms: 93 },
    commissionPercentByAsset: {
      STOCKS: 0.0008,
      ETF: 0.0008,
      FOREX: 0.0004,
      CRYPTO: 0.0035,
    },
    dailyFinancingPercent: 0.00015,
  },
  {
    id: 'forexcom',
    name: 'FOREX.com',
    score: 91,
    minDepositUsd: 100,
    typicalSpread: '0.8 pips',
    availableInAzerbaijan: true,
    supportedAssets: ['FOREX', 'STOCKS', 'CRYPTO'],
    overview:
      'Dedicated currency and CFD broker featuring MetaTrader support, fast execution, and multiple pricing tiers.',
    azerbaijanNotes:
      'Available in Azerbaijan via global entity. Supports card and bank wire deposits.',
    supportedCountries: ['Azerbaijan', 'Turkey', 'UAE', 'USA', 'UK', 'Other'],
    bestFor: 'Dedicated forex & MetaTrader users',
    breakdown: { trust: 93, fees: 90, markets: 89, support: 91, platforms: 91 },
    commissionPercentByAsset: {
      STOCKS: 0.0014,
      ETF: 0.0014,
      FOREX: 0.0007,
      CRYPTO: 0.0045,
    },
    dailyFinancingPercent: 0.00019,
  },
  {
    id: 'oanda',
    name: 'OANDA',
    score: 90,
    minDepositUsd: 0,
    typicalSpread: '0.9 pips',
    availableInAzerbaijan: true,
    supportedAssets: ['FOREX', 'CRYPTO'],
    overview:
      'Trusted FX broker with no minimum deposit, flexible position sizing, and clean TradingView integration.',
    azerbaijanNotes:
      'Accessible to users in Azerbaijan via international division. Ideal for small starting budgets and flexible trade sizes.',
    supportedCountries: ['Azerbaijan', 'Turkey', 'UAE', 'USA', 'UK', 'Other'],
    bestFor: 'Beginners & flexible FX position sizing',
    breakdown: { trust: 94, fees: 89, markets: 85, support: 90, platforms: 89 },
    commissionPercentByAsset: {
      STOCKS: 0.0015,
      ETF: 0.0015,
      FOREX: 0.0008,
      CRYPTO: 0.005,
    },
    dailyFinancingPercent: 0.0002,
  },
  {
    id: 'etoro',
    name: 'eToro',
    score: 86,
    minDepositUsd: 50,
    typicalSpread: '1.0 pips / $0 stocks',
    availableInAzerbaijan: false,
    supportedAssets: ['STOCKS', 'ETF', 'FOREX', 'CRYPTO'],
    overview:
      'Social investing platform known for beginner-friendly design, fractional shares, and CopyTrader features.',
    azerbaijanNotes:
      'Not available for new retail sign-ups in Azerbaijan in this illustrative dataset.',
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
  },
];

export function calculateYearlyCosts(calc: CalculatorState): BrokerCostResult[] {
  const tradesPerMonth = Math.max(0, Number.parseFloat(calc.tradesPerMonth) || 0);
  const tradeSize = Math.max(0, Number.parseFloat(calc.averageTradeSizeUsd) || 0);
  const holdingDays = Math.max(0, Number.parseFloat(calc.holdingDays) || 0);
  const yearlyTrades = tradesPerMonth * 12;

  return BROKERS.map((broker) => {
    const commRate = broker.commissionPercentByAsset[calc.selectedAsset] ?? 0.001;
    const roundTripTradeCost = tradeSize * commRate * 2;
    let holdingCostPerTrade = 0;
    if (holdingDays > 0 && calc.selectedAsset !== 'STOCKS') {
      holdingCostPerTrade = tradeSize * broker.dailyFinancingPercent * holdingDays;
    } else if (holdingDays > 0) {
      holdingCostPerTrade = tradeSize * (broker.dailyFinancingPercent * 0.25) * holdingDays;
    }
    const yearlyCostUsd = yearlyTrades * (roundTripTradeCost + holdingCostPerTrade);
    return {
      broker,
      yearlyCostUsd,
      supportsAsset: broker.supportedAssets.includes(calc.selectedAsset),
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
      reasons.push(`Available in ${q.country}`);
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
