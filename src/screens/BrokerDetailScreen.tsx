import { ArrowLeft, ArrowLeftRight, ExternalLink, ShieldCheck } from 'lucide-react';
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
    { label: 'Trust & Regulation (35%)', score: broker.breakdown.trust },
    { label: 'Trading Fees (25%)', score: broker.breakdown.fees },
    { label: 'Market Breadth (20%)', score: broker.breakdown.markets },
    { label: 'Client Support (10%)', score: broker.breakdown.support },
    { label: 'Platform Tech (10%)', score: broker.breakdown.platforms },
  ];

  const azStatusLabel =
    broker.availableInAzerbaijan === true
      ? 'Status: Available in Azerbaijan'
      : broker.availableInAzerbaijan === false
      ? 'Status: Outside Azerbaijan (Unsupported)'
      : 'Status: Unverified in Azerbaijan';

  const azStatusClass =
    broker.availableInAzerbaijan === true
      ? 'text-[#34D399]'
      : broker.availableInAzerbaijan === null
      ? 'text-[#FBBF24]'
      : 'text-[#FB7185]';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#1E293B] bg-[#11161F] px-3.5 text-sm font-medium text-[#F1F5F9] hover:border-[#2B384B] whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back</span>
        </button>

        <button
          type="button"
          onClick={() => onCompareBroker(broker.id)}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#10B981] px-4 text-sm font-semibold text-[#06130E] transition-colors hover:bg-[#34D399] whitespace-nowrap shrink-0"
        >
          <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
          <span>Compare {broker.name}</span>
        </button>
      </div>

      <section className="rounded-xl border border-[#1E293B] bg-[#11161F] p-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[#34D399]">{broker.bestFor}</p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#F1F5F9]">
              {broker.name}
            </h1>
          </div>
          <div className="self-start rounded-lg border border-[#10B981]/35 bg-[#10B981]/10 px-3.5 py-2">
            <span className="font-mono-num text-lg font-bold text-[#34D399]">
              {broker.score}/100
            </span>
          </div>
        </div>

        <p className="mt-4 text-base text-[#94A3B8] leading-relaxed max-w-3xl">
          {broker.overview}
        </p>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-[#1E293B] pt-5 text-sm">
          <div>
            <p className="text-xs text-[#94A3B8]">Minimum Deposit</p>
            <p className="mt-0.5 font-mono-num font-semibold text-[#F1F5F9]">
              ${broker.minDepositUsd}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#94A3B8]">Typical Spread</p>
            <p className="mt-0.5 font-mono-num font-semibold text-[#F1F5F9]">
              {broker.typicalSpread}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#94A3B8]">Supported Assets</p>
            <p className="mt-0.5 font-medium text-[#F1F5F9]">
              {broker.supportedAssets.map((a) => ASSET_LABELS[a]).join(' · ')}
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-[#1E293B] bg-[#11161F] p-6">
          <h2 className="font-display text-lg font-semibold text-[#F1F5F9]">
            Score Breakdown
          </h2>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Baseline weighted evaluation across five core institutional categories
          </p>

          <div className="mt-5 space-y-4">
            {breakdownItems.map((item) => (
              <div key={item.label}>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-[#F1F5F9]">{item.label}</span>
                  <span className="font-mono-num font-semibold text-[#34D399]">
                    {item.score}/100
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#1E293B]">
                  <div
                    className="h-full rounded-full bg-[#10B981]"
                    style={{ width: `${item.score}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-[#1E293B] bg-[#161D28] p-6 flex flex-col justify-between gap-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F1F5F9]">
              Country Eligibility &amp; Azerbaijan Onboarding
            </h2>
            <p className={`mt-2 text-sm font-semibold ${azStatusClass}`}>
              {azStatusLabel}
            </p>
            <p className="mt-3 text-sm text-[#94A3B8] leading-relaxed">
              {broker.azerbaijanNotes}
            </p>
          </div>

          <div className="border-t border-[#1E293B] pt-4 text-sm space-y-2">
            <div className="flex items-center justify-between gap-4">
              <span className="text-[#94A3B8]">Verified countries</span>
              <span className="font-medium text-[#F1F5F9] text-right">
                {broker.supportedCountries.join(', ')}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-[#94A3B8]">Policy status</span>
              <span className="font-mono-num text-xs font-semibold text-[#38BDF8]">
                {broker.verification.jurisdictionStatus}
              </span>
            </div>
          </div>
        </section>
      </div>

      <section
        aria-label="Regulatory and Fee Verification"
        className="rounded-xl border border-[#1E293B] bg-[#11161F] p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E293B] pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-[#F1F5F9]">
              Regulatory &amp; Pricing Verification
            </h2>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="font-mono-num text-[#94A3B8]">
              Verified {broker.verification.verificationDate}
            </span>
            <a
              href={broker.verification.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[#38BDF8] hover:underline"
            >
              <span>Official Schedule</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="rounded-lg border border-[#1E293B] bg-[#161D28] p-4 space-y-1.5">
            <p className="font-semibold text-[#F1F5F9]">Regulatory Authorities</p>
            <p className="font-mono-num text-[#34D399]">
              {broker.verification.regulatoryBodies.join(' · ')}
            </p>
            <p className="text-[#94A3B8] pt-1">
              Funding &amp; rails: {broker.verification.fundingOptionsNote}
            </p>
          </div>

          <div className="rounded-lg border border-[#1E293B] bg-[#161D28] p-4 space-y-1.5">
            <p className="font-semibold text-[#F1F5F9]">Commission &amp; Financing Terms</p>
            <p className="text-[#94A3B8]">{broker.verification.commissionModelNote}</p>
            <p className="text-[#94A3B8] pt-1">
              Overnight financing: {broker.verification.overnightFeeNote}
            </p>
          </div>
        </div>
      </section>

      <DisclaimerBanner />
    </div>
  );
}
