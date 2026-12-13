# BrokerHub 2.0 — Financial Research, Portfolio & Trading Intelligence Terminal

**BrokerHub 2.0** is an institutional-grade dark financial research, quantitative screening, simulated portfolio accounting, risk sizing, trade journal, and verified broker intelligence platform built with **React 19**, **Strict TypeScript**, **Tailwind CSS v4**, **Recharts 3**, and **Express 4**.

---

## Full Capabilities Walkthrough (Video)

Watch the real end-to-end walkthrough recorded directly on the running BrokerHub 2.0 terminal (`1280×800` / `1440×900`):

![BrokerHub 2.0 Full Capabilities Walkthrough](docs/media/brokerhub-demo.gif)

> **Full H.264 MP4 Recording:** [Watch or download `docs/media/brokerhub-demo.mp4`](docs/media/brokerhub-demo.mp4)

---

## Platform Overview & Core Capabilities

1. **Market Intelligence Engine (`server/providers/*`, `server/services/marketEngine.ts`)**
   - Abstracted `MarketDataProvider` interface supporting **Yahoo Finance (v8 Chart + 1Y Daily OHLCV + Nasdaq valuation)** by default and optional server-side **Alpha Vantage** (`ALPHA_VANTAGE_API_KEY`).
   - Built-in request timeouts, exponential retry backoff, rate limiting, separate intraday (`10s` TTL) vs. daily historical (`15m` TTL) caches, stale fallback tagging, `America/New_York` trading session awareness (`PRE` / `REGULAR` / `POST` / `CLOSED`), and strict missing-data reporting — never fabricating prices or indicators.

2. **Quantitative Stock Analysis & Tearsheet (`src/lib/technicalIndicators.ts`, `src/components/StockAnalysisModal.tsx`)**
   - Every indicator is computed from validated daily OHLCV sessions with explicit period and data-availability disclosure:
     - **SMA 20 / 50 / 200** & **EMA 9 / 21 / 50**
     - **Wilder RSI(14)** & **MACD (12, 26, 9)**
     - **Bollinger Bands (20, 2σ, Bandwidth%, %B)**
     - **ATR(14)** & **ATR% of spot**
     - **20D Relative Volume (RVOL)**, **7D / 30D / 14D Momentum**, **30D Annualized Volatility**, **20D Floor Pivot Support (`S1/S2`) & Resistance (`R1/R2`)**, and **Sector Breadth Performance**.

3. **Intelligent Multi-Factor Stock Screener & Correlation Matrix (`src/lib/screenerEngine.ts`, `src/screens/LiveScreen.tsx`)**
   - Filter across 11 live criteria (**Watchlist**, **Sector**, **Ticker/Name Search**, **Market Cap**, **Daily Volume**, **Relative Volume**, **1D Change**, **RSI Range**, **Moving-Average Structure**, **Dividend Yield**, **30D Volatility**, and **Momentum**).
   - Includes **sortable columns**, **saved screener presets** (`localStorage`), **RFC-4180 CSV export**, **7-day comparative performance chart**, and a **Watchlist Pearson Correlation Matrix**.

4. **Explainable Research Desk (`src/lib/researchEngine.ts`, `src/components/ExplainableResearchPanel.tsx`)**
   - Synthesizes **bullish and bearish technical evidence**, trend regime, RVOL, **invalidation level (`S1` / `1.5× ATR`)**, `R1`/`R2` target ratios, data freshness, historical session count checks (`>= 20` bars), and explicit model limitations — clearly separated from personalized investment advice.

5. **Simulated Portfolio & Risk Workspace (`src/lib/portfolioMath.ts`, `src/screens/PortfolioScreen.tsx`)**
   - Multi-portfolio local ledger explicitly labeled **`SIMULATED ACCOUNT · LOCAL LEDGER`** (never confused with a live brokerage connection).
   - Supports **Cash Deposits/Withdrawals**, **Buy/Sell fills** with live feed quote autofill, **Weighted Average Cost Basis**, **Realized & Unrealized P&L net of fees**, **HHI Concentration Index**, **Weighted 30D Portfolio Volatility**, **Sector & Asset Allocation charts**, **Realized Drawdown**, and **CSV Import/Export**.

6. **Broker Cost Estimator & ATR Position Sizing (`src/components/PositionSizingCalculator.tsx`, `src/screens/CalculatorScreen.tsx`)**
   - Compares annualized broker commissions and overnight financing across asset classes (`STOCKS`, `ETF`, `FOREX`, `CRYPTO`) with live 10-currency FX conversion (`GET /api/forex`) and explicit `"Financing Unverified"` flags where schedules vary by entity.
   - Volatility-aware **Position Sizing & Risk Management** module with `2× ATR(14)` live stock stop presets, Long/Short risk-reward bars, breakeven win rate, formula audit, concentration warnings (`>25%`), and 3/5/10 consecutive stop-out drawdown simulation.

7. **Professional Trade Journal Analytics (`src/lib/journalStats.ts`, `src/screens/TradeJournalScreen.tsx`)**
   - Log Long and Short trades with strategy tags (`Momentum`, `Breakout`, `Pullback`, `Mean Reversion`, `Earnings`, `Discretionary`), commissions/fees, and entry/exit rationale notes.
   - Automatically calculates **Win Rate**, **Profit Factor**, **Payoff Ratio**, **Mathematical Expectancy**, **Max Drawdown ($ & %)**, **Equity Curve (Recharts)**, **Strategy Comparison**, and **Monthly Performance Attribution**.

8. **Transparent Broker Scoring & Verification (`src/lib/brokerScoring.ts`, `src/data/brokers.ts`)**
   - Configurable 5-pillar scoring weights (**Trust**, **Fees**, **Markets**, **Support**, **Platforms**) normalized automatically to 100%, paired with **regulatory bodies**, **jurisdiction status** (`Available` / `Outside Region` / `Unverified` — never guessed), **source URLs**, and **verification dates**.

---

## Feature Tour (Real Terminal Screenshots)

### 1. Command Home Terminal & Quick-Jump Workspace
![BrokerHub 2.0 Home Terminal](docs/media/01-home-terminal.png)

### 2. Broker Intelligence Directory & Configurable Weighted Scoring
![Broker Scoring Weights](docs/media/02-brokers-scoring.png)

### 3. Simulated Portfolio Accounting, HHI Exposure & Sector Allocation
![Portfolio & Risk Workspace](docs/media/03-portfolio-risk.png)

### 4. Broker Cost Calculator, ATR Position Sizing & Drawdown Impact
![Position Sizing and Risk Calculator](docs/media/04-calculator-atr-risk.png)

### 5. Live Market Intelligence, NY Session Status, Sector Breadth & Research Desk
![Live Market Intelligence Terminal](docs/media/05-live-research-terminal.png)

### 6. Multi-Factor Screener & 1Y Quantitative Tearsheet Modal
![Quantitative Stock Tearsheet](docs/media/06-screener-tearsheet.png)

### 7. Trade Journal Summary, Recharts Equity Curve & Strategy Attribution
![Trade Journal Analytics](docs/media/07-trade-journal.png)

---

## Architecture Diagram

```text
+-----------------------------------------------------------------------------+
|                        React 19 + Tailwind CSS v4 SPA                       |
|  Home | Brokers (Weights) | Portfolio (HHI) | Calculator (ATR) | Live | Log |
+--------------------------------------+--------------------------------------+
                                       | HTTP / JSON (/api/*)
                                       v
+-----------------------------------------------------------------------------+
|                        Express 4 Server (server.ts)                         |
|  Security Headers · CORS Allowlist · IP Rate Limiter · Error Middleware     |
+--------------------+-------------------------------------+------------------+
                     |                                     |
                     v                                     v
+-----------------------------------------+   +-------------------------------+
|       MarketIntelligenceEngine          |   |      ForexRatesService        |
|  · Intraday Cache (10s TTL)             |   |  · Open ExchangeRate-API      |
|  · 1Y Daily OHLCV Cache (15m TTL)       |   |  · Yahoo FX Fallback (60s)    |
|  · NY Market Session Clock (ET)         |   +-------------------------------+
|  · computeStockAnalytics (Quant Engine) |
|  · Sector Breadth & Stale Fallback      |
+--------------------+--------------------+
                     |
                     v
+-----------------------------------------+
|       MarketDataProvider Interface      |
|  · YahooFinanceProvider (default)       |
|  · AlphaVantageProvider (key optional)  |
|  · Timeout + Retry + Rate-Limit Guard   |
+-----------------------------------------+
```

---

## Technology Stack & Repository Layout

- **Frontend:** React 19, TypeScript (`strict: true`), Tailwind CSS v4, Recharts 3, Lucide React
- **Backend:** Express 4, `tsx` (dev) / Node 22 (`dist/` + Express API), `dotenv`
- **Testing:** Built-in `node:test` + `assert/strict` executed via `tsx --test`

```text
├── server.ts                                 # Express createApp() factory, API routes & Vite/dist host
├── server/
│   ├── types.ts                              # Tracked 20-stock universe, MarketDataProvider & FX types
│   ├── middleware/security.ts                # Symbol validation, rate limiter, CORS, centralized error handler
│   ├── providers/
│   │   ├── marketProvider.ts                 # Timeout/retry helper, token rate limiter & NY session clock
│   │   ├── yahooProvider.ts                  # Yahoo Finance intraday + 1Y OHLCV + Nasdaq cap provider
│   │   └── alphaVantageProvider.ts           # Optional server-side Alpha Vantage provider
│   └── services/
│       ├── marketEngine.ts                   # Intraday/historical split caching, stale tracking & analytics
│       └── forexService.ts                   # 10-currency FX snapshot service with Yahoo FX fallback
├── src/
│   ├── App.tsx                               # 7-tab terminal shell, polling, localStorage state & alerts
│   ├── data/brokers.ts                       # Verified/unverified broker records, cost engine & quiz logic
│   ├── lib/
│   │   ├── technicalIndicators.ts            # SMA/EMA/RSI/MACD/Bollinger/ATR/RVOL/Vol/Pivots/Sectors
│   │   ├── researchEngine.ts                 # Explainable setup evidence, invalidation & limitations
│   │   ├── screenerEngine.ts                 # 11-filter matcher, nullable column sorter & CSV export
│   │   ├── portfolioMath.ts                  # Multi-portfolio avg cost basis ledger, HHI, drawdown & CSV I/O
│   │   ├── journalStats.ts                   # Long/Short P&L, PF, expectancy, drawdown, monthly & strategy
│   │   ├── brokerScoring.ts                  # Weight normalization & weighted rubric calculator
│   │   └── marketTypes.ts                    # Shared strict interfaces between server and SPA
│   ├── screens/                              # Home, Brokers, BrokerDetail, Compare, Portfolio, Calculator, Quiz, Live, Journal
│   └── components/                           # ExplainableResearchPanel, StockAnalysisModal, PositionSizingCalculator, Charts, CorrelationMatrix
└── tests/
    ├── technicalIndicators.test.ts           # Unit tests for indicators, volatility & sector aggregation
    ├── portfolioMath.test.ts                 # Average cost, realized P&L, warnings & CSV round-trip tests
    ├── journalStats.test.ts                  # Long/Short expectancy, profit factor & drawdown tests
    ├── researchAndBroker.test.ts             # Weighted scoring, explainable research & screener tests
    └── api.integration.test.ts               # Express API integration tests (200/400/404/429 & payloads)
```

---

## Installation & Environment Configuration

### Prerequisites
- **Node.js 20+** (verified on Node `22.x`)

### Setup

```bash
# 1. Install dependencies
npm install

# 2. Configure optional environment variables (copy .env.example to .env)
cp .env.example .env

# 3. Start full-stack dev server (Express API + Vite SPA on http://localhost:3000)
npm run dev
```

### Environment Variables (`.env.example`)

| Variable | Default | Required | Description |
| :--- | :--- | :--- | :--- |
| `PORT` | `3000` | No | HTTP server port (`3000` required in AI Studio preview) |
| `MARKET_DATA_PROVIDER` | `yahoo` | No | `yahoo` (no key needed) or `alphavantage` |
| `ALPHA_VANTAGE_API_KEY` | — | Only for `alphavantage` | Server-side Alpha Vantage API key (never exposed to client) |
| `MARKET_CACHE_TTL_MS` | `10000` | No | Intraday market snapshot cache lifetime in ms |
| `API_RATE_LIMIT_MAX` | `120` | No | Max `/api/*` requests per IP per minute |
| `ALLOWED_ORIGINS` | `""` | No | Comma-separated CORS allowlist for external API clients |

---

## API Documentation

All endpoints are served under `/api/*` with `X-RateLimit-*` headers and structured JSON error payloads (`{ error: { code, message } }`).

| Method & Path | Description | Response Highlights |
| :--- | :--- | :--- |
| `GET /api/health` | Health check and active market provider metadata | `status`, `version: "2.0.0"`, `provider` |
| `GET /api/market` | Full 20-stock market snapshot (`?refresh=true` bypasses intraday cache) | `spx`, `stocks[]` (with `analytics` & `dataAvailability`), `sectorPerformance[]`, `session`, `attribution` |
| `GET /api/stock/:symbol` | Validated quantitative tearsheet & 1Y daily OHLCV bars (`400` bad format, `404` unknown) | `stock`, `bars[]`, `session`, `attribution` |
| `GET /api/forex` | USD-base FX rates for 10 currencies (`USD, EUR, GBP, AZN, TRY, AED, JPY, CHF, CAD, AUD`) | `base`, `rates`, `updatedAt`, `source`, `isStale` |

---

## Testing, Type-Checking & Deployment

```bash
# Run all unit & Express API integration tests
npm test

# Run strict TypeScript compiler checks (tsc --noEmit)
npm run lint

# Build production client bundle into dist/
npm run build

# Run in production mode (serves static dist/ + /api/*)
NODE_ENV=production npx tsx server.ts
```

*(Note: For compiled JS execution via `npm start`, compile `server.ts` or run `NODE_ENV=production npx tsx server.ts` on Node hosts.)*

---

## Known Limitations & Financial Data Disclaimer

- **Client-Side Persistence:** Portfolios, trade journal records, watchlist stars, and screener presets persist in browser `localStorage` rather than a multi-user cloud database; real live brokerage API OAuth/execution is not connected.
- **Public Feed Latency & Scope:** Default Yahoo Finance intraday quotes (`5m` / `15m`) and Nasdaq valuation lookups are subject to upstream exchange delays, rate limits, and a curated 20-equity universe (`TRACKED_STOCKS`). Alpha Vantage free tier imposes tight request quotas.
- **Verification Scope:** Broker regulatory details and regional eligibility reflect documented snapshots (`verificationDate: 2026-10-15`); items marked **`Unverified`** (such as conditional offshore onboarding or pair-specific overnight financing) must be confirmed directly with the broker.
- **Educational Use Only:** BrokerHub 2.0 is a quantitative research, accounting, and comparison tool. Heuristic setups, support/resistance pivots, backtest-free indicator syntheses, simulated portfolios, and cost models do **not** constitute financial, tax, or investment advice.
