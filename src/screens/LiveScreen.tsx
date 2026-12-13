import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BarChart2,
  Bell,
  BellOff,
  BellRing,
  BookmarkPlus,
  CheckCircle2,
  Clock,
  Download,
  History,
  Layers,
  Pause,
  Play,
  RefreshCw,
  Search,
  Star,
  Trash2,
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
import {
  DEFAULT_SCREENER_FILTERS,
  DividendFilter,
  MarketCapFilter,
  MomentumFilter,
  MovingAvgFilter,
  PriceChange1dFilter,
  RsiFilter,
  RvolFilter,
  SavedScreenerPreset,
  ScreenerFilters,
  ScreenerSortKey,
  SortDirection,
  VolatilityFilter,
  VolumeFilter,
  buildScreenerCsv,
  filterScreenerStocks,
  sortScreenerStocks,
} from '../lib/screenerEngine';
import { CorrelationMatrix } from '../components/CorrelationMatrix';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { ExplainableResearchPanel } from '../components/ExplainableResearchPanel';
import { MarketCalendar } from '../components/MarketCalendar';
import { MarketNews } from '../components/MarketNews';
import { NotificationHistoryModal } from '../components/NotificationHistoryModal';
import { SpxHistoryChart } from '../components/SpxHistoryChart';
import { SpxLineChart } from '../components/SpxLineChart';
import { StockAnalysisModal } from '../components/StockAnalysisModal';
import { StockComparisonChart } from '../components/StockComparisonChart';
import { StockSparkline } from '../components/StockSparkline';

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

const PRESET_STORAGE_KEY = 'brokerhub_screener_presets_v2';

function getStockChange(stock: MarketStock) {
  const change = stock.price - stock.previousClose;
  const changePercent =
    stock.previousClose === 0 ? 0 : (change / stock.previousClose) * 100;
  return { change, changePercent };
}

function formatMarketState(state: string): string {
  switch (state) {
    case 'REGULAR':
      return 'Regular Session Open';
    case 'PRE':
      return 'Pre-Market Session';
    case 'POST':
      return 'After-Hours Session';
    case 'CLOSED':
      return 'Market Closed';
    default:
      return 'Market Feed';
  }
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
  const ratio =
    maxAbsChange > 0 ? Math.min(1, Math.abs(changePercent) / maxAbsChange) : 0;

  if (changePercent >= 0) {
    if (ratio >= 0.7) {
      return {
        container:
          'bg-[#065F46] border-[#10B981]/60 text-white hover:bg-[#047857]',
        secondary: 'text-emerald-100/80',
        change: 'text-white',
        star: 'fill-[#FBBF24] text-[#FBBF24]',
      };
    }
    if (ratio >= 0.35) {
      return {
        container:
          'bg-[#10B981]/20 border-[#10B981]/40 text-[#F1F5F9] hover:bg-[#10B981]/28',
        secondary: 'text-[#94A3B8]',
        change: 'text-[#34D399]',
        star: 'fill-[#FBBF24] text-[#FBBF24]',
      };
    }
    return {
      container:
        'bg-[#10B981]/10 border-[#1E293B] text-[#F1F5F9] hover:border-[#10B981]/40',
      secondary: 'text-[#94A3B8]',
      change: 'text-[#34D399]',
      star: 'fill-[#FBBF24] text-[#FBBF24]',
    };
  }

  if (ratio >= 0.7) {
    return {
      container:
        'bg-[#881337] border-[#F43F5E]/60 text-white hover:bg-[#9F1239]',
      secondary: 'text-rose-100/80',
      change: 'text-white',
      star: 'fill-[#FBBF24] text-[#FBBF24]',
    };
  }
  if (ratio >= 0.35) {
    return {
      container:
        'bg-[#F43F5E]/20 border-[#F43F5E]/40 text-[#F1F5F9] hover:bg-[#F43F5E]/28',
      secondary: 'text-[#94A3B8]',
      change: 'text-[#FB7185]',
      star: 'fill-[#FBBF24] text-[#FBBF24]',
    };
  }
  return {
    container:
      'bg-[#F43F5E]/10 border-[#1E293B] text-[#F1F5F9] hover:border-[#F43F5E]/40',
    secondary: 'text-[#94A3B8]',
    change: 'text-[#FB7185]',
    star: 'fill-[#FBBF24] text-[#FBBF24]',
  };
}

interface StockRowProps {
  stock: MarketStock;
  isStarred: boolean;
  onToggleStar: (symbol: string) => void;
  onInspect: (stock: MarketStock) => void;
}

function StockRow({
  stock,
  isStarred,
  onToggleStar,
  onInspect,
}: StockRowProps) {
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

  const rsi14 = stock.analytics?.rsi14 ?? null;
  const rvol = stock.analytics?.relativeVolume ?? null;
  const annVol = stock.analytics?.annualizedVolatilityPercent ?? null;

  return (
    <tr className="border-t border-[#1E293B] hover:bg-[#161D28]/70 transition-colors">
      <td className="py-2 pl-3 pr-1 text-center">
        <button
          type="button"
          onClick={() => onToggleStar(stock.symbol)}
          aria-pressed={isStarred}
          aria-label={
            isStarred
              ? `Remove ${stock.symbol} from watchlist`
              : `Add ${stock.symbol} to watchlist`
          }
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:bg-[#0A0E14]"
        >
          <Star
            className={`h-4 w-4 transition-colors ${
              isStarred
                ? 'fill-[#FBBF24] text-[#FBBF24]'
                : 'text-[#64748B] hover:text-[#94A3B8]'
            }`}
            aria-hidden="true"
          />
        </button>
      </td>
      <td className="py-2.5 px-3">
        <button
          type="button"
          onClick={() => onInspect(stock)}
          className="text-left group"
          title={`Inspect ${stock.symbol} full technical indicators`}
        >
          <span className="font-display text-sm font-bold text-[#F1F5F9] group-hover:text-[#34D399] transition-colors block">
            {stock.symbol}
          </span>
          <span className="text-[11px] text-[#64748B] truncate block max-w-[145px]">
            {stock.name}
          </span>
        </button>
      </td>
      <td className="py-2.5 px-2.5 text-xs font-medium text-[#94A3B8] whitespace-nowrap">
        {sector}
      </td>
      <td className="py-2.5 px-2.5 text-right font-mono-num text-xs text-[#F1F5F9] whitespace-nowrap">
        {hasMarketCap ? (
          formatMarketCap(stock.marketCapUsd as number)
        ) : (
          <span className="text-[#475569]">—</span>
        )}
      </td>
      <td className="py-2.5 px-2.5 text-right font-mono-num text-xs text-[#94A3B8] whitespace-nowrap">
        {hasVolume ? (
          formatDailyVolume(stock.dailyVolume as number)
        ) : (
          <span className="text-[#475569]">—</span>
        )}
      </td>
      <td className="py-2.5 px-2.5 text-right font-mono-num text-xs whitespace-nowrap">
        {rvol !== null ? (
          <span
            className={
              rvol >= 1.25
                ? 'font-semibold text-[#38BDF8]'
                : rvol >= 1.0
                ? 'text-[#F1F5F9]'
                : 'text-[#64748B]'
            }
          >
            {rvol.toFixed(2)}×
          </span>
        ) : (
          <span className="text-[#475569]">—</span>
        )}
      </td>
      <td className="py-2.5 px-2.5 text-right font-mono-num text-xs whitespace-nowrap">
        {rsi14 !== null ? (
          <span
            className={
              rsi14 >= 70
                ? 'font-semibold text-[#FB7185]'
                : rsi14 <= 30
                ? 'font-semibold text-[#34D399]'
                : 'text-[#F1F5F9]'
            }
          >
            {rsi14.toFixed(1)}
          </span>
        ) : (
          <span className="text-[#475569]">—</span>
        )}
      </td>
      <td className="py-2.5 px-2.5 text-right font-mono-num text-xs text-[#94A3B8] whitespace-nowrap">
        {annVol !== null ? (
          `${annVol.toFixed(1)}%`
        ) : (
          <span className="text-[#475569]">—</span>
        )}
      </td>
      <td className="py-2.5 px-2.5 text-right font-mono-num text-xs whitespace-nowrap">
        {divYield !== null ? (
          <span className={divYield > 0 ? 'text-[#F1F5F9]' : 'text-[#64748B]'}>
            {divYield.toFixed(2)}%
          </span>
        ) : (
          <span className="text-[#475569]">—</span>
        )}
      </td>
      <td className="py-2.5 px-3 text-right">
        <div className="inline-flex items-center justify-end gap-2.5">
          <StockSparkline
            history={stock.history}
            isPositive={isUp}
            label={`${stock.symbol} intraday price trend`}
          />
          {has7d ? (
            <span
              title="7-day price performance"
              className={`font-mono-num text-xs font-semibold min-w-[54px] text-right whitespace-nowrap ${
                is7dUp ? 'text-[#34D399]' : 'text-[#FB7185]'
              }`}
            >
              {sign7d}
              {change7d.toFixed(1)}%
            </span>
          ) : (
            <span className="font-mono-num text-xs text-[#475569] min-w-[54px] text-right">
              —
            </span>
          )}
          <span className="font-mono-num text-sm font-semibold text-[#F1F5F9] min-w-[68px] text-right">
            ${stock.price.toFixed(2)}
          </span>
        </div>
      </td>
      <td
        className={`py-2.5 px-3 text-right font-mono-num text-xs font-semibold whitespace-nowrap ${
          isUp ? 'text-[#34D399]' : 'text-[#FB7185]'
        }`}
      >
        <span className="inline-flex items-center justify-end gap-1">
          {isUp ? (
            <TrendingUp className="h-3 w-3" aria-hidden="true" />
          ) : (
            <TrendingDown className="h-3 w-3" aria-hidden="true" />
          )}
          {sign}
          {changePercent.toFixed(2)}%
        </span>
      </td>
      <td className="py-2 pl-2 pr-4 text-right">
        <button
          type="button"
          onClick={() => onInspect(stock)}
          aria-label={`Inspect ${stock.symbol} indicators`}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#1E293B] bg-[#0A0E14] px-2.5 text-[11px] font-semibold text-[#38BDF8] hover:border-[#38BDF8]/50 whitespace-nowrap"
        >
          <BarChart2 className="h-3 w-3" aria-hidden="true" />
          <span>Tearsheet</span>
        </button>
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
  const [filters, setFilters] = useState<ScreenerFilters>(
    DEFAULT_SCREENER_FILTERS
  );
  const [sortKey, setSortKey] = useState<ScreenerSortKey>('marketCap');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [savedPresets, setSavedPresets] = useState<SavedScreenerPreset[]>(() => {
    try {
      const raw = window.localStorage.getItem(PRESET_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [presetNameInput, setPresetNameInput] = useState('');
  const [inspectedStock, setInspectedStock] = useState<MarketStock | null>(null);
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
    try {
      window.localStorage.setItem(
        PRESET_STORAGE_KEY,
        JSON.stringify(savedPresets)
      );
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [savedPresets]);

  useEffect(() => {
    if (!hasEditedThreshold && !spxAlert && marketData && thresholdInput === '') {
      setThresholdInput((marketData.spx.price + 5).toFixed(2));
    }
  }, [hasEditedThreshold, spxAlert, marketData, thresholdInput]);

  const starredSet = useMemo(() => new Set(starredSymbols), [starredSymbols]);

  if (loading && !marketData) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading live market data">
        <div className="h-14 rounded-xl border border-[#1E293B] bg-[#11161F] animate-pulse" />
        <div className="h-72 rounded-xl border border-[#1E293B] bg-[#11161F] animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-24 rounded-xl border border-[#1E293B] bg-[#11161F] animate-pulse"
            />
          ))}
        </div>
        <div className="h-96 rounded-xl border border-[#1E293B] bg-[#11161F] animate-pulse" />
      </div>
    );
  }

  if (error && !marketData) {
    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-[#F43F5E]/40 bg-[#11161F] p-6">
          <div className="flex items-start gap-3">
            <AlertCircle
              className="h-5 w-5 shrink-0 text-[#FB7185] mt-0.5"
              aria-hidden="true"
            />
            <div>
              <h1 className="font-display text-lg font-bold text-[#F1F5F9]">
                Unable to load live market data
              </h1>
              <p className="mt-1 text-sm text-[#94A3B8]">{error}</p>
              <button
                type="button"
                onClick={onRefreshNow}
                className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-[#10B981] px-4 text-sm font-semibold text-[#06130E] hover:bg-[#34D399]"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          </div>
        </div>
        <DisclaimerBanner text="Market quotes via Yahoo Finance / configured provider. This is not financial advice." />
      </div>
    );
  }

  if (!marketData) return null;

  const { spx, stocks, updatedAt, source, session, attribution, sectorPerformance } =
    marketData;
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
  const sentimentLabel = isBullish ? 'Risk-On (Bullish)' : 'Risk-Off (Bearish)';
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

  const starredCount = stocks.filter((s) => starredSet.has(s.symbol)).length;

  const filteredStocks = filterScreenerStocks(
    stocks,
    filters,
    starredSet,
    (s) => getStockSector(s.symbol, s.sector)
  );
  const displayedStocks = sortScreenerStocks(filteredStocks, sortKey, sortDir);

  const hasActiveFilters =
    filters.watchlistOnly ||
    filters.sector !== 'ALL' ||
    filters.marketCap !== 'ALL' ||
    filters.dailyVolume !== 'ALL' ||
    filters.relativeVolume !== 'ALL' ||
    filters.priceChange1d !== 'ALL' ||
    filters.rsi !== 'ALL' ||
    filters.movingAverage !== 'ALL' ||
    filters.dividendYield !== 'ALL' ||
    filters.volatility !== 'ALL' ||
    filters.momentum !== 'ALL' ||
    filters.searchQuery.trim().length > 0;

  const handleResetFilters = () => {
    setFilters(DEFAULT_SCREENER_FILTERS);
  };

  const handleSortClick = (key: ScreenerSortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'symbol' ? 'asc' : 'desc');
    }
  };

  const handleSavePreset = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = presetNameInput.trim();
    if (!trimmed) return;
    const preset: SavedScreenerPreset = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      filters: { ...filters },
      createdAt: new Date().toISOString(),
    };
    setSavedPresets((prev) => [preset, ...prev].slice(0, 8));
    setPresetNameInput('');
  };

  const handleExportScreenerCsv = () => {
    const csv = buildScreenerCsv(displayedStocks, (s) =>
      getStockSector(s.symbol, s.sector)
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute(
      'download',
      `brokerhub-screener-${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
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

  const renderSortHeader = (
    label: string,
    key: ScreenerSortKey,
    align: 'left' | 'right' = 'right'
  ) => {
    const isSorted = sortKey === key;
    return (
      <button
        type="button"
        onClick={() => handleSortClick(key)}
        className={`inline-flex items-center gap-1 font-semibold hover:text-[#F1F5F9] transition-colors ${
          align === 'right' ? 'justify-end ml-auto' : 'justify-start'
        } ${isSorted ? 'text-[#34D399]' : 'text-[#94A3B8]'}`}
      >
        <span>{label}</span>
        {isSorted ? (
          sortDir === 'asc' ? (
            <ArrowUp className="h-3 w-3" aria-hidden="true" />
          ) : (
            <ArrowDown className="h-3 w-3" aria-hidden="true" />
          )
        ) : (
          <ArrowUpDown className="h-3 w-3 opacity-50" aria-hidden="true" />
        )}
      </button>
    );
  };

  return (
    <div className="space-y-6">
      {/* Terminal Status & Provider Attribution Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 rounded-xl border border-[#1E293B] bg-[#11161F] px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm">
          <span className="inline-flex items-center gap-1.5 font-display font-bold text-[#34D399]">
            <span className="h-2 w-2 rounded-full bg-[#10B981]" aria-hidden="true" />
            <span>Market Intelligence Desk</span>
          </span>
          <span className="text-[#334155]" aria-hidden="true">·</span>
          <span className="font-mono-num text-xs font-semibold text-[#F1F5F9]">
            {session ? `${session.label} (${session.nyTimeLabel})` : formatMarketState(spx.marketState)}
          </span>
          <span className="text-[#334155]" aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 text-xs text-[#94A3B8] font-mono-num">
            <Clock className="h-3 w-3 text-[#38BDF8]" aria-hidden="true" />
            <span>
              {attribution?.intradaySource ?? source} · Synced {updatedTimeLabel}
            </span>
          </span>
          {attribution?.isStale && (
            <span className="inline-flex items-center gap-1 rounded border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2 py-0.5 text-[11px] font-semibold text-[#FBBF24]">
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              <span>Stale Cache</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsHistoryOpen(true)}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#161D28] px-3 text-xs font-semibold text-[#F1F5F9] hover:border-[#2B384B] whitespace-nowrap font-mono-num"
          >
            <History className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
            <span>
              Alerts{notificationHistory.length > 0 ? ` (${notificationHistory.length})` : ''}
            </span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={soundAlertsEnabled}
            onClick={onToggleSoundAlerts}
            className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
              soundAlertsEnabled
                ? 'border-[#10B981]/40 bg-[#10B981]/15 text-[#34D399]'
                : 'border-[#1E293B] bg-[#161D28] text-[#94A3B8] hover:text-[#F1F5F9]'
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
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#161D28] px-3 text-xs font-semibold text-[#F1F5F9] hover:border-[#2B384B] disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{refreshing ? 'Syncing' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleAutoRefresh}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#10B981]/40 bg-[#10B981]/10 px-3.5 text-xs font-semibold text-[#34D399] hover:bg-[#10B981]/20 whitespace-nowrap"
          >
            {autoRefresh ? (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pause Feed</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Resume Feed</span>
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-[#F43F5E]/40 bg-[#11161F] px-4 py-2.5 text-xs text-[#FB7185]"
        >
          <span>Refresh warning: {error} Showing last validated market snapshot.</span>
          <button
            type="button"
            onClick={onRefreshNow}
            className="font-semibold underline whitespace-nowrap shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* SPX Live Chart + Alert */}
      <section className="rounded-xl border border-[#1E293B] bg-[#11161F] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-4">
          <div>
            <p className="text-xs font-medium text-[#94A3B8]">
              SPX — S&amp;P 500 Index
            </p>
            <p className="mt-1 font-mono-num text-3xl font-bold text-[#F1F5F9]">
              {spx.price.toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </p>
          </div>

          <div
            className={`inline-flex items-center gap-1.5 font-mono-num text-sm font-semibold ${
              spxIsPositive ? 'text-[#34D399]' : 'text-[#FB7185]'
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

        <div className="mt-5 border-t border-[#1E293B] pt-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
              <h2 className="font-display text-sm font-semibold text-[#F1F5F9]">
                SPX Threshold Alert
              </h2>
            </div>

            {spxAlert ? (
              spxAlert.triggered ? (
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#34D399] font-mono-num">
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
                <span className="text-xs font-semibold text-[#FBBF24] font-mono-num">
                  Armed: notify when SPX crosses {spxAlert.direction}{' '}
                  {spxAlert.threshold.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              )
            ) : (
              <span className="text-xs text-[#94A3B8]">
                Trigger an instant chime and alert banner when SPX crosses target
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
                className="font-mono-num h-10 w-36 flex-1 sm:flex-none rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3 text-sm text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
              />

              <div
                role="group"
                aria-label="Alert crossing direction"
                className="inline-flex h-10 rounded-lg border border-[#1E293B] bg-[#0A0E14] p-0.5 shrink-0"
              >
                <button
                  type="button"
                  onClick={() => setDirection('above')}
                  aria-pressed={direction === 'above'}
                  className={`rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                    direction === 'above'
                      ? 'bg-[#10B981]/20 text-[#34D399]'
                      : 'text-[#94A3B8] hover:text-[#F1F5F9]'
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
                      ? 'bg-[#F43F5E]/20 text-[#FB7185]'
                      : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  Below
                </button>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => applyQuickOffset(5)}
                  className="h-10 rounded-lg border border-[#1E293B] bg-[#161D28] px-2.5 font-mono-num text-xs font-medium text-[#94A3B8] hover:text-[#F1F5F9] whitespace-nowrap"
                >
                  +5 pts
                </button>
                <button
                  type="button"
                  onClick={() => applyQuickOffset(-5)}
                  className="h-10 rounded-lg border border-[#1E293B] bg-[#161D28] px-2.5 font-mono-num text-xs font-medium text-[#94A3B8] hover:text-[#F1F5F9] whitespace-nowrap"
                >
                  -5 pts
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                className="inline-flex h-10 items-center justify-center rounded-lg bg-[#10B981] px-4 text-xs sm:text-sm font-semibold text-[#06130E] transition-colors hover:bg-[#34D399] whitespace-nowrap"
              >
                {spxAlert && !spxAlert.triggered ? 'Update Alert' : 'Set Alert'}
              </button>

              {spxAlert && (
                <button
                  type="button"
                  onClick={onClearAlert}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#161D28] px-3.5 text-xs sm:text-sm font-medium text-[#94A3B8] hover:text-[#F1F5F9] whitespace-nowrap"
                >
                  <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </form>

          {inputError && (
            <p className="mt-2 text-xs font-medium text-[#FB7185]" role="alert">
              {inputError}
            </p>
          )}
        </div>
      </section>

      {/* Sector Performance Breakdown */}
      {sectorPerformance && sectorPerformance.length > 0 && (
        <section aria-label="Sector Rotation and Performance" className="space-y-3">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-[#F1F5F9]">
              Sector Breadth &amp; Relative Strength
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {sectorPerformance.map((sec) => {
              const is1dPos = sec.avg1dPercent >= 0;
              const is7dPos = (sec.avg7dPercent ?? 0) >= 0;
              return (
                <div
                  key={sec.sector}
                  className="rounded-xl border border-[#1E293B] bg-[#11161F] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-[#F1F5F9]">
                      {sec.sector}
                    </span>
                    <span className="font-mono-num text-[11px] text-[#94A3B8]">
                      {sec.advancingCount}/{sec.stockCount} Up
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between font-mono-num">
                    <span
                      className={`text-base font-bold ${
                        is1dPos ? 'text-[#34D399]' : 'text-[#FB7185]'
                      }`}
                    >
                      1D {is1dPos ? '+' : ''}
                      {sec.avg1dPercent.toFixed(2)}%
                    </span>
                    <span
                      className={`text-xs font-semibold ${
                        is7dPos ? 'text-[#34D399]' : 'text-[#FB7185]'
                      }`}
                    >
                      7D {sec.avg7dPercent !== null ? `${is7dPos ? '+' : ''}${sec.avg7dPercent.toFixed(1)}%` : '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-[#1E293B] pt-2 font-mono-num text-[11px] text-[#64748B]">
                    <span>
                      RVOL {sec.medianRvol !== null ? `${sec.medianRvol.toFixed(2)}×` : '—'}
                    </span>
                    <span>
                      Vol {sec.avgVolatilityPercent !== null ? `${sec.avgVolatilityPercent.toFixed(1)}%` : '—'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Explainable Research Engine */}
      <ExplainableResearchPanel
        stocks={stocks}
        sectorPerformance={sectorPerformance}
        updatedAt={updatedAt}
        isStale={attribution?.isStale}
        starredSymbols={starredSymbols}
        onToggleStar={onToggleStar}
        onInspectStock={setInspectedStock}
      />

      {/* Intelligent 11-Filter Stock Screener */}
      <section aria-label="Intelligent Multi-Factor Stock Screener" className="space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-baseline gap-3">
              <h2 className="font-display text-lg font-semibold text-[#F1F5F9]">
                Multi-Factor Stock Screener ({stocks.length} Equities)
              </h2>
              <span className="font-mono-num text-xs text-[#94A3B8]">
                Daily OHLCV + Intraday Feed · Click any ticker for full tearsheet
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              {pushAlertsEnabled
                ? notificationPermission === 'denied' ||
                  notificationPermission === 'unsupported'
                  ? 'In-app push alerts active (>2% move per refresh for starred stocks).'
                  : starredCount === 0
                  ? 'Push alerts enabled — star at least one stock below to monitor >2% cycle moves.'
                  : `Push alerts armed for ${starredCount} watchlisted stocks (>2% cycle moves).`
                : 'Star watchlist stocks and enable push alerts to track >2% cycle swings.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                role="switch"
                aria-checked={pushAlertsEnabled}
                onClick={onTogglePushAlerts}
                className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  pushAlertsEnabled
                    ? 'border-[#10B981]/40 bg-[#10B981]/15 text-[#34D399]'
                    : 'border-[#1E293B] bg-[#11161F] text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                {pushAlertsEnabled ? (
                  <BellRing className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <BellOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>Push Alerts (&gt;2%)</span>
              </button>

              {pushAlertsEnabled && (
                <button
                  type="button"
                  onClick={onTestPushAlert}
                  className="inline-flex h-9 items-center justify-center rounded-lg border border-[#1E293B] bg-[#161D28] px-2.5 text-xs font-semibold text-[#F1F5F9] hover:border-[#2B384B] whitespace-nowrap"
                >
                  Test
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleExportScreenerCsv}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#161D28] px-3 text-xs font-semibold text-[#F1F5F9] hover:border-[#2B384B] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* 11-Filter Control Console */}
        <div className="rounded-xl border border-[#1E293B] bg-[#11161F] p-4 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Search & Watchlist */}
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[200px]">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  aria-label="Filter screener by ticker or company name"
                  value={filters.searchQuery}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, searchQuery: e.target.value }))
                  }
                  placeholder="Filter ticker or company..."
                  className="h-9 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] pl-8 pr-3 text-xs text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#10B981] focus:outline-none"
                />
              </div>

              <div
                role="group"
                aria-label="Filter stocks by watchlist"
                className="inline-flex h-9 rounded-lg border border-[#1E293B] bg-[#0A0E14] p-0.5 shrink-0"
              >
                <button
                  type="button"
                  onClick={() =>
                    setFilters((prev) => ({ ...prev, watchlistOnly: false }))
                  }
                  aria-pressed={!filters.watchlistOnly}
                  className={`rounded-md px-3 text-xs font-semibold transition-colors font-mono-num ${
                    !filters.watchlistOnly
                      ? 'bg-[#161D28] text-[#F1F5F9]'
                      : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  All ({stocks.length})
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setFilters((prev) => ({ ...prev, watchlistOnly: true }))
                  }
                  aria-pressed={filters.watchlistOnly}
                  className={`inline-flex items-center gap-1 rounded-md px-3 text-xs font-semibold transition-colors font-mono-num ${
                    filters.watchlistOnly
                      ? 'bg-[#161D28] text-[#FBBF24]'
                      : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  <Star
                    className="h-3 w-3 fill-[#FBBF24] text-[#FBBF24]"
                    aria-hidden="true"
                  />
                  <span>Watchlist ({starredCount})</span>
                </button>
              </div>
            </div>

            {/* Sector chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setFilters((prev) => ({ ...prev, sector: 'ALL' }))
                }
                aria-pressed={filters.sector === 'ALL'}
                className={`h-8 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                  filters.sector === 'ALL'
                    ? 'border-[#10B981] bg-[#10B981] text-[#06130E]'
                    : 'border-[#1E293B] bg-[#0A0E14] text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                All Sectors
              </button>
              {STOCK_SECTORS.map((sec) => {
                const active = filters.sector === sec;
                return (
                  <button
                    key={sec}
                    type="button"
                    onClick={() =>
                      setFilters((prev) => ({ ...prev, sector: sec }))
                    }
                    aria-pressed={active}
                    className={`h-8 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399]'
                        : 'border-[#1E293B] bg-[#0A0E14] text-[#94A3B8] hover:text-[#F1F5F9]'
                    }`}
                  >
                    {sec}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 9 Quant Factor Dropdowns */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 border-t border-[#1E293B] pt-3">
            <div>
              <label
                htmlFor="scr-mc"
                className="block text-[11px] font-medium text-[#94A3B8] mb-1"
              >
                Market Cap
              </label>
              <select
                id="scr-mc"
                value={filters.marketCap}
                onChange={(e) =>
                  setFilters((p) => ({
                    ...p,
                    marketCap: e.target.value as MarketCapFilter,
                  }))
                }
                className="h-9 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-2 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
              >
                <option value="ALL">All Caps</option>
                <option value="mega">Mega ($1T+)</option>
                <option value="large">Large ($500B–$1T)</option>
                <option value="under500b">Under $500B</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="scr-vol"
                className="block text-[11px] font-medium text-[#94A3B8] mb-1"
              >
                Daily Volume
              </label>
              <select
                id="scr-vol"
                value={filters.dailyVolume}
                onChange={(e) =>
                  setFilters((p) => ({
                    ...p,
                    dailyVolume: e.target.value as VolumeFilter,
                  }))
                }
                className="h-9 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-2 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
              >
                <option value="ALL">All Volumes</option>
                <option value="under5m">&lt; 5M shares</option>
                <option value="5m_25m">5M – 25M shares</option>
                <option value="25m_plus">25M+ shares</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="scr-rvol"
                className="block text-[11px] font-medium text-[#94A3B8] mb-1"
              >
                Relative Volume (RVOL)
              </label>
              <select
                id="scr-rvol"
                value={filters.relativeVolume}
                onChange={(e) =>
                  setFilters((p) => ({
                    ...p,
                    relativeVolume: e.target.value as RvolFilter,
                  }))
                }
                className="h-9 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-2 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
              >
                <option value="ALL">Any RVOL</option>
                <option value="gt1_0">≥ 1.00× (Above Avg)</option>
                <option value="gt1_25">≥ 1.25× (Elevated)</option>
                <option value="gt1_5">≥ 1.50× (Unusual)</option>
                <option value="lt0_8">&lt; 0.80× (Quiet)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="scr-chg"
                className="block text-[11px] font-medium text-[#94A3B8] mb-1"
              >
                1D Price Change
              </label>
              <select
                id="scr-chg"
                value={filters.priceChange1d}
                onChange={(e) =>
                  setFilters((p) => ({
                    ...p,
                    priceChange1d: e.target.value as PriceChange1dFilter,
                  }))
                }
                className="h-9 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-2 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
              >
                <option value="ALL">All Moves</option>
                <option value="positive">Green (&gt; 0%)</option>
                <option value="negative">Red (&lt; 0%)</option>
                <option value="gt2">Strong Up (≥ +2%)</option>
                <option value="lt_neg2">Strong Down (≤ −2%)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="scr-rsi"
                className="block text-[11px] font-medium text-[#94A3B8] mb-1"
              >
                RSI (14)
              </label>
              <select
                id="scr-rsi"
                value={filters.rsi}
                onChange={(e) =>
                  setFilters((p) => ({
                    ...p,
                    rsi: e.target.value as RsiFilter,
                  }))
                }
                className="h-9 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-2 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
              >
                <option value="ALL">All RSI</option>
                <option value="oversold">Oversold (&lt; 30)</option>
                <option value="neutral">Neutral (30 – 70)</option>
                <option value="bullish_50_70">Bullish Zone (50 – 70)</option>
                <option value="overbought">Overbought (&gt; 70)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="scr-ma"
                className="block text-[11px] font-medium text-[#94A3B8] mb-1"
              >
                Moving Average
              </label>
              <select
                id="scr-ma"
                value={filters.movingAverage}
                onChange={(e) =>
                  setFilters((p) => ({
                    ...p,
                    movingAverage: e.target.value as MovingAvgFilter,
                  }))
                }
                className="h-9 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-2 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
              >
                <option value="ALL">Any Structure</option>
                <option value="above_sma20">Price &gt; SMA 20</option>
                <option value="above_sma50">Price &gt; SMA 50</option>
                <option value="above_sma200">Price &gt; SMA 200</option>
                <option value="below_sma50">Price &lt; SMA 50</option>
                <option value="golden_cross">SMA 50 &gt; SMA 200</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="scr-mom"
                className="block text-[11px] font-medium text-[#94A3B8] mb-1"
              >
                Momentum / Trend
              </label>
              <select
                id="scr-mom"
                value={filters.momentum}
                onChange={(e) =>
                  setFilters((p) => ({
                    ...p,
                    momentum: e.target.value as MomentumFilter,
                  }))
                }
                className="h-9 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-2 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
              >
                <option value="ALL">All Momentum</option>
                <option value="positive_7d">7D Return &gt; 0%</option>
                <option value="positive_30d">30D Return &gt; 0%</option>
                <option value="macd_pos">MACD Histogram &gt; 0</option>
                <option value="ema9_above_21">EMA 9 &gt; EMA 21</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="scr-volatility"
                className="block text-[11px] font-medium text-[#94A3B8] mb-1"
              >
                30D Volatility
              </label>
              <select
                id="scr-volatility"
                value={filters.volatility}
                onChange={(e) =>
                  setFilters((p) => ({
                    ...p,
                    volatility: e.target.value as VolatilityFilter,
                  }))
                }
                className="h-9 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-2 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
              >
                <option value="ALL">All Regimes</option>
                <option value="low_lt20">Low (&lt; 20% ann.)</option>
                <option value="moderate_20_35">Moderate (20% – 35%)</option>
                <option value="high_gt35">High (&gt; 35% ann.)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="scr-div"
                className="block text-[11px] font-medium text-[#94A3B8] mb-1"
              >
                Dividend Yield
              </label>
              <select
                id="scr-div"
                value={filters.dividendYield}
                onChange={(e) =>
                  setFilters((p) => ({
                    ...p,
                    dividendYield: e.target.value as DividendFilter,
                  }))
                }
                className="h-9 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-2 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
              >
                <option value="ALL">All Yields</option>
                <option value="none">No Dividend (0%)</option>
                <option value="low_mod">0.01% – 1.50%</option>
                <option value="high">Over 1.50%</option>
              </select>
            </div>

            <div className="flex items-end justify-between gap-2">
              <span className="font-mono-num text-xs text-[#94A3B8] pb-2">
                Matches: <strong className="text-[#F1F5F9]">{displayedStocks.length}</strong>/{stocks.length}
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="h-9 rounded-lg border border-[#10B981]/40 px-2.5 text-xs font-semibold text-[#34D399] hover:bg-[#10B981]/10 whitespace-nowrap"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Saved Screener Presets */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#1E293B] pt-3">
            <form onSubmit={handleSavePreset} className="flex items-center gap-2">
              <input
                type="text"
                value={presetNameInput}
                onChange={(e) => setPresetNameInput(e.target.value)}
                placeholder="Save active filter view (e.g. Momentum RVOL)"
                aria-label="New screener preset name"
                className="h-8 w-56 rounded-lg border border-[#1E293B] bg-[#0A0E14] px-2.5 text-xs text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#10B981] focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#1E293B] bg-[#161D28] px-2.5 text-xs font-semibold text-[#38BDF8] hover:border-[#38BDF8]/50 whitespace-nowrap"
              >
                <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Save Screen</span>
              </button>
            </form>

            {savedPresets.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-[#64748B]">Saved:</span>
                {savedPresets.map((preset) => (
                  <div
                    key={preset.id}
                    className="inline-flex items-center rounded-lg border border-[#1E293B] bg-[#0A0E14] text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => setFilters(preset.filters)}
                      className="px-2.5 py-1 font-medium text-[#F1F5F9] hover:text-[#34D399]"
                    >
                      {preset.name}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSavedPresets((prev) =>
                          prev.filter((p) => p.id !== preset.id)
                        )
                      }
                      aria-label={`Delete preset ${preset.name}`}
                      className="border-l border-[#1E293B] px-1.5 py-1 text-[#64748B] hover:text-[#FB7185]"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Screener Table */}
        {displayedStocks.length === 0 ? (
          <div className="rounded-xl border border-[#1E293B] bg-[#11161F] p-8 text-center">
            <Star className="mx-auto h-6 w-6 text-[#64748B]" aria-hidden="true" />
            <p className="mt-2.5 font-display text-sm font-semibold text-[#F1F5F9]">
              No tracked stocks match your current screener filters
            </p>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Widen your RSI, Moving Average, RVOL, Sector, or Fundamental range filters.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-4 inline-flex h-10 items-center justify-center rounded-lg bg-[#10B981] px-4 text-xs font-semibold text-[#06130E] hover:bg-[#34D399]"
            >
              Reset Screener Filters
            </button>
          </div>
        ) : (
          <div className="rounded-xl border border-[#1E293B] bg-[#11161F] overflow-x-auto">
            <table className="w-full min-w-[1040px] border-collapse">
              <thead>
                <tr className="bg-[#161D28] text-left text-xs font-semibold text-[#94A3B8]">
                  <th className="py-3 pl-3 pr-1 w-10 text-center">
                    <span className="sr-only">Watchlist</span>
                  </th>
                  <th className="py-3 px-3">{renderSortHeader('Symbol', 'symbol', 'left')}</th>
                  <th className="py-3 px-2.5">Sector</th>
                  <th className="py-3 px-2.5 text-right">{renderSortHeader('Cap', 'marketCap')}</th>
                  <th className="py-3 px-2.5 text-right">{renderSortHeader('Volume', 'volume')}</th>
                  <th className="py-3 px-2.5 text-right">{renderSortHeader('RVOL', 'rvol')}</th>
                  <th className="py-3 px-2.5 text-right">{renderSortHeader('RSI(14)', 'rsi14')}</th>
                  <th className="py-3 px-2.5 text-right">{renderSortHeader('30D Vol', 'volatility')}</th>
                  <th className="py-3 px-2.5 text-right">{renderSortHeader('Yield', 'dividendYield')}</th>
                  <th className="py-3 px-3 text-right">{renderSortHeader('7D · Price', 'price')}</th>
                  <th className="py-3 px-3 text-right">{renderSortHeader('1D Chg', 'change1d')}</th>
                  <th className="py-3 pl-2 pr-4 text-right">Analysis</th>
                </tr>
              </thead>
              <tbody>
                {displayedStocks.map((stock) => (
                  <StockRow
                    key={stock.symbol}
                    stock={stock}
                    isStarred={starredSet.has(stock.symbol)}
                    onToggleStar={onToggleStar}
                    onInspect={setInspectedStock}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* SPX 30D + Sentiment */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section
          aria-label="SPX 30-Day Historical Performance"
          className="lg:col-span-8 rounded-xl border border-[#1E293B] bg-[#11161F] p-5 sm:p-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#F1F5F9]">
                SPX 30-Day Historical Trend
              </h2>
              <p className="mt-0.5 text-xs text-[#94A3B8] font-mono-num">
                {first30d && last30d
                  ? `${first30d.date} to ${last30d.date} · ${history30d.length} trading sessions`
                  : 'Daily closing trend over the last 30 days'}
              </p>
            </div>

            {has30d && (
              <div
                className={`inline-flex items-center gap-1.5 font-mono-num text-sm font-semibold ${
                  is30dPositive ? 'text-[#34D399]' : 'text-[#FB7185]'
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
          className="lg:col-span-4 rounded-xl border border-[#1E293B] bg-[#11161F] p-5 sm:p-6 flex flex-col justify-between gap-4"
        >
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F1F5F9]">
              Tracked Breadth &amp; Sentiment
            </h2>
            <p className="mt-2 text-sm text-[#94A3B8] font-mono-num">
              {advancingCount} advancing · {decliningCount} declining
            </p>
            <p className="mt-0.5 text-xs text-[#64748B] font-mono-num">
              Equal-weighted avg {avgChangePercent >= 0 ? '+' : ''}
              {avgChangePercent.toFixed(2)}%
            </p>
            <div
              className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#F43F5E]/30"
              aria-hidden="true"
            >
              <div
                className="h-full bg-[#10B981] transition-all duration-200"
                style={{ width: `${advancingWidthPercent}%` }}
              />
            </div>
          </div>

          <div
            className={`inline-flex items-center gap-2 self-start rounded-lg px-4 py-2.5 font-display text-sm font-bold ${
              isBullish
                ? 'border border-[#10B981]/35 bg-[#10B981]/15 text-[#34D399]'
                : 'border border-[#F43F5E]/35 bg-[#F43F5E]/15 text-[#FB7185]'
            }`}
          >
            {isBullish ? (
              <TrendingUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <TrendingDown className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{sentimentLabel}</span>
          </div>
        </section>
      </div>

      {/* Market Heatmap */}
      <section
        aria-label="Market Heatmap"
        className="rounded-xl border border-[#1E293B] bg-[#11161F] p-5 sm:p-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F1F5F9]">
              Equities Heatmap
            </h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Click any tile to toggle watchlist status · intensity scales with daily move
            </p>
          </div>

          <div
            className="flex items-center gap-2 text-xs text-[#94A3B8] shrink-0"
            aria-label="Heatmap intensity scale from declining to advancing"
          >
            <span>Declining</span>
            <div className="flex items-center gap-1" aria-hidden="true">
              <span className="h-3 w-4 rounded-xs bg-[#881337]" />
              <span className="h-3 w-4 rounded-xs bg-[#F43F5E]/25" />
              <span className="h-3 w-4 rounded-xs bg-[#10B981]/20" />
              <span className="h-3 w-4 rounded-xs bg-[#065F46]" />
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
                className={`group flex flex-col justify-between rounded-lg border p-3 text-left transition-colors ${style.container}`}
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

      {/* Top Movers */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-[#F1F5F9]">
          Top Intraday Movers
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {topMovers.map((stock) => {
            const { change, changePercent } = getStockChange(stock);
            const isUp = change >= 0;
            const sign = isUp ? '+' : '';
            return (
              <button
                key={`mover-${stock.symbol}`}
                type="button"
                onClick={() => setInspectedStock(stock)}
                className="text-left rounded-xl border border-[#1E293B] bg-[#11161F] p-3.5 hover:border-[#10B981]/50 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-[#F1F5F9]">
                    {stock.symbol}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-mono-num text-xs font-semibold ${
                      isUp ? 'text-[#34D399]' : 'text-[#FB7185]'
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
                <p className="mt-0.5 truncate text-xs text-[#94A3B8]">
                  {stock.name}
                </p>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <p className="font-mono-num text-sm font-semibold text-[#F1F5F9]">
                    ${stock.price.toFixed(2)}
                  </p>
                  <StockSparkline
                    history={stock.history}
                    isPositive={isUp}
                    label={`${stock.symbol} intraday price trend`}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <StockComparisonChart stocks={stocks} starredSymbols={starredSymbols} />

      <CorrelationMatrix
        stocks={stocks}
        starredSymbols={starredSymbols}
        onToggleStar={onToggleStar}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <MarketNews stocks={stocks} spxChangePercent={spxChangePercent} />
        <MarketCalendar stocks={stocks} />
      </div>

      <DisclaimerBanner
        text={`Intraday: ${attribution?.intradaySource ?? source} · Historical: ${
          attribution?.historicalSource ?? 'Daily OHLCV'
        }. Market data is for informational research only, never investment advice.`}
      />

      <NotificationHistoryModal
        isOpen={isHistoryOpen}
        entries={notificationHistory}
        onClose={() => setIsHistoryOpen(false)}
        onClearHistory={onClearNotificationHistory}
      />

      <StockAnalysisModal
        stock={inspectedStock}
        isStarred={inspectedStock ? starredSet.has(inspectedStock.symbol) : false}
        onToggleStar={onToggleStar}
        onClose={() => setInspectedStock(null)}
      />
    </div>
  );
}
