import {
  Activity,
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  Briefcase,
  Calculator,
  Search,
  X,
} from 'lucide-react';
import { Broker, MarketSnapshot } from '../data/brokers';
import { BrokerCard } from '../components/BrokerCard';
import { DisclaimerBanner } from '../components/DisclaimerBanner';

interface HomeScreenProps {
  searchQuery: string;
  brokers: Broker[];
  marketData?: MarketSnapshot | null;
  onSearchChange: (query: string) => void;
  onBrokerClick: (brokerId: string) => void;
  onCompareClick: () => void;
  onViewAllBrokers: () => void;
  onNavigateTab?: (
    tab: 'brokers' | 'calculator' | 'quiz' | 'live' | 'portfolio' | 'journal'
  ) => void;
}

export function HomeScreen({
  searchQuery,
  brokers,
  marketData,
  onSearchChange,
  onBrokerClick,
  onCompareClick,
  onViewAllBrokers,
  onNavigateTab,
}: HomeScreenProps) {
  const trimmed = searchQuery.trim().toLowerCase();
  const filteredBrokers = trimmed
    ? brokers.filter(
        (b) =>
          b.name.toLowerCase().includes(trimmed) ||
          b.bestFor.toLowerCase().includes(trimmed) ||
          b.overview.toLowerCase().includes(trimmed)
      )
    : brokers;

  const spx = marketData?.spx;
  const spxDelta = spx ? spx.price - spx.previousClose : 0;
  const spxPct =
    spx && spx.previousClose > 0 ? (spxDelta / spx.previousClose) * 100 : 0;

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-[#1E293B] bg-[#11161F] p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#34D399]">
                BrokerHub 2.0 Terminal
              </span>
              <span className="rounded border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-2 py-0.5 font-mono-num text-[10px] font-semibold text-[#38BDF8]">
                Quant Research · Portfolio · Verified Brokers
              </span>
            </div>
            <h1 className="mt-2 font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#F1F5F9] [text-wrap:balance]">
              Institutional-grade market intelligence and broker research
            </h1>
            <p className="mt-3 text-sm sm:text-base text-[#94A3B8] leading-relaxed">
              Screen 20 equities across technical indicators, inspect explainable setups with invalidation bounds, manage simulated multi-asset portfolios, size risk with ATR stops, audit trade expectancy, and compare regulated brokers.
            </p>
          </div>

          {spx && (
            <button
              type="button"
              onClick={() => onNavigateTab?.('live')}
              className="self-start rounded-xl border border-[#1E293B] bg-[#161D28] px-4 py-3 text-left hover:border-[#10B981]/50 transition-colors shrink-0"
            >
              <div className="flex items-center gap-2 text-[11px] font-medium text-[#94A3B8]">
                <Activity className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                <span>S&amp;P 500 ({marketData?.session?.nyTimeLabel ?? 'Live'})</span>
              </div>
              <div className="mt-1 flex items-baseline gap-2.5 font-mono-num">
                <span className="text-lg font-bold text-[#F1F5F9]">
                  {spx.price.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
                <span
                  className={`text-xs font-semibold ${
                    spxDelta >= 0 ? 'text-[#34D399]' : 'text-[#FB7185]'
                  }`}
                >
                  {spxDelta >= 0 ? '+' : ''}
                  {spxPct.toFixed(2)}%
                </span>
              </div>
            </button>
          )}
        </div>

        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search brokers (e.g. Interactive Brokers, Saxo, OANDA)"
              aria-label="Search brokers"
              className="h-11 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] pl-10 pr-10 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#10B981] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#94A3B8] hover:text-[#F1F5F9]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onCompareClick}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#10B981] px-5 text-sm font-semibold text-[#06130E] transition-colors hover:bg-[#34D399] whitespace-nowrap shrink-0"
          >
            <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
            <span>Compare 2 Brokers Side by Side</span>
          </button>
        </div>

        {onNavigateTab && (
          <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-3 pt-5 border-t border-[#1E293B]">
            <button
              type="button"
              onClick={() => onNavigateTab('live')}
              className="rounded-lg border border-[#1E293B] bg-[#161D28] p-3 text-left hover:border-[#10B981]/50 transition-colors"
            >
              <BarChart3 className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
              <p className="mt-2 font-display text-xs font-semibold text-[#F1F5F9]">
                Screener &amp; Research
              </p>
              <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                11 filters, RSI/MACD, RVOL &amp; correlation
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('portfolio')}
              className="rounded-lg border border-[#1E293B] bg-[#161D28] p-3 text-left hover:border-[#38BDF8]/50 transition-colors"
            >
              <Briefcase className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
              <p className="mt-2 font-display text-xs font-semibold text-[#F1F5F9]">
                Portfolio &amp; Risk
              </p>
              <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                Cost basis, realized P&amp;L &amp; HHI exposure
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('calculator')}
              className="rounded-lg border border-[#1E293B] bg-[#161D28] p-3 text-left hover:border-[#10B981]/50 transition-colors"
            >
              <Calculator className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
              <p className="mt-2 font-display text-xs font-semibold text-[#F1F5F9]">
                Costs &amp; 2× ATR Sizer
              </p>
              <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                Annual broker fees, FX &amp; position sizing
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('journal')}
              className="rounded-lg border border-[#1E293B] bg-[#161D28] p-3 text-left hover:border-[#F59E0B]/50 transition-colors"
            >
              <BookOpen className="h-4 w-4 text-[#FBBF24]" aria-hidden="true" />
              <p className="mt-2 font-display text-xs font-semibold text-[#F1F5F9]">
                Trade Journal
              </p>
              <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                Profit factor, expectancy &amp; equity curve
              </p>
            </button>
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-baseline gap-3">
            <h2 className="font-display text-lg font-semibold text-[#F1F5F9]">
              Scored Global Brokers
            </h2>
            <span className="font-mono-num text-xs text-[#94A3B8]">
              {filteredBrokers.length} shown
            </span>
          </div>
          <button
            type="button"
            onClick={onViewAllBrokers}
            className="text-sm font-medium text-[#34D399] hover:underline whitespace-nowrap shrink-0"
          >
            Configure weights &amp; region
          </button>
        </div>

        {filteredBrokers.length === 0 ? (
          <div className="rounded-xl border border-[#1E293B] bg-[#11161F] p-8 text-center">
            <p className="text-sm font-medium text-[#F1F5F9]">
              No brokers match &quot;{searchQuery}&quot;
            </p>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Try searching by broker name or trading focus, or clear the search filter.
            </p>
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="mt-4 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#06130E] hover:bg-[#34D399]"
            >
              Reset Search
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredBrokers.map((broker) => (
              <BrokerCard
                key={broker.id}
                broker={broker}
                onSelect={onBrokerClick}
              />
            ))}
          </div>
        )}
      </section>

      <DisclaimerBanner />
    </div>
  );
}
