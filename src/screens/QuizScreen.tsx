import { QuizMatch, QuizState } from '../data/brokers';
import { BrokerCard } from '../components/BrokerCard';
import { DisclaimerBanner } from '../components/DisclaimerBanner';

interface QuizScreenProps {
  state: QuizState;
  top2Brokers: QuizMatch[];
  onExperienceChange: (val: string) => void;
  onBudgetChange: (val: string) => void;
  onWhatToTradeChange: (val: string) => void;
  onCountryChange: (val: string) => void;
  onSubmit: () => void;
  onBrokerClick: (id: string) => void;
}

interface QuestionBlockProps {
  title: string;
  options: string[];
  selected: string;
  onSelect: (option: string) => void;
}

function QuestionBlock({ title, options, selected, onSelect }: QuestionBlockProps) {
  return (
    <section className="rounded-xl border border-[#1E293B] bg-[#11161F] p-5">
      <h2 className="font-display text-sm font-semibold text-[#F1F5F9]">
        {title}
      </h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {options.map((option) => {
          const isSelected = option === selected;
          return (
            <button
              key={option}
              type="button"
              onClick={() => onSelect(option)}
              aria-pressed={isSelected}
              className={`h-10 rounded-lg border px-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                isSelected
                  ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399] font-semibold'
                  : 'border-[#1E293B] bg-[#0A0E14] text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              {option}
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function QuizScreen({
  state,
  top2Brokers,
  onExperienceChange,
  onBudgetChange,
  onWhatToTradeChange,
  onCountryChange,
  onSubmit,
  onBrokerClick,
}: QuizScreenProps) {
  return (
    <div className="space-y-6">
      <div className="border-b border-[#1E293B] pb-5">
        <h1 className="font-display text-2xl font-bold text-[#F1F5F9]">
          Broker Match Quiz
        </h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Answer 4 criteria questions to rank your top 2 verified broker matches.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          <QuestionBlock
            title="1. Experience"
            options={['Beginner', 'Intermediate', 'Advanced']}
            selected={state.experience}
            onSelect={onExperienceChange}
          />
          <QuestionBlock
            title="2. Budget"
            options={['Under $100', '$100 – $500', '$500 – $2,000', '$2,000+']}
            selected={state.budget}
            onSelect={onBudgetChange}
          />
          <QuestionBlock
            title="3. What to trade"
            options={['Stocks & ETFs', 'Forex', 'Crypto', 'Multi-Asset']}
            selected={state.whatToTrade}
            onSelect={onWhatToTradeChange}
          />
          <QuestionBlock
            title="4. Country"
            options={['Azerbaijan', 'Turkey', 'UAE', 'USA', 'UK', 'Other']}
            selected={state.country}
            onSelect={onCountryChange}
          />

          <button
            type="button"
            onClick={onSubmit}
            className="h-11 w-full rounded-lg bg-[#10B981] px-5 text-sm font-semibold text-[#06130E] transition-colors hover:bg-[#34D399]"
          >
            Show Top 2 Brokers
          </button>
        </div>

        <aside className="lg:col-span-5">
          {state.submitted ? (
            <section className="rounded-xl border border-[#1E293B] bg-[#161D28] p-5 space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#34D399]">
                  Your Top 2 Matches
                </h2>
                <p className="mt-0.5 text-xs text-[#94A3B8]">
                  Matched for {state.country} · {state.budget} · {state.whatToTrade}
                </p>
              </div>
              <div className="space-y-3">
                {top2Brokers.map(({ broker, reason }, index) => (
                  <BrokerCard
                    key={broker.id}
                    broker={broker}
                    subtitle={`#${index + 1} Match · ${reason}`}
                    onSelect={onBrokerClick}
                  />
                ))}
              </div>
            </section>
          ) : (
            <section className="rounded-xl border border-[#1E293B] bg-[#161D28] p-6">
              <h2 className="font-display text-base font-semibold text-[#F1F5F9]">
                Ready to match
              </h2>
              <p className="mt-1.5 text-sm text-[#94A3B8] leading-relaxed">
                Select your experience level, starting budget, preferred markets, and country, then click{' '}
                <strong className="text-[#F1F5F9]">Show Top 2 Brokers</strong>.
              </p>
            </section>
          )}
        </aside>
      </div>

      <DisclaimerBanner />
    </div>
  );
}
