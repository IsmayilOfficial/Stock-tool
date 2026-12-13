import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  History,
  Pause,
  Play,
  RefreshCw,
  Star,
  TrendingDown,
  TrendingUp,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  MarketSnapshot,
  MarketStock,
  NotificationHistoryEntry,
  STOCK_SECTORS,
  SpxAlertDirection,
  SpxPriceAlert,
  StockSector,
  getStockSector,
} from '../data/brokers';
import { CorrelationMatrix } from '../components/CorrelationMatrix';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { MarketCalendar } from '../components/MarketCalendar';
import { MarketNews } from '../components/MarketNews';
import { NotificationHistoryModal } from '../components/NotificationHistoryModal';
import { SpxHistoryChart } from '../components/SpxHistoryChart';
import { SpxLineChart } from '../components/SpxLineChart';
import { StockComparisonChart } from '../components/StockComparisonChart';
import { StockSparkline } from '../components/StockSparkline';
import { TradeIdeaGenerator } from '../components/TradeIdeaGenerator';

interface LiveScreenProps {
  marketData: MarketSnapshot | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  autoRefresh: boolean;
  onToggleAutoRefresh: () => void;
  onRefreshNow: () => void;
  spxAlert: SpxPriceAlert | null;
  onSetAlert: (threshold: number, direction: SpxAlertDirection) => void;
  onClearAlert: () => void;
  starredSymbols: string[];
  onToggleStar: (symbol: string) => void;
  pushAlertsEnabled: boolean;
  notificationPermission: NotificationPermission | 'unsupported';
  onTogglePushAlerts: () => void;
  onTestPushAlert: () => void;
  soundAlertsEnabled: boolean;
  onToggleSoundAlerts: () => void;
  notificationHistory: NotificationHistoryEntry[];
  onClearNotificationHistory: () => void;
}

function getStockChange(stock: MarketStock) {
  const change = stock.price - stock.previousClose;
  const changePercent =
    stock.previousClose === 0 ? 0 : (change / stock.previousClose) * 100;
  return { change, changePercent };
}

function formatMarketState(state: string): string {
  switch (state) {
    case 'REGULAR':
      return 'Market Open';
    case 'PRE':
      return 'Pre-Market';
    case 'POST':
      return 'After-Hours';
    case 'CLOSED':
      return 'Market Closed';
    default:
      return 'Market Feed';
  }
}

type MarketCapRange = 'ALL' | 'mega' | 'large' | 'under500b';
type VolumeRange = 'ALL' | 'under5m' | '5m_25m' | '25m_plus';
type DividendYieldRange = 'ALL' | 'none' | 'low_mod' | 'high';

function matchesMarketCapRange(
  marketCapUsd: number | null | undefined,
  range: MarketCapRange
): boolean {
  if (range === 'ALL') return true;
  if (typeof marketCapUsd !== 'number' || !Number.isFinite(marketCapUsd)) {
    return false;
  }
  if (range === 'mega') return marketCapUsd >= 1_000_000_000_000;
  if (range === 'large') {
    return (
      marketCapUsd >= 500_000_000_000 && marketCapUsd < 1_000_000_000_000
    );
  }
  return marketCapUsd < 500_000_000_000;
}

function matchesVolumeRange(
  dailyVolume: number | null | undefined,
  range: VolumeRange
): boolean {
  if (range === 'ALL') return true;
  if (typeof dailyVolume !== 'number' || !Number.isFinite(dailyVolume)) {
    return false;
  }
  if (range === 'under5m') return dailyVolume < 5_000_000;
  if (range === '5m_25m') {
    return dailyVolume >= 5_000_000 && dailyVolume <= 25_000_000;
  }
  return dailyVolume > 25_000_000;
}

function matchesDividendRange(
  dividendYieldPercent: number | null | undefined,
  range: DividendYieldRange
): boolean {
  if (range === 'ALL') return true;
  if (
    typeof dividendYieldPercent !== 'number' ||
    !Number.isFinite(dividendYieldPercent)
  ) {
    return false;
  }
  if (range === 'none') return dividendYieldPercent === 0;
  if (range === 'low_mod') {
    return dividendYieldPercent > 0 && dividendYieldPercent <= 1.5;
  }
  return dividendYieldPercent > 1.5;
}

function formatMarketCap(usd: number): string {
  if (usd >= 1_000_000_000_000) {
    return `$${(usd / 1_000_000_000_000).toFixed(2)}T`;
  }
  if (usd >= 1_000_000_000) {
    return `$${(usd / 1_000_000_000).toFixed(1)}B`;
  }
  return `$${(usd / 1_000_000).toFixed(0)}M`;
}

function formatDailyVolume(vol: number): string {
  if (vol >= 1_000_000) {
    return `${(vol / 1_000_000).toFixed(1)}M`;
  }
  if (vol >= 1_000) {
    return `${(vol / 1_000).toFixed(0)}K`;
  }
  return vol.toLocaleString('en-US');
}

interface HeatmapTileStyle {
  container: string;
  secondary: string;
  change: string;
  star: string;
}

function getHeatmapTileStyle(
  changePercent: number,
  maxAbsChange: number
): HeatmapTileStyle {
  const ratio = maxAbsChange > 0 ? Math.min(1, Math.abs(changePercent) / maxAbsChange) : 0;

  if (changePercent >= 0) {
    if (ratio >= 0.75) {
      return {
        container: 'bg-[#08543A] border-[#06422D] text-white hover:bg-[#074832]',
        secondary: 'text-white/85',
        change: 'text-white',
        star: 'fill-[#FBBF24] text-[#FBBF24]',
      };
    }
    if (ratio >= 0.5) {
      return {
        container: 'bg-[#147A56] border-[#0E6445] text-white hover:bg-[#116A4B]',
        secondary: 'text-white/85',
        change: 'text-white',
        star: 'fill-[#FBBF24] text-[#FBBF24]',
      };
    }
    if (ratio >= 0.25) {
      return {
        container: 'bg-[#CBEAD9] border-[#96D5B4] text-[#0D2E20] hover:bg-[#BBE3CE]',
        secondary: 'text-[#285340]',
        change: 'text-[#08543A]',
        star: 'fill-[#F59E0B] text-[#D97706]',
      };
    }
    return {
      container: 'bg-[#ECF7F2] border-[#C6E6D7] text-[#121820] hover:bg-[#E0F2EA]',
      secondary: 'text-[#425260]',
      change: 'text-[#0B6B4A]',
      star: 'fill-[#F59E0B] text-[#D97706]',
    };
  }

  if (ratio >= 0.75) {
    return {
      container: 'bg-[#8E1919] border-[#731313] text-white hover:bg-[#7A1515]',
      secondary: 'text-white/85',
      change: 'text-white',
      star: 'fill-[#FBBF24] text-[#FBBF24]',
    };
  }
  if (ratio >= 0.5) {
    return {
      container: 'bg-[#C62828] border-[#A61E1E] text-white hover:bg-[#B32222]',
      secondary: 'text-white/85',
      change: 'text-white',
      star: 'fill-[#FBBF24] text-[#FBBF24]',
    };
  }
  if (ratio >= 0.25) {
    return {
      container: 'bg-[#FDE0E0] border-[#FCA5A5] text-[#450A0A] hover:bg-[#FCD2D2]',
      secondary: 'text-[#7F1D1D]',
      change: 'text-[#991B1B]',
      star: 'fill-[#F59E0B] text-[#D97706]',
    };
  }
  return {
    container: 'bg-[#FEF2F2] border-[#FECACA] text-[#121820] hover:bg-[#FDE7E7]',
    secondary: 'text-[#5A6573]',
    change: 'text-[#B91C1C]',
    star: 'fill-[#F59E0B] text-[#D97706]',
  };
}

interface StockRowProps {
  stock: MarketStock;
  isStarred: boolean;
  onToggleStar: (symbol: string) => void;
}

function StockRow({ stock, isStarred, onToggleStar }: StockRowProps) {
  const { change, changePercent } = getStockChange(stock);
  const isUp = change >= 0;
  const sign = isUp ? '+' : '';

  const has7d =
    typeof stock.change7dPercent === 'number' &&
    Number.isFinite(stock.change7dPercent);
  const change7d = has7d ? (stock.change7dPercent as number) : 0;
  const is7dUp = change7d >= 0;
  const sign7d = is7dUp ? '+' : '';

  const sector = getStockSector(stock.symbol, stock.sector);
  const hasDivYield =
    typeof stock.dividendYieldPercent === 'number' &&
    Number.isFinite(stock.dividendYieldPercent);
  const divYield = hasDivYield ? (stock.dividendYieldPercent as number) : null;
  const hasMarketCap =
    typeof stock.marketCapUsd === 'number' &&
    Number.isFinite(stock.marketCapUsd) &&
    stock.marketCapUsd > 0;
  const hasVolume =
    typeof stock.dailyVolume === 'number' &&
    Number.isFinite(stock.dailyVolume) &&
    stock.dailyVolume > 0;

  return (
    <tr className="border-t border-[#E2E6EA] hover:bg-[#F7F8FA]/60 transition-colors">
      <td className="py-1.5 pl-3 pr-1 text-center">
        <button
          type="button"
          onClick={() => onToggleStar(stock.symbol)}
          aria-pressed={isStarred}
          aria-label={
            isStarred
              ? `Remove ${stock.symbol} from watchlist`
              : `Add ${stock.symbol} to watchlist`
          }
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg transition-colors hover:bg-[#F7F8FA] focus-visible:outline-2 focus-visible:outline-[#0B6B4A]"
        >
          <Star
            className={`h-4 w-4 transition-colors ${
              isStarred
                ? 'fill-[#F59E0B] text-[#D97706]'
                : 'text-[#9AA5B1] hover:text-[#5A6573]'
            }`}
            aria-hidden="true"
          />
        </button>
      </td>
      <td className="py-2.5 px-3 font-display text-sm font-bold text-[#121820]">
        {stock.symbol}
      </td>
      <td className="py-2.5 px-4 text-sm text-[#5A6573]">{stock.name}</td>
      <td className="py-2.5 px-3 text-xs font-medium text-[#5A6573] whitespace-nowrap">
        {sector}
      </td>
      <td className="py-2.5 px-3 text-right font-mono-num text-xs text-[#121820] whitespace-nowrap">
        {hasMarketCap ? (
          formatMarketCap(stock.marketCapUsd as number)
        ) : (
          <span className="text-[#9AA5B1]" aria-label="Market cap unavailable">
            —
          </span>
        )}
      </td>
      <td className="py-2.5 px-3 text-right font-mono-num text-xs text-[#5A6573] whitespace-nowrap">
        {hasVolume ? (
          formatDailyVolume(stock.dailyVolume as number)
        ) : (
          <span className="text-[#9AA5B1]" aria-label="Daily volume unavailable">
            —
          </span>
        )}
      </td>
      <td className="py-2.5 px-3 text-right font-mono-num text-xs whitespace-nowrap">
        {divYield !== null ? (
          <span
            className={
              divYield > 0 ? 'font-semibold text-[#121820]' : 'text-[#9AA5B1]'
            }
            title="Trailing 12-month dividend yield"
          >
            {divYield.toFixed(2)}%
          </span>
        ) : (
          <span className="text-[#9AA5B1]" aria-label="Dividend yield unavailable">
            —
          </span>
        )}
      </td>
      <td className="py-2.5 px-4 text-right">
        <div className="inline-flex items-center justify-end gap-3">
          <div className="inline-flex items-center gap-2">
            <StockSparkline
              history={stock.history}
              isPositive={isUp}
              label={`${stock.symbol} intraday price trend`}
            />
            {has7d ? (
              <span
                title="7-day price performance"
                className={`font-mono-num text-xs font-semibold min-w-[66px] text-right whitespace-nowrap ${
                  is7dUp ? 'text-[#0B6B4A]' : 'text-[#C62828]'
                }`}
              >
                <span className="text-[#5A6573] font-medium mr-1">7D</span>
                {sign7d}
                {change7d.toFixed(2)}%
              </span>
            ) : (
              <span
                className="font-mono-num text-xs text-[#9AA5B1] min-w-[66px] text-right"
                aria-label="7-day performance unavailable"
              >
                7D —
              </span>
            )}
          </div>
          <span className="font-mono-num text-sm font-semibold text-[#121820] min-w-[74px] text-right">
            ${stock.price.toFixed(2)}
          </span>
        </div>
      </td>
      <td
        className={`py-2.5 px-4 text-right font-mono-num text-sm font-medium ${
          isUp ? 'text-[#0B6B4A]' : 'text-[#C62828]'
        }`}
      >
        {sign}
        {change.toFixed(2)}
      </td>
      <td
        className={`py-2.5 pl-4 pr-5 text-right font-mono-num text-sm font-semibold ${
          isUp ? 'text-[#0B6B4A]' : 'text-[#C62828]'
        }`}
      >
        <span className="inline-flex items-center justify-end gap-1">
          {isUp ? (
            <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {sign}
          {changePercent.toFixed(2)}%
        </span>
      </td>
    </tr>
  );
}

export function LiveScreen({
  marketData,
  loading,
  refreshing,
  error,
  autoRefresh,
  onToggleAutoRefresh,
  onRefreshNow,
  spxAlert,
  onSetAlert,
  onClearAlert,
  starredSymbols,
  onToggleStar,
  pushAlertsEnabled,
  notificationPermission,
  onTogglePushAlerts,
  onTestPushAlert,
  soundAlertsEnabled,
  onToggleSoundAlerts,
  notificationHistory,
  onClearNotificationHistory,
}: LiveScreenProps) {
  const [watchlistFilter, setWatchlistFilter] = useState<'all' | 'starred'>('all');
  const [sectorFilter, setSectorFilter] = useState<'ALL' | StockSector>('ALL');
  const [marketCapFilter, setMarketCapFilter] = useState<MarketCapRange>('ALL');
  const [volumeFilter, setVolumeFilter] = useState<VolumeRange>('ALL');
  const [dividendFilter, setDividendFilter] = useState<DividendYieldRange>('ALL');
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [thresholdInput, setThresholdInput] = useState<string>(() =>
    spxAlert
      ? spxAlert.threshold.toFixed(2)
      : marketData
      ? (marketData.spx.price + 5).toFixed(2)
      : ''
  );
  const [hasEditedThreshold, setHasEditedThreshold] = useState(false);
  const [direction, setDirection] = useState<SpxAlertDirection>(
    spxAlert?.direction ?? 'above'
  );
  const [inputError, setInputError] = useState<string | null>(null);

  useEffect(() => {
    if (!hasEditedThreshold && !spxAlert && marketData && thresholdInput === '') {
      setThresholdInput((marketData.spx.price + 5).toFixed(2));
    }
  }, [hasEditedThreshold, spxAlert, marketData, thresholdInput]);

  if (loading && !marketData) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading live market data">
        <div className="h-14 rounded-xl border border-[#E2E6EA] bg-[#F7F8FA] animate-pulse" />
        <div className="h-72 rounded-xl border border-[#E2E6EA] bg-white animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-24 rounded-xl border border-[#E2E6EA] bg-[#F7F8FA] animate-pulse"
            />
          ))}
        </div>
        <div className="h-96 rounded-xl border border-[#E2E6EA] bg-white animate-pulse" />
      </div>
    );
  }

  if (error && !marketData) {
    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-[#C62828]/30 bg-white p-6">
          <div className="flex items-start gap-3">
            <AlertCircle
              className="h-5 w-5 shrink-0 text-[#C62828] mt-0.5"
              aria-hidden="true"
            />
            <div>
              <h1 className="font-display text-lg font-bold text-[#121820]">
                Unable to load live market data
              </h1>
              <p className="mt-1 text-sm text-[#5A6573]">{error}</p>
              <button
                type="button"
                onClick={onRefreshNow}
                className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-[#0B6B4A] px-4 text-sm font-semibold text-white hover:bg-[#09593D]"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          </div>
        </div>
        <DisclaimerBanner text="Market quotes via Yahoo Finance. This is not financial advice." />
      </div>
    );
  }

  if (!marketData) return null;

  const { spx, stocks, updatedAt, source } = marketData;
  const spxChange = spx.price - spx.previousClose;
  const spxChangePercent =
    spx.previousClose === 0 ? 0 : (spxChange / spx.previousClose) * 100;
  const spxIsPositive = spxChange >= 0;
  const spxSign = spxIsPositive ? '+' : '';

  const updatedTimeLabel = new Date(updatedAt).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const topMovers = [...stocks]
    .sort(
      (a, b) =>
        Math.abs(getStockChange(b).changePercent) -
        Math.abs(getStockChange(a).changePercent)
    )
    .slice(0, 5);

  const stockChanges = stocks.map(getStockChange);
  const advancingCount = stockChanges.filter((c) => c.change >= 0).length;
  const decliningCount = stocks.length - advancingCount;
  const avgChangePercent =
    stockChanges.length > 0
      ? stockChanges.reduce((sum, c) => sum + c.changePercent, 0) /
        stockChanges.length
      : 0;
  const isBullish =
    advancingCount > decliningCount ||
    (advancingCount === decliningCount && avgChangePercent >= 0);
  const sentimentLabel = isBullish ? 'Bullish' : 'Bearish';
  const advancingWidthPercent =
    stocks.length > 0 ? (advancingCount / stocks.length) * 100 : 50;

  const history30d = spx.history30d ?? [];
  const has30d = history30d.length >= 2;
  const first30d = has30d ? history30d[0] : null;
  const last30d = has30d ? history30d[history30d.length - 1] : null;
  const change30d =
    first30d && last30d ? last30d.close - first30d.close : 0;
  const change30dPercent =
    first30d && last30d && first30d.close !== 0
      ? (change30d / first30d.close) * 100
      : 0;
  const is30dPositive = change30d >= 0;
  const sign30d = is30dPositive ? '+' : '';

  const starredSet = new Set(starredSymbols);
  const starredCount = stocks.filter((s) => starredSet.has(s.symbol)).length;
  const watchlistScopedStocks =
    watchlistFilter === 'starred'
      ? stocks.filter((s) => starredSet.has(s.symbol))
      : stocks;
  const attributeScopedStocks = watchlistScopedStocks.filter(
    (s) =>
      matchesMarketCapRange(s.marketCapUsd, marketCapFilter) &&
      matchesVolumeRange(s.dailyVolume, volumeFilter) &&
      matchesDividendRange(s.dividendYieldPercent, dividendFilter)
  );
  const sectorCounts = STOCK_SECTORS.reduce<Record<StockSector, number>>(
    (acc, sector) => {
      acc[sector] = attributeScopedStocks.filter(
        (s) => getStockSector(s.symbol, s.sector) === sector
      ).length;
      return acc;
    },
    {
      Tech: 0,
      Finance: 0,
      Consumer: 0,
      Healthcare: 0,
      Energy: 0,
    }
  );
  const displayedStocks =
    sectorFilter === 'ALL'
      ? attributeScopedStocks
      : attributeScopedStocks.filter(
          (s) => getStockSector(s.symbol, s.sector) === sectorFilter
        );
  const hasActiveFilters =
    watchlistFilter !== 'all' ||
    sectorFilter !== 'ALL' ||
    marketCapFilter !== 'ALL' ||
    volumeFilter !== 'ALL' ||
    dividendFilter !== 'ALL';

  const handleResetFilters = () => {
    setWatchlistFilter('all');
    setSectorFilter('ALL');
    setMarketCapFilter('ALL');
    setVolumeFilter('ALL');
    setDividendFilter('ALL');
  };

  const heatmapStocks = [...stocks].sort(
    (a, b) => getStockChange(b).changePercent - getStockChange(a).changePercent
  );
  const maxAbsChange = Math.max(
    ...stockChanges.map((c) => Math.abs(c.changePercent)),
    1.5
  );

  const handleSubmitAlert = (e: FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseFloat(thresholdInput);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setInputError('Enter a valid SPX threshold above 0.');
      return;
    }
    setInputError(null);
    onSetAlert(Number(parsed.toFixed(2)), direction);
  };

  const applyQuickOffset = (delta: number) => {
    const target = Math.max(1, spx.price + delta);
    const nextDir: SpxAlertDirection = delta >= 0 ? 'above' : 'below';
    setThresholdInput(target.toFixed(2));
    setHasEditedThreshold(true);
    setDirection(nextDir);
    setInputError(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-[#E2E6EA] bg-[#F7F8FA] px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm">
          <span className="font-display font-bold text-[#0B6B4A]">
            Live Market Data
          </span>
          <span className="text-[#CBD2D9]" aria-hidden="true">·</span>
          <span className="font-medium text-[#121820]">
            {formatMarketState(spx.marketState)}
          </span>
          <span className="text-[#CBD2D9]" aria-hidden="true">·</span>
          <span className="text-xs text-[#5A6573] font-mono-num">
            {source} · Updated {updatedTimeLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsHistoryOpen(true)}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#E2E6EA] bg-white px-3 text-xs font-semibold text-[#121820] hover:bg-[#F7F8FA] whitespace-nowrap font-mono-num"
          >
            <History className="h-3.5 w-3.5 text-[#0B6B4A]" aria-hidden="true" />
            <span>
              History{notificationHistory.length > 0 ? ` (${notificationHistory.length})` : ''}
            </span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={soundAlertsEnabled}
            onClick={onToggleSoundAlerts}
            title="Enable or disable subtle alert sound effects"
            className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
              soundAlertsEnabled
                ? 'border-[#0B6B4A]/35 bg-[#E6F3EE] text-[#0B6B4A] hover:bg-[#D8ECE4]'
                : 'border-[#E2E6EA] bg-white text-[#5A6573] hover:bg-[#F7F8FA] hover:text-[#121820]'
            }`}
          >
            {soundAlertsEnabled ? (
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{soundAlertsEnabled ? 'Sound On' : 'Sound Off'}</span>
          </button>

          <button
            type="button"
            onClick={onRefreshNow}
            disabled={refreshing}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#E2E6EA] bg-white px-3 text-xs font-semibold text-[#121820] hover:bg-[#F7F8FA] disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{refreshing ? 'Refreshing' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleAutoRefresh}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#0B6B4A]/30 bg-white px-3.5 text-xs font-semibold text-[#0B6B4A] hover:bg-[#E6F3EE]/50 whitespace-nowrap"
          >
            {autoRefresh ? (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pause Auto-Refresh</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Resume Auto-Refresh</span>
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-[#C62828]/30 bg-white px-4 py-2.5 text-xs text-[#C62828]"
        >
          <span>Refresh warning: {error} Showing most recent quotes.</span>
          <button
            type="button"
            onClick={onRefreshNow}
            className="font-semibold underline whitespace-nowrap shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      <section className="rounded-xl border border-[#E2E6EA] bg-white p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-4">
          <div>
            <p className="text-xs font-medium text-[#5A6573]">
              SPX — S&amp;P 500 Index
            </p>
            <p className="mt-1 font-mono-num text-3xl font-bold text-[#121820]">
              {spx.price.toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </p>
          </div>

          <div
            className={`inline-flex items-center gap-1.5 font-mono-num text-sm font-semibold ${
              spxIsPositive ? 'text-[#0B6B4A]' : 'text-[#C62828]'
            }`}
          >
            {spxIsPositive ? (
              <TrendingUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <TrendingDown className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {spxSign}
              {spxChange.toFixed(2)} ({spxSign}
              {spxChangePercent.toFixed(2)}%)
            </span>
          </div>
        </div>

        <SpxLineChart
          prices={spx.history}
          isPositive={spxIsPositive}
          alertThreshold={spxAlert && !spxAlert.triggered ? spxAlert.threshold : null}
        />

        <div className="mt-5 border-t border-[#E2E6EA] pt-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#0B6B4A]" aria-hidden="true" />
              <h2 className="font-display text-sm font-semibold text-[#121820]">
                SPX Price Alert
              </h2>
            </div>

            {spxAlert ? (
              spxAlert.triggered ? (
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B6B4A] font-mono-num">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    Triggered: crossed {spxAlert.direction}{' '}
                    {spxAlert.threshold.toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{' '}
                    (at{' '}
                    {(spxAlert.triggeredAtPrice ?? spx.price).toLocaleString(
                      'en-US',
                      { minimumFractionDigits: 2, maximumFractionDigits: 2 }
                    )}
                    )
                  </span>
                </div>
              ) : (
                <span className="text-xs font-semibold text-[#B45309] font-mono-num">
                  Active: notify when SPX crosses {spxAlert.direction}{' '}
                  {spxAlert.threshold.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              )
            ) : (
              <span className="text-xs text-[#5A6573]">
                Receive a toast notification when SPX crosses your target
              </span>
            )}
          </div>

          <form
            onSubmit={handleSubmitAlert}
            className="mt-3.5 flex flex-col lg:flex-row lg:items-center gap-2.5"
          >
            <div className="flex flex-1 flex-wrap sm:flex-nowrap items-center gap-2">
              <label htmlFor="spx-alert-threshold" className="sr-only">
                SPX threshold price
              </label>
              <input
                id="spx-alert-threshold"
                type="text"
                inputMode="decimal"
                value={thresholdInput}
                onChange={(e) => {
                  const cleaned = e.target.value.replace(/[^0-9.]/g, '');
                  setThresholdInput(cleaned);
                  setHasEditedThreshold(true);
                  setInputError(null);
                }}
                placeholder="e.g. 6915.00"
                className="font-mono-num h-10 w-36 flex-1 sm:flex-none rounded-lg border border-[#E2E6EA] bg-white px-3 text-sm text-[#121820] focus:border-[#0B6B4A] focus:outline-none"
              />

              <div
                role="group"
                aria-label="Alert crossing direction"
                className="inline-flex h-10 rounded-lg border border-[#E2E6EA] bg-[#F7F8FA] p-0.5 shrink-0"
              >
                <button
                  type="button"
                  onClick={() => setDirection('above')}
                  aria-pressed={direction === 'above'}
                  className={`rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                    direction === 'above'
                      ? 'bg-white text-[#0B6B4A] shadow-xs'
                      : 'text-[#5A6573] hover:text-[#121820]'
                  }`}
                >
                  Above
                </button>
                <button
                  type="button"
                  onClick={() => setDirection('below')}
                  aria-pressed={direction === 'below'}
                  className={`rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                    direction === 'below'
                      ? 'bg-white text-[#C62828] shadow-xs'
                      : 'text-[#5A6573] hover:text-[#121820]'
                  }`}
                >
                  Below
                </button>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => applyQuickOffset(5)}
                  className="h-10 rounded-lg border border-[#E2E6EA] bg-white px-2.5 font-mono-num text-xs font-medium text-[#5A6573] hover:bg-[#F7F8FA] hover:text-[#121820] whitespace-nowrap"
                >
                  +5 pts
                </button>
                <button
                  type="button"
                  onClick={() => applyQuickOffset(-5)}
                  className="h-10 rounded-lg border border-[#E2E6EA] bg-white px-2.5 font-mono-num text-xs font-medium text-[#5A6573] hover:bg-[#F7F8FA] hover:text-[#121820] whitespace-nowrap"
                >
                  -5 pts
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                className="inline-flex h-10 items-center justify-center rounded-lg bg-[#0B6B4A] px-4 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-[#09593D] whitespace-nowrap"
              >
                {spxAlert && !spxAlert.triggered ? 'Update Alert' : 'Set Alert'}
              </button>

              {spxAlert && (
                <button
                  type="button"
                  onClick={onClearAlert}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[#E2E6EA] bg-white px-3.5 text-xs sm:text-sm font-medium text-[#5A6573] transition-colors hover:bg-[#F7F8FA] hover:text-[#121820] whitespace-nowrap"
                >
                  <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </form>

          {inputError && (
            <p className="mt-2 text-xs font-medium text-[#C62828]" role="alert">
              {inputError}
            </p>
          )}
        </div>
      </section>

      <section
        aria-label="SPX 30-Day Historical Performance"
        className="rounded-xl border border-[#E2E6EA] bg-white p-5 sm:p-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#121820]">
              SPX 30-Day Historical Performance
            </h2>
            <p className="mt-0.5 text-xs text-[#5A6573] font-mono-num">
              {first30d && last30d
                ? `${first30d.date} to ${last30d.date} · ${history30d.length} trading sessions`
                : 'Daily closing trend over the last 30 days'}
            </p>
          </div>

          {has30d && (
            <div
              className={`inline-flex items-center gap-1.5 font-mono-num text-sm font-semibold ${
                is30dPositive ? 'text-[#0B6B4A]' : 'text-[#C62828]'
              }`}
            >
              {is30dPositive ? (
                <TrendingUp className="h-4 w-4" aria-hidden="true" />
              ) : (
                <TrendingDown className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {sign30d}
                {change30d.toFixed(2)} ({sign30d}
                {change30dPercent.toFixed(2)}%)
              </span>
            </div>
          )}
        </div>

        <SpxHistoryChart data={history30d} isPositive={is30dPositive} />
      </section>

      <section
        aria-label="Market Sentiment"
        className="rounded-xl border border-[#E2E6EA] bg-white p-5 sm:p-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-lg font-semibold text-[#121820]">
              Market Sentiment
            </h2>
            <p className="mt-1 text-sm text-[#5A6573] font-mono-num">
              <span>
                {advancingCount} advancing · {decliningCount} declining
              </span>
              <span className="mx-1.5 text-[#CBD2D9]" aria-hidden="true">·</span>
              <span>
                Avg {avgChangePercent >= 0 ? '+' : ''}
                {avgChangePercent.toFixed(2)}%
              </span>
            </p>
            <div
              className="mt-3 h-2 w-full max-w-md overflow-hidden rounded-full bg-[#FEE2E2]"
              aria-hidden="true"
            >
              <div
                className="h-full bg-[#0B6B4A] transition-all duration-200"
                style={{ width: `${advancingWidthPercent}%` }}
              />
            </div>
          </div>

          <div
            className={`inline-flex items-center gap-2 self-start sm:self-center rounded-lg px-4 py-2.5 font-display text-base font-bold shrink-0 ${
              isBullish
                ? 'bg-[#E6F3EE] text-[#0B6B4A]'
                : 'bg-[#FEF2F2] text-[#C62828]'
            }`}
          >
            {isBullish ? (
              <TrendingUp className="h-5 w-5" aria-hidden="true" />
            ) : (
              <TrendingDown className="h-5 w-5" aria-hidden="true" />
            )}
            <span>{sentimentLabel}</span>
          </div>
        </div>
      </section>

      <section
        aria-label="Market Heatmap"
        className="rounded-xl border border-[#E2E6EA] bg-white p-5 sm:p-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#121820]">
              Market Heatmap
            </h2>
            <p className="mt-0.5 text-xs text-[#5A6573]">
              20 tracked stocks · color intensity scales with daily percentage move
            </p>
          </div>

          <div
            className="flex items-center gap-2 text-xs text-[#5A6573] shrink-0"
            aria-label="Heatmap intensity scale from declining to advancing"
          >
            <span>Declining</span>
            <div className="flex items-center gap-1" aria-hidden="true">
              <span className="h-3 w-4 rounded-xs bg-[#8E1919]" />
              <span className="h-3 w-4 rounded-xs bg-[#C62828]" />
              <span className="h-3 w-4 rounded-xs bg-[#FDE0E0] border border-[#FCA5A5]" />
              <span className="h-3 w-4 rounded-xs bg-[#ECF7F2] border border-[#C6E6D7]" />
              <span className="h-3 w-4 rounded-xs bg-[#CBEAD9] border border-[#96D5B4]" />
              <span className="h-3 w-4 rounded-xs bg-[#147A56]" />
              <span className="h-3 w-4 rounded-xs bg-[#08543A]" />
            </div>
            <span>Advancing</span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2.5">
          {heatmapStocks.map((stock) => {
            const { changePercent } = getStockChange(stock);
            const isUp = changePercent >= 0;
            const sign = isUp ? '+' : '';
            const isStarred = starredSet.has(stock.symbol);
            const style = getHeatmapTileStyle(changePercent, maxAbsChange);

            return (
              <button
                key={`heatmap-${stock.symbol}`}
                type="button"
                onClick={() => onToggleStar(stock.symbol)}
                aria-pressed={isStarred}
                aria-label={`${stock.symbol} (${stock.name}): ${sign}${changePercent.toFixed(2)}%, price $${stock.price.toFixed(2)}. ${
                  isStarred ? 'Starred in watchlist, click to remove' : 'Click to star in watchlist'
                }`}
                className={`group flex flex-col justify-between rounded-lg border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B6B4A] ${style.container}`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-display text-sm font-bold tracking-tight">
                    {stock.symbol}
                  </span>
                  {isStarred && (
                    <Star
                      className={`h-3.5 w-3.5 shrink-0 ${style.star}`}
                      aria-hidden="true"
                    />
                  )}
                </div>

                <p className={`mt-0.5 truncate text-[11px] leading-tight ${style.secondary}`}>
                  {stock.name}
                </p>

                <div className="mt-3 flex items-baseline justify-between gap-2">
                  <span className={`font-mono-num text-sm font-bold ${style.change}`}>
                    {sign}
                    {changePercent.toFixed(2)}%
                  </span>
                  <span className={`font-mono-num text-[11px] font-medium ${style.secondary}`}>
                    ${stock.price.toFixed(2)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-[#121820]">
          Top Movers
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {topMovers.map((stock) => {
            const { change, changePercent } = getStockChange(stock);
            const isUp = change >= 0;
            const sign = isUp ? '+' : '';
            return (
              <div
                key={`mover-${stock.symbol}`}
                className="rounded-xl border border-[#E2E6EA] bg-[#F7F8FA] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-[#121820]">
                    {stock.symbol}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-mono-num text-xs font-semibold ${
                      isUp ? 'text-[#0B6B4A]' : 'text-[#C62828]'
                    }`}
                  >
                    {isUp ? (
                      <TrendingUp className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <TrendingDown className="h-3 w-3" aria-hidden="true" />
                    )}
                    {sign}
                    {changePercent.toFixed(2)}%
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-[#5A6573]">
                  {stock.name}
                </p>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <p className="font-mono-num text-sm font-semibold text-[#121820]">
                    ${stock.price.toFixed(2)}
                  </p>
                  <StockSparkline
                    history={stock.history}
                    isPositive={isUp}
                    label={`${stock.symbol} intraday price trend`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <MarketNews stocks={stocks} spxChangePercent={spxChangePercent} />

      <MarketCalendar stocks={stocks} />

      <TradeIdeaGenerator
        stocks={stocks}
        starredSymbols={starredSymbols}
        onToggleStar={onToggleStar}
      />

      <section className="space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <div className="flex items-baseline gap-3">
              <h2 className="font-display text-lg font-semibold text-[#121820]">
                20 Tracked Stocks
              </h2>
              <span className="text-xs text-[#5A6573]">
                Refreshes every 15s
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#5A6573]">
              {pushAlertsEnabled
                ? notificationPermission === 'denied' ||
                  notificationPermission === 'unsupported'
                  ? 'In-app push alerts active (>2% move per refresh for starred stocks; browser notifications blocked).'
                  : starredCount === 0
                  ? 'Push alerts enabled — star at least one stock below to monitor >2% moves per refresh.'
                  : `Push alerts active for ${starredCount} starred ${
                      starredCount === 1 ? 'asset' : 'assets'
                    } (>2% move per refresh cycle).`
                : 'Star favorite stocks and enable push alerts to monitor >2% moves per refresh cycle.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                role="switch"
                aria-checked={pushAlertsEnabled}
                onClick={onTogglePushAlerts}
                className={`inline-flex h-10 items-center gap-2 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  pushAlertsEnabled
                    ? 'border-[#0B6B4A]/40 bg-[#E6F3EE] text-[#0B6B4A] hover:bg-[#D8ECE4]'
                    : 'border-[#E2E6EA] bg-white text-[#5A6573] hover:bg-[#F7F8FA] hover:text-[#121820]'
                }`}
              >
                {pushAlertsEnabled ? (
                  <BellRing className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <BellOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>Push Alerts (&gt;2%)</span>
                <span
                  aria-hidden="true"
                  className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                    pushAlertsEnabled ? 'bg-[#0B6B4A]' : 'bg-[#CBD2D9]'
                  }`}
                >
                  <span
                    className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                      pushAlertsEnabled ? 'translate-x-3.5' : 'translate-x-0.5'
                    }`}
                  />
                </span>
              </button>

              {pushAlertsEnabled && (
                <button
                  type="button"
                  onClick={onTestPushAlert}
                  className="inline-flex h-10 items-center justify-center rounded-lg border border-[#E2E6EA] bg-white px-2.5 text-xs font-semibold text-[#121820] hover:bg-[#F7F8FA] whitespace-nowrap"
                >
                  Test
                </button>
              )}
            </div>

            <div
              role="group"
              aria-label="Filter stocks by watchlist"
              className="inline-flex h-10 rounded-lg border border-[#E2E6EA] bg-[#F7F8FA] p-0.5 shrink-0"
            >
              <button
                type="button"
                onClick={() => setWatchlistFilter('all')}
                aria-pressed={watchlistFilter === 'all'}
                className={`rounded-md px-3.5 text-xs font-semibold transition-colors whitespace-nowrap font-mono-num ${
                  watchlistFilter === 'all'
                    ? 'bg-white text-[#121820] shadow-xs'
                    : 'text-[#5A6573] hover:text-[#121820]'
                }`}
              >
                All ({stocks.length})
              </button>
              <button
                type="button"
                onClick={() => setWatchlistFilter('starred')}
                aria-pressed={watchlistFilter === 'starred'}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 text-xs font-semibold transition-colors whitespace-nowrap font-mono-num ${
                  watchlistFilter === 'starred'
                    ? 'bg-white text-[#0B6B4A] shadow-xs'
                    : 'text-[#5A6573] hover:text-[#121820]'
                }`}
              >
                <Star
                  className={`h-3.5 w-3.5 ${
                    watchlistFilter === 'starred'
                      ? 'fill-[#F59E0B] text-[#F59E0B]'
                      : 'text-[#5A6573]'
                  }`}
                  aria-hidden="true"
                />
                <span>Starred ({starredCount})</span>
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E6EA] bg-[#F7F8FA] p-4 space-y-3">
          <div
            role="group"
            aria-label="Filter tracked stocks by sector"
            className="flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              onClick={() => setSectorFilter('ALL')}
              aria-pressed={sectorFilter === 'ALL'}
              className={`inline-flex h-8 items-center rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap font-mono-num ${
                sectorFilter === 'ALL'
                  ? 'border-[#0B6B4A] bg-[#0B6B4A] text-white'
                  : 'border-[#E2E6EA] bg-white text-[#5A6573] hover:bg-[#F7F8FA] hover:text-[#121820]'
              }`}
            >
              All Sectors ({attributeScopedStocks.length})
            </button>
            {STOCK_SECTORS.map((sector) => {
              const active = sectorFilter === sector;
              const count = sectorCounts[sector];
              return (
                <button
                  key={sector}
                  type="button"
                  onClick={() => setSectorFilter(sector)}
                  aria-pressed={active}
                  className={`inline-flex h-8 items-center rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap font-mono-num ${
                    active
                      ? 'border-[#0B6B4A] bg-[#E6F3EE] text-[#0B6B4A]'
                      : 'border-[#E2E6EA] bg-white text-[#5A6573] hover:bg-[#F7F8FA] hover:text-[#121820]'
                  }`}
                >
                  {sector} ({count})
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 border-t border-[#E2E6EA] pt-3 items-end">
            <div>
              <label
                htmlFor="filter-market-cap"
                className="block text-xs font-medium text-[#5A6573] mb-1"
              >
                Market Cap
              </label>
              <select
                id="filter-market-cap"
                value={marketCapFilter}
                onChange={(e) =>
                  setMarketCapFilter(e.target.value as MarketCapRange)
                }
                className="h-9 w-full rounded-lg border border-[#E2E6EA] bg-white px-2.5 text-xs font-medium text-[#121820] focus:border-[#0B6B4A] focus:outline-none"
              >
                <option value="ALL">All Market Caps</option>
                <option value="mega">Mega Cap ($1T+)</option>
                <option value="large">Large Cap ($500B – $1T)</option>
                <option value="under500b">Under $500B</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-daily-volume"
                className="block text-xs font-medium text-[#5A6573] mb-1"
              >
                Daily Volume
              </label>
              <select
                id="filter-daily-volume"
                value={volumeFilter}
                onChange={(e) =>
                  setVolumeFilter(e.target.value as VolumeRange)
                }
                className="h-9 w-full rounded-lg border border-[#E2E6EA] bg-white px-2.5 text-xs font-medium text-[#121820] focus:border-[#0B6B4A] focus:outline-none"
              >
                <option value="ALL">All Volumes</option>
                <option value="under5m">Under 5M shares</option>
                <option value="5m_25m">5M – 25M shares</option>
                <option value="25m_plus">25M+ shares</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-dividend-yield"
                className="block text-xs font-medium text-[#5A6573] mb-1"
              >
                Dividend Yield
              </label>
              <select
                id="filter-dividend-yield"
                value={dividendFilter}
                onChange={(e) =>
                  setDividendFilter(e.target.value as DividendYieldRange)
                }
                className="h-9 w-full rounded-lg border border-[#E2E6EA] bg-white px-2.5 text-xs font-medium text-[#121820] focus:border-[#0B6B4A] focus:outline-none"
              >
                <option value="ALL">All Yields</option>
                <option value="none">No Dividend (0%)</option>
                <option value="low_mod">0.01% – 1.50%</option>
                <option value="high">Over 1.50%</option>
              </select>
            </div>

            <div className="flex items-center justify-between lg:justify-end gap-3 h-9">
              <span className="font-mono-num text-xs text-[#5A6573] whitespace-nowrap">
                Showing <strong className="text-[#121820]">{displayedStocks.length}</strong> of {stocks.length}
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="text-xs font-semibold text-[#0B6B4A] hover:underline whitespace-nowrap"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>
        </div>

        {displayedStocks.length === 0 ? (
          <div className="rounded-xl border border-[#E2E6EA] bg-white p-8 text-center">
            <Star
              className="mx-auto h-6 w-6 text-[#9AA5B1]"
              aria-hidden="true"
            />
            <p className="mt-2.5 font-display text-sm font-semibold text-[#121820]">
              No tracked stocks match your current filters
            </p>
            <p className="mt-1 text-xs text-[#5A6573]">
              Try widening your Market Cap, Daily Volume, Dividend Yield, Sector, or Watchlist filters.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-4 inline-flex h-10 items-center justify-center rounded-lg bg-[#0B6B4A] px-4 text-xs font-semibold text-white hover:bg-[#09593D]"
            >
              Show All 20 Stocks
            </button>
          </div>
        ) : (
          <div className="rounded-xl border border-[#E2E6EA] bg-white overflow-x-auto">
            <table className="w-full min-w-[960px] border-collapse">
              <thead>
                <tr className="bg-[#F7F8FA] text-left text-xs font-semibold text-[#5A6573]">
                  <th className="py-3 pl-4 pr-2 w-12 text-center">
                    <span className="sr-only">Watchlist</span>
                  </th>
                  <th className="py-3 px-3">Symbol</th>
                  <th className="py-3 px-4">Company</th>
                  <th className="py-3 px-3">Sector</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Market Cap</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Volume</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Div. Yield</th>
                  <th className="py-3 px-4 text-right">Trend (7D) · Price</th>
                  <th className="py-3 px-4 text-right">Change ($)</th>
                  <th className="py-3 pl-4 pr-5 text-right">Change (%)</th>
                </tr>
              </thead>
              <tbody>
                {displayedStocks.map((stock) => (
                  <StockRow
                    key={stock.symbol}
                    stock={stock}
                    isStarred={starredSet.has(stock.symbol)}
                    onToggleStar={onToggleStar}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <StockComparisonChart stocks={stocks} starredSymbols={starredSymbols} />

      <CorrelationMatrix
        stocks={stocks}
        starredSymbols={starredSymbols}
        onToggleStar={onToggleStar}
      />

      <DisclaimerBanner text="Market quotes via Yahoo Finance (intraday / delayed). This is not financial advice." />

      <NotificationHistoryModal
        isOpen={isHistoryOpen}
        entries={notificationHistory}
        onClose={() => setIsHistoryOpen(false)}
        onClearHistory={onClearNotificationHistory}
      />
    </div>
  );
}
