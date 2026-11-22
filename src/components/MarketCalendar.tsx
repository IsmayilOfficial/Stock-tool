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
      className="rounded-xl border border-[#E2E6EA] bg-white p-5 sm:p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3.5 border-b border-[#E2E6EA]">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-[#0B6B4A]" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold text-[#121820]">
            Market Calendar
          </h2>
        </div>
        <p className="text-xs text-[#5A6573]">
          Upcoming earnings dates for the 5 most volatile tracked stocks
        </p>
      </div>

      <ul className="divide-y divide-[#E2E6EA]">
        {topVolatile.map(({ stock, volatilityPercent, dailyChangePercent }) => {
          const earnings = getUpcomingEarningsInfo(stock.symbol);
          const isUp = dailyChangePercent >= 0;
          const sign = isUp ? '+' : '';

          return (
            <li
              key={`calendar-${stock.symbol}`}
              className="py-3 first:pt-3.5 last:pb-0.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="font-display text-sm font-bold text-[#121820]">
                    {stock.symbol}
                  </span>
                  <span className="text-xs text-[#5A6573] truncate">
                    {stock.name}
                  </span>
                </div>
                <p className="mt-0.5 font-mono-num text-xs text-[#5A6573]">
                  <span>Volatility {volatilityPercent.toFixed(2)}%</span>
                  <span className="mx-1.5 text-[#CBD2D9]" aria-hidden="true">·</span>
                  <span
                    className={`font-medium ${
                      isUp ? 'text-[#0B6B4A]' : 'text-[#C62828]'
                    }`}
                  >
                    Today {sign}
                    {dailyChangePercent.toFixed(2)}%
                  </span>
                </p>
              </div>

              <div className="sm:text-right shrink-0">
                <p className="font-mono-num text-sm font-semibold text-[#121820]">
                  {earnings.dateLabel}
                </p>
                <p className="mt-0.5 text-xs text-[#5A6573] font-mono-num">
                  <span>{earnings.quarterLabel}</span>
                  <span className="mx-1.5 text-[#CBD2D9]" aria-hidden="true">·</span>
                  <span>{earnings.session}</span>
                  <span className="mx-1.5 text-[#CBD2D9]" aria-hidden="true">·</span>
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
