import {
  DailyOhlcvBar,
  HistoricalPoint,
} from '../../src/lib/marketTypes';
import {
  DailyHistoryResult,
  IntradayQuoteResult,
  MarketDataProvider,
} from '../types';
import {
  fetchJsonWithRetry,
  isFinitePositive,
  ProviderRateLimiter,
} from './marketProvider';

interface YahooChartResponse {
  chart?: {
    error?: { code?: string; description?: string } | null;
    result?: Array<{
      timestamp?: number[];
      meta?: {
        regularMarketPrice?: number;
        regularMarketVolume?: number;
        regularMarketTime?: number;
        chartPreviousClose?: number;
        previousClose?: number;
        marketState?: string;
      };
      indicators?: {
        quote?: Array<{
          open?: Array<number | null>;
          high?: Array<number | null>;
          low?: Array<number | null>;
          close?: Array<number | null>;
          volume?: Array<number | null>;
        }>;
      };
      events?: {
        dividends?: Record<
          string,
          {
            amount?: number;
            date?: number;
          }
        >;
      };
    }>;
  };
}

interface NasdaqSummaryResponse {
  data?: {
    summaryData?: {
      MarketCap?: {
        value?: string;
      };
    };
  };
}

async function fetchNasdaqMarketCap(symbol: string): Promise<number | null> {
  try {
    const url = `https://api.nasdaq.com/api/quote/${encodeURIComponent(
      symbol
    )}/summary?assetclass=stocks`;
    const payload = await fetchJsonWithRetry<NasdaqSummaryResponse>(url, {
      timeoutMs: 4500,
      maxRetries: 1,
    });
    const raw = payload.data?.summaryData?.MarketCap?.value;
    if (typeof raw !== 'string') return null;
    const parsed = Number.parseFloat(raw.replace(/[$,\s]/g, ''));
    return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : null;
  } catch {
    return null;
  }
}

export class YahooFinanceProvider implements MarketDataProvider {
  public readonly id = 'yahoo';
  public readonly displayName = 'Yahoo Finance (v8 Chart)';
  public readonly historicalSourceName = 'Yahoo Finance 1Y Daily OHLCV';
  public readonly valuationSourceName = 'Nasdaq Market Summary';

  private readonly rateLimiter = new ProviderRateLimiter(300);

  private ensureQuota(label: string) {
    if (!this.rateLimiter.tryAcquire()) {
      throw new Error(`Provider rate limit reached for ${label}`);
    }
  }

  public async fetchIntradayQuote(
    _symbol: string,
    yahooSymbol: string,
    interval: '5m' | '15m'
  ): Promise<IntradayQuoteResult> {
    this.ensureQuota(yahooSymbol);
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      yahooSymbol
    )}?interval=${interval}&range=1d`;

    const payload = await fetchJsonWithRetry<YahooChartResponse>(url, {
      timeoutMs: 7000,
      maxRetries: 2,
    });

    const result = payload.chart?.result?.[0];
    if (!result) {
      throw new Error(`Malformed chart payload for ${yahooSymbol}`);
    }

    const meta = result.meta;
    const rawCloses = result.indicators?.quote?.[0]?.close ?? [];
    const validCloses = rawCloses
      .filter((v): v is number => isFinitePositive(v))
      .map((v) => Number(v.toFixed(2)));

    const price = isFinitePositive(meta?.regularMarketPrice)
      ? Number(meta.regularMarketPrice.toFixed(2))
      : validCloses[validCloses.length - 1];

    const previousClose = isFinitePositive(meta?.chartPreviousClose)
      ? Number(meta.chartPreviousClose.toFixed(2))
      : isFinitePositive(meta?.previousClose)
      ? Number(meta.previousClose.toFixed(2))
      : validCloses[0] ?? price;

    if (!isFinitePositive(price)) {
      throw new Error(`Missing validated price for ${yahooSymbol}`);
    }

    const history =
      validCloses.length >= 2
        ? [...validCloses.slice(-29), price]
        : [previousClose, price];

    const rawVolumes = result.indicators?.quote?.[0]?.volume ?? [];
    const summedVolume = rawVolumes.reduce<number>(
      (acc, v) => (isFinitePositive(v) ? acc + v : acc),
      0
    );
    const dailyVolume = isFinitePositive(meta?.regularMarketVolume)
      ? Math.round(meta.regularMarketVolume)
      : summedVolume > 0
      ? Math.round(summedVolume)
      : null;

    const quoteTimestamp = isFinitePositive(meta?.regularMarketTime)
      ? new Date(meta.regularMarketTime * 1000).toISOString()
      : null;

    return {
      price,
      previousClose,
      history,
      marketState: typeof meta?.marketState === 'string' ? meta.marketState : 'UNKNOWN',
      dailyVolume,
      quoteTimestamp,
      source: this.displayName,
    };
  }

  public async fetchDailyHistory(
    symbol: string,
    yahooSymbol: string
  ): Promise<DailyHistoryResult> {
    this.ensureQuota(`${yahooSymbol}:history`);
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      yahooSymbol
    )}?interval=1d&range=1y&events=div`;

    const [payload, marketCapUsd] = await Promise.all([
      fetchJsonWithRetry<YahooChartResponse>(url, {
        timeoutMs: 8000,
        maxRetries: 2,
      }),
      fetchNasdaqMarketCap(symbol),
    ]);

    const result = payload.chart?.result?.[0];
    const timestamps = result?.timestamp ?? [];
    const quote = result?.indicators?.quote?.[0];
    const opens = quote?.open ?? [];
    const highs = quote?.high ?? [];
    const lows = quote?.low ?? [];
    const closes = quote?.close ?? [];
    const volumes = quote?.volume ?? [];

    const barsByDate = new Map<string, { tsMs: number; bar: DailyOhlcvBar }>();
    for (let i = 0; i < Math.min(timestamps.length, closes.length); i++) {
      const ts = timestamps[i];
      const close = closes[i];
      if (!isFinitePositive(ts) || !isFinitePositive(close)) continue;

      const tsMs = ts * 1000;
      const dateStr = new Date(tsMs).toISOString().slice(0, 10);
      const openVal = opens[i];
      const highVal = highs[i];
      const lowVal = lows[i];
      const volVal = volumes[i];

      barsByDate.set(dateStr, {
        tsMs,
        bar: {
          date: dateStr,
          open: isFinitePositive(openVal) ? Number(openVal.toFixed(2)) : null,
          high: isFinitePositive(highVal) ? Number(highVal.toFixed(2)) : null,
          low: isFinitePositive(lowVal) ? Number(lowVal.toFixed(2)) : null,
          close: Number(close.toFixed(2)),
          volume: isFinitePositive(volVal) ? Math.round(volVal) : null,
        },
      });
    }

    const bars = Array.from(barsByDate.values())
      .sort((a, b) => a.tsMs - b.tsMs)
      .map((item) => item.bar);

    const oneYearAgoMs = Date.now() - 364 * 24 * 60 * 60 * 1000;
    const rawDividends = Object.values(result?.events?.dividends ?? {});
    const annualDividend = rawDividends.reduce((sum, div) => {
      if (
        isFinitePositive(div.amount) &&
        isFinitePositive(div.date) &&
        div.date * 1000 >= oneYearAgoMs
      ) {
        return sum + div.amount;
      }
      return sum;
    }, 0);

    return {
      bars,
      annualDividend: Number(annualDividend.toFixed(4)),
      marketCapUsd,
      source: this.historicalSourceName,
      valuationSource: marketCapUsd !== null ? this.valuationSourceName : 'Unavailable',
      fetchedAt: Date.now(),
    };
  }

  public async fetchIndex30dHistory(): Promise<HistoricalPoint[]> {
    this.ensureQuota('^GSPC:30d');
    const url =
      'https://query1.finance.yahoo.com/v8/finance/chart/%5EGSPC?interval=1d&range=1mo';
    const payload = await fetchJsonWithRetry<YahooChartResponse>(url, {
      timeoutMs: 7000,
      maxRetries: 2,
    });

    const result = payload.chart?.result?.[0];
    const timestamps = result?.timestamp ?? [];
    const closes = result?.indicators?.quote?.[0]?.close ?? [];
    const pointsByDate = new Map<string, number>();

    for (let i = 0; i < Math.min(timestamps.length, closes.length); i++) {
      const ts = timestamps[i];
      const close = closes[i];
      if (isFinitePositive(ts) && isFinitePositive(close)) {
        const dateStr = new Date(ts * 1000).toISOString().slice(0, 10);
        pointsByDate.set(dateStr, Number(close.toFixed(2)));
      }
    }

    return Array.from(pointsByDate.entries()).map(([date, close]) => ({
      date,
      close,
    }));
  }
}
