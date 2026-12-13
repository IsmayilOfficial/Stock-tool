import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  RefreshCw,
  ShieldAlert,
  Star,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  MarketStock,
  STOCK_SECTORS,
  SectorPerformanceSummary,
  StockSector,
  getStockSector,
} from '../data/brokers';
import {
  ExplainableResearchIdea,
  generateExplainableResearchIdeas,
} from '../lib/researchEngine';

interface ExplainableResearchPanelProps {
  stocks: MarketStock[];
  sectorPerformance?: SectorPerformanceSummary[];
  updatedAt: string;
  isStale?: boolean;
  starredSymbols: string[];
  onToggleStar: (symbol: string) => void;
  onInspectStock: (stock: MarketStock) => void;
}

type RvolFilter = 'all' | 'ge1' | 'ge1_25';

function formatVolumeCompact(vol: number | null): string {
  if (vol === null || !Number.isFinite(vol) || vol <= 0) return 'Unavailable';
  if (vol >= 1_000_000) return `${(vol / 1_000_000).toFixed(1)}M`;
  if (vol >= 1_000) return `${(vol / 1_000).toFixed(0)}K`;
  return vol.toLocaleString('en-US');
}

export function ExplainableResearchPanel({
  stocks,
  sectorPerformance,
  updatedAt,
  isStale = false,
  starredSymbols,
  onToggleStar,
  onInspectStock,
}: ExplainableResearchPanelProps) {
  const [selectedSector, setSelectedSector] = useState<'ALL' | StockSector>('ALL');
  const [rvolFilter, setRvolFilter] = useState<RvolFilter>('all');
  const [batchOffset, setBatchOffset] = useState(0);
  const [expandedSymbol, setExpandedSymbol] = useState<string | null>(null);

  const starredSet = useMemo(() => new Set(starredSymbols), [starredSymbols]);
  const stockMap = useMemo(
    () => new Map(stocks.map((s) => [s.symbol, s])),
    [stocks]
  );

  const allIdeas = useMemo(
    () =>
      generateExplainableResearchIdeas({
        stocks,
        sectorPerformance,
        resolveSector: (s) => getStockSector(s.symbol, s.sector),
        updatedAt,
        isStale,
      }),
    [stocks, sectorPerformance, updatedAt, isStale]
  );

  const rankedSectors = useMemo(() => {
    if (sectorPerformance && sectorPerformance.length > 0) {
      return [...sectorPerformance].sort((a, b) => {
        const sA = (a.avg7dPercent ?? a.avg1dPercent) * 0.7 + a.avg1dPercent * 0.3;
        const sB = (b.avg7dPercent ?? b.avg1dPercent) * 0.7 + b.avg1dPercent * 0.3;
        return sB - sA;
      });
    }
    return STOCK_SECTORS.map((sector) => ({
      sector,
      stockCount: 0,
      advancingCount: 0,
      avg1dPercent: 0,
      avg7dPercent: 0,
      avg30dPercent: null,
      medianRvol: null,
      avgVolatilityPercent: null,
    }));
  }, [sectorPerformance]);

  const filteredPool = useMemo(() => {
    return allIdeas.filter((idea) => {
      if (selectedSector !== 'ALL' && idea.sector !== selectedSector) return false;
      if (rvolFilter === 'ge1') {
        if (idea.relativeVolume === null || idea.relativeVolume < 1.0) return false;
      } else if (rvolFilter === 'ge1_25') {
        if (idea.relativeVolume === null || idea.relativeVolume < 1.25) return false;
      }
      return true;
    });
  }, [allIdeas, selectedSector, rvolFilter]);

  const displayedIdeas: ExplainableResearchIdea[] = [];
  const poolToShow = filteredPool.length > 0 ? filteredPool : allIdeas.slice(0, 3);
  const visibleCount = Math.min(3, poolToShow.length);
  if (poolToShow.length > 0) {
    const startIdx = (batchOffset * 3) % poolToShow.length;
    for (let i = 0; i < visibleCount; i++) {
      displayedIdeas.push(poolToShow[(startIdx + i) % poolToShow.length]);
    }
  }

  return (
    <section
      aria-label="Explainable Research Engine"
      className="rounded-xl border border-[#1E293B] bg-[#11161F] p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Lightbulb className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-[#F1F5F9]">
              Explainable Research Desk
            </h2>
            <span className="rounded border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#38BDF8]">
              Educational Screen · Heuristic Indicators
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            Surfaces bullish &amp; bearish indicator evidence, invalidation levels, and R:R bounds from validated daily OHLCV — never a guarantee or predictive backtest.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label="Filter research ideas by relative volume"
            value={rvolFilter}
            onChange={(e) => {
              setRvolFilter(e.target.value as RvolFilter);
              setBatchOffset(0);
            }}
            className="h-9 rounded-lg border border-[#1E293B] bg-[#0A0E14] px-2.5 text-xs font-medium text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
          >
            <option value="all">RVOL: All Liquidity</option>
            <option value="ge1">RVOL ≥ 1.00× (Above Avg)</option>
            <option value="ge1_25">RVOL ≥ 1.25× (High Activity)</option>
          </select>

          <button
            type="button"
            onClick={() => {
              setExpandedSymbol(null);
              setBatchOffset((prev) => prev + 1);
            }}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#10B981] px-3.5 text-xs font-semibold text-[#06130E] transition-colors hover:bg-[#34D399] whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Next Setups</span>
          </button>
        </div>
      </div>

      {/* Sector rank pills */}
      <div
        role="group"
        aria-label="Filter research setups by ranked sector"
        className="flex flex-wrap items-center gap-1.5"
      >
        <button
          type="button"
          onClick={() => {
            setSelectedSector('ALL');
            setBatchOffset(0);
          }}
          aria-pressed={selectedSector === 'ALL'}
          className={`inline-flex h-8 items-center rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
            selectedSector === 'ALL'
              ? 'border-[#10B981] bg-[#10B981] text-[#06130E]'
              : 'border-[#1E293B] bg-[#0A0E14] text-[#94A3B8] hover:text-[#F1F5F9]'
          }`}
        >
          All Sectors
        </button>

        {rankedSectors.map((item, idx) => {
          const active = selectedSector === item.sector;
          const pct7d = item.avg7dPercent ?? 0;
          return (
            <button
              key={item.sector}
              type="button"
              onClick={() => {
                setSelectedSector(item.sector);
                setBatchOffset(0);
              }}
              aria-pressed={active}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap font-mono-num ${
                active
                  ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399]'
                  : 'border-[#1E293B] bg-[#0A0E14] text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              <span>
                #{idx + 1} {item.sector}
              </span>
              <span className={pct7d >= 0 ? 'text-[#34D399]' : 'text-[#FB7185]'}>
                {pct7d >= 0 ? '+' : ''}
                {pct7d.toFixed(1)}%
              </span>
            </button>
          );
        })}
      </div>

      {filteredPool.length === 0 && (
        <p className="rounded-lg border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-3 py-2 text-xs text-[#FDE68A]">
          No stocks in this sector met the selected RVOL filter; showing top overall ranked candidates instead.
        </p>
      )}

      {/* Research cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {displayedIdeas.map((idea) => {
          const isStarred = starredSet.has(idea.symbol);
          const isExpanded = expandedSymbol === idea.symbol;
          const matchedStock = stockMap.get(idea.symbol);
          const is1dUp = idea.dailyChangePercent >= 0;

          return (
            <article
              key={idea.symbol}
              className="flex flex-col justify-between rounded-xl border border-[#1E293B] bg-[#161D28] p-4 space-y-3"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-base font-bold text-[#F1F5F9]">
                        {idea.symbol}
                      </h3>
                      <span className="rounded bg-[#0A0E14] px-1.5 py-0.5 font-mono-num text-[10px] font-medium text-[#94A3B8]">
                        #{idea.sectorRank} {idea.sector}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[#94A3B8]">
                      {idea.name}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {matchedStock && (
                      <button
                        type="button"
                        onClick={() => onInspectStock(matchedStock)}
                        title="Open full indicator tearsheet"
                        aria-label={`Inspect ${idea.symbol} quantitative indicators`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#1E293B] bg-[#0A0E14] text-[#38BDF8] hover:border-[#38BDF8]/50"
                      >
                        <BarChart2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleStar(idea.symbol)}
                      aria-pressed={isStarred}
                      aria-label={
                        isStarred
                          ? `Remove ${idea.symbol} from watchlist`
                          : `Add ${idea.symbol} to watchlist`
                      }
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#1E293B] bg-[#0A0E14]"
                    >
                      <Star
                        className={`h-3.5 w-3.5 ${
                          isStarred
                            ? 'fill-[#FBBF24] text-[#FBBF24]'
                            : 'text-[#64748B]'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </div>

                {/* Price + Trend */}
                <div className="flex items-baseline justify-between gap-2 border-y border-[#1E293B] py-2.5">
                  <div>
                    <span className="font-mono-num text-lg font-bold text-[#F1F5F9]">
                      ${idea.price.toFixed(2)}
                    </span>
                    <span
                      className={`ml-2 font-mono-num text-xs font-semibold ${
                        is1dUp ? 'text-[#34D399]' : 'text-[#FB7185]'
                      }`}
                    >
                      {is1dUp ? '+' : ''}
                      {idea.dailyChangePercent.toFixed(2)}%
                    </span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold ${
                      idea.trendDirection === 'Uptrend'
                        ? 'text-[#34D399]'
                        : idea.trendDirection === 'Downtrend'
                        ? 'text-[#FB7185]'
                        : 'text-[#FBBF24]'
                    }`}
                  >
                    {idea.trendDirection === 'Downtrend' ? (
                      <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{idea.trendDirection}</span>
                  </span>
                </div>

                {/* Key Indicator Readings */}
                <div className="grid grid-cols-3 gap-2 font-mono-num text-[11px]">
                  <div className="rounded bg-[#0A0E14] px-2 py-1.5">
                    <span className="block text-[10px] text-[#64748B]">RSI(14)</span>
                    <span className="font-semibold text-[#F1F5F9]">
                      {idea.indicatorSummary.rsi14 !== null
                        ? idea.indicatorSummary.rsi14.toFixed(1)
                        : '—'}
                    </span>
                  </div>
                  <div className="rounded bg-[#0A0E14] px-2 py-1.5">
                    <span className="block text-[10px] text-[#64748B]">RVOL</span>
                    <span className="font-semibold text-[#F1F5F9]">
                      {idea.relativeVolume !== null
                        ? `${idea.relativeVolume.toFixed(2)}×`
                        : '—'}
                    </span>
                  </div>
                  <div className="rounded bg-[#0A0E14] px-2 py-1.5">
                    <span className="block text-[10px] text-[#64748B]">30D Vol</span>
                    <span className="font-semibold text-[#38BDF8]">
                      {idea.indicatorSummary.annualizedVolatilityPercent !== null
                        ? `${idea.indicatorSummary.annualizedVolatilityPercent.toFixed(1)}%`
                        : '—'}
                    </span>
                  </div>
                </div>

                {/* Bullish vs Bearish Top Evidence */}
                <div className="space-y-2 text-xs">
                  <div className="rounded-lg border border-[#10B981]/25 bg-[#10B981]/8 p-2.5">
                    <p className="font-semibold text-[#34D399] flex items-center gap-1 text-[11px]">
                      <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>Bullish Evidence ({idea.bullishEvidence.length})</span>
                    </p>
                    <ul className="mt-1 space-y-0.5 text-[11px] text-[#CBD5E1]">
                      {(isExpanded
                        ? idea.bullishEvidence
                        : idea.bullishEvidence.slice(0, 2)
                      ).map((ev, i) => (
                        <li key={i}>• {ev}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-lg border border-[#F43F5E]/25 bg-[#F43F5E]/8 p-2.5">
                    <p className="font-semibold text-[#FB7185] flex items-center gap-1 text-[11px]">
                      <ShieldAlert className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>Bearish / Risk Factors ({idea.bearishEvidence.length})</span>
                    </p>
                    <ul className="mt-1 space-y-0.5 text-[11px] text-[#CBD5E1]">
                      {(isExpanded
                        ? idea.bearishEvidence
                        : idea.bearishEvidence.slice(0, 2)
                      ).map((ev, i) => (
                        <li key={i}>• {ev}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Expanded Scenario, Invalidation & Limitations */}
                {isExpanded && (
                  <div className="space-y-2.5 border-t border-[#1E293B] pt-2.5 text-[11px]">
                    {idea.scenario && (
                      <div className="rounded-lg border border-[#1E293B] bg-[#0A0E14] p-2.5 font-mono-num space-y-1">
                        <p className="font-sans font-semibold text-[#F1F5F9]">
                          Structural R:R Reference Scenarios
                        </p>
                        <p className="text-[#FB7185]">
                          Invalidation: ${idea.scenario.invalidationPrice.toFixed(2)} (-
                          {idea.scenario.riskPercent.toFixed(2)}%)
                        </p>
                        <p className="text-[#64748B] font-sans">
                          {idea.scenario.invalidationBasis}
                        </p>
                        <p className="text-[#34D399]">
                          T1: ${idea.scenario.target1Price.toFixed(2)} (
                          {idea.scenario.rewardToTarget1R?.toFixed(2)}R) · T2: $
                          {idea.scenario.target2Price.toFixed(2)} (
                          {idea.scenario.rewardToTarget2R?.toFixed(2)}R)
                        </p>
                      </div>
                    )}

                    <div className="rounded-lg border border-[#1E293B] bg-[#0A0E14] p-2.5 space-y-1 text-[#94A3B8]">
                      <p className="font-semibold text-[#F1F5F9]">
                        Historical Data &amp; Freshness
                      </p>
                      <p className="font-mono-num">
                        {idea.historicalContext.note} Vol:{' '}
                        {formatVolumeCompact(idea.dailyVolume)}
                      </p>
                      <p className="font-mono-num">
                        7D Up Sessions:{' '}
                        {idea.historicalContext.totalSessions7d > 0
                          ? `${idea.historicalContext.upSessions7d}/${idea.historicalContext.totalSessions7d}`
                          : 'Unavailable'}{' '}
                        · 30D:{' '}
                        {idea.change30dPercent !== null
                          ? `${idea.change30dPercent >= 0 ? '+' : ''}${idea.change30dPercent.toFixed(2)}%`
                          : 'Unavailable'}
                      </p>
                      {idea.freshness.isStale && (
                        <p className="text-[#FBBF24] flex items-center gap-1">
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          <span>Cached feed flagged stale</span>
                        </p>
                      )}
                      <div className="border-t border-[#1E293B] pt-1 text-[10px] text-[#64748B]">
                        {idea.limitations.map((lim, i) => (
                          <p key={i}>• {lim}</p>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="font-mono-num text-[11px] text-[#64748B]">
                  {idea.setupBias}
                </span>

                <button
                  type="button"
                  onClick={() =>
                    setExpandedSymbol((curr) =>
                      curr === idea.symbol ? null : idea.symbol
                    )
                  }
                  aria-expanded={isExpanded}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#1E293B] bg-[#0A0E14] px-2.5 text-xs font-semibold text-[#F1F5F9] hover:border-[#10B981]/50 hover:text-[#34D399]"
                >
                  <span>{isExpanded ? 'Hide Evidence' : 'Scenarios & Limits'}</span>
                  {isExpanded ? (
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <p className="text-[11px] text-[#64748B]">
        Automated indicator synthesis for educational research only. Heuristic levels are not backtested profitability guarantees or personalized investment advice.
      </p>
    </section>
  );
}
