# BrokerHub — Broker Comparison, Live Market Intelligence & Trade Journal

**BrokerHub** is a full-stack financial research, broker evaluation, and market intelligence web application built with **React 19**, **TypeScript**, **Tailwind CSS v4**, **Recharts**, and **Express 4**. It combines an editorial-grade broker directory, multi-currency fee estimator, live Yahoo Finance & FX market terminal, quantitative equity screener, and simulated trade performance journal inside a single unified workspace.

---

## Full Capabilities Walkthrough (Video)

Watch the full end-to-end tour covering every module — from broker discovery, side-by-side scoring, and live multi-currency cost estimation to real-time SPX alerts, heatmap & trade idea generation, watchlist correlation analysis, and trade journaling:

![BrokerHub Full Capabilities Walkthrough](docs/media/brokerhub-demo.gif)

> **Full HD Video (1280×720 MP4):** [Download / Watch `docs/media/brokerhub-demo.mp4`](docs/media/brokerhub-demo.mp4)

---

## What We Built & Why It Stands Out

BrokerHub is engineered around four pillars that take a trader from **choosing a broker** all the way to **tracking live markets** and **reviewing simulated execution**:

1. **Transparent Broker Scoring & Side-by-Side Comparison** — Evaluate 6 global brokers (`Interactive Brokers`, `IG`, `Saxo`, `FOREX.com`, `OANDA`, `eToro`) across weighted Trust, Fees, Markets, Support, and Platform ratings, with dedicated regional onboarding filtering (including **Available in Azerbaijan**).
2. **Real-Time Multi-Currency Cost & FX Engine** — Calculate annualized commission and overnight financing costs tailored to monthly trade volume, trade size, holding period, and asset class, converted in real time across **10 global currencies** (`USD`, `EUR`, `GBP`, `AZN`, `TRY`, `AED`, `JPY`, `CHF`, `CAD`, `AUD`) via `/api/forex`.
3. **Live Market Intelligence & Quantitative Screener** — Stream intraday and historical data for the **S&P 500 (`^GSPC`)** and **20 mega/large-cap US equities** via `/api/market`, complete with custom SPX threshold alerts, `>2%` watchlist push alerts with Web Audio chimes, CSV-exportable notification history, visual heatmap, market calendar, algorithmic **Trade Idea Generator**, multi-attribute filters, 7-day stock comparison charts, and a pairwise **Watchlist Correlation Matrix**.
4. **Simulated Trade Journal & Equity Curve** — Record past simulated entries and exits with structured rationale notes, automatic P&L math, summary KPI analytics, and a split green/red Recharts cumulative gain/loss curve.

---

## Feature Tour & Annotated Screenshots

### 1. Broker Directory & Side-by-Side Comparison

Search across scored broker profiles in real time, inspect trust/fee/platform score breakdowns, filter by regional availability (`Available in Azerbaijan`), or compare any two brokers metric by metric.

![BrokerHub Home Directory](docs/media/01-home-directory.png)
*Clean directory canvas featuring live keyword search, regional availability tags, composite `/100` scores, minimum deposit highlights, and one-click entry into side-by-side comparison.*

![Side-by-Side Broker Comparison](docs/media/02-broker-comparison.png)
*Head-to-head comparison matrix highlighting category leaders across Overall Score, Minimum Deposit, Typical Spreads, Regional Support, Asset Classes, and weighted 5-pillar score breakdowns.*

---

### 2. Annual Trading Cost Calculator & Live Currency Converter

Model yearly broker expenses from your actual trading cadence (trades per month, position size in USD, holding days, and asset class) and switch the output currency on the fly using live exchange rates from `GET /api/forex` (`ExchangeRate-API` with Yahoo Finance FX fallback).

![Cost Calculator and Live Currency Converter](docs/media/03-cost-calculator-forex.png)
*Live FX converter integrated directly beneath the annual cost leaderboard, supporting 10 currencies with one-click quick-fill buttons for your active trade size or lowest estimated yearly broker fee.*

---

### 3. 4-Question Broker Match Quiz

Answer four quick questions (**Experience**, **Budget**, **What to trade**, and **Country**) to generate a ranked Top 2 shortlist with transparent match reasoning.

![Broker Match Quiz](docs/media/04-broker-quiz.png)
*Interactive preference selector producing instant Top 2 broker recommendations tailored to onboarding eligibility, budget fit, and target asset classes.*

---

### 4. Live Market Feed: SPX Index, 30-Day Trend & Custom Alerts

Monitor the S&P 500 intraday session (`5m` interval) alongside a 30-day Recharts historical closing chart, auto-refresh controls (`15s` cadence), sound chime toggles (`Sound On`/`Sound Off`), and custom **Above / Below** SPX price-crossing alerts.

![Live SPX Market Overview](docs/media/05-live-market-overview.png)
*Intraday SPX trend chart with active threshold line, quick `+5 pts` / `-5 pts` alert offset buttons, 30-day historical performance curve, and top bar controls for Notification History, Web Audio sound effects, manual refresh, and pause/resume.*

---

### 5. Market Sentiment, Heatmap & Top Movers

Gauge market breadth (`Advancing vs. Declining`) at a glance and scan all 20 tracked stocks on a 4-tier color-intensity **Market Heatmap** where clicking any tile toggles watchlist membership.

![Market Sentiment and Heatmap](docs/media/06-live-heatmap-movers.png)
*Market breadth sentiment meter paired with a responsive 20-stock performance heatmap scaled by daily percentage move and starred watchlist indicators.*

---

### 6. Algorithmic Trade Idea Generator & Market Calendar

The **Market Calendar** surfaces upcoming earnings dates for the 5 most volatile tracked equities, while the **Trade Idea Generator** screens across all **Top 5 Sectors** (`Tech`, `Finance`, `Healthcare`, `Consumer`, `Energy`) for stocks combining **high daily volume** (above universe median, `15M+`, or `25M+` shares) with **consistent upward momentum** (7-day return, today's move, and positive session consistency).

![Trade Idea Generator with Tooltip Reasoning](docs/media/07-live-trade-ideas-tooltip.png)
*Trade Idea cards ranked by sector momentum and liquidity, featuring an interactive **Reasoning** tooltip popover detailing sector rank, relative volume multiple, and upward session consistency.*

---

### 7. Multi-Attribute Equity Screener & Watchlist Push Alerts

Filter the 20 tracked equities simultaneously by **Watchlist (`All` / `Starred`)**, **Sector**, **Market Cap** (`Mega Cap $1T+`, `Large Cap $500B–$1T`, `Under $500B`), **Daily Volume** (`Under 5M`, `5M–25M`, `25M+`), and **Dividend Yield** (`0%`, `0.01%–1.50%`, `>1.50%`). Enable **Push Alerts (>2%)** to receive browser notifications, directional toasts, Web Audio chimes, and a **Notification History** log (last 10 triggers) with **RFC-4180 CSV export**.

![20 Tracked Stocks Screener and Filters](docs/media/08-live-screener-filters.png)
*Multi-column equity table displaying Sector, Market Cap, Daily Volume, Trailing 12-Month Dividend Yield, intraday SVG sparklines, 7D performance, live price, and daily dollar/percentage moves.*

---

### 8. 7-Day Comparative Chart & Watchlist Correlation Matrix

Select any two stocks from your watchlist (or full tracked universe) to plot normalized 7-day percentage returns in Recharts, then inspect the **Correlation Matrix** to calculate the exact 7-day Pearson correlation coefficient (`-1.00` to `+1.00`) across your starred holdings.

![7-Day Stock Comparison and Correlation Matrix](docs/media/09-live-comparison-correlation.png)
*Normalized 7-day return comparison paired with an interactive N×N Pearson correlation matrix—click any off-diagonal cell to inspect pair alignment, scale gauge, and diversification insights.*

---

### 9. Trade Journal, Summary KPIs & Cumulative Performance Chart

Log simulated Long or Short trades with entry/exit prices, position sizes, and written entry/exit rationale notes. The header **Journal Summary** card and **Performance Overview** Recharts area chart automatically compute and plot your **Total Trades**, **Win Rate**, **Average Gain/Loss**, **Net Simulated P&L**, and **Avg Win / Avg Loss** breakdown.

![Trade Journal Summary and Performance Overview](docs/media/10-trade-journal.png)
*Unified Journal Summary KPI card, chronological Recharts cumulative P&L curve with `$0` baseline, live simulated trade logger with sample fill, and searchable Win/Loss trade history.*

---

## Architecture & Tech Stack

| Layer | Technology & Implementation |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Tailwind CSS v4, Lucide React icons |
| **Data Visualization** | Recharts 3 (30D SPX AreaChart, 7D Comparative LineChart, Journal Cumulative AreaChart) + custom inline SVG sparklines |
| **Backend Server** | Express 4 (`server.ts`) running Vite middleware in development and static `dist/` in production on port `3000` |
| **Live Market API** | `GET /api/market` — Yahoo Finance (`^GSPC` + 20 equities, 10s quote cache, 15m historical/dividend/market-cap cache, Nasdaq Summary fallback for Market Cap) |
| **Live Forex API** | `GET /api/forex` — ExchangeRate-API (60s cache) with Yahoo Finance FX pair fallback (`USD{CODE}=X`) |
| **Client Persistence** | `localStorage` for starred watchlist (`brokerhub_watchlist`), alert/sound settings, notification history (last 10), and simulated trade journal entries |
| **Audio Alerts** | Synthesized two-tone Web Audio API chimes (`src/utils/soundAlerts.ts`) for upward and downward price alerts |

### Project Structure

```text
├── server.ts                                # Express API (/api/market, /api/forex) + Vite dev/static host
├── src/
│   ├── App.tsx                              # Navigation router, polling engine, alert detection & state persistence
│   ├── data/brokers.ts                      # Broker profiles, cost calculator logic, quiz matcher, & shared types
│   ├── services/marketNewsService.ts        # Contextualized market wire feed generator
│   ├── utils/soundAlerts.ts                 # Web Audio API directional chimes
│   ├── screens/
│   │   ├── HomeScreen.tsx                   # Directory hero, search & quick compare
│   │   ├── BrokersScreen.tsx                # Full broker catalog with regional filter
│   │   ├── BrokerDetailScreen.tsx           # Deep-dive broker profile & 5-pillar score breakdown
│   │   ├── CompareScreen.tsx                # Side-by-side broker comparison matrix
│   │   ├── CalculatorScreen.tsx             # Yearly cost estimator + live FX converter
│   │   ├── QuizScreen.tsx                   # 4-question matching wizard
│   │   ├── LiveScreen.tsx                   # Real-time SPX, heatmap, movers, news, calendar, screener & analytics
│   │   └── TradeJournalScreen.tsx           # Simulated trade logger, summary KPIs & equity curve
│   └── components/
│       ├── TradeIdeaGenerator.tsx           # Top-5 sector volume & momentum screener with tooltip reasoning
│       ├── CorrelationMatrix.tsx            # 7-day Pearson watchlist correlation matrix & pair gauge
│       ├── StockComparisonChart.tsx         # 7-day normalized 2-stock Recharts LineChart
│       ├── NotificationHistoryModal.tsx     # Last 10 alerts viewer + RFC-4180 CSV export
│       ├── MarketCalendar.tsx               # Top 5 volatile stocks upcoming earnings schedule
│       ├── MarketNews.tsx                   # Filtered market news feed
│       ├── SpxLineChart.tsx                 # Intraday SPX chart with alert reference line
│       ├── SpxHistoryChart.tsx              # 30-day SPX historical Recharts AreaChart
│       ├── TradeJournalPerformanceChart.tsx # Cumulative trade P&L Recharts AreaChart
│       ├── StockSparkline.tsx               # Compact table/mover SVG sparklines
│       ├── BrokerCard.tsx                   # Scored broker card component
│       └── DisclaimerBanner.tsx             # Educational / non-advice disclaimer banner
└── docs/media/                              # Screenshots and walkthrough video/GIF assets
```

---

## Getting Started

### Prerequisites
- **Node.js 20+**

### Installation & Local Development

```bash
# 1. Install dependencies
npm install

# 2. Start the full-stack dev server (Express API + Vite SPA on port 3000)
npm run dev
```

Open `http://localhost:3000` in your browser.

### Build & Type-Check

```bash
# Type-check with TypeScript
npm run lint

# Build production client bundle
npm run build
```

---

## Disclaimer

Broker scoring, fee formulas, market calendar dates, simulated trade journal records, and algorithmic trade ideas are provided for **educational and demonstration purposes only**. Live equity and FX feeds rely on third-party public endpoints and may be delayed. Nothing in this application constitutes financial or investment advice.
