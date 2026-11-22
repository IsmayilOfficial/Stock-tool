import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Minus,
  Newspaper,
  RefreshCw,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { MarketStock } from '../data/brokers';
import {
  fetchMarketNews,
  MarketNewsCategory,
  MarketNewsItem,
} from '../services/marketNewsService';

interface MarketNewsProps {
  stocks: MarketStock[];
  spxChangePercent: number;
}

const CATEGORIES: Array<'All' | MarketNewsCategory> = [
  'All',
  'Macro',
  'Tech',
  'Financials',
  'Energy',
  'Consumer',
];

function formatRelativeTime(isoTimestamp: string): string {
  const diffMs = Math.max(0, Date.now() - new Date(isoTimestamp).getTime());
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function MarketNews({ stocks, spxChangePercent }: MarketNewsProps) {
  const [items, setItems] = useState<MarketNewsItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<'All' | MarketNewsCategory>('All');
  const [hasLoadedOnce, setHasLoadedOnce] = useState<boolean>(false);

  const stockMap = new Map<string, MarketStock>(
    stocks.map((stock) => [stock.symbol, stock])
  );

  const loadHeadlines = useCallback(
    async (isManualRefresh: boolean, signal?: AbortSignal) => {
      if (isManualRefresh) {
        setRefreshing(true);
      } else if (!hasLoadedOnce) {
        setLoading(true);
      }
      setError(null);

      try {
        const result = await fetchMarketNews(stocks, spxChangePercent, signal);
        setItems(result);
        setHasLoadedOnce(true);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setError(
          err instanceof Error ? err.message : 'Failed to load financial headlines.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [stocks, spxChangePercent, hasLoadedOnce]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadHeadlines(false, controller.signal);
    return () => controller.abort();
    // Refresh initial contextual headlines when first mounted; subsequent updates via Refresh button
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredItems =
    selectedCategory === 'All'
      ? items
      : items.filter((item) => item.category === selectedCategory);

  return (
    <section
      aria-label="Market News"
      className="rounded-xl border border-[#E2E6EA] bg-white p-5 sm:p-6"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-4 border-b border-[#E2E6EA]">
        <div>
          <div className="flex items-center gap-2">
            <Newspaper className="h-4 w-4 text-[#0B6B4A]" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-[#121820]">
              Market News
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#5A6573]">
            Simulated wire headlines contextualized to current index and sector moves
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Filter market news by category"
            className="inline-flex flex-wrap rounded-lg border border-[#E2E6EA] bg-[#F7F8FA] p-0.5"
          >
            {CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  aria-pressed={active}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white text-[#0B6B4A] shadow-xs'
                      : 'text-[#5A6573] hover:text-[#121820]'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => void loadHeadlines(true)}
            disabled={loading || refreshing}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#E2E6EA] bg-white px-3 text-xs font-semibold text-[#121820] hover:bg-[#F7F8FA] disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{refreshing ? 'Updating' : 'Refresh Feed'}</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="divide-y divide-[#E2E6EA]" aria-busy="true" aria-label="Loading headlines">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="py-4 space-y-2 animate-pulse">
              <div className="h-3.5 w-48 rounded bg-[#F0F2F5]" />
              <div className="h-4 w-5/6 rounded bg-[#E2E6EA]" />
              <div className="h-3.5 w-3/4 rounded bg-[#F0F2F5]" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="py-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-[#C62828]">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadHeadlines(true)}
            className="inline-flex h-9 items-center justify-center rounded-lg bg-[#0B6B4A] px-3.5 text-xs font-semibold text-white hover:bg-[#09593D] self-start sm:self-auto"
          >
            Retry
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="py-8 text-center text-sm text-[#5A6573]">
          No headlines in the {selectedCategory} category right now.
        </div>
      ) : (
        <ul className="divide-y divide-[#E2E6EA]">
          {filteredItems.map((item) => {
            const impactColor =
              item.impact === 'bullish'
                ? 'text-[#0B6B4A]'
                : item.impact === 'bearish'
                ? 'text-[#C62828]'
                : 'text-[#5A6573]';

            const impactLabel =
              item.impact === 'bullish'
                ? 'Bullish'
                : item.impact === 'bearish'
                ? 'Bearish'
                : 'Neutral';

            return (
              <li key={item.id} className="py-4 first:pt-4 last:pb-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[#5A6573]">
                    <span className="font-semibold text-[#121820]">{item.source}</span>
                    <span className="text-[#CBD2D9]" aria-hidden="true">·</span>
                    <span className="font-medium">{item.category}</span>
                    <span className="text-[#CBD2D9]" aria-hidden="true">·</span>
                    <span className="font-mono-num">
                      {formatRelativeTime(item.publishedAt)}
                    </span>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 font-semibold ${impactColor}`}
                  >
                    {item.impact === 'bullish' ? (
                      <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : item.impact === 'bearish' ? (
                      <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{impactLabel}</span>
                  </span>
                </div>

                <h3 className="mt-1.5 font-display text-sm sm:text-base font-semibold text-[#121820] leading-snug">
                  {item.headline}
                </h3>

                <p className="mt-1 text-xs sm:text-sm text-[#5A6573] leading-relaxed">
                  {item.summary}
                </p>

                {item.relatedSymbols.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    {item.relatedSymbols.map((sym) => {
                      const matched = stockMap.get(sym);
                      const pct =
                        matched && matched.previousClose !== 0
                          ? ((matched.price - matched.previousClose) /
                              matched.previousClose) *
                            100
                          : null;
                      const isUp = pct !== null && pct >= 0;

                      return (
                        <span
                          key={`${item.id}-${sym}`}
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E6EA] bg-[#F7F8FA] px-2 py-0.5 font-mono-num text-[11px]"
                        >
                          <span className="font-semibold text-[#121820]">{sym}</span>
                          {pct !== null && (
                            <span
                              className={`font-semibold ${
                                isUp ? 'text-[#0B6B4A]' : 'text-[#C62828]'
                              }`}
                            >
                              {isUp ? '+' : ''}
                              {pct.toFixed(2)}%
                            </span>
                          )}
                        </span>
                      );
                    })}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
