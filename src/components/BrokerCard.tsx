import { ChevronRight } from 'lucide-react';
import { Broker } from '../data/brokers';

interface BrokerCardProps {
  broker: Broker;
  onSelect: (brokerId: string) => void;
  subtitle?: string;
}

export function BrokerCard({ broker, onSelect, subtitle }: BrokerCardProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(broker.id)}
      className="group w-full text-left rounded-xl border border-[#E2E6EA] bg-white p-4 sm:p-5 transition-colors duration-150 hover:border-[#0B6B4A]/50 hover:bg-[#F7F8FA]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B6B4A]"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          {subtitle && (
            <p className="mb-1 text-xs font-medium text-[#5A6573]">{subtitle}</p>
          )}
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h3 className="font-display text-base font-semibold text-[#121820] group-hover:text-[#0B6B4A] transition-colors">
              {broker.name}
            </h3>
            <span className="text-xs font-medium text-[#5A6573]">
              {broker.availableInAzerbaijan ? 'Available in Azerbaijan' : 'Outside Azerbaijan'}
            </span>
          </div>
          <p className="mt-1.5 text-sm text-[#5A6573]">
            <span>Min deposit: </span>
            <span className="font-mono-num font-medium text-[#121820]">
              ${broker.minDepositUsd}
            </span>
            <span className="mx-1.5 text-[#CBD2D9]" aria-hidden="true">·</span>
            <span>Spread: </span>
            <span className="font-mono-num font-medium text-[#121820]">
              {broker.typicalSpread}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="rounded-lg bg-[#E6F3EE] px-2.5 py-1.5 text-right">
            <span className="font-mono-num text-sm font-bold text-[#0B6B4A]">
              {broker.score}/100
            </span>
          </div>
          <ChevronRight
            className="h-4 w-4 text-[#5A6573] group-hover:text-[#0B6B4A] transition-colors"
            aria-hidden="true"
          />
        </div>
      </div>
    </button>
  );
}
