import { MarketStock, StockSector } from './marketTypes';

export type MarketCapFilter = 'ALL' | 'mega' | 'large' | 'under500b';
export type VolumeFilter = 'ALL' | 'under5m' | '5m_25m' | '25m_plus';
export type RvolFilter = 'ALL' | 'gt1_0' | 'gt1_25' | 'gt1_5' | 'lt0_8';
export type PriceChange1dFilter = 'ALL' | 'positive' | 'negative' | 'gt2' | 'lt_neg2';
export type RsiFilter = 'ALL' | 'oversold' | 'neutral' | 'bullish_50_70' | 'overbought';
export type MovingAvgFilter =
  | 'ALL'
  | 'above_sma20'
  | 'above_sma50'
  | 'above_sma200'
  | 'below_sma50'
  | 'golden_cross';
export type DividendFilter = 'ALL' | 'none' | 'low_mod' | 'high';
export type VolatilityFilter = 'ALL' | 'low_lt20' | 'moderate_20_35' | 'high_gt35';
export type MomentumFilter = 'ALL' | 'positive_7d' | 'positive_30d' | 'macd_pos' | 'ema9_above_21';

export interface ScreenerFilters {
  watchlistOnly: boolean;
  sector: 'ALL' | StockSector;
  marketCap: MarketCapFilter;
  dailyVolume: VolumeFilter;
  relativeVolume: RvolFilter;
  priceChange1d: PriceChange1dFilter;
  rsi: RsiFilter;
  movingAverage: MovingAvgFilter;
  dividendYield: DividendFilter;
  volatility: VolatilityFilter;
  momentum: MomentumFilter;
  searchQuery: string;
}

export const DEFAULT_SCREENER_FILTERS: ScreenerFilters = {
  watchlistOnly: false,
  sector: 'ALL',
  marketCap: 'ALL',
  dailyVolume: 'ALL',
  relativeVolume: 'ALL',
  priceChange1d: 'ALL',
  rsi: 'ALL',
  movingAverage: 'ALL',
  dividendYield: 'ALL',
  volatility: 'ALL',
  momentum: 'ALL',
  searchQuery: '',
};

export interface SavedScreenerPreset {
  id: string;
  name: string;
  filters: ScreenerFilters;
  createdAt: string;
}

export type ScreenerSortKey =
  | 'symbol'
  | 'price'
  | 'change1d'
  | 'change7d'
  | 'marketCap'
  | 'volume'
  | 'rvol'
  | 'rsi14'
  | 'volatility'
  | 'dividendYield';

export type SortDirection = 'asc' | 'desc';

export function getStockDailyChangePercent(stock: MarketStock): number {
  if (stock.previousClose <= 0) return 0;
  return ((stock.price - stock.previousClose) / stock.previousClose) * 100;
}

export function filterScreenerStocks(
  stocks: MarketStock[],
  filters: ScreenerFilters,
  starredSet: Set<string>,
  resolveSector: (stock: MarketStock) => StockSector
): MarketStock[] {
  const query = filters.searchQuery.trim().toLowerCase();

  return stocks.filter((stock) => {
    if (filters.watchlistOnly && !starredSet.has(stock.symbol)) return false;

    if (filters.sector !== 'ALL' && resolveSector(stock) !== filters.sector) {
      return false;
    }

    if (query) {
      const match =
        stock.symbol.toLowerCase().includes(query) ||
        stock.name.toLowerCase().includes(query);
      if (!match) return false;
    }

    // Market Cap
    if (filters.marketCap !== 'ALL') {
      const mc = stock.marketCapUsd;
      if (typeof mc !== 'number' || !Number.isFinite(mc)) return false;
      if (filters.marketCap === 'mega' && mc < 1_000_000_000_000) return false;
      if (
        filters.marketCap === 'large' &&
        (mc < 500_000_000_000 || mc >= 1_000_000_000_000)
      ) {
        return false;
      }
      if (filters.marketCap === 'under500b' && mc >= 500_000_000_000) {
        return false;
      }
    }

    // Daily Volume
    if (filters.dailyVolume !== 'ALL') {
      const vol = stock.dailyVolume;
      if (typeof vol !== 'number' || !Number.isFinite(vol)) return false;
      if (filters.dailyVolume === 'under5m' && vol >= 5_000_000) return false;
      if (
        filters.dailyVolume === '5m_25m' &&
        (vol < 5_000_000 || vol > 25_000_000)
      ) {
        return false;
      }
      if (filters.dailyVolume === '25m_plus' && vol <= 25_000_000) return false;
    }

    const a = stock.analytics;

    // Relative Volume
    if (filters.relativeVolume !== 'ALL') {
      const rvol = a?.relativeVolume;
      if (typeof rvol !== 'number' || !Number.isFinite(rvol)) return false;
      if (filters.relativeVolume === 'gt1_0' && rvol < 1.0) return false;
      if (filters.relativeVolume === 'gt1_25' && rvol < 1.25) return false;
      if (filters.relativeVolume === 'gt1_5' && rvol < 1.5) return false;
      if (filters.relativeVolume === 'lt0_8' && rvol >= 0.8) return false;
    }

    // 1D Change
    if (filters.priceChange1d !== 'ALL') {
      const chg = getStockDailyChangePercent(stock);
      if (filters.priceChange1d === 'positive' && chg <= 0) return false;
      if (filters.priceChange1d === 'negative' && chg >= 0) return false;
      if (filters.priceChange1d === 'gt2' && chg < 2) return false;
      if (filters.priceChange1d === 'lt_neg2' && chg > -2) return false;
    }

    // RSI 14
    if (filters.rsi !== 'ALL') {
      const rsi = a?.rsi14;
      if (typeof rsi !== 'number' || !Number.isFinite(rsi)) return false;
      if (filters.rsi === 'oversold' && rsi >= 30) return false;
      if (filters.rsi === 'neutral' && (rsi < 30 || rsi > 70)) return false;
      if (filters.rsi === 'bullish_50_70' && (rsi < 50 || rsi > 70)) {
        return false;
      }
      if (filters.rsi === 'overbought' && rsi <= 70) return false;
    }

    // Moving Average Conditions
    if (filters.movingAverage !== 'ALL') {
      if (!a) return false;
      if (filters.movingAverage === 'above_sma20') {
        if (a.sma20 === null || stock.price <= a.sma20) return false;
      } else if (filters.movingAverage === 'above_sma50') {
        if (a.sma50 === null || stock.price <= a.sma50) return false;
      } else if (filters.movingAverage === 'above_sma200') {
        if (a.sma200 === null || stock.price <= a.sma200) return false;
      } else if (filters.movingAverage === 'below_sma50') {
        if (a.sma50 === null || stock.price >= a.sma50) return false;
      } else if (filters.movingAverage === 'golden_cross') {
        if (a.sma50 === null || a.sma200 === null || a.sma50 <= a.sma200) {
          return false;
        }
      }
    }

    // Dividend Yield
    if (filters.dividendYield !== 'ALL') {
      const div = stock.dividendYieldPercent;
      if (typeof div !== 'number' || !Number.isFinite(div)) return false;
      if (filters.dividendYield === 'none' && div !== 0) return false;
      if (filters.dividendYield === 'low_mod' && (div <= 0 || div > 1.5)) {
        return false;
      }
      if (filters.dividendYield === 'high' && div <= 1.5) return false;
    }

    // Volatility
    if (filters.volatility !== 'ALL') {
      const vol = a?.annualizedVolatilityPercent;
      if (typeof vol !== 'number' || !Number.isFinite(vol)) return false;
      if (filters.volatility === 'low_lt20' && vol >= 20) return false;
      if (filters.volatility === 'moderate_20_35' && (vol < 20 || vol > 35)) {
        return false;
      }
      if (filters.volatility === 'high_gt35' && vol <= 35) return false;
    }

    // Momentum
    if (filters.momentum !== 'ALL') {
      const chg7d = stock.change7dPercent ?? a?.change7dPercent;
      if (filters.momentum === 'positive_7d') {
        if (typeof chg7d !== 'number' || chg7d <= 0) return false;
      } else if (filters.momentum === 'positive_30d') {
        if (!a || a.change30dPercent === null || a.change30dPercent <= 0) {
          return false;
        }
      } else if (filters.momentum === 'macd_pos') {
        if (!a?.macd || a.macd.histogram <= 0) return false;
      } else if (filters.momentum === 'ema9_above_21') {
        if (!a || a.ema9 === null || a.ema21 === null || a.ema9 <= a.ema21) {
          return false;
        }
      }
    }

    return true;
  });
}

function compareNullableNumbers(
  a: number | null | undefined,
  b: number | null | undefined,
  direction: SortDirection
): number {
  const validA = typeof a === 'number' && Number.isFinite(a);
  const validB = typeof b === 'number' && Number.isFinite(b);
  if (!validA && !validB) return 0;
  if (!validA) return 1;
  if (!validB) return -1;
  const diff = (a as number) - (b as number);
  return direction === 'asc' ? diff : -diff;
}

export function sortScreenerStocks(
  stocks: MarketStock[],
  sortKey: ScreenerSortKey,
  sortDir: SortDirection
): MarketStock[] {
  return [...stocks].sort((a, b) => {
    switch (sortKey) {
      case 'symbol':
        return sortDir === 'asc'
          ? a.symbol.localeCompare(b.symbol)
          : b.symbol.localeCompare(a.symbol);
      case 'price':
        return compareNullableNumbers(a.price, b.price, sortDir);
      case 'change1d':
        return compareNullableNumbers(
          getStockDailyChangePercent(a),
          getStockDailyChangePercent(b),
          sortDir
        );
      case 'change7d':
        return compareNullableNumbers(
          a.change7dPercent ?? a.analytics?.change7dPercent,
          b.change7dPercent ?? b.analytics?.change7dPercent,
          sortDir
        );
      case 'marketCap':
        return compareNullableNumbers(a.marketCapUsd, b.marketCapUsd, sortDir);
      case 'volume':
        return compareNullableNumbers(a.dailyVolume, b.dailyVolume, sortDir);
      case 'rvol':
        return compareNullableNumbers(
          a.analytics?.relativeVolume,
          b.analytics?.relativeVolume,
          sortDir
        );
      case 'rsi14':
        return compareNullableNumbers(
          a.analytics?.rsi14,
          b.analytics?.rsi14,
          sortDir
        );
      case 'volatility':
        return compareNullableNumbers(
          a.analytics?.annualizedVolatilityPercent,
          b.analytics?.annualizedVolatilityPercent,
          sortDir
        );
      case 'dividendYield':
        return compareNullableNumbers(
          a.dividendYieldPercent,
          b.dividendYieldPercent,
          sortDir
        );
    }
  });
}

function escapeCsv(val: string): string {
  return `"${val.replace(/\r?\n/g, ' ').replace(/"/g, '""')}"`;
}

export function buildScreenerCsv(
  stocks: MarketStock[],
  resolveSector: (stock: MarketStock) => StockSector
): string {
  const headers = [
    'Symbol',
    'Company',
    'Sector',
    'Price USD',
    '1D Change (%)',
    '7D Change (%)',
    '30D Change (%)',
    'Market Cap USD',
    'Daily Volume',
    'Relative Volume (20D)',
    'RSI (14)',
    'SMA 20',
    'SMA 50',
    'SMA 200',
    'MACD Histogram',
    'Annualized Volatility (%)',
    'Dividend Yield (%)',
  ];

  const rows = stocks.map((s) => {
    const a = s.analytics;
    const chg1d = getStockDailyChangePercent(s);
    const chg7d = s.change7dPercent ?? a?.change7dPercent ?? null;
    return [
      s.symbol,
      s.name,
      resolveSector(s),
      s.price.toFixed(2),
      chg1d.toFixed(2),
      chg7d !== null ? chg7d.toFixed(2) : '',
      a?.change30dPercent !== null && a?.change30dPercent !== undefined
        ? a.change30dPercent.toFixed(2)
        : '',
      s.marketCapUsd !== null && s.marketCapUsd !== undefined
        ? String(s.marketCapUsd)
        : '',
      s.dailyVolume !== null && s.dailyVolume !== undefined
        ? String(s.dailyVolume)
        : '',
      a?.relativeVolume !== null && a?.relativeVolume !== undefined
        ? a.relativeVolume.toFixed(2)
        : '',
      a?.rsi14 !== null && a?.rsi14 !== undefined ? a.rsi14.toFixed(2) : '',
      a?.sma20 !== null && a?.sma20 !== undefined ? a.sma20.toFixed(2) : '',
      a?.sma50 !== null && a?.sma50 !== undefined ? a.sma50.toFixed(2) : '',
      a?.sma200 !== null && a?.sma200 !== undefined ? a.sma200.toFixed(2) : '',
      a?.macd ? a.macd.histogram.toFixed(3) : '',
      a?.annualizedVolatilityPercent !== null &&
      a?.annualizedVolatilityPercent !== undefined
        ? a.annualizedVolatilityPercent.toFixed(2)
        : '',
      s.dividendYieldPercent !== null && s.dividendYieldPercent !== undefined
        ? s.dividendYieldPercent.toFixed(2)
        : '',
    ]
      .map(escapeCsv)
      .join(',');
  });

  return `\uFEFF${[headers.map(escapeCsv).join(','), ...rows].join('\r\n')}`;
}
