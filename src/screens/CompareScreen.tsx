import { ArrowLeft, ChevronDown } from 'lucide-react';
import { ASSET_LABELS, Broker } from '../data/brokers';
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

export function CompareScreen({
  allBrokers,
  brokerA,
  brokerB,
  onSelectBrokerA,
  onSelectBrokerB,
  onBack,
  onBrokerClick,
}: CompareScreenProps) {
  const overviewRows: MetricRow[] = [
    {
      label: 'Overall Score',
      valueA: `${brokerA.score}/100`,
      valueB: `${brokerB.score}/100`,
      numericPair: [brokerA.score, brokerB.score],
    },
    {
      label: 'Min Deposit',
      valueA: `$${brokerA.minDepositUsd}`,
      valueB: `$${brokerB.minDepositUsd}`,
      numericPair: [brokerA.minDepositUsd, brokerB.minDepositUsd],
      lowerIsBetter: true,
    },
    {
      label: 'Typical Spread',
      valueA: brokerA.typicalSpread,
      valueB: brokerB.typicalSpread,
    },
    {
      label: 'In Azerbaijan',
      valueA: brokerA.availableInAzerbaijan ? 'Yes' : 'No',
      valueB: brokerB.availableInAzerbaijan ? 'Yes' : 'No',
    },
    {
      label: 'Supported Assets',
      valueA: brokerA.supportedAssets.map((a) => ASSET_LABELS[a]).join(', '),
      valueB: brokerB.supportedAssets.map((a) => ASSET_LABELS[a]).join(', '),
    },
  ];

  const breakdownRows: MetricRow[] = [
    {
      label: 'Trust (35%)',
      valueA: `${brokerA.breakdown.trust}/100`,
      valueB: `${brokerB.breakdown.trust}/100`,
      numericPair: [brokerA.breakdown.trust, brokerB.breakdown.trust],
    },
    {
      label: 'Fees (25%)',
      valueA: `${brokerA.breakdown.fees}/100`,
      valueB: `${brokerB.breakdown.fees}/100`,
      numericPair: [brokerA.breakdown.fees, brokerB.breakdown.fees],
    },
    {
      label: 'Markets (20%)',
      valueA: `${brokerA.breakdown.markets}/100`,
      valueB: `${brokerB.breakdown.markets}/100`,
      numericPair: [brokerA.breakdown.markets, brokerB.breakdown.markets],
    },
    {
      label: 'Support (10%)',
      valueA: `${brokerA.breakdown.support}/100`,
      valueB: `${brokerB.breakdown.support}/100`,
      numericPair: [brokerA.breakdown.support, brokerB.breakdown.support],
    },
    {
      label: 'Platforms (10%)',
      valueA: `${brokerA.breakdown.platforms}/100`,
      valueB: `${brokerB.breakdown.platforms}/100`,
      numericPair: [brokerA.breakdown.platforms, brokerB.breakdown.platforms],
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
        <tr key={row.label} className="border-t border-[#E2E6EA]">
          <td className="py-3 pr-4 text-sm font-medium text-[#5A6573]">
            {row.label}
          </td>
          <td
            className={`py-3 px-4 text-right text-sm font-mono-num ${
              aWins ? 'font-bold text-[#0B6B4A]' : 'text-[#121820]'
            }`}
          >
            {row.valueA}
          </td>
          <td
            className={`py-3 pl-4 text-right text-sm font-mono-num ${
              bWins ? 'font-bold text-[#0B6B4A]' : 'text-[#121820]'
            }`}
          >
            {row.valueB}
          </td>
        </tr>
      );
    });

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
        <h1 className="font-display text-xl sm:text-2xl font-bold text-[#121820]">
          Compare Brokers
        </h1>
        <div className="w-20 hidden sm:block" aria-hidden="true" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="compare-broker-1"
            className="block text-xs font-medium text-[#5A6573] mb-1.5"
          >
            Broker 1
          </label>
          <div className="relative">
            <select
              id="compare-broker-1"
              value={brokerA.id}
              onChange={(e) => onSelectBrokerA(e.target.value)}
              className="h-11 w-full appearance-none rounded-lg border border-[#E2E6EA] bg-white px-3.5 pr-9 text-sm font-semibold text-[#121820] focus:border-[#0B6B4A] focus:outline-none"
            >
              {allBrokers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.score}/100)
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A6573]"
              aria-hidden="true"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="compare-broker-2"
            className="block text-xs font-medium text-[#5A6573] mb-1.5"
          >
            Broker 2
          </label>
          <div className="relative">
            <select
              id="compare-broker-2"
              value={brokerB.id}
              onChange={(e) => onSelectBrokerB(e.target.value)}
              className="h-11 w-full appearance-none rounded-lg border border-[#E2E6EA] bg-white px-3.5 pr-9 text-sm font-semibold text-[#121820] focus:border-[#0B6B4A] focus:outline-none"
            >
              {allBrokers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.score}/100)
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A6573]"
              aria-hidden="true"
            />
          </div>
        </div>
      </div>

      <section className="rounded-xl border border-[#E2E6EA] bg-white overflow-x-auto">
        <table className="w-full min-w-[520px] border-collapse">
          <thead>
            <tr className="bg-[#F7F8FA]">
              <th className="py-3.5 pl-5 pr-4 text-left text-xs font-semibold text-[#5A6573]">
                Metric
              </th>
              <th className="py-3.5 px-4 text-right text-sm font-bold text-[#121820]">
                <button
                  type="button"
                  onClick={() => onBrokerClick(brokerA.id)}
                  className="hover:text-[#0B6B4A] hover:underline"
                >
                  {brokerA.name}
                </button>
              </th>
              <th className="py-3.5 pl-4 pr-5 text-right text-sm font-bold text-[#121820]">
                <button
                  type="button"
                  onClick={() => onBrokerClick(brokerB.id)}
                  className="hover:text-[#0B6B4A] hover:underline"
                >
                  {brokerB.name}
                </button>
              </th>
            </tr>
          </thead>
          <tbody className="[&>tr>td:first-child]:pl-5 [&>tr>td:last-child]:pr-5">
            {renderMetricRows(overviewRows)}
            <tr className="border-t border-[#E2E6EA] bg-[#F7F8FA]/60">
              <td
                colSpan={3}
                className="py-2.5 pl-5 pr-5 text-xs font-semibold text-[#0B6B4A]"
              >
                Score Breakdown
              </td>
            </tr>
            {renderMetricRows(breakdownRows)}
          </tbody>
        </table>
      </section>

      <DisclaimerBanner />
    </div>
  );
}
