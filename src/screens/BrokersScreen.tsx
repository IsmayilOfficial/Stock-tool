import { ArrowLeftRight, Check } from 'lucide-react';
import { Broker } from '../data/brokers';
import { BrokerCard } from '../components/BrokerCard';
import { DisclaimerBanner } from '../components/DisclaimerBanner';

interface BrokersScreenProps {
  brokers: Broker[];
  onlyAzerbaijan: boolean;
  onToggleAzerbaijan: (enabled: boolean) => void;
  onBrokerClick: (brokerId: string) => void;
  onCompareClick: () => void;
}

export function BrokersScreen({
  brokers,
  onlyAzerbaijan,
  onToggleAzerbaijan,
  onBrokerClick,
  onCompareClick,
}: BrokersScreenProps) {
  const displayed = onlyAzerbaijan
    ? brokers.filter((b) => b.availableInAzerbaijan)
    : brokers;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#E2E6EA] pb-5">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#121820]">
            All Brokers
          </h1>
          <p className="mt-1 text-sm text-[#5A6573]">
            {displayed.length} of {brokers.length} scored broker profiles
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onToggleAzerbaijan(!onlyAzerbaijan)}
            aria-pressed={onlyAzerbaijan}
            className={`inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              onlyAzerbaijan
                ? 'border-[#0B6B4A] bg-[#E6F3EE] text-[#0B6B4A]'
                : 'border-[#E2E6EA] bg-white text-[#121820] hover:bg-[#F7F8FA]'
            }`}
          >
            {onlyAzerbaijan && <Check className="h-4 w-4" aria-hidden="true" />}
            <span>Available in Azerbaijan</span>
          </button>

          <button
            type="button"
            onClick={onCompareClick}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#E2E6EA] bg-white px-4 text-sm font-semibold text-[#0B6B4A] transition-colors hover:bg-[#E6F3EE] hover:border-[#0B6B4A]/40 whitespace-nowrap shrink-0"
          >
            <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
            <span>Compare</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {displayed.map((broker) => (
          <BrokerCard
            key={broker.id}
            broker={broker}
            onSelect={onBrokerClick}
          />
        ))}
      </div>

      <DisclaimerBanner />
    </div>
  );
}
