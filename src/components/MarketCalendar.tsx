import { CalendarDays } from 'lucide-react';
import { MarketStock } from '../data/brokers';

interface EarningsScheduleTemplate {
  month: number; // 0-indexed
  day: number;
  year: number;
  session: 'Before Open' | 'After Close';
  quarterLabel: string;
}

const EARNINGS_TEMPLATES: Record<string, EarningsScheduleTemplate> = {
  COST: { month: 11, day: 10, year: 2026, session: 'After Close', quarterLabel: 'Q1 FY27' },
  AVGO: { month: 11, day: 10, year: 2026, session: 'After Close', quarterLabel: 'Q4 FY26' },
  JPM: { month: 0, day: 14, year: 2027, session: 'Before Open', quarterLabel: 'Q4 2026' },
  UNH: { month: 0, day: 15, year: 2027, session: 'Before Open', quarterLabel: 'Q4 2026' },
  NFLX: { month: 0, day: 21, year: 2027, session: 'After Close', quarterLabel: 'Q4 2026' },
  JNJ: { month: 0, day: 22, year: 2027, session: 'Before Open', quarterLabel: 'Q4 2026' },
  PG: { month: 0, day: 22, year: 2027, session: 'Before Open', quarterLabel: 'Q2 FY27' },
  MSFT: { month: 0, day: 27, year: 2027, session: 'After Close', quarterLabel: 'Q2 FY27' },
  META: { month: 0, day: 27, year: 2027, session: 'After Close', quarterLabel: 'Q4 2026' },
  TSLA: { month: 0, day: 28, year: 2027, session: 'After Close', quarterLabel: 'Q4 2026' },
  AAPL: { month: 0, day: 28, year: 2027, session: 'After Close', quarterLabel: 'Q1 FY27' },
  V: { month: 0, day: 28, year: 2027, session: 'After Close', quarterLabel: 'Q1 FY27' },
  MA: { month: 0, day: 29, year: 2027, session: 'Before Open', quarterLabel: 'Q4 2026' },
  XOM: { month: 0, day: 29, year: 2027, session: 'Before Open', quarterLabel: 'Q4 2026' },
  GOOGL: { month: 1, day: 2, year: 2027, session: 'After Close', quarterLabel: 'Q4 2026' },
  AMD: { month: 1, day: 2, year: 2027, session: 'After Close', quarterLabel: 'Q4 2026' },
  AMZN: { month: 1, day: 4, year: 2027, session: 'After Close', quarterLabel: 'Q4 2026' },
  HD: { month: 1, day: 23, year: 2027, session: 'Before Open', quarterLabel: 'Q4 2026' },
  NVDA: { month: 1, day: 24, year: 2027, session: 'After Close', quarterLabel: 'Q4 FY27' },
  'BRK.B': { month: 1, day: 26, year: 2027, session: 'Before Open', quarterLabel: 'Q4 2026' },
};

function normalizeToWeekday(date: Date): Date {
  const adjusted = new Date(date.getTime());
  const day = adjusted.getDay();
  if (day === 6) {
    adjusted.setDate(adjusted.getDate() + 2);
  } else if (day === 0) {
    adjusted.setDate(adjusted.getDate() + 1);
  }
  return adjusted;
}

function getUpcomingEarningsInfo(symbol: string): {
  dateLabel: string;
  daysUntil: number;
  session: 'Before Open' | 'After Close';
  quarterLabel: string;
} {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const template = EARNINGS_TEMPLATES[symbol] ?? {
    month: 0,
    day: 25,
    year: 2027,
    session: 'After Close' as const,
    quarterLabel: 'Upcoming',
  };

  let target = new Date(template.year, template.month, template.day);
  target.setHours(0, 0, 0, 0);

  while (target.getTime() < today.getTime()) {
    target.setDate(target.getDate() + 91);
  }
  target = normalizeToWeekday(target);

  const daysUntil = Math.max(
    0,
    Math.round((target.getTime() - today.getTime()) / (24 * 60 * 60 * 1000))
  );

  const dateLabel = target.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return {
    dateLabel,
    daysUntil,
    session: template.session,
    quarterLabel: template.quarterLabel,
  };
}

function computeVolatilityScore(stock: MarketStock): {
  volatilityPercent: number;
  dailyChangePercent: number;
} {
  const dailyChangePercent =
    stock.previousClose === 0
      ? 0
      : ((stock.price - stock.previousClose) / stock.previousClose) * 100;

  let rangePercent = 0;
  if (stock.history.length >= 2) {
    const min = Math.min(...stock.history);
    const max = Math.max(...stock.history);
    if (min > 0) {
      rangePercent = ((max - min) / min) * 100;
    }
  }

  const volatilityPercent = Math.max(rangePercent, Math.abs(dailyChangePercent));
  return { volatilityPercent, dailyChangePercent };
}

interface MarketCalendarProps {
  stocks: MarketStock[];
}

export function MarketCalendar({ stocks }: MarketCalendarProps) {
  const topVolatile = [...stocks]
    .map((stock) => ({
      stock,
      ...computeVolatilityScore(stock),
    }))
    .sort((a, b) => b.volatilityPercent - a.volatilityPercent)
    .slice(0, 5);

  return (
    <section
      aria-label="Market Calendar"
      className="rounded-xl border border-[#1E293B] bg-[#11161F] p-5 sm:p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3.5 border-b border-[#1E293B]">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold text-[#F1F5F9]">
            Earnings &amp; Catalyst Calendar
          </h2>
        </div>
        <p className="text-xs text-[#94A3B8]">
          Indicative reporting windows for the 5 highest-volatility tracked names
        </p>
      </div>

      <ul className="divide-y divide-[#1E293B]">
        {topVolatile.map(({ stock, volatilityPercent, dailyChangePercent }) => {
          const earnings = getUpcomingEarningsInfo(stock.symbol);
          const isUp = dailyChangePercent >= 0;
          const sign = isUp ? '+' : '';
          const annVol = stock.analytics?.annualizedVolatilityPercent;

          return (
            <li
              key={`calendar-${stock.symbol}`}
              className="py-3 first:pt-3.5 last:pb-0.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="font-display text-sm font-bold text-[#F1F5F9]">
                    {stock.symbol}
                  </span>
                  <span className="text-xs text-[#94A3B8] truncate">
                    {stock.name}
                  </span>
                </div>
                <p className="mt-0.5 font-mono-num text-xs text-[#94A3B8]">
                  <span>Intraday Swing {volatilityPercent.toFixed(2)}%</span>
                  {typeof annVol === 'number' && (
                    <>
                      <span className="mx-1.5 text-[#334155]" aria-hidden="true">·</span>
                      <span className="text-[#38BDF8]">30D Vol {annVol.toFixed(1)}%</span>
                    </>
                  )}
                  <span className="mx-1.5 text-[#334155]" aria-hidden="true">·</span>
                  <span
                    className={`font-medium ${
                      isUp ? 'text-[#34D399]' : 'text-[#FB7185]'
                    }`}
                  >
                    1D {sign}
                    {dailyChangePercent.toFixed(2)}%
                  </span>
                </p>
              </div>

              <div className="sm:text-right shrink-0">
                <p className="font-mono-num text-sm font-semibold text-[#F1F5F9]">
                  {earnings.dateLabel}
                </p>
                <p className="mt-0.5 text-xs text-[#94A3B8] font-mono-num">
                  <span>{earnings.quarterLabel}</span>
                  <span className="mx-1.5 text-[#334155]" aria-hidden="true">·</span>
                  <span>{earnings.session}</span>
                  <span className="mx-1.5 text-[#334155]" aria-hidden="true">·</span>
                  <span>
                    {earnings.daysUntil === 0 ? 'Today' : `in ${earnings.daysUntil}d`}
                  </span>
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
