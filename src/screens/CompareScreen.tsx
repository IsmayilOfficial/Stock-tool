import { useMemo, useState } from 'react';
import { ArrowLeft, ChevronDown, ExternalLink, RotateCcw, SlidersHorizontal } from 'lucide-react';
import {
  ASSET_LABELS,
  Broker,
  DEFAULT_SCORING_WEIGHTS,
  ScoringWeights,
  getBrokersWithWeights,
  normalizeWeights,
} from '../data/brokers';
import { DisclaimerBanner } from '../components/DisclaimerBanner';

interface CompareScreenProps {
  allBrokers: Broker[];
  brokerA: Broker;
  brokerB: Broker;
  onSelectBrokerA: (id: string) => void;
  onSelectBrokerB: (id: string) => void;
  onBack: () => void;
  onBrokerClick: (id: string) => void;
}

interface MetricRow {
  label: string;
  valueA: string;
  valueB: string;
  numericPair?: [number, number];
  lowerIsBetter?: boolean;
}

function formatAzerbaijanEligibility(val: boolean | null): string {
  if (val === true) return 'Yes (Verified)';
  if (val === false) return 'No (Unsupported)';
  return 'Unverified';
}

export function CompareScreen({
  allBrokers,
  brokerA,
  brokerB,
  onSelectBrokerA,
  onSelectBrokerB,
  onBack,
  onBrokerClick,
}: CompareScreenProps) {
  const [weights, setWeights] = useState<ScoringWeights>(DEFAULT_SCORING_WEIGHTS);
  const [showWeights, setShowWeights] = useState(false);

  const normalized = useMemo(() => normalizeWeights(weights), [weights]);
  const weightedList = useMemo(() => getBrokersWithWeights(weights), [weights]);

  const scoredA = weightedList.find((b) => b.id === brokerA.id) ?? brokerA;
  const scoredB = weightedList.find((b) => b.id === brokerB.id) ?? brokerB;

  const overviewRows: MetricRow[] = [
    {
      label: 'Weighted Overall Score',
      valueA: `${scoredA.score}/100`,
      valueB: `${scoredB.score}/100`,
      numericPair: [scoredA.score, scoredB.score],
    },
    {
      label: 'Min Deposit',
      valueA: `$${scoredA.minDepositUsd}`,
      valueB: `$${scoredB.minDepositUsd}`,
      numericPair: [scoredA.minDepositUsd, scoredB.minDepositUsd],
      lowerIsBetter: true,
    },
    {
      label: 'Typical Spread / Pricing',
      valueA: scoredA.typicalSpread,
      valueB: scoredB.typicalSpread,
    },
    {
      label: 'In Azerbaijan',
      valueA: formatAzerbaijanEligibility(scoredA.availableInAzerbaijan),
      valueB: formatAzerbaijanEligibility(scoredB.availableInAzerbaijan),
    },
    {
      label: 'Jurisdiction Verification',
      valueA: scoredA.verification.jurisdictionStatus,
      valueB: scoredB.verification.jurisdictionStatus,
    },
    {
      label: 'Regulatory Bodies',
      valueA: scoredA.verification.regulatoryBodies.join(', '),
      valueB: scoredB.verification.regulatoryBodies.join(', '),
    },
    {
      label: 'Supported Assets',
      valueA: scoredA.supportedAssets.map((a) => ASSET_LABELS[a]).join(', '),
      valueB: scoredB.supportedAssets.map((a) => ASSET_LABELS[a]).join(', '),
    },
    {
      label: 'Commission Model',
      valueA: scoredA.verification.commissionModelNote,
      valueB: scoredB.verification.commissionModelNote,
    },
    {
      label: 'Overnight Fee Policy',
      valueA: scoredA.verification.overnightFeeNote,
      valueB: scoredB.verification.overnightFeeNote,
    },
    {
      label: 'Verification Date',
      valueA: scoredA.verification.verificationDate,
      valueB: scoredB.verification.verificationDate,
    },
  ];

  const breakdownRows: MetricRow[] = [
    {
      label: `Trust (${normalized.trust.toFixed(0)}%)`,
      valueA: `${scoredA.breakdown.trust}/100`,
      valueB: `${scoredB.breakdown.trust}/100`,
      numericPair: [scoredA.breakdown.trust, scoredB.breakdown.trust],
    },
    {
      label: `Fees (${normalized.fees.toFixed(0)}%)`,
      valueA: `${scoredA.breakdown.fees}/100`,
      valueB: `${scoredB.breakdown.fees}/100`,
      numericPair: [scoredA.breakdown.fees, scoredB.breakdown.fees],
    },
    {
      label: `Markets (${normalized.markets.toFixed(0)}%)`,
      valueA: `${scoredA.breakdown.markets}/100`,
      valueB: `${scoredB.breakdown.markets}/100`,
      numericPair: [scoredA.breakdown.markets, scoredB.breakdown.markets],
    },
    {
      label: `Support (${normalized.support.toFixed(0)}%)`,
      valueA: `${scoredA.breakdown.support}/100`,
      valueB: `${scoredB.breakdown.support}/100`,
      numericPair: [scoredA.breakdown.support, scoredB.breakdown.support],
    },
    {
      label: `Platforms (${normalized.platforms.toFixed(0)}%)`,
      valueA: `${scoredA.breakdown.platforms}/100`,
      valueB: `${scoredB.breakdown.platforms}/100`,
      numericPair: [scoredA.breakdown.platforms, scoredB.breakdown.platforms],
    },
  ];

  const renderMetricRows = (rows: MetricRow[]) =>
    rows.map((row) => {
      let aWins = false;
      let bWins = false;
      if (row.numericPair) {
        const [aVal, bVal] = row.numericPair;
        if (row.lowerIsBetter) {
          aWins = aVal < bVal;
          bWins = bVal < aVal;
        } else {
          aWins = aVal > bVal;
          bWins = bVal > aVal;
        }
      }

      return (
        <tr key={row.label} className="border-t border-[#1E293B]">
          <td className="py-3 pr-4 text-xs sm:text-sm font-medium text-[#94A3B8] align-top">
            {row.label}
          </td>
          <td
            className={`py-3 px-4 text-right text-xs sm:text-sm font-mono-num align-top ${
              aWins ? 'font-bold text-[#34D399]' : 'text-[#F1F5F9]'
            }`}
          >
            {row.valueA}
          </td>
          <td
            className={`py-3 pl-4 text-right text-xs sm:text-sm font-mono-num align-top ${
              bWins ? 'font-bold text-[#34D399]' : 'text-[#F1F5F9]'
            }`}
          >
            {row.valueB}
          </td>
        </tr>
      );
    });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#1E293B] bg-[#11161F] px-3.5 text-sm font-medium text-[#F1F5F9] hover:border-[#2B384B] whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back</span>
        </button>
        <h1 className="font-display text-xl sm:text-2xl font-bold text-[#F1F5F9]">
          Side-by-Side Broker Comparison
        </h1>
        <button
          type="button"
          onClick={() => setShowWeights((prev) => !prev)}
          aria-expanded={showWeights}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#1E293B] bg-[#11161F] px-3.5 text-xs font-semibold text-[#38BDF8] hover:border-[#38BDF8]/50 whitespace-nowrap shrink-0"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{showWeights ? 'Hide Weights' : 'Adjust Weights'}</span>
        </button>
      </div>

      {showWeights && (
        <section className="rounded-xl border border-[#1E293B] bg-[#11161F] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#F1F5F9]">
              Custom Scoring Weights
            </span>
            <button
              type="button"
              onClick={() => setWeights(DEFAULT_SCORING_WEIGHTS)}
              className="inline-flex items-center gap-1 text-xs text-[#94A3B8] hover:text-[#F1F5F9]"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {(['trust', 'fees', 'markets', 'support', 'platforms'] as const).map(
              (key) => (
                <div key={key} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="capitalize text-[#94A3B8]">{key}</span>
                    <span className="font-mono-num text-[#34D399]">
                      {normalized[key].toFixed(0)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={weights[key]}
                    onChange={(e) =>
                      setWeights((prev) => ({
                        ...prev,
                        [key]: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-[#10B981]"
                  />
                </div>
              )
            )}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="compare-broker-1"
            className="block text-xs font-medium text-[#94A3B8] mb-1.5"
          >
            Broker 1
          </label>
          <div className="relative">
            <select
              id="compare-broker-1"
              value={scoredA.id}
              onChange={(e) => onSelectBrokerA(e.target.value)}
              className="h-11 w-full appearance-none rounded-lg border border-[#1E293B] bg-[#11161F] px-3.5 pr-9 text-sm font-semibold text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
            >
              {allBrokers.map((b) => {
                const sb = weightedList.find((w) => w.id === b.id) ?? b;
                return (
                  <option key={b.id} value={b.id}>
                    {b.name} ({sb.score}/100)
                  </option>
                );
              })}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
              aria-hidden="true"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="compare-broker-2"
            className="block text-xs font-medium text-[#94A3B8] mb-1.5"
          >
            Broker 2
          </label>
          <div className="relative">
            <select
              id="compare-broker-2"
              value={scoredB.id}
              onChange={(e) => onSelectBrokerB(e.target.value)}
              className="h-11 w-full appearance-none rounded-lg border border-[#1E293B] bg-[#11161F] px-3.5 pr-9 text-sm font-semibold text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
            >
              {allBrokers.map((b) => {
                const sb = weightedList.find((w) => w.id === b.id) ?? b;
                return (
                  <option key={b.id} value={b.id}>
                    {b.name} ({sb.score}/100)
                  </option>
                );
              })}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
              aria-hidden="true"
            />
          </div>
        </div>
      </div>

      <section className="rounded-xl border border-[#1E293B] bg-[#11161F] overflow-x-auto">
        <table className="w-full min-w-[620px] border-collapse">
          <thead>
            <tr className="bg-[#161D28]">
              <th className="py-3.5 pl-5 pr-4 text-left text-xs font-semibold text-[#94A3B8] w-1/4">
                Metric
              </th>
              <th className="py-3.5 px-4 text-right text-sm font-bold text-[#F1F5F9] w-[37.5%]">
                <button
                  type="button"
                  onClick={() => onBrokerClick(scoredA.id)}
                  className="hover:text-[#34D399] hover:underline"
                >
                  {scoredA.name}
                </button>
              </th>
              <th className="py-3.5 pl-4 pr-5 text-right text-sm font-bold text-[#F1F5F9] w-[37.5%]">
                <button
                  type="button"
                  onClick={() => onBrokerClick(scoredB.id)}
                  className="hover:text-[#34D399] hover:underline"
                >
                  {scoredB.name}
                </button>
              </th>
            </tr>
          </thead>
          <tbody className="[&>tr>td:first-child]:pl-5 [&>tr>td:last-child]:pr-5">
            {renderMetricRows(overviewRows)}
            <tr className="border-t border-[#1E293B] bg-[#161D28]">
              <td
                colSpan={3}
                className="py-2.5 pl-5 pr-5 text-xs font-semibold text-[#34D399]"
              >
                Weighted Category Breakdown
              </td>
            </tr>
            {renderMetricRows(breakdownRows)}
            <tr className="border-t border-[#1E293B]">
              <td className="py-3 pl-5 pr-4 text-xs sm:text-sm font-medium text-[#94A3B8]">
                Official Fee Schedule
              </td>
              <td className="py-3 px-4 text-right">
                <a
                  href={scoredA.verification.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#38BDF8] hover:underline"
                >
                  <span>Verify Source</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </td>
              <td className="py-3 pl-4 pr-5 text-right">
                <a
                  href={scoredB.verification.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#38BDF8] hover:underline"
                >
                  <span>Verify Source</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <DisclaimerBanner />
    </div>
  );
}
