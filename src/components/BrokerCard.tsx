import { ChevronRight, ShieldCheck } from 'lucide-react';
import { Broker } from '../data/brokers';

interface BrokerCardProps {
  broker: Broker;
  onSelect: (brokerId: string) => void;
  subtitle?: string;
}

export function BrokerCard({ broker, onSelect, subtitle }: BrokerCardProps) {
  const azLabel =
    broker.availableInAzerbaijan === true
      ? 'Azerbaijan: Available'
      : broker.availableInAzerbaijan === false
      ? 'Outside Azerbaijan'
      : 'Azerbaijan: Unverified';

  const azClass =
    broker.availableInAzerbaijan === true
      ? 'text-[#34D399]'
      : broker.availableInAzerbaijan === null
      ? 'text-[#FBBF24]'
      : 'text-[#64748B]';

  return (
    <button
      type="button"
      onClick={() => onSelect(broker.id)}
      className="group w-full text-left rounded-xl border border-[#1E293B] bg-[#11161F] p-4 sm:p-5 transition-colors duration-150 hover:border-[#10B981]/50 hover:bg-[#161D28] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#10B981]"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          {subtitle && (
            <p className="mb-1 text-xs font-medium text-[#38BDF8]">{subtitle}</p>
          )}
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h3 className="font-display text-base font-semibold text-[#F1F5F9] group-hover:text-[#34D399] transition-colors">
              {broker.name}
            </h3>
            <span className={`text-xs font-medium ${azClass}`}>{azLabel}</span>
          </div>
          <p className="mt-1.5 text-sm text-[#94A3B8]">
            <span>Min deposit: </span>
            <span className="font-mono-num font-medium text-[#F1F5F9]">
              ${broker.minDepositUsd}
            </span>
            <span className="mx-1.5 text-[#334155]" aria-hidden="true">
              ·
            </span>
            <span>Spread: </span>
            <span className="font-mono-num font-medium text-[#F1F5F9]">
              {broker.typicalSpread}
            </span>
          </p>
          <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[#64748B]">
            <ShieldCheck className="h-3 w-3 shrink-0 text-[#38BDF8]" aria-hidden="true" />
            <span className="truncate">
              {broker.verification.regulatoryBodies.slice(0, 2).join(', ')} ·{' '}
              {broker.verification.jurisdictionStatus}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-2.5 py-1.5 text-right">
            <span className="font-mono-num text-sm font-bold text-[#34D399]">
              {broker.score}/100
            </span>
          </div>
          <ChevronRight
            className="h-4 w-4 text-[#64748B] group-hover:text-[#34D399] transition-colors"
            aria-hidden="true"
          />
        </div>
      </div>
    </button>
  );
}
