import test from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { createApp } from '../server';
import { MarketIntelligenceEngine } from '../server/services/marketEngine';
import { ForexRatesService } from '../server/services/forexService';
import {
  DailyHistoryResult,
  ForexRatesSnapshot,
  IntradayQuoteResult,
  MarketDataProvider,
  SUPPORTED_FOREX_CODES,
} from '../server/types';
import { DailyOhlcvBar, HistoricalPoint } from '../src/lib/marketTypes';

function makeMockBars(count: number, baseClose: number): DailyOhlcvBar[] {
  return Array.from({ length: count }, (_, idx) => {
    const close = Number((baseClose + idx * 0.4).toFixed(2));
    return {
      date: `2026-01-${String((idx % 28) + 1).padStart(2, '0')}`,
      open: close - 0.3,
      high: close + 1.5,
      low: close - 1.5,
      close,
      volume: 12_000_000,
    };
  });
}

const mockProvider: MarketDataProvider = {
  id: 'mock-test-provider',
  displayName: 'Mock Market Provider',
  historicalSourceName: 'Mock Historical 1Y',
  valuationSourceName: 'Mock Valuation Feed',
  async fetchIntradayQuote(symbol): Promise<IntradayQuoteResult> {
    const base = symbol === '^GSPC' ? 5800 : 210;
    return {
      price: base + 2,
      previousClose: base,
      history: [base, base + 0.5, base + 1.2, base + 2],
      marketState: 'REGULAR',
      dailyVolume: 18_000_000,
      quoteTimestamp: '2026-12-13T15:30:00.000Z',
      source: 'Mock Intraday',
    };
  },
  async fetchDailyHistory(): Promise<DailyHistoryResult> {
    return {
      bars: makeMockBars(65, 180),
      annualDividend: 1.0,
      marketCapUsd: 2_200_000_000_000,
      source: 'Mock Historical 1Y',
      valuationSource: 'Mock Valuation Feed',
      fetchedAt: Date.now(),
    };
  },
  async fetchIndex30dHistory(): Promise<HistoricalPoint[]> {
    return [
      { date: '2026-11-15', close: 5720 },
      { date: '2026-12-13', close: 5802 },
    ];
  },
};

class MockForexRatesService extends ForexRatesService {
  public override async getRates(): Promise<ForexRatesSnapshot> {
    const rates = Object.fromEntries(
      SUPPORTED_FOREX_CODES.map((code) => [code, code === 'USD' ? 1 : 1.5])
    ) as ForexRatesSnapshot['rates'];
    return {
      base: 'USD',
      rates,
      updatedAt: '2026-12-13T15:30:00.000Z',
      source: 'Mock FX Feed',
      isStale: false,
    };
  }
}

async function startTestServer(rateLimitMax = 100): Promise<{
  server: Server;
  baseUrl: string;
}> {
  const app = await createApp({
    enableStaticOrVite: false,
    marketEngine: new MarketIntelligenceEngine({ provider: mockProvider }),
    forexService: new MockForexRatesService(),
    rateLimitMax,
  });

  const server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address() as AddressInfo;
  return {
    server,
    baseUrl: `http://127.0.0.1:${addr.port}`,
  };
}

test('API endpoints serve health, enriched market intelligence, validated stock tearsheets, FX, and error codes', async () => {
  const { server, baseUrl } = await startTestServer(100);
  try {
    // 1. Health check
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as { status: string; provider: { id: string } };
    assert.equal(health.status, 'ok');
    assert.equal(health.provider.id, 'mock-test-provider');

    // 2. Market snapshot
    const marketRes = await fetch(`${baseUrl}/api/market`);
    assert.equal(marketRes.status, 200);
    const market = (await marketRes.json()) as {
      stocks: Array<{ symbol: string; analytics?: { rsi14: number | null; sma50: number | null } }>;
      sectorPerformance: unknown[];
      session: { timezone: string };
      attribution: { providerId: string };
    };
    assert.equal(market.stocks.length, 20);
    assert.ok(Array.isArray(market.sectorPerformance) && market.sectorPerformance.length === 5);
    assert.equal(market.session.timezone, 'America/New_York');
    assert.equal(market.attribution.providerId, 'mock-test-provider');
    assert.ok(market.stocks[0].analytics?.sma50 !== null);

    // 3. Valid stock detail
    const aaplRes = await fetch(`${baseUrl}/api/stock/aapl`);
    assert.equal(aaplRes.status, 200);
    const aaplDetail = (await aaplRes.json()) as {
      stock: { symbol: string };
      bars: DailyOhlcvBar[];
    };
    assert.equal(aaplDetail.stock.symbol, 'AAPL');
    assert.equal(aaplDetail.bars.length, 65);

    // 4. Invalid ticker format => 400
    const badRes = await fetch(`${baseUrl}/api/stock/BAD!TICKER`);
    assert.equal(badRes.status, 400);

    // 5. Unknown symbol => 404
    const missingRes = await fetch(`${baseUrl}/api/stock/ZZZZ`);
    assert.equal(missingRes.status, 404);

    // 6. Forex snapshot => 200
    const fxRes = await fetch(`${baseUrl}/api/forex`);
    assert.equal(fxRes.status, 200);
    const fx = (await fxRes.json()) as ForexRatesSnapshot;
    assert.equal(fx.base, 'USD');
    assert.equal(fx.rates.AZN, 1.5);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('API rate limiter returns 429 when threshold is exceeded', async () => {
  const { server, baseUrl } = await startTestServer(2);
  try {
    const r1 = await fetch(`${baseUrl}/api/health`);
    const r2 = await fetch(`${baseUrl}/api/health`);
    const r3 = await fetch(`${baseUrl}/api/health`);
    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);
    assert.equal(r3.status, 429);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
