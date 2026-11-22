import { MarketStock } from '../data/brokers';

export type MarketNewsCategory =
  | 'Macro'
  | 'Tech'
  | 'Financials'
  | 'Energy'
  | 'Consumer';

export type MarketNewsImpact = 'bullish' | 'bearish' | 'neutral';

export interface MarketNewsItem {
  id: string;
  headline: string;
  summary: string;
  source: string;
  publishedAt: string;
  category: MarketNewsCategory;
  impact: MarketNewsImpact;
  relatedSymbols: string[];
}

function getPercentMove(stock: MarketStock): number {
  if (stock.previousClose === 0) return 0;
  return ((stock.price - stock.previousClose) / stock.previousClose) * 100;
}

function formatSignedPct(pct: number): string {
  const sign = pct >= 0 ? '+' : '';
  return `${sign}${pct.toFixed(2)}%`;
}

function findStock(stocks: MarketStock[], symbol: string): MarketStock | undefined {
  return stocks.find((s) => s.symbol === symbol);
}

export async function fetchMarketNews(
  stocks: MarketStock[],
  spxChangePercent: number,
  signal?: AbortSignal
): Promise<MarketNewsItem[]> {
  await new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, 240);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });

  const now = Date.now();
  const minutesAgo = (mins: number) => new Date(now - mins * 60_000).toISOString();

  const sortedByMove = [...stocks].sort(
    (a, b) => Math.abs(getPercentMove(b)) - Math.abs(getPercentMove(a))
  );
  const topGainer =
    [...stocks].sort((a, b) => getPercentMove(b) - getPercentMove(a))[0] ?? null;
  const topDecliner =
    [...stocks].sort((a, b) => getPercentMove(a) - getPercentMove(b))[0] ?? null;
  const topMover = sortedByMove[0] ?? null;

  const nvda = findStock(stocks, 'NVDA');
  const avgo = findStock(stocks, 'AVGO');
  const amd = findStock(stocks, 'AMD');
  const aapl = findStock(stocks, 'AAPL');
  const msft = findStock(stocks, 'MSFT');
  const jpm = findStock(stocks, 'JPM');
  const v = findStock(stocks, 'V');
  const xom = findStock(stocks, 'XOM');
  const cost = findStock(stocks, 'COST');
  const hd = findStock(stocks, 'HD');

  const spxPositive = spxChangePercent >= 0;
  const advancing = stocks.filter((s) => getPercentMove(s) >= 0).length;
  const declining = stocks.length - advancing;

  const semiBasket = [nvda, avgo, amd].filter((s): s is MarketStock => Boolean(s));
  const semiAvgMove =
    semiBasket.length > 0
      ? semiBasket.reduce((acc, s) => acc + getPercentMove(s), 0) / semiBasket.length
      : 0;

  const finBasket = [jpm, v].filter((s): s is MarketStock => Boolean(s));
  const finAvgMove =
    finBasket.length > 0
      ? finBasket.reduce((acc, s) => acc + getPercentMove(s), 0) / finBasket.length
      : 0;

  const xomMove = xom ? getPercentMove(xom) : 0;
  const consumerBasket = [cost, hd].filter((s): s is MarketStock => Boolean(s));
  const consumerAvgMove =
    consumerBasket.length > 0
      ? consumerBasket.reduce((acc, s) => acc + getPercentMove(s), 0) /
        consumerBasket.length
      : 0;

  const headlines: MarketNewsItem[] = [
    {
      id: 'news-spx-breadth',
      headline: spxPositive
        ? `S&P 500 advances ${formatSignedPct(spxChangePercent)} as ${advancing} of ${stocks.length} tracked blue chips trade higher`
        : `S&P 500 slips ${formatSignedPct(spxChangePercent)} while ${declining} of ${stocks.length} tracked components face selling pressure`,
      summary: spxPositive
        ? 'Institutional flows leaned into large-cap equities after Treasury yields stabilized near session lows, supporting broad index breadth.'
        : 'Portfolio managers trimmed risk exposure across rate-sensitive sectors as macro positioning tightened ahead of upcoming economic prints.',
      source: 'Reuters Markets',
      publishedAt: minutesAgo(12),
      category: 'Macro',
      impact: spxPositive ? 'bullish' : 'bearish',
      relatedSymbols: topMover ? [topMover.symbol] : ['AAPL', 'MSFT'],
    },
    {
      id: 'news-semis',
      headline:
        semiAvgMove >= 0
          ? `Semiconductor names climb on data-center demand; NVDA (${nvda ? formatSignedPct(getPercentMove(nvda)) : '+0.00%'}) and AVGO pace chip rally`
          : `Chipmakers pull back as traders lock in gains across NVDA (${nvda ? formatSignedPct(getPercentMove(nvda)) : '0.00%'}) and peers`,
      summary:
        semiAvgMove >= 0
          ? 'Channel checks point to resilient hyperscaler capex into year-end, lifting high-beta AI hardware and networking suppliers.'
          : 'Options desks noted elevated short-term hedging in semiconductor leaders following multi-week outperformance.',
      source: 'Bloomberg Wire',
      publishedAt: minutesAgo(28),
      category: 'Tech',
      impact: semiAvgMove >= 0 ? 'bullish' : 'bearish',
      relatedSymbols: ['NVDA', 'AVGO', 'AMD'],
    },
    {
      id: 'news-top-mover',
      headline:
        topGainer && getPercentMove(topGainer) > 0.25
          ? `${topGainer.name} (${topGainer.symbol}) leads large-cap gainers at ${formatSignedPct(getPercentMove(topGainer))}`
          : topDecliner
          ? `${topDecliner.name} (${topDecliner.symbol}) lags session tape at ${formatSignedPct(getPercentMove(topDecliner))}`
          : 'Large-cap equities trade in tight ranges amid balanced order flow',
      summary:
        topGainer && getPercentMove(topGainer) > 0.25
          ? `Steady institutional accumulation pushed ${topGainer.symbol} to $${topGainer.price.toFixed(2)}, outpacing the broader benchmark on above-average turnover.`
          : 'Active desks cited systematic rebalancing between momentum and defensive allocations across major index heavyweights.',
      source: 'MarketWatch',
      publishedAt: minutesAgo(45),
      category: 'Tech',
      impact:
        topGainer && getPercentMove(topGainer) > 0.25 ? 'bullish' : 'neutral',
      relatedSymbols: [
        ...(topGainer ? [topGainer.symbol] : []),
        ...(topDecliner && topDecliner.symbol !== topGainer?.symbol
          ? [topDecliner.symbol]
          : []),
      ].slice(0, 3),
    },
    {
      id: 'news-financials',
      headline:
        finAvgMove >= 0
          ? 'Major U.S. banks and payment networks firm up on steepening yield curve outlook'
          : 'Financials and card networks ease as net-interest margin forecasts stay in focus',
      summary:
        finAvgMove >= 0
          ? 'Analysts highlighted healthy consumer credit metrics and steady investment-banking pipelines heading into next quarter.'
          : 'Traders reassessed credit-spread sensitivity and loan growth expectations across money-center banks and payment processors.',
      source: 'Financial Times',
      publishedAt: minutesAgo(67),
      category: 'Financials',
      impact: finAvgMove >= 0 ? 'bullish' : 'bearish',
      relatedSymbols: ['JPM', 'V', 'MA'],
    },
    {
      id: 'news-megacap-cloud',
      headline:
        'Enterprise cloud & device ecosystems anchor mega-cap tech allocations',
      summary: `Desk commentary flagged steady institutional support around ${
        aapl ? `AAPL ($${aapl.price.toFixed(2)})` : 'AAPL'
      } and ${
        msft ? `MSFT ($${msft.price.toFixed(2)})` : 'MSFT'
      } as investors prioritize recurring software and services cash flow.`,
      source: 'WSJ Markets',
      publishedAt: minutesAgo(95),
      category: 'Tech',
      impact:
        aapl && msft && getPercentMove(aapl) + getPercentMove(msft) >= 0
          ? 'bullish'
          : 'neutral',
      relatedSymbols: ['AAPL', 'MSFT', 'GOOGL'],
    },
    {
      id: 'news-energy',
      headline:
        xomMove >= 0
          ? `Energy shares gain ground (${xom ? formatSignedPct(xomMove) : '+0.00%'} on XOM) as crude futures steady`
          : `Energy complex softens (${xom ? formatSignedPct(xomMove) : '0.00%'} on XOM) alongside easing crude benchmarks`,
      summary:
        xomMove >= 0
          ? 'Supply discipline headlines and refinery utilization data helped integrated producers outperform defensive utilities.'
          : 'Higher global inventory estimates weighed on front-month energy contracts, prompting modest rotation out of oil majors.',
      source: 'Reuters Markets',
      publishedAt: minutesAgo(130),
      category: 'Energy',
      impact: xomMove >= 0 ? 'bullish' : 'bearish',
      relatedSymbols: ['XOM'],
    },
    {
      id: 'news-consumer',
      headline:
        consumerAvgMove >= 0
          ? 'Warehouse retail and home-improvement leaders attract defensive consumer bids'
          : 'Consumer retail names trade mixed as shoppers stay selective on big-ticket spend',
      summary:
        'Updated foot-traffic trackers show resilient membership renewal rates at wholesale clubs even as discretionary categories diverge.',
      source: 'CNBC Pro',
      publishedAt: minutesAgo(168),
      category: 'Consumer',
      impact: consumerAvgMove >= 0 ? 'bullish' : 'neutral',
      relatedSymbols: ['COST', 'HD', 'PG'],
    },
    {
      id: 'news-rates-macro',
      headline:
        'Bond desks watch upcoming inflation and labor gauges for Fed policy path clarity',
      summary:
        'Fixed-income strategists expect modest cross-asset volatility around upcoming macro releases, keeping equity index hedging active.',
      source: 'Bloomberg Wire',
      publishedAt: minutesAgo(215),
      category: 'Macro',
      impact: 'neutral',
      relatedSymbols: ['JPM', 'AMZN'],
    },
  ];

  return headlines;
}
