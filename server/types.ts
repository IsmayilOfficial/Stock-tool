import {
  DailyOhlcvBar,
  HistoricalPoint,
  StockSector,
} from '../src/lib/marketTypes';

export interface StockDefinition {
  symbol: string;
  yahooSymbol: string;
  name: string;
  sector: StockSector;
}

export const TRACKED_STOCKS: StockDefinition[] = [
  { symbol: 'AAPL', yahooSymbol: 'AAPL', name: 'Apple Inc.', sector: 'Tech' },
  { symbol: 'MSFT', yahooSymbol: 'MSFT', name: 'Microsoft Corp.', sector: 'Tech' },
  { symbol: 'NVDA', yahooSymbol: 'NVDA', name: 'NVIDIA Corp.', sector: 'Tech' },
  { symbol: 'AMZN', yahooSymbol: 'AMZN', name: 'Amazon.com Inc.', sector: 'Consumer' },
  { symbol: 'GOOGL', yahooSymbol: 'GOOGL', name: 'Alphabet Inc.', sector: 'Tech' },
  { symbol: 'META', yahooSymbol: 'META', name: 'Meta Platforms', sector: 'Tech' },
  { symbol: 'TSLA', yahooSymbol: 'TSLA', name: 'Tesla Inc.', sector: 'Consumer' },
  { symbol: 'BRK.B', yahooSymbol: 'BRK-B', name: 'Berkshire Hathaway', sector: 'Finance' },
  { symbol: 'JPM', yahooSymbol: 'JPM', name: 'JPMorgan Chase', sector: 'Finance' },
  { symbol: 'V', yahooSymbol: 'V', name: 'Visa Inc.', sector: 'Finance' },
  { symbol: 'MA', yahooSymbol: 'MA', name: 'Mastercard Inc.', sector: 'Finance' },
  { symbol: 'UNH', yahooSymbol: 'UNH', name: 'UnitedHealth Group', sector: 'Healthcare' },
  { symbol: 'JNJ', yahooSymbol: 'JNJ', name: 'Johnson & Johnson', sector: 'Healthcare' },
  { symbol: 'XOM', yahooSymbol: 'XOM', name: 'Exxon Mobil', sector: 'Energy' },
  { symbol: 'PG', yahooSymbol: 'PG', name: 'Procter & Gamble', sector: 'Consumer' },
  { symbol: 'HD', yahooSymbol: 'HD', name: 'Home Depot', sector: 'Consumer' },
  { symbol: 'COST', yahooSymbol: 'COST', name: 'Costco Wholesale', sector: 'Consumer' },
  { symbol: 'AVGO', yahooSymbol: 'AVGO', name: 'Broadcom Inc.', sector: 'Tech' },
  { symbol: 'NFLX', yahooSymbol: 'NFLX', name: 'Netflix Inc.', sector: 'Tech' },
  { symbol: 'AMD', yahooSymbol: 'AMD', name: 'Advanced Micro Devices', sector: 'Tech' },
];

export const SUPPORTED_FOREX_CODES = [
  'USD',
  'EUR',
  'GBP',
  'AZN',
  'TRY',
  'AED',
  'JPY',
  'CHF',
  'CAD',
  'AUD',
] as const;

export type ForexCurrencyCode = (typeof SUPPORTED_FOREX_CODES)[number];

export interface ForexRatesSnapshot {
  base: 'USD';
  rates: Record<ForexCurrencyCode, number>;
  updatedAt: string;
  source: string;
  isStale?: boolean;
}

export interface IntradayQuoteResult {
  price: number;
  previousClose: number;
  history: number[];
  marketState: string;
  dailyVolume: number | null;
  quoteTimestamp: string | null;
  source: string;
}

export interface DailyHistoryResult {
  bars: DailyOhlcvBar[];
  annualDividend: number | null;
  marketCapUsd: number | null;
  source: string;
  valuationSource: string;
  fetchedAt: number;
}

export interface MarketDataProvider {
  readonly id: string;
  readonly displayName: string;
  readonly historicalSourceName: string;
  readonly valuationSourceName: string;
  fetchIntradayQuote(
    symbol: string,
    yahooSymbol: string,
    interval: '5m' | '15m'
  ): Promise<IntradayQuoteResult>;
  fetchDailyHistory(
    symbol: string,
    yahooSymbol: string
  ): Promise<DailyHistoryResult>;
  fetchIndex30dHistory(): Promise<HistoricalPoint[]>;
}
