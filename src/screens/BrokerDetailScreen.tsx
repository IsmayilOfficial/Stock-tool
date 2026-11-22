import { ArrowLeft, ArrowLeftRight } from 'lucide-react';
import { ASSET_LABELS, Broker } from '../data/brokers';
import { DisclaimerBanner } from '../components/DisclaimerBanner';

interface BrokerDetailScreenProps {
  broker: Broker;
  onBack: () => void;
  onCompareBroker: (brokerId: string) => void;
}

export function BrokerDetailScreen({
  broker,
  onBack,
  onCompareBroker,
}: BrokerDetailScreenProps) {
  const breakdownItems = [
    { label: 'Trust (35%)', score: broker.breakdown.trust },
    { label: 'Fees (25%)', score: broker.breakdown.fees },
    { label: 'Markets (20%)', score: broker.breakdown.markets },
    { label: 'Support (10%)', score: broker.breakdown.support },
    { label: 'Platforms (10%)', score: broker.breakdown.platforms },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#E2E6EA] bg-white px-3.5 text-sm font-medium text-[#121820] hover:bg-[#F7F8FA] whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back</span>
        </button>

        <button
          type="button"
          onClick={() => onCompareBroker(broker.id)}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0B6B4A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#09593D] whitespace-nowrap shrink-0"
        >
          <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
          <span>Compare {broker.name}</span>
        </button>
      </div>

      <section className="rounded-xl border border-[#E2E6EA] bg-white p-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[#0B6B4A]">{broker.bestFor}</p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#121820]">
              {broker.name}
            </h1>
          </div>
          <div className="self-start rounded-lg bg-[#E6F3EE] px-3.5 py-2">
            <span className="font-mono-num text-lg font-bold text-[#0B6B4A]">
              {broker.score}/100
            </span>
          </div>
        </div>

        <p className="mt-4 text-base text-[#5A6573] leading-relaxed max-w-3xl">
          {broker.overview}
        </p>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-[#E2E6EA] pt-5 text-sm">
          <div>
            <p className="text-xs text-[#5A6573]">Minimum Deposit</p>
            <p className="mt-0.5 font-mono-num font-semibold text-[#121820]">
              ${broker.minDepositUsd}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5A6573]">Typical Spread</p>
            <p className="mt-0.5 font-mono-num font-semibold text-[#121820]">
              {broker.typicalSpread}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5A6573]">Supported Assets</p>
            <p className="mt-0.5 font-medium text-[#121820]">
              {broker.supportedAssets.map((a) => ASSET_LABELS[a]).join(' · ')}
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-[#E2E6EA] bg-white p-6">
          <h2 className="font-display text-lg font-semibold text-[#121820]">
            Score Breakdown
          </h2>
          <p className="mt-1 text-xs text-[#5A6573]">
            Weighted evaluation across five core categories
          </p>

          <div className="mt-5 space-y-4">
            {breakdownItems.map((item) => (
              <div key={item.label}>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-[#121820]">{item.label}</span>
                  <span className="font-mono-num font-semibold text-[#0B6B4A]">
                    {item.score}/100
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#E6F3EE]">
                  <div
                    className="h-full rounded-full bg-[#0B6B4A]"
                    style={{ width: `${item.score}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-[#E2E6EA] bg-[#F7F8FA] p-6 flex flex-col justify-between gap-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#121820]">
              For users in Azerbaijan
            </h2>
            <p
              className={`mt-2 text-sm font-semibold ${
                broker.availableInAzerbaijan ? 'text-[#0B6B4A]' : 'text-[#5A6573]'
              }`}
            >
              {broker.availableInAzerbaijan
                ? 'Status: Available in Azerbaijan'
                : 'Status: Not available in Azerbaijan'}
            </p>
            <p className="mt-3 text-sm text-[#5A6573] leading-relaxed">
              {broker.azerbaijanNotes}
            </p>
          </div>

          <div className="border-t border-[#E2E6EA] pt-4 text-sm">
            <div className="flex items-center justify-between gap-4">
              <span className="text-[#5A6573]">Supported countries</span>
              <span className="font-medium text-[#121820] text-right">
                {broker.supportedCountries.join(', ')}
              </span>
            </div>
          </div>
        </section>
      </div>

      <DisclaimerBanner />
    </div>
  );
}
