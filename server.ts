import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type StockSector = 'Tech' | 'Finance' | 'Consumer' | 'Healthcare' | 'Energy';

interface StockDefinition {
  symbol: string;
  yahooSymbol: string;
  name: string;
  sector: StockSector;
}

interface StockHistoricalPoint {
  date: string;
  close: number;
}

interface StockQuote {
  symbol: string;
  name: string;
  sector: StockSector;
  price: number;
  previousClose: number;
  history: number[];
  history7d: StockHistoricalPoint[];
  change7dPercent: number | null;
  dividendYieldPercent: number | null;
  marketCapUsd: number | null;
  dailyVolume: number | null;
}

interface SpxHistoricalPoint {
  date: string;
  close: number;
}

interface MarketSnapshot {
  spx: {
    price: number;
    previousClose: number;
    history: number[];
    history30d: SpxHistoricalPoint[];
    marketState: string;
  };
  stocks: StockQuote[];
  updatedAt: string;
  source: string;
}

const TRACKED_STOCKS: StockDefinition[] = [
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

const CACHE_TTL_MS = 10_000;
const HISTORICAL_META_TTL_MS = 15 * 60_000;
const FOREX_CACHE_TTL_MS = 60_000;
let cachedSnapshot: { data: MarketSnapshot; fetchedAt: number } | null = null;
let inflightFetch: Promise<MarketSnapshot> | null = null;
const historicalMetaCache = new Map<
  string,
  {
    close7d: number | null;
    history7d: StockHistoricalPoint[];
    annualDividend: number;
    marketCapUsd: number | null;
    fetchedAt: number;
  }
>();

const SUPPORTED_FOREX_CODES = [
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

type ForexCurrencyCode = (typeof SUPPORTED_FOREX_CODES)[number];

interface ForexRatesSnapshot {
  base: 'USD';
  rates: Record<ForexCurrencyCode, number>;
  updatedAt: string;
  source: string;
}

let cachedForex: { data: ForexRatesSnapshot; fetchedAt: number } | null = null;
let inflightForex: Promise<ForexRatesSnapshot> | null = null;

interface YahooChartResponse {
  chart?: {
    result?: Array<{
      timestamp?: number[];
      meta?: {
        regularMarketPrice?: number;
        regularMarketVolume?: number;
        chartPreviousClose?: number;
        previousClose?: number;
        marketState?: string;
      };
      indicators?: {
        quote?: Array<{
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

async function fetchYahooChart(
  yahooSymbol: string,
  interval: '5m' | '15m'
): Promise<{
  price: number;
  previousClose: number;
  history: number[];
  marketState: string;
  dailyVolume: number | null;
}> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    yahooSymbol
  )}?interval=${interval}&range=1d`;

  const response = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; BrokerHub/1.0)',
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(7000),
  });

  if (!response.ok) {
    throw new Error(`Market upstream HTTP ${response.status} for ${yahooSymbol}`);
  }

  const payload = (await response.json()) as YahooChartResponse;
  const result = payload.chart?.result?.[0];
  const meta = result?.meta;
  const rawCloses = result?.indicators?.quote?.[0]?.close ?? [];
  const validCloses = rawCloses
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
    .map((v) => Number(v.toFixed(2)));

  const price =
    typeof meta?.regularMarketPrice === 'number' &&
    Number.isFinite(meta.regularMarketPrice)
      ? Number(meta.regularMarketPrice.toFixed(2))
      : validCloses[validCloses.length - 1];

  const previousClose =
    typeof meta?.chartPreviousClose === 'number' &&
    Number.isFinite(meta.chartPreviousClose)
      ? Number(meta.chartPreviousClose.toFixed(2))
      : typeof meta?.previousClose === 'number' &&
        Number.isFinite(meta.previousClose)
      ? Number(meta.previousClose.toFixed(2))
      : validCloses[0] ?? price;

  if (typeof price !== 'number' || !Number.isFinite(price)) {
    throw new Error(`Missing market price for ${yahooSymbol}`);
  }

  const history =
    validCloses.length >= 2
      ? [...validCloses.slice(-29), price]
      : [previousClose, price];

  const rawVolumes = result?.indicators?.quote?.[0]?.volume ?? [];
  const summedVolume = rawVolumes.reduce<number>(
    (acc, v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? acc + v : acc),
    0
  );
  const dailyVolume =
    typeof meta?.regularMarketVolume === 'number' &&
    Number.isFinite(meta.regularMarketVolume) &&
    meta.regularMarketVolume > 0
      ? Math.round(meta.regularMarketVolume)
      : summedVolume > 0
      ? Math.round(summedVolume)
      : null;

  return {
    price,
    previousClose,
    history,
    marketState: typeof meta?.marketState === 'string' ? meta.marketState : 'UNKNOWN',
    dailyVolume,
  };
}

async function fetchSpx30DayHistory(): Promise<SpxHistoricalPoint[]> {
  const url =
    'https://query1.finance.yahoo.com/v8/finance/chart/%5EGSPC?interval=1d&range=1mo';

  const response = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; BrokerHub/1.0)',
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(7000),
  });

  if (!response.ok) {
    throw new Error(`SPX 30d upstream HTTP ${response.status}`);
  }

  const payload = (await response.json()) as YahooChartResponse;
  const result = payload.chart?.result?.[0];
  const timestamps = result?.timestamp ?? [];
  const closes = result?.indicators?.quote?.[0]?.close ?? [];

  const pointsByDate = new Map<string, number>();
  for (let i = 0; i < Math.min(timestamps.length, closes.length); i++) {
    const ts = timestamps[i];
    const close = closes[i];
    if (
      typeof ts === 'number' &&
      typeof close === 'number' &&
      Number.isFinite(close)
    ) {
      const dateStr = new Date(ts * 1000).toISOString().slice(0, 10);
      pointsByDate.set(dateStr, Number(close.toFixed(2)));
    }
  }

  return Array.from(pointsByDate.entries()).map(([date, close]) => ({
    date,
    close,
  }));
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
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; BrokerHub/1.0)',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(4500),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as NasdaqSummaryResponse;
    const raw = payload.data?.summaryData?.MarketCap?.value;
    if (typeof raw !== 'string') return null;
    const parsed = Number.parseFloat(raw.replace(/[$,\s]/g, ''));
    return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : null;
  } catch {
    return null;
  }
}

async function fetchStockHistoricalMeta(
  yahooSymbol: string,
  symbol: string
): Promise<{
  close7d: number | null;
  history7d: StockHistoricalPoint[];
  annualDividend: number;
  marketCapUsd: number | null;
} | null> {
  const cached = historicalMetaCache.get(yahooSymbol);
  if (cached && Date.now() - cached.fetchedAt < HISTORICAL_META_TTL_MS) {
    return {
      close7d: cached.close7d,
      history7d: cached.history7d,
      annualDividend: cached.annualDividend,
      marketCapUsd: cached.marketCapUsd,
    };
  }

  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      yahooSymbol
    )}?interval=1d&range=1y&events=div`;

    const [response, fetchedMarketCap] = await Promise.all([
      fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; BrokerHub/1.0)',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(7000),
      }),
      fetchNasdaqMarketCap(symbol),
    ]);

    if (!response.ok) {
      return cached
        ? {
            close7d: cached.close7d,
            history7d: cached.history7d,
            annualDividend: cached.annualDividend,
            marketCapUsd: fetchedMarketCap ?? cached.marketCapUsd,
          }
        : null;
    }

    const payload = (await response.json()) as YahooChartResponse;
    const result = payload.chart?.result?.[0];
    const timestamps = result?.timestamp ?? [];
    const closes = result?.indicators?.quote?.[0]?.close ?? [];

    const pointsByDate = new Map<string, { tsMs: number; close: number }>();
    for (let i = 0; i < Math.min(timestamps.length, closes.length); i++) {
      const ts = timestamps[i];
      const close = closes[i];
      if (
        typeof ts === 'number' &&
        typeof close === 'number' &&
        Number.isFinite(close) &&
        close > 0
      ) {
        const tsMs = ts * 1000;
        const dateStr = new Date(tsMs).toISOString().slice(0, 10);
        pointsByDate.set(dateStr, { tsMs, close: Number(close.toFixed(2)) });
      }
    }

    const points = Array.from(pointsByDate.entries())
      .map(([date, item]) => ({ date, tsMs: item.tsMs, close: item.close }))
      .sort((a, b) => a.tsMs - b.tsMs);

    let close7d: number | null = null;
    let history7d: StockHistoricalPoint[] = [];
    if (points.length > 0) {
      const targetTsMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
      let baselineIndex = 0;
      for (let i = 0; i < points.length; i++) {
        if (points[i].tsMs <= targetTsMs) {
          baselineIndex = i;
        } else {
          break;
        }
      }
      close7d = points[baselineIndex].close;
      history7d = points
        .slice(baselineIndex)
        .slice(-8)
        .map(({ date, close }) => ({ date, close }));
    }

    const oneYearAgoMs = Date.now() - 364 * 24 * 60 * 60 * 1000;
    const rawDividends = Object.values(result?.events?.dividends ?? {});
    const annualDividend = rawDividends.reduce((sum, div) => {
      if (
        typeof div.amount === 'number' &&
        Number.isFinite(div.amount) &&
        div.amount > 0 &&
        typeof div.date === 'number' &&
        div.date * 1000 >= oneYearAgoMs
      ) {
        return sum + div.amount;
      }
      return sum;
    }, 0);

    const entry = {
      close7d,
      history7d,
      annualDividend: Number(annualDividend.toFixed(4)),
      marketCapUsd: fetchedMarketCap ?? cached?.marketCapUsd ?? null,
    };
    historicalMetaCache.set(yahooSymbol, { ...entry, fetchedAt: Date.now() });
    return entry;
  } catch {
    return cached
      ? {
          close7d: cached.close7d,
          history7d: cached.history7d,
          annualDividend: cached.annualDividend,
          marketCapUsd: cached.marketCapUsd,
        }
      : null;
  }
}

async function fetchMarketSnapshot(): Promise<MarketSnapshot> {
  if (
    cachedSnapshot &&
    Date.now() - cachedSnapshot.fetchedAt < CACHE_TTL_MS
  ) {
    return cachedSnapshot.data;
  }

  if (inflightFetch) {
    return inflightFetch;
  }

  inflightFetch = (async () => {
    const [spx, spxHistory30d, ...stockResults] = await Promise.all([
      fetchYahooChart('^GSPC', '5m'),
      fetchSpx30DayHistory(),
      ...TRACKED_STOCKS.map(async (def) => {
        const [quote, histMeta] = await Promise.all([
          fetchYahooChart(def.yahooSymbol, '15m'),
          fetchStockHistoricalMeta(def.yahooSymbol, def.symbol),
        ]);
        const baseline7d = histMeta?.close7d ?? null;
        const change7dPercent =
          baseline7d !== null && baseline7d > 0
            ? Number((((quote.price - baseline7d) / baseline7d) * 100).toFixed(2))
            : null;
        const dividendYieldPercent =
          histMeta !== null && quote.price > 0
            ? Number(((histMeta.annualDividend / quote.price) * 100).toFixed(2))
            : null;
        return {
          symbol: def.symbol,
          name: def.name,
          sector: def.sector,
          price: quote.price,
          previousClose: quote.previousClose,
          history: quote.history.slice(-20),
          history7d: histMeta?.history7d ?? [],
          change7dPercent,
          dividendYieldPercent,
          marketCapUsd: histMeta?.marketCapUsd ?? null,
          dailyVolume: quote.dailyVolume,
        };
      }),
    ]);

    const snapshot: MarketSnapshot = {
      spx: {
        price: spx.price,
        previousClose: spx.previousClose,
        history: spx.history,
        history30d: spxHistory30d,
        marketState: spx.marketState,
      },
      stocks: stockResults,
      updatedAt: new Date().toISOString(),
      source: 'Yahoo Finance',
    };

    cachedSnapshot = {
      data: snapshot,
      fetchedAt: Date.now(),
    };

    return snapshot;
  })();

  try {
    return await inflightFetch;
  } finally {
    inflightFetch = null;
  }
}

interface OpenExchangeRateResponse {
  result?: string;
  time_last_update_utc?: string;
  rates?: Record<string, number>;
}

async function fetchForexRates(): Promise<ForexRatesSnapshot> {
  if (cachedForex && Date.now() - cachedForex.fetchedAt < FOREX_CACHE_TTL_MS) {
    return cachedForex.data;
  }

  if (inflightForex) {
    return inflightForex;
  }

  inflightForex = (async () => {
    try {
      const response = await fetch('https://open.er-api.com/v6/latest/USD', {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; BrokerHub/1.0)',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(7000),
      });

      if (!response.ok) {
        throw new Error(`FX upstream HTTP ${response.status}`);
      }

      const payload = (await response.json()) as OpenExchangeRateResponse;
      if (payload.result !== 'success' || !payload.rates) {
        throw new Error('Malformed FX rate payload');
      }

      const rates = {} as Record<ForexCurrencyCode, number>;
      for (const code of SUPPORTED_FOREX_CODES) {
        const value = code === 'USD' ? 1 : payload.rates[code];
        if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
          throw new Error(`Missing FX rate for ${code}`);
        }
        rates[code] = Number(value.toFixed(6));
      }

      const snapshot: ForexRatesSnapshot = {
        base: 'USD',
        rates,
        updatedAt: new Date().toISOString(),
        source: 'ExchangeRate-API',
      };

      cachedForex = { data: snapshot, fetchedAt: Date.now() };
      return snapshot;
    } catch {
      // Fallback to Yahoo Finance FX pairs
      const pairs = SUPPORTED_FOREX_CODES.filter((c) => c !== 'USD');
      const pairQuotes = await Promise.all(
        pairs.map(async (code) => {
          const quote = await fetchYahooChart(`USD${code}=X`, '5m');
          return [code, quote.price] as const;
        })
      );

      const rates = { USD: 1 } as Record<ForexCurrencyCode, number>;
      for (const [code, price] of pairQuotes) {
        rates[code] = Number(price.toFixed(6));
      }

      const snapshot: ForexRatesSnapshot = {
        base: 'USD',
        rates,
        updatedAt: new Date().toISOString(),
        source: 'Yahoo Finance FX',
      };

      cachedForex = { data: snapshot, fetchedAt: Date.now() };
      return snapshot;
    }
  })();

  try {
    return await inflightForex;
  } finally {
    inflightForex = null;
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.get('/api/market', async (_req, res) => {
    try {
      const data = await fetchMarketSnapshot();
      res.setHeader('Cache-Control', 'no-store');
      res.json(data);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to fetch market data';
      res.status(503).json({
        error: 'Live market feed temporarily unavailable.',
        detail: message,
      });
    }
  });

  app.get('/api/forex', async (_req, res) => {
    try {
      const data = await fetchForexRates();
      res.setHeader('Cache-Control', 'no-store');
      res.json(data);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to fetch forex rates';
      res.status(503).json({
        error: 'Live forex rates temporarily unavailable.',
        detail: message,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BrokerHub server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
