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

export interface DailyOhlcvBar {
  date: string;
  open: number | null;
  high: number | null;
  low: number | null;
  close: number;
  volume: number | null;
}

export interface HistoricalPoint {
  date: string;
  close: number;
}

export interface BollingerBandsResult {
  upper: number;
  middle: number;
  lower: number;
  bandwidthPercent: number;
  percentB: number;
}

export interface MacdResult {
  macdLine: number;
  signalLine: number;
  histogram: number;
}

export interface SupportResistanceLevels {
  pivot: number;
  support1: number;
  support2: number;
  resistance1: number;
  resistance2: number;
  swingLow: number;
  swingHigh: number;
  lookbackDays: number;
}

export interface TechnicalIndicators {
  sma20: number | null;
  sma50: number | null;
  sma200: number | null;
  ema9: number | null;
  ema21: number | null;
  ema50: number | null;
  rsi14: number | null;
  macd: MacdResult | null;
  bollinger20: BollingerBandsResult | null;
  atr14: number | null;
  atrPercent: number | null;
  avgVolume20d: number | null;
  relativeVolume: number | null;
  change7dPercent: number | null;
  change30dPercent: number | null;
  roc14Percent: number | null;
  annualizedVolatilityPercent: number | null;
  supportResistance: SupportResistanceLevels | null;
  dataPoints: number;
  calculationPeriods: {
    sma: [20, 50, 200];
    ema: [9, 21, 50];
    rsi: 14;
    macd: [12, 26, 9];
    bollinger: [20, 2];
    atr: 14;
    rvolWindow: 20;
    volatilityWindow: 30;
    supportResistanceWindow: 20;
  };
  missingIndicators: string[];
}

export type MarketSessionCode = 'PRE' | 'REGULAR' | 'POST' | 'CLOSED';

export interface MarketSessionStatus {
  session: MarketSessionCode;
  label: string;
  timezone: 'America/New_York';
  nyTimeLabel: string;
  isTradingDay: boolean;
  nextSessionNote: string;
}

export interface ProviderAttribution {
  providerId: string;
  intradaySource: string;
  historicalSource: string;
  valuationSource: string;
  fetchedAt: string;
  intradayInterval: string;
  historicalRange: string;
  cacheHit: boolean;
  isStale: boolean;
  staleReason: string | null;
}

export interface StockDataAvailability {
  intraday: boolean;
  historicalDays: number;
  marketCap: boolean;
  dividend: boolean;
  missingFields: string[];
}

export interface MarketStock {
  symbol: string;
  name: string;
  sector?: StockSector;
  price: number;
  previousClose: number;
  history: number[];
  history7d?: HistoricalPoint[];
  history30d?: HistoricalPoint[];
  change7dPercent?: number | null;
  dividendYieldPercent?: number | null;
  marketCapUsd?: number | null;
  dailyVolume?: number | null;
  intradayQuoteTime?: string | null;
  analytics?: TechnicalIndicators;
  dataAvailability?: StockDataAvailability;
}

export interface SectorPerformanceSummary {
  sector: StockSector;
  stockCount: number;
  advancingCount: number;
  avg1dPercent: number;
  avg7dPercent: number | null;
  avg30dPercent: number | null;
  medianRvol: number | null;
  avgVolatilityPercent: number | null;
}

export interface MarketSnapshot {
  spx: {
    price: number;
    previousClose: number;
    history: number[];
    history30d: HistoricalPoint[];
    marketState: string;
  };
  stocks: MarketStock[];
  sectorPerformance?: SectorPerformanceSummary[];
  session?: MarketSessionStatus;
  attribution?: ProviderAttribution;
  updatedAt: string;
  source: string;
}
