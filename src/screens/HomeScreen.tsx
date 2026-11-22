import { ArrowLeftRight, Search, X } from 'lucide-react';
import { Broker } from '../data/brokers';
import { BrokerCard } from '../components/BrokerCard';
import { DisclaimerBanner } from '../components/DisclaimerBanner';

interface HomeScreenProps {
  searchQuery: string;
  brokers: Broker[];
  onSearchChange: (query: string) => void;
  onBrokerClick: (brokerId: string) => void;
  onCompareClick: () => void;
  onViewAllBrokers: () => void;
}

export function HomeScreen({
  searchQuery,
  brokers,
  onSearchChange,
  onBrokerClick,
  onCompareClick,
  onViewAllBrokers,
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

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-[#E2E6EA] bg-[#F7F8FA] p-6 sm:p-8">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-[#0B6B4A]">BrokerHub Directory</p>
          <h1 className="mt-2 font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#121820] [text-wrap:balance]">
            Find a broker that fits your next move
          </h1>
          <p className="mt-3 text-base text-[#5A6573] leading-relaxed">
            Review scored broker profiles, check Azerbaijan onboarding availability, compare fees side by side, or estimate your annual trading costs.
          </p>
        </div>

        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A6573]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search brokers (e.g. Interactive Brokers, Saxo)"
              aria-label="Search brokers"
              className="h-11 w-full rounded-lg border border-[#E2E6EA] bg-white pl-10 pr-10 text-sm text-[#121820] placeholder:text-[#5A6573] focus:border-[#0B6B4A] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#5A6573] hover:text-[#121820]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onCompareClick}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-[#0B6B4A] bg-white px-5 text-sm font-semibold text-[#0B6B4A] transition-colors hover:bg-[#E6F3EE] whitespace-nowrap shrink-0"
          >
            <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
            <span>Compare 2 Brokers Side by Side</span>
          </button>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-baseline gap-3">
            <h2 className="font-display text-lg font-semibold text-[#121820]">
              Popular Brokers
            </h2>
            <span className="font-mono-num text-xs text-[#5A6573]">
              {filteredBrokers.length} shown
            </span>
          </div>
          <button
            type="button"
            onClick={onViewAllBrokers}
            className="text-sm font-medium text-[#0B6B4A] hover:underline whitespace-nowrap shrink-0"
          >
            Filter by region
          </button>
        </div>

        {filteredBrokers.length === 0 ? (
          <div className="rounded-xl border border-[#E2E6EA] bg-white p-8 text-center">
            <p className="text-sm font-medium text-[#121820]">
              No brokers match "{searchQuery}"
            </p>
            <p className="mt-1 text-xs text-[#5A6573]">
              Try searching by broker name or trading focus, or clear the search filter.
            </p>
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="mt-4 rounded-lg bg-[#0B6B4A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#09593D]"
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
