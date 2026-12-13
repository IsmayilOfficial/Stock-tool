import { useMemo, useState } from 'react';
import {
  Info,
  Lightbulb,
  RefreshCw,
  Star,
  TrendingUp,
} from 'lucide-react';
import {
  MarketStock,
  STOCK_SECTORS,
  StockSector,
  getStockSector,
} from '../data/brokers';

interface TradeIdeaGeneratorProps {
  stocks: MarketStock[];
  starredSymbols: string[];
  onToggleStar: (symbol: string) => void;
}

type VolumeCriterion = 'median' | '15m' | '25m';

interface SectorRankInfo {
  sector: StockSector;
  rank: number;
  avg7dPercent: number;
  avgDailyPercent: number;
  stockCount: number;
}

interface EvaluatedTradeIdea {
  stock: MarketStock;
  sector: StockSector;
  sectorRank: number;
  dailyChangePercent: number;
  change7dPercent: number;
  dailyVolume: number | null;
  volumeRatio: number | null;
  upSessions: number;
  totalSessions: number;
  consistencyRatio: number;
  momentumScore: number;
  strictMatch: boolean;
  setupLabel: string;
  reasoningSummary: string;
  reasoningBullets: string[];
}

function formatVolumeCompact(vol: number | null): string {
  if (vol === null || !Number.isFinite(vol) || vol <= 0) return '—';
  if (vol >= 1_000_000) {
    return `${(vol / 1_000_000).toFixed(1)}M`;
  }
  if (vol >= 1_000) {
    return `${(vol / 1_000).toFixed(0)}K`;
  }
  return vol.toLocaleString('en-US');
}

function getMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function computeUpSessionMetrics(stock: MarketStock): {
  upSessions: number;
  totalSessions: number;
} {
  const pts = stock.history7d ?? [];
  if (pts.length >= 2) {
    let up = 0;
    const total = pts.length - 1;
    for (let i = 1; i < pts.length; i++) {
      if (pts[i].close > pts[i - 1].close) {
        up++;
      }
    }
    return { upSessions: up, totalSessions: total };
  }

  const intraday = stock.history ?? [];
  if (intraday.length >= 2) {
    let up = 0;
    const total = intraday.length - 1;
    for (let i = 1; i < intraday.length; i++) {
      if (intraday[i] > intraday[i - 1]) {
        up++;
      }
    }
    return { upSessions: up, totalSessions: total };
  }

  return { upSessions: 0, totalSessions: 0 };
}

export function TradeIdeaGenerator({
  stocks,
  starredSymbols,
  onToggleStar,
}: TradeIdeaGeneratorProps) {
  const [volumeCriterion, setVolumeCriterion] =
    useState<VolumeCriterion>('median');
  const [selectedSector, setSelectedSector] = useState<'TOP5' | StockSector>(
    'TOP5'
  );
  const [batchOffset, setBatchOffset] = useState(0);
  const [hoveredTooltipSymbol, setHoveredTooltipSymbol] = useState<string | null>(
    null
  );
  const [pinnedTooltipSymbol, setPinnedTooltipSymbol] = useState<string | null>(
    null
  );

  const starredSet = useMemo(() => new Set(starredSymbols), [starredSymbols]);

  const { rankedSectors, medianVolume, candidates } = useMemo(() => {
    const validVolumes = stocks
      .map((s) => s.dailyVolume)
      .filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0);
    const medVol = getMedian(validVolumes);

    const sectorStats = STOCK_SECTORS.map((sector) => {
      const sectorStocks = stocks.filter(
        (s) => getStockSector(s.symbol, s.sector) === sector
      );
      const avgDaily =
        sectorStocks.length > 0
          ? sectorStocks.reduce((sum, s) => {
              const pct =
                s.previousClose > 0
                  ? ((s.price - s.previousClose) / s.previousClose) * 100
                  : 0;
              return sum + pct;
            }, 0) / sectorStocks.length
          : 0;
      const avg7d =
        sectorStocks.length > 0
          ? sectorStocks.reduce((sum, s) => sum + (s.change7dPercent ?? 0), 0) /
            sectorStocks.length
          : 0;
      return {
        sector,
        avg7dPercent: avg7d,
        avgDailyPercent: avgDaily,
        stockCount: sectorStocks.length,
        composite: avg7d * 0.7 + avgDaily * 0.3,
      };
    }).sort((a, b) => b.composite - a.composite);

    const sectorRanks: SectorRankInfo[] = sectorStats.map((item, idx) => ({
      sector: item.sector,
      rank: idx + 1,
      avg7dPercent: item.avg7dPercent,
      avgDailyPercent: item.avgDailyPercent,
      stockCount: item.stockCount,
    }));

    const rankBySector = new Map(
      sectorRanks.map((r) => [r.sector, r.rank])
    );

    const minVolThreshold =
      volumeCriterion === '25m'
        ? 25_000_000
        : volumeCriterion === '15m'
        ? 15_000_000
        : medVol;

    const evaluated: EvaluatedTradeIdea[] = stocks.map((stock) => {
      const sector = getStockSector(stock.symbol, stock.sector);
      const sectorRank = rankBySector.get(sector) ?? 5;
      const dailyChangePercent =
        stock.previousClose > 0
          ? ((stock.price - stock.previousClose) / stock.previousClose) * 100
          : 0;
      const change7dPercent =
        typeof stock.change7dPercent === 'number' &&
        Number.isFinite(stock.change7dPercent)
          ? stock.change7dPercent
          : dailyChangePercent;
      const dailyVolume =
        typeof stock.dailyVolume === 'number' &&
        Number.isFinite(stock.dailyVolume) &&
        stock.dailyVolume > 0
          ? stock.dailyVolume
          : null;
      const volumeRatio =
        dailyVolume !== null && medVol > 0 ? dailyVolume / medVol : null;

      const { upSessions, totalSessions } = computeUpSessionMetrics(stock);
      const consistencyRatio =
        totalSessions > 0 ? upSessions / totalSessions : 0;

      const highVolume =
        dailyVolume !== null && dailyVolume >= minVolThreshold;
      const upwardMomentum =
        change7dPercent > 0 &&
        (consistencyRatio >= 0.5 || dailyChangePercent > 0);
      const strictMatch = highVolume && upwardMomentum;

      const volScore =
        volumeRatio !== null ? Math.min(volumeRatio, 3) * 1.5 : 0;
      const momentumScore =
        change7dPercent * 1.1 +
        dailyChangePercent * 0.8 +
        consistencyRatio * 4 +
        volScore +
        (strictMatch ? 12 : 0) +
        (highVolume ? 3 : 0);

      const volLabel = formatVolumeCompact(dailyVolume);
      const ratioLabel =
        volumeRatio !== null ? `${volumeRatio.toFixed(1)}x median` : 'active flow';
      const sessionText =
        totalSessions > 0
          ? `${upSessions}/${totalSessions} up sessions`
          : 'intraday uptrend';

      const sign7d = change7dPercent >= 0 ? '+' : '';
      const sign1d = dailyChangePercent >= 0 ? '+' : '';

      const setupLabel = strictMatch
        ? 'High-Volume Uptrend'
        : highVolume && change7dPercent > 0
        ? 'Volume & 7D Strength'
        : change7dPercent > 0 || dailyChangePercent > 0
        ? 'Momentum Watch'
        : 'Relative Strength';

      const reasoningSummary = `${stock.symbol} trades in the #${sectorRank} ${sector} sector with ${volLabel} daily shares (${ratioLabel}) and ${sign7d}${change7dPercent.toFixed(
        2
      )}% 7D momentum (${sessionText}).`;

      const reasoningBullets = [
        `Sector rank #${sectorRank} of 5 (${sector})`,
        `Daily volume ${volLabel} (${ratioLabel})`,
        `7D ${sign7d}${change7dPercent.toFixed(2)}% · Today ${sign1d}${dailyChangePercent.toFixed(
          2
        )}% (${sessionText})`,
      ];

      return {
        stock,
        sector,
        sectorRank,
        dailyChangePercent,
        change7dPercent,
        dailyVolume,
        volumeRatio,
        upSessions,
        totalSessions,
        consistencyRatio,
        momentumScore,
        strictMatch,
        setupLabel,
        reasoningSummary,
        reasoningBullets,
      };
    });

    evaluated.sort((a, b) => b.momentumScore - a.momentumScore);

    return {
      rankedSectors: sectorRanks,
      medianVolume: medVol,
      candidates: evaluated,
    };
  }, [stocks, volumeCriterion]);

  const scopedCandidates =
    selectedSector === 'TOP5'
      ? candidates
      : candidates.filter((c) => c.sector === selectedSector);

  const strictMatches = scopedCandidates.filter((c) => c.strictMatch);
  const pool =
    strictMatches.length >= 3
      ? strictMatches
      : scopedCandidates.slice(0, Math.min(6, scopedCandidates.length));

  const visibleCount = Math.min(3, pool.length);
  const displayedIdeas: EvaluatedTradeIdea[] = [];
  if (pool.length > 0) {
    const startIdx = (batchOffset * 3) % pool.length;
    for (let i = 0; i < visibleCount; i++) {
      displayedIdeas.push(pool[(startIdx + i) % pool.length]);
    }
  }

  const handleGenerateNext = () => {
    setHoveredTooltipSymbol(null);
    setPinnedTooltipSymbol(null);
    setBatchOffset((prev) => prev + 1);
  };

  return (
    <section
      aria-label="Trade Idea Generator"
      className="rounded-xl border border-[#E2E6EA] bg-white p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-[#0B6B4A]" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-[#121820]">
              Trade Idea Generator
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#5A6573]">
            Screens the top 5 sectors for high daily volume ({formatVolumeCompact(medianVolume)} median) and consistent upward momentum
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex items-center gap-1.5">
            <label htmlFor="idea-volume-filter" className="sr-only">
              Minimum daily volume threshold
            </label>
            <select
              id="idea-volume-filter"
              value={volumeCriterion}
              onChange={(e) => {
                setVolumeCriterion(e.target.value as VolumeCriterion);
                setBatchOffset(0);
              }}
              className="h-9 rounded-lg border border-[#E2E6EA] bg-white px-2.5 text-xs font-medium text-[#121820] focus:border-[#0B6B4A] focus:outline-none"
            >
              <option value="median">
                Vol: Above Median ({formatVolumeCompact(medianVolume)})
              </option>
              <option value="15m">Vol: 15M+ Shares</option>
              <option value="25m">Vol: 25M+ Shares</option>
            </select>
          </div>

          <button
            type="button"
            onClick={handleGenerateNext}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#0B6B4A] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#09593D] whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Generate Ideas</span>
          </button>
        </div>
      </div>

      <div
        role="group"
        aria-label="Filter trade ideas by top 5 sectors"
        className="flex flex-wrap items-center gap-1.5"
      >
        <button
          type="button"
          onClick={() => {
            setSelectedSector('TOP5');
            setBatchOffset(0);
          }}
          aria-pressed={selectedSector === 'TOP5'}
          className={`inline-flex h-8 items-center rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
            selectedSector === 'TOP5'
              ? 'border-[#0B6B4A] bg-[#0B6B4A] text-white'
              : 'border-[#E2E6EA] bg-white text-[#5A6573] hover:bg-[#F7F8FA] hover:text-[#121820]'
          }`}
        >
          All Top 5 Sectors
        </button>

        {rankedSectors.map((item) => {
          const active = selectedSector === item.sector;
          const sign = item.avg7dPercent >= 0 ? '+' : '';
          return (
            <button
              key={`idea-sector-${item.sector}`}
              type="button"
              onClick={() => {
                setSelectedSector(item.sector);
                setBatchOffset(0);
              }}
              aria-pressed={active}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap font-mono-num ${
                active
                  ? 'border-[#0B6B4A] bg-[#E6F3EE] text-[#0B6B4A]'
                  : 'border-[#E2E6EA] bg-white text-[#5A6573] hover:bg-[#F7F8FA] hover:text-[#121820]'
              }`}
            >
              <span>
                #{item.rank} {item.sector}
              </span>
              <span
                className={
                  active
                    ? 'text-[#0B6B4A]'
                    : item.avg7dPercent >= 0
                    ? 'text-[#0B6B4A]'
                    : 'text-[#C62828]'
                }
              >
                {sign}
                {item.avg7dPercent.toFixed(1)}%
              </span>
            </button>
          );
        })}
      </div>

      {strictMatches.length === 0 && displayedIdeas.length > 0 && (
        <p className="text-xs text-[#5A6573] bg-[#F7F8FA] border border-[#E2E6EA] rounded-lg px-3 py-2">
          Broad market pullback: no stocks in this scope currently show both above-threshold volume and positive 7D + session consistency. Showing strongest relative-strength high-volume leaders instead.
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {displayedIdeas.map((idea) => {
          const { stock } = idea;
          const isStarred = starredSet.has(stock.symbol);
          const isTooltipOpen =
            pinnedTooltipSymbol === stock.symbol ||
            hoveredTooltipSymbol === stock.symbol;
          const is1dUp = idea.dailyChangePercent >= 0;
          const is7dUp = idea.change7dPercent >= 0;
          const sign1d = is1dUp ? '+' : '';
          const sign7d = is7dUp ? '+' : '';

          return (
            <article
              key={`idea-${stock.symbol}`}
              className="relative flex flex-col justify-between rounded-xl border border-[#E2E6EA] bg-[#F7F8FA] p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-base font-bold text-[#121820]">
                      {stock.symbol}
                    </h3>
                    <span className="text-xs font-medium text-[#5A6573] whitespace-nowrap">
                      #{idea.sectorRank} {idea.sector}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[#5A6573]">
                    {stock.name}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleStar(stock.symbol)}
                    aria-pressed={isStarred}
                    aria-label={
                      isStarred
                        ? `Remove ${stock.symbol} from watchlist`
                        : `Add ${stock.symbol} to watchlist`
                    }
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E6EA] bg-white hover:bg-[#F7F8FA] transition-colors"
                  >
                    <Star
                      className={`h-3.5 w-3.5 ${
                        isStarred
                          ? 'fill-[#F59E0B] text-[#D97706]'
                          : 'text-[#9AA5B1]'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </div>

              <div className="flex items-baseline justify-between gap-2 border-y border-[#E2E6EA] py-2.5">
                <p className="font-mono-num text-lg font-bold text-[#121820]">
                  ${stock.price.toFixed(2)}
                </p>
                <div className="text-right font-mono-num text-xs">
                  <span
                    className={`font-semibold ${
                      is7dUp ? 'text-[#0B6B4A]' : 'text-[#C62828]'
                    }`}
                  >
                    7D {sign7d}
                    {idea.change7dPercent.toFixed(2)}%
                  </span>
                  <span className="mx-1.5 text-[#CBD2D9]" aria-hidden="true">
                    ·
                  </span>
                  <span
                    className={`font-medium ${
                      is1dUp ? 'text-[#0B6B4A]' : 'text-[#C62828]'
                    }`}
                  >
                    1D {sign1d}
                    {idea.dailyChangePercent.toFixed(2)}%
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 font-mono-num text-xs text-[#5A6573]">
                <div className="flex items-center justify-between gap-2">
                  <span>Daily Volume</span>
                  <span className="font-semibold text-[#121820]">
                    {formatVolumeCompact(idea.dailyVolume)}
                    {idea.volumeRatio !== null
                      ? ` (${idea.volumeRatio.toFixed(1)}x med)`
                      : ''}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span>Upward Consistency</span>
                  <span className="font-semibold text-[#121820]">
                    {idea.totalSessions > 0
                      ? `${idea.upSessions}/${idea.totalSessions} up sessions`
                      : idea.setupLabel}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span
                  className={`inline-flex items-center gap-1 text-xs font-semibold ${
                    idea.strictMatch ? 'text-[#0B6B4A]' : 'text-[#5A6573]'
                  }`}
                >
                  <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{idea.setupLabel}</span>
                </span>

                <div
                  className="relative"
                  onMouseEnter={() => setHoveredTooltipSymbol(stock.symbol)}
                  onMouseLeave={() =>
                    setHoveredTooltipSymbol((curr) =>
                      curr === stock.symbol ? null : curr
                    )
                  }
                >
                  <button
                    type="button"
                    onClick={() =>
                      setPinnedTooltipSymbol((curr) =>
                        curr === stock.symbol ? null : stock.symbol
                      )
                    }
                    onBlur={() => {
                      setHoveredTooltipSymbol((curr) =>
                        curr === stock.symbol ? null : curr
                      );
                      setPinnedTooltipSymbol((curr) =>
                        curr === stock.symbol ? null : curr
                      );
                    }}
                    aria-expanded={isTooltipOpen}
                    aria-describedby={`idea-tooltip-${stock.symbol}`}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E6EA] bg-white px-2.5 text-xs font-semibold text-[#121820] hover:border-[#0B6B4A]/40 hover:text-[#0B6B4A] transition-colors focus-visible:outline-2 focus-visible:outline-[#0B6B4A]"
                  >
                    <Info className="h-3.5 w-3.5 text-[#0B6B4A]" aria-hidden="true" />
                    <span>Reasoning</span>
                  </button>

                  {isTooltipOpen && (
                    <div
                      id={`idea-tooltip-${stock.symbol}`}
                      role="tooltip"
                      className="absolute right-0 bottom-full z-30 mb-2 w-72 rounded-xl border border-[#121820]/15 bg-[#121820] p-3.5 text-left text-white shadow-lg"
                    >
                      <p className="font-display text-xs font-bold text-white">
                        Why {stock.symbol} was selected
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-white/85">
                        {idea.reasoningSummary}
                      </p>
                      <ul className="mt-2 space-y-1 border-t border-white/15 pt-2 font-mono-num text-[11px] text-white/80">
                        {idea.reasoningBullets.map((bullet, idx) => (
                          <li key={idx}>• {bullet}</li>
                        ))}
                      </ul>
                      <div
                        className="absolute -bottom-1.5 right-5 h-3 w-3 rotate-45 bg-[#121820]"
                        aria-hidden="true"
                      />
                    </div>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <p className="text-[11px] text-[#5A6573]">
        Automated momentum and liquidity screen across tracked equities for educational review only — not investment advice.
      </p>
    </section>
  );
}
