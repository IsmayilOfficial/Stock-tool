import {
  MarketSnapshot,
  MarketStock,
  StockSector,
} from '../../src/lib/marketTypes';
import {
  calculateSectorPerformance,
  computeStockAnalytics,
} from '../../src/lib/technicalIndicators';
import { AlphaVantageProvider } from '../providers/alphaVantageProvider';
import { detectNewYorkMarketSession } from '../providers/marketProvider';
import { YahooFinanceProvider } from '../providers/yahooProvider';
import {
  DailyHistoryResult,
  MarketDataProvider,
  StockDefinition,
  TRACKED_STOCKS,
} from '../types';

const HISTORICAL_TTL_MS = 15 * 60_000;
const STALE_FALLBACK_MAX_MS = 30 * 60_000;

export function createConfiguredProvider(): MarketDataProvider {
  const configured = (process.env.MARKET_DATA_PROVIDER ?? 'yahoo')
    .trim()
    .toLowerCase();

  if (configured === 'alphavantage') {
    return new AlphaVantageProvider(process.env.ALPHA_VANTAGE_API_KEY);
  }
  return new YahooFinanceProvider();
}

export interface MarketEngineOptions {
  provider?: MarketDataProvider;
  cacheTtlMs?: number;
  staleAfterMs?: number;
  stocks?: StockDefinition[];
}

export class MarketIntelligenceEngine {
  private readonly provider: MarketDataProvider;
  private readonly cacheTtlMs: number;
  private readonly staleAfterMs: number;
  private readonly trackedStocks: StockDefinition[];

  private cachedSnapshot: { data: MarketSnapshot; fetchedAt: number } | null = null;
  private inflightSnapshot: Promise<MarketSnapshot> | null = null;
  private readonly historicalCache = new Map<string, DailyHistoryResult>();

  constructor(options: MarketEngineOptions = {}) {
    this.provider = options.provider ?? createConfiguredProvider();
    this.cacheTtlMs =
      options.cacheTtlMs ??
      Math.max(2000, Number.parseInt(process.env.MARKET_CACHE_TTL_MS ?? '10000', 10) || 10_000);
    this.staleAfterMs = options.staleAfterMs ?? 60_000;
    this.trackedStocks = options.stocks ?? TRACKED_STOCKS;
  }

  public getProviderMetadata() {
    return {
      id: this.provider.id,
      displayName: this.provider.displayName,
      historicalSource: this.provider.historicalSourceName,
      valuationSource: this.provider.valuationSourceName,
    };
  }

  private async getCachedDailyHistory(
    symbol: string,
    yahooSymbol: string
  ): Promise<DailyHistoryResult | null> {
    const existing = this.historicalCache.get(symbol);
    if (existing && Date.now() - existing.fetchedAt < HISTORICAL_TTL_MS) {
      return existing;
    }

    try {
      const fresh = await this.provider.fetchDailyHistory(symbol, yahooSymbol);
      this.historicalCache.set(symbol, fresh);
      return fresh;
    } catch {
      return existing ?? null;
    }
  }

  public async getMarketSnapshot(forceRefresh = false): Promise<MarketSnapshot> {
    const now = Date.now();
    if (
      !forceRefresh &&
      this.cachedSnapshot &&
      now - this.cachedSnapshot.fetchedAt < this.cacheTtlMs
    ) {
      const cachedAgeMs = now - this.cachedSnapshot.fetchedAt;
      const session = detectNewYorkMarketSession(new Date(now));
      return {
        ...this.cachedSnapshot.data,
        session,
        attribution: this.cachedSnapshot.data.attribution
          ? {
              ...this.cachedSnapshot.data.attribution,
              cacheHit: true,
              isStale: cachedAgeMs > this.staleAfterMs,
            }
          : undefined,
      };
    }

    if (this.inflightSnapshot) {
      return this.inflightSnapshot;
    }

    this.inflightSnapshot = (async () => {
      try {
        const [spx, spxHistory30d, ...stocks] = await Promise.all([
          this.provider.fetchIntradayQuote('^GSPC', '^GSPC', '5m'),
          this.provider.fetchIndex30dHistory(),
          ...this.trackedStocks.map(async (def): Promise<MarketStock> => {
            const [quote, history] = await Promise.all([
              this.provider.fetchIntradayQuote(def.symbol, def.yahooSymbol, '15m'),
              this.getCachedDailyHistory(def.symbol, def.yahooSymbol),
            ]);

            const bars = history?.bars ?? [];
            const analytics = computeStockAnalytics(
              bars,
              quote.price,
              quote.dailyVolume
            );

            const history7d = bars.slice(-8).map((b) => ({
              date: b.date,
              close: b.close,
            }));
            const history30d = bars.slice(-22).map((b) => ({
              date: b.date,
              close: b.close,
            }));

            const dividendYieldPercent =
              history &&
              typeof history.annualDividend === 'number' &&
              quote.price > 0
                ? Number(((history.annualDividend / quote.price) * 100).toFixed(2))
                : null;

            const marketCapUsd = history?.marketCapUsd ?? null;
            const missingFields: string[] = [];
            if (bars.length === 0) missingFields.push('Daily OHLCV history');
            if (marketCapUsd === null) missingFields.push('Market capitalization');
            if (dividendYieldPercent === null) missingFields.push('Dividend yield');
            if (quote.dailyVolume === null) missingFields.push('Intraday volume');

            return {
              symbol: def.symbol,
              name: def.name,
              sector: def.sector,
              price: quote.price,
              previousClose: quote.previousClose,
              history: quote.history.slice(-20),
              history7d,
              history30d,
              change7dPercent: analytics.change7dPercent,
              dividendYieldPercent,
              marketCapUsd,
              dailyVolume: quote.dailyVolume,
              intradayQuoteTime: quote.quoteTimestamp,
              analytics,
              dataAvailability: {
                intraday: true,
                historicalDays: bars.length,
                marketCap: marketCapUsd !== null,
                dividend: dividendYieldPercent !== null,
                missingFields,
              },
            };
          }),
        ]);

        const fetchedAtIso = new Date().toISOString();
        const session = detectNewYorkMarketSession();
        const sectorMap = new Map<string, StockSector>(
          this.trackedStocks.map((s) => [s.symbol, s.sector])
        );
        const sectorPerformance = calculateSectorPerformance(
          stocks,
          (stock) => stock.sector ?? sectorMap.get(stock.symbol) ?? 'Tech'
        );

        const snapshot: MarketSnapshot = {
          spx: {
            price: spx.price,
            previousClose: spx.previousClose,
            history: spx.history,
            history30d: spxHistory30d,
            marketState: session.session || spx.marketState,
          },
          stocks,
          sectorPerformance,
          session,
          attribution: {
            providerId: this.provider.id,
            intradaySource: this.provider.displayName,
            historicalSource: this.provider.historicalSourceName,
            valuationSource: this.provider.valuationSourceName,
            fetchedAt: fetchedAtIso,
            intradayInterval: '15m (Stocks) / 5m (SPX)',
            historicalRange: '1Y Daily OHLCV',
            cacheHit: false,
            isStale: false,
            staleReason: null,
          },
          updatedAt: fetchedAtIso,
          source: this.provider.displayName,
        };

        this.cachedSnapshot = { data: snapshot, fetchedAt: Date.now() };
        return snapshot;
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Upstream market failure';
        if (
          this.cachedSnapshot &&
          Date.now() - this.cachedSnapshot.fetchedAt <= STALE_FALLBACK_MAX_MS
        ) {
          return {
            ...this.cachedSnapshot.data,
            session: detectNewYorkMarketSession(),
            attribution: this.cachedSnapshot.data.attribution
              ? {
                  ...this.cachedSnapshot.data.attribution,
                  cacheHit: true,
                  isStale: true,
                  staleReason: `Upstream error (${message}); serving cached snapshot.`,
                }
              : undefined,
          };
        }
        throw error;
      }
    })();

    try {
      return await this.inflightSnapshot;
    } finally {
      this.inflightSnapshot = null;
    }
  }

  public async getStockAnalysisDetail(symbolInput: string) {
    const normalized = symbolInput.trim().toUpperCase();
    const def = this.trackedStocks.find((s) => s.symbol === normalized);
    if (!def) {
      return null;
    }

    const [snapshot, history] = await Promise.all([
      this.getMarketSnapshot(),
      this.getCachedDailyHistory(def.symbol, def.yahooSymbol),
    ]);

    const stock = snapshot.stocks.find((s) => s.symbol === def.symbol) ?? null;
    if (!stock) return null;

    return {
      stock,
      bars: history?.bars ?? [],
      session: snapshot.session,
      attribution: snapshot.attribution,
    };
  }
}
