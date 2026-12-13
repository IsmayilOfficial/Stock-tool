import { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BarChart3,
  Clock,
  Star,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  DailyOhlcvBar,
  MarketSessionStatus,
  MarketStock,
  ProviderAttribution,
  getStockSector,
} from '../data/brokers';

interface StockAnalysisModalProps {
  stock: MarketStock | null;
  isStarred: boolean;
  onToggleStar: (symbol: string) => void;
  onClose: () => void;
}

interface StockDetailApiPayload {
  stock: MarketStock;
  bars: DailyOhlcvBar[];
  session?: MarketSessionStatus;
  attribution?: ProviderAttribution;
}

function fmtPrice(val: number | null | undefined): string {
  if (typeof val !== 'number' || !Number.isFinite(val)) return '—';
  return `$${val.toFixed(2)}`;
}

function fmtNum(val: number | null | undefined, suffix = ''): string {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 'Unavailable';
  return `${val.toFixed(2)}${suffix}`;
}

export function StockAnalysisModal({
  stock,
  isStarred,
  onToggleStar,
  onClose,
}: StockAnalysisModalProps) {
  const [detail, setDetail] = useState<StockDetailApiPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [chartWindow, setChartWindow] = useState<'30d' | '90d' | '1y'>('90d');

  useEffect(() => {
    if (!stock) {
      setDetail(null);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setFetchError(null);

    fetch(`/api/stock/${encodeURIComponent(stock.symbol)}`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json?.error || `HTTP ${res.status}`);
        }
        setDetail(json as StockDetailApiPayload);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setFetchError(
          err instanceof Error ? err.message : 'Unable to load 1Y bar history.'
        );
      })
      .finally(() => {
        setLoading(false);
      });

    return () => controller.abort();
  }, [stock]);

  useEffect(() => {
    if (!stock) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stock, onClose]);

  if (!stock) return null;

  const activeStock = detail?.stock ?? stock;
  const analytics = activeStock.analytics;
  const bars = detail?.bars ?? [];
  const displayedBars =
    chartWindow === '30d'
      ? bars.slice(-22)
      : chartWindow === '90d'
      ? bars.slice(-65)
      : bars;

  const dailyChange = activeStock.price - activeStock.previousClose;
  const dailyPct =
    activeStock.previousClose > 0
      ? (dailyChange / activeStock.previousClose) * 100
      : 0;
  const isUp = dailyChange >= 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-3 sm:p-5"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="stock-analysis-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-xl border border-[#2B384B] bg-[#11161F] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E293B] bg-[#161D28] px-5 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2
                id="stock-analysis-title"
                className="font-display text-lg font-bold text-[#F1F5F9]"
              >
                {activeStock.symbol} — {activeStock.name}
              </h2>
              <span className="rounded border border-[#2B384B] bg-[#0A0E14] px-2 py-0.5 text-[11px] font-medium text-[#94A3B8]">
                {getStockSector(activeStock.symbol, activeStock.sector)}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-num text-xs">
              <span className="text-base font-bold text-[#F1F5F9]">
                ${activeStock.price.toFixed(2)}
              </span>
              <span
                className={`inline-flex items-center gap-1 font-semibold ${
                  isUp ? 'text-[#34D399]' : 'text-[#FB7185]'
                }`}
              >
                {isUp ? (
                  <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {isUp ? '+' : ''}
                {dailyChange.toFixed(2)} ({isUp ? '+' : ''}
                {dailyPct.toFixed(2)}%)
              </span>
              {analytics && (
                <span className="text-[#64748B]">
                  {analytics.dataPoints} validated daily sessions
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleStar(activeStock.symbol)}
              aria-pressed={isStarred}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                isStarred
                  ? 'border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#FBBF24]'
                  : 'border-[#1E293B] bg-[#0A0E14] text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              <Star
                className={`h-3.5 w-3.5 ${isStarred ? 'fill-[#FBBF24]' : ''}`}
                aria-hidden="true"
              />
              <span>{isStarred ? 'Watchlisted' : 'Watchlist'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close stock analysis"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#1E293B] bg-[#0A0E14] text-[#94A3B8] hover:text-[#F1F5F9]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Quant Body */}
        <div className="overflow-y-auto p-5 space-y-5">
          {/* Historical Chart */}
          <section className="rounded-xl border border-[#1E293B] bg-[#0A0E14] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
                <h3 className="font-display text-sm font-semibold text-[#F1F5F9]">
                  Historical Daily Closing Trend
                </h3>
              </div>

              <div className="inline-flex rounded-lg border border-[#1E293B] bg-[#11161F] p-0.5 text-xs font-mono-num">
                {(['30d', '90d', '1y'] as const).map((win) => (
                  <button
                    key={win}
                    type="button"
                    onClick={() => setChartWindow(win)}
                    className={`rounded px-2.5 py-1 font-semibold uppercase ${
                      chartWindow === win
                        ? 'bg-[#10B981]/20 text-[#34D399]'
                        : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                    }`}
                  >
                    {win}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="h-52 animate-pulse rounded-lg bg-[#161D28]" />
            ) : fetchError ? (
              <div className="flex h-40 items-center justify-center gap-2 text-xs text-[#FB7185]">
                <AlertCircle className="h-4 w-4" aria-hidden="true" />
                <span>{fetchError}</span>
              </div>
            ) : displayedBars.length < 2 ? (
              <div className="flex h-40 items-center justify-center text-xs text-[#94A3B8]">
                Historical OHLCV bars unavailable for this ticker.
              </div>
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={displayedBars}>
                    <defs>
                      <linearGradient id="modalCloseGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#10B981" stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 10, fill: '#94A3B8' }}
                      axisLine={{ stroke: '#1E293B' }}
                      tickLine={false}
                      minTickGap={28}
                    />
                    <YAxis
                      domain={['auto', 'auto']}
                      tickFormatter={(v: number) => `$${v.toFixed(0)}`}
                      tick={{ fontSize: 10, fill: '#94A3B8', fontFamily: 'JetBrains Mono' }}
                      axisLine={false}
                      tickLine={false}
                      width={52}
                    />
                    <Tooltip
                      formatter={(val) => [`$${Number(val).toFixed(2)}`, 'Close']}
                      contentStyle={{
                        backgroundColor: '#161D28',
                        border: '1px solid #2B384B',
                        borderRadius: '8px',
                        color: '#F1F5F9',
                        fontSize: '12px',
                      }}
                    />
                    {analytics?.sma50 && (
                      <ReferenceLine
                        y={analytics.sma50}
                        stroke="#38BDF8"
                        strokeDasharray="4 4"
                      />
                    )}
                    <Area
                      type="monotone"
                      dataKey="close"
                      stroke="#10B981"
                      strokeWidth={2}
                      fill="url(#modalCloseGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          {/* Indicator Grids */}
          {analytics ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="rounded-xl border border-[#1E293B] bg-[#161D28] p-4 space-y-2.5">
                  <h4 className="font-display text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                    Moving Averages (Periods)
                  </h4>
                  <div className="space-y-1.5 font-mono-num text-xs">
                    {[
                      { label: 'SMA 20 (20D)', val: analytics.sma20 },
                      { label: 'SMA 50 (50D)', val: analytics.sma50 },
                      { label: 'SMA 200 (200D)', val: analytics.sma200 },
                      { label: 'EMA 9 (9D)', val: analytics.ema9 },
                      { label: 'EMA 21 (21D)', val: analytics.ema21 },
                      { label: 'EMA 50 (50D)', val: analytics.ema50 },
                    ].map((row) => {
                      const above =
                        row.val !== null ? activeStock.price >= row.val : null;
                      return (
                        <div
                          key={row.label}
                          className="flex items-center justify-between border-b border-[#1E293B]/60 pb-1 last:border-none"
                        >
                          <span className="text-[#94A3B8]">{row.label}</span>
                          <span
                            className={
                              above === null
                                ? 'text-[#64748B]'
                                : above
                                ? 'font-semibold text-[#34D399]'
                                : 'font-semibold text-[#FB7185]'
                            }
                          >
                            {fmtPrice(row.val)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-xl border border-[#1E293B] bg-[#161D28] p-4 space-y-2.5">
                  <h4 className="font-display text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                    Oscillators &amp; Volatility
                  </h4>
                  <div className="space-y-1.5 font-mono-num text-xs">
                    <div className="flex justify-between border-b border-[#1E293B]/60 pb-1">
                      <span className="text-[#94A3B8]">RSI (14D Wilder)</span>
                      <span
                        className={`font-semibold ${
                          analytics.rsi14 === null
                            ? 'text-[#64748B]'
                            : analytics.rsi14 >= 70
                            ? 'text-[#FB7185]'
                            : analytics.rsi14 <= 30
                            ? 'text-[#34D399]'
                            : 'text-[#F1F5F9]'
                        }`}
                      >
                        {fmtNum(analytics.rsi14)}
                      </span>
                    </div>
                    <div className="flex justify-between border-b border-[#1E293B]/60 pb-1">
                      <span className="text-[#94A3B8]">MACD (12, 26, 9)</span>
                      <span className="text-[#F1F5F9]">
                        {analytics.macd
                          ? `${analytics.macd.macdLine.toFixed(2)} / ${analytics.macd.signalLine.toFixed(2)}`
                          : 'Unavailable'}
                      </span>
                    </div>
                    <div className="flex justify-between border-b border-[#1E293B]/60 pb-1">
                      <span className="text-[#94A3B8]">MACD Histogram</span>
                      <span
                        className={
                          !analytics.macd
                            ? 'text-[#64748B]'
                            : analytics.macd.histogram >= 0
                            ? 'font-semibold text-[#34D399]'
                            : 'font-semibold text-[#FB7185]'
                        }
                      >
                        {analytics.macd
                          ? `${analytics.macd.histogram >= 0 ? '+' : ''}${analytics.macd.histogram.toFixed(3)}`
                          : 'Unavailable'}
                      </span>
                    </div>
                    <div className="flex justify-between border-b border-[#1E293B]/60 pb-1">
                      <span className="text-[#94A3B8]">Bollinger (20D, 2σ)</span>
                      <span className="text-[#F1F5F9]">
                        {analytics.bollinger20
                          ? `$${analytics.bollinger20.lower.toFixed(0)}–$${analytics.bollinger20.upper.toFixed(0)}`
                          : 'Unavailable'}
                      </span>
                    </div>
                    <div className="flex justify-between border-b border-[#1E293B]/60 pb-1">
                      <span className="text-[#94A3B8]">ATR (14D)</span>
                      <span className="text-[#F1F5F9]">
                        {analytics.atr14 !== null
                          ? `$${analytics.atr14.toFixed(2)} (${analytics.atrPercent?.toFixed(2)}%)`
                          : 'Unavailable'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#94A3B8]">30D Ann. Volatility</span>
                      <span className="font-semibold text-[#38BDF8]">
                        {fmtNum(analytics.annualizedVolatilityPercent, '%')}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-[#1E293B] bg-[#161D28] p-4 space-y-2.5">
                  <h4 className="font-display text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                    Volume, Momentum &amp; Levels
                  </h4>
                  <div className="space-y-1.5 font-mono-num text-xs">
                    <div className="flex justify-between border-b border-[#1E293B]/60 pb-1">
                      <span className="text-[#94A3B8]">Relative Vol (20D)</span>
                      <span className="font-semibold text-[#F1F5F9]">
                        {analytics.relativeVolume !== null
                          ? `${analytics.relativeVolume.toFixed(2)}×`
                          : 'Unavailable'}
                      </span>
                    </div>
                    <div className="flex justify-between border-b border-[#1E293B]/60 pb-1">
                      <span className="text-[#94A3B8]">7D / 30D Momentum</span>
                      <span className="text-[#F1F5F9]">
                        {analytics.change7dPercent !== null
                          ? `${analytics.change7dPercent >= 0 ? '+' : ''}${analytics.change7dPercent.toFixed(2)}%`
                          : '—'}{' '}
                        /{' '}
                        {analytics.change30dPercent !== null
                          ? `${analytics.change30dPercent >= 0 ? '+' : ''}${analytics.change30dPercent.toFixed(2)}%`
                          : '—'}
                      </span>
                    </div>
                    <div className="flex justify-between border-b border-[#1E293B]/60 pb-1">
                      <span className="text-[#94A3B8]">14D Rate of Change</span>
                      <span className="text-[#F1F5F9]">
                        {analytics.roc14Percent !== null
                          ? `${analytics.roc14Percent >= 0 ? '+' : ''}${analytics.roc14Percent.toFixed(2)}%`
                          : 'Unavailable'}
                      </span>
                    </div>
                    <div className="flex justify-between border-b border-[#1E293B]/60 pb-1">
                      <span className="text-[#94A3B8]">Support (S1 / S2)</span>
                      <span className="text-[#34D399]">
                        {analytics.supportResistance
                          ? `${fmtPrice(analytics.supportResistance.support1)} / ${fmtPrice(analytics.supportResistance.support2)}`
                          : 'Unavailable'}
                      </span>
                    </div>
                    <div className="flex justify-between border-b border-[#1E293B]/60 pb-1">
                      <span className="text-[#94A3B8]">Resistance (R1 / R2)</span>
                      <span className="text-[#FB7185]">
                        {analytics.supportResistance
                          ? `${fmtPrice(analytics.supportResistance.resistance1)} / ${fmtPrice(analytics.supportResistance.resistance2)}`
                          : 'Unavailable'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#94A3B8]">20D Swing Range</span>
                      <span className="text-[#94A3B8]">
                        {analytics.supportResistance
                          ? `${fmtPrice(analytics.supportResistance.swingLow)}–${fmtPrice(analytics.supportResistance.swingHigh)}`
                          : '—'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Data Availability & Attribution Disclosure */}
              <div className="rounded-xl border border-[#1E293B] bg-[#0A0E14] p-4 text-xs text-[#94A3B8] space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#F1F5F9] flex items-center gap-1.5">
                    <Activity className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                    <span>
                      Data Availability: {analytics.dataPoints} daily OHLCV bars evaluated
                    </span>
                  </span>
                  {detail?.attribution && (
                    <span className="font-mono-num text-[11px] text-[#64748B] flex items-center gap-1">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {detail.attribution.historicalSource}
                    </span>
                  )}
                </div>
                {analytics.missingIndicators.length > 0 && (
                  <p className="text-[#FBBF24]">
                    Unavailable metrics due to insufficient history: {analytics.missingIndicators.join(', ')}.
                  </p>
                )}
                <p className="text-[11px] text-[#64748B]">
                  All indicators are mathematically computed from validated historical closes/OHLCV without synthetic interpolation. Support/resistance estimates reflect trailing 20-session floor pivot zones for educational research only.
                </p>
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-[#1E293B] bg-[#0A0E14] p-6 text-center text-xs text-[#94A3B8]">
              Technical indicator bundle unavailable for this quote snapshot.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
