import 'dotenv/config';
import express, { type Express } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  ApiError,
  centralizedErrorHandler,
  corsMiddleware,
  createApiRateLimiter,
  sanitizeSymbolParam,
  securityHeadersMiddleware,
} from './server/middleware/security';
import { ForexRatesService } from './server/services/forexService';
import {
  MarketEngineOptions,
  MarketIntelligenceEngine,
} from './server/services/marketEngine';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface AppFactoryOptions {
  marketEngine?: MarketIntelligenceEngine;
  marketOptions?: MarketEngineOptions;
  forexService?: ForexRatesService;
  rateLimitMax?: number;
  enableStaticOrVite?: boolean;
}

export async function createApp(
  options: AppFactoryOptions = {}
): Promise<Express> {
  const app = express();
  const marketEngine =
    options.marketEngine ?? new MarketIntelligenceEngine(options.marketOptions);
  const forexService = options.forexService ?? new ForexRatesService();
  const maxPerMin =
    options.rateLimitMax ??
    Math.max(
      10,
      Number.parseInt(process.env.API_RATE_LIMIT_MAX ?? '120', 10) || 120
    );

  app.disable('x-powered-by');
  app.use(securityHeadersMiddleware);
  app.use('/api', corsMiddleware);
  app.use('/api', createApiRateLimiter(maxPerMin));

  app.get('/api/health', (_req, res) => {
    const provider = marketEngine.getProviderMetadata();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      status: 'ok',
      version: '2.0.0',
      provider,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/market', async (req, res, next) => {
    try {
      const forceRefresh = req.query.refresh === 'true';
      const data = await marketEngine.getMarketSnapshot(forceRefresh);
      res.setHeader('Cache-Control', 'no-store');
      res.json(data);
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/stock/:symbol', async (req, res, next) => {
    try {
      const symbol = sanitizeSymbolParam(req.params.symbol);
      const detail = await marketEngine.getStockAnalysisDetail(symbol);
      if (!detail) {
        throw new ApiError(
          404,
          'SYMBOL_NOT_FOUND',
          `Ticker '${symbol}' is not in the tracked universe.`
        );
      }
      res.setHeader('Cache-Control', 'no-store');
      res.json(detail);
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/forex', async (_req, res, next) => {
    try {
      const data = await forexService.getRates();
      res.setHeader('Cache-Control', 'no-store');
      res.json(data);
    } catch (error) {
      next(error);
    }
  });

  if (options.enableStaticOrVite !== false) {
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
  }

  app.use('/api', (_req, _res, next) => {
    next(new ApiError(404, 'ENDPOINT_NOT_FOUND', 'API route not found.'));
  });

  app.use(centralizedErrorHandler);
  return app;
}

async function startServer() {
  const PORT = Number.parseInt(process.env.PORT ?? '3000', 10) || 3000;
  const app = await createApp({ enableStaticOrVite: true });
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BrokerHub 2.0 server listening on http://0.0.0.0:${PORT}`);
  });
}

const isMainEntry =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isMainEntry) {
  void startServer();
}
