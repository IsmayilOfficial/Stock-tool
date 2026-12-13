import {
  DailyOhlcvBar,
  HistoricalPoint,
} from '../../src/lib/marketTypes';
import {
  DailyHistoryResult,
  IntradayQuoteResult,
  MarketDataProvider,
} from '../types';
import { fetchJsonWithRetry, isFinitePositive } from './marketProvider';

interface AlphaVantageGlobalQuoteResponse {
  'Global Quote'?: {
    '05. price'?: string;
    '06. volume'?: string;
    '07. latest trading day'?: string;
    '08. previous close'?: string;
  };
  Note?: string;
  Information?: string;
}

interface AlphaVantageDailyResponse {
  'Time Series (Daily)'?: Record<
    string,
    {
      '1. open'?: string;
      '2. high'?: string;
      '3. low'?: string;
      '4. close'?: string;
      '5. volume'?: string;
    }
  >;
  Note?: string;
  Information?: string;
}

/**
 * Optional secondary market data provider authenticated strictly via server-side
 * ALPHA_VANTAGE_API_KEY. Never exposes secrets to client bundles.
 */
export class AlphaVantageProvider implements MarketDataProvider {
  public readonly id = 'alphavantage';
  public readonly displayName = 'Alpha Vantage (REST)';
  public readonly historicalSourceName = 'Alpha Vantage Daily Adjusted Series';
  public readonly valuationSourceName = 'Unavailable via Alpha Vantage Quote';

  private readonly apiKey: string;

  constructor(apiKey: string | undefined = process.env.ALPHA_VANTAGE_API_KEY) {
    if (!apiKey || apiKey === 'MY_ALPHA_VANTAGE_API_KEY') {
      throw new Error(
        'ALPHA_VANTAGE_API_KEY is required on the server when MARKET_DATA_PROVIDER=alphavantage.'
      );
    }
    this.apiKey = apiKey;
  }

  public async fetchIntradayQuote(
    symbol: string,
    _yahooSymbol: string
  ): Promise<IntradayQuoteResult> {
    const querySymbol = symbol === '^GSPC' ? 'SPY' : symbol;
    const url = `https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${encodeURIComponent(
      querySymbol
    )}&apikey=${encodeURIComponent(this.apiKey)}`;

    const payload = await fetchJsonWithRetry<AlphaVantageGlobalQuoteResponse>(url, {
      timeoutMs: 8000,
      maxRetries: 1,
    });

    if (payload.Note || payload.Information) {
      throw new Error(payload.Note || payload.Information || 'Alpha Vantage rate limit');
    }

    const q = payload['Global Quote'];
    const price = Number.parseFloat(q?.['05. price'] ?? '');
    const prevClose = Number.parseFloat(q?.['08. previous close'] ?? '');
    const volume = Number.parseFloat(q?.['06. volume'] ?? '');

    if (!isFinitePositive(price)) {
      throw new Error(`Alpha Vantage missing price for ${symbol}`);
    }

    const previousClose = isFinitePositive(prevClose) ? prevClose : price;
    return {
      price: Number(price.toFixed(2)),
      previousClose: Number(previousClose.toFixed(2)),
      history: [Number(previousClose.toFixed(2)), Number(price.toFixed(2))],
      marketState: 'UNKNOWN',
      dailyVolume: isFinitePositive(volume) ? Math.round(volume) : null,
      quoteTimestamp: q?.['07. latest trading day'] ?? null,
      source: this.displayName,
    };
  }

  public async fetchDailyHistory(symbol: string): Promise<DailyHistoryResult> {
    const url = `https://www.alphavantage.co/query?function=TIME_SERIES_DAILY&outputsize=full&symbol=${encodeURIComponent(
      symbol
    )}&apikey=${encodeURIComponent(this.apiKey)}`;

    const payload = await fetchJsonWithRetry<AlphaVantageDailyResponse>(url, {
      timeoutMs: 9000,
      maxRetries: 1,
    });

    if (payload.Note || payload.Information) {
      throw new Error(payload.Note || payload.Information || 'Alpha Vantage rate limit');
    }

    const series = payload['Time Series (Daily)'] ?? {};
    const bars: DailyOhlcvBar[] = Object.entries(series)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-260)
      .map(([date, bar]) => ({
        date,
        open: isFinitePositive(Number(bar['1. open']))
          ? Number(Number(bar['1. open']).toFixed(2))
          : null,
        high: isFinitePositive(Number(bar['2. high']))
          ? Number(Number(bar['2. high']).toFixed(2))
          : null,
        low: isFinitePositive(Number(bar['3. low']))
          ? Number(Number(bar['3. low']).toFixed(2))
          : null,
        close: Number(Number(bar['4. close']).toFixed(2)),
        volume: isFinitePositive(Number(bar['5. volume']))
          ? Math.round(Number(bar['5. volume']))
          : null,
      }))
      .filter((b) => isFinitePositive(b.close));

    return {
      bars,
      annualDividend: null,
      marketCapUsd: null,
      source: this.historicalSourceName,
      valuationSource: this.valuationSourceName,
      fetchedAt: Date.now(),
    };
  }

  public async fetchIndex30dHistory(): Promise<HistoricalPoint[]> {
    const res = await this.fetchDailyHistory('SPY');
    return res.bars.slice(-30).map((b) => ({ date: b.date, close: b.close }));
  }
}
