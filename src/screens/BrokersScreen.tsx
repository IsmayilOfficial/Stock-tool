import { useMemo, useState } from 'react';
import { ArrowLeftRight, Check, RotateCcw, SlidersHorizontal } from 'lucide-react';
import {
  Broker,
  DEFAULT_SCORING_WEIGHTS,
  ScoringWeights,
  getBrokersWithWeights,
  normalizeWeights,
} from '../data/brokers';
import { BrokerCard } from '../components/BrokerCard';
import { DisclaimerBanner } from '../components/DisclaimerBanner';

interface BrokersScreenProps {
  brokers: Broker[];
  onlyAzerbaijan: boolean;
  onToggleAzerbaijan: (enabled: boolean) => void;
  onBrokerClick: (brokerId: string) => void;
  onCompareClick: () => void;
}

const WEIGHT_FIELDS: Array<{ key: keyof ScoringWeights; label: string }> = [
  { key: 'trust', label: 'Trust & Regulation' },
  { key: 'fees', label: 'Trading Fees' },
  { key: 'markets', label: 'Market Breadth' },
  { key: 'support', label: 'Client Support' },
  { key: 'platforms', label: 'Platform Tech' },
];

export function BrokersScreen({
  brokers,
  onlyAzerbaijan,
  onToggleAzerbaijan,
  onBrokerClick,
  onCompareClick,
}: BrokersScreenProps) {
  const [weights, setWeights] = useState<ScoringWeights>(DEFAULT_SCORING_WEIGHTS);
  const [showWeights, setShowWeights] = useState(false);

  const normalized = useMemo(() => normalizeWeights(weights), [weights]);
  const weightedBrokers = useMemo(() => {
    // Re-score dynamically while preserving any injected broker list length
    if (brokers.length > 0) {
      return getBrokersWithWeights(weights);
    }
    return brokers;
  }, [brokers, weights]);

  const displayed = onlyAzerbaijan
    ? weightedBrokers.filter((b) => b.availableInAzerbaijan === true)
    : weightedBrokers;

  const isCustomWeights = WEIGHT_FIELDS.some(
    (f) => weights[f.key] !== DEFAULT_SCORING_WEIGHTS[f.key]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#1E293B] pb-5">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F1F5F9]">
            Broker Intelligence Directory
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            {displayed.length} of {weightedBrokers.length} scored broker profiles · Weighted rubric with regulatory &amp; jurisdiction verification
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowWeights((prev) => !prev)}
            aria-expanded={showWeights}
            className={`inline-flex h-10 items-center gap-2 rounded-lg border px-3.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              showWeights || isCustomWeights
                ? 'border-[#38BDF8]/50 bg-[#38BDF8]/10 text-[#38BDF8]'
                : 'border-[#1E293B] bg-[#11161F] text-[#F1F5F9] hover:border-[#2B384B]'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>Scoring Weights</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleAzerbaijan(!onlyAzerbaijan)}
            aria-pressed={onlyAzerbaijan}
            className={`inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              onlyAzerbaijan
                ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399]'
                : 'border-[#1E293B] bg-[#11161F] text-[#F1F5F9] hover:border-[#2B384B]'
            }`}
          >
            {onlyAzerbaijan && <Check className="h-4 w-4" aria-hidden="true" />}
            <span>Verified Azerbaijan</span>
          </button>

          <button
            type="button"
            onClick={onCompareClick}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#10B981] px-4 text-xs sm:text-sm font-semibold text-[#06130E] transition-colors hover:bg-[#34D399] whitespace-nowrap shrink-0"
          >
            <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
            <span>Compare</span>
          </button>
        </div>
      </div>

      {showWeights && (
        <section
          aria-label="Configurable Broker Scoring Weights"
          className="rounded-xl border border-[#1E293B] bg-[#11161F] p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] pb-3">
            <div>
              <h2 className="font-display text-sm font-semibold text-[#F1F5F9]">
                Transparent Weighted Scoring Model
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Adjust rubric priorities; raw category points normalize automatically to 100% and re-rank all brokers live.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setWeights(DEFAULT_SCORING_WEIGHTS)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#161D28] px-3 text-xs font-semibold text-[#94A3B8] hover:text-[#F1F5F9]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset (35/25/20/10/10)</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {WEIGHT_FIELDS.map(({ key, label }) => (
              <div
                key={key}
                className="rounded-lg border border-[#1E293B] bg-[#161D28] p-3 space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#F1F5F9]">{label}</span>
                  <span className="font-mono-num font-bold text-[#34D399]">
                    {normalized[key].toFixed(0)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={weights[key]}
                  aria-label={`${label} weight`}
                  onChange={(e) =>
                    setWeights((prev) => ({
                      ...prev,
                      [key]: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-[#10B981]"
                />
              </div>
            ))}
          </div>
        </section>
      )}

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
