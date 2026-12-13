import { fetchJsonWithRetry, isFinitePositive } from '../providers/marketProvider';
import {
  ForexCurrencyCode,
  ForexRatesSnapshot,
  SUPPORTED_FOREX_CODES,
} from '../types';

interface OpenExchangeRateResponse {
  result?: string;
  rates?: Record<string, number>;
}

interface YahooFxChartResponse {
  chart?: {
    result?: Array<{
      meta?: {
        regularMarketPrice?: number;
      };
    }>;
  };
}

export class ForexRatesService {
  private readonly cacheTtlMs: number;
  private cachedForex: { data: ForexRatesSnapshot; fetchedAt: number } | null = null;
  private inflight: Promise<ForexRatesSnapshot> | null = null;

  constructor(cacheTtlMs = 60_000) {
    this.cacheTtlMs = cacheTtlMs;
  }

  public async getRates(): Promise<ForexRatesSnapshot> {
    if (
      this.cachedForex &&
      Date.now() - this.cachedForex.fetchedAt < this.cacheTtlMs
    ) {
      return this.cachedForex.data;
    }

    if (this.inflight) {
      return this.inflight;
    }

    this.inflight = (async () => {
      try {
        const payload = await fetchJsonWithRetry<OpenExchangeRateResponse>(
          'https://open.er-api.com/v6/latest/USD',
          { timeoutMs: 7000, maxRetries: 1 }
        );

        if (payload.result !== 'success' || !payload.rates) {
          throw new Error('Malformed FX rate payload');
        }

        const rates = {} as Record<ForexCurrencyCode, number>;
        for (const code of SUPPORTED_FOREX_CODES) {
          const val = code === 'USD' ? 1 : payload.rates[code];
          if (!isFinitePositive(val)) {
            throw new Error(`Missing FX rate for ${code}`);
          }
          rates[code] = Number(val.toFixed(6));
        }

        const snapshot: ForexRatesSnapshot = {
          base: 'USD',
          rates,
          updatedAt: new Date().toISOString(),
          source: 'ExchangeRate-API',
          isStale: false,
        };

        this.cachedForex = { data: snapshot, fetchedAt: Date.now() };
        return snapshot;
      } catch (primaryErr) {
        try {
          const pairs = SUPPORTED_FOREX_CODES.filter((c) => c !== 'USD');
          const resolvedPairs = await Promise.all(
            pairs.map(async (code) => {
              const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
                `USD${code}=X`
              )}?interval=5m&range=1d`;
              const chart = await fetchJsonWithRetry<YahooFxChartResponse>(url, {
                timeoutMs: 6000,
                maxRetries: 1,
              });
              const price = chart.chart?.result?.[0]?.meta?.regularMarketPrice;
              if (!isFinitePositive(price)) {
                throw new Error(`Missing Yahoo FX quote for ${code}`);
              }
              return [code, Number(price.toFixed(6))] as const;
            })
          );

          const rates = { USD: 1 } as Record<ForexCurrencyCode, number>;
          for (const [code, price] of resolvedPairs) {
            rates[code] = price;
          }

          const snapshot: ForexRatesSnapshot = {
            base: 'USD',
            rates,
            updatedAt: new Date().toISOString(),
            source: 'Yahoo Finance FX',
            isStale: false,
          };

          this.cachedForex = { data: snapshot, fetchedAt: Date.now() };
          return snapshot;
        } catch {
          if (this.cachedForex) {
            return {
              ...this.cachedForex.data,
              isStale: true,
            };
          }
          throw primaryErr;
        }
      }
    })();

    try {
      return await this.inflight;
    } finally {
      this.inflight = null;
    }
  }
}
