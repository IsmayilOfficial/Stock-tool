import {
  MarketSessionCode,
  MarketSessionStatus,
} from '../../src/lib/marketTypes';

export interface RetryFetchOptions {
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  headers?: Record<string, string>;
}

/**
 * Validates and fetches an external JSON resource with timeout, retry on transient 429/5xx,
 * and clean error messages (never leaking credentials).
 */
export async function fetchJsonWithRetry<T>(
  url: string,
  options: RetryFetchOptions = {}
): Promise<T> {
  const timeoutMs = options.timeoutMs ?? 7000;
  const maxRetries = options.maxRetries ?? 2;
  const baseDelayMs = options.baseDelayMs ?? 300;

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; BrokerHub/2.0)',
          Accept: 'application/json',
          ...(options.headers ?? {}),
        },
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (response.ok) {
        return (await response.json()) as T;
      }

      const retryable = response.status === 429 || response.status >= 500;
      const err = new Error(`Upstream HTTP ${response.status}`);
      if (!retryable || attempt === maxRetries) {
        throw err;
      }
      lastError = err;
    } catch (error) {
      const err = error instanceof Error ? error : new Error('Upstream request failed');
      lastError = err;
      if (attempt === maxRetries) {
        throw err;
      }
    }

    const backoff = baseDelayMs * 2 ** attempt + Math.floor(Math.random() * 80);
    await new Promise((resolve) => setTimeout(resolve, backoff));
  }

  throw lastError ?? new Error('Upstream request failed');
}

/**
 * Simple provider rate-limit guard using a rolling 60-second window.
 */
export class ProviderRateLimiter {
  private timestamps: number[] = [];
  private readonly maxPerMinute: number;

  constructor(maxPerMinute: number) {
    this.maxPerMinute = Math.max(1, maxPerMinute);
  }

  public tryAcquire(): boolean {
    const cutoff = Date.now() - 60_000;
    this.timestamps = this.timestamps.filter((ts) => ts > cutoff);
    if (this.timestamps.length >= this.maxPerMinute) {
      return false;
    }
    this.timestamps.push(Date.now());
    return true;
  }

  public remaining(): number {
    const cutoff = Date.now() - 60_000;
    this.timestamps = this.timestamps.filter((ts) => ts > cutoff);
    return Math.max(0, this.maxPerMinute - this.timestamps.length);
  }
}

/**
 * Detects US Equities trading session in America/New_York timezone.
 * Pre-market: 04:00–09:30 ET, Regular: 09:30–16:00 ET, After-hours: 16:00–20:00 ET.
 */
export function detectNewYorkMarketSession(
  now: Date = new Date()
): MarketSessionStatus {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(now);
  const getPart = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '';

  const weekday = getPart('weekday');
  const hour = Number.parseInt(getPart('hour'), 10) || 0;
  const minute = Number.parseInt(getPart('minute'), 10) || 0;
  const totalMinutes = (hour === 24 ? 0 : hour) * 60 + minute;

  const isWeekend = weekday === 'Sat' || weekday === 'Sun';
  const nyTimeLabel = `${weekday} ${getPart('month')} ${getPart('day')}, ${String(
    hour === 24 ? 0 : hour
  ).padStart(2, '0')}:${String(minute).padStart(2, '0')} ET`;

  let session: MarketSessionCode = 'CLOSED';
  let label = 'Market Closed';
  let nextSessionNote = 'Regular NYSE/NASDAQ session opens 09:30 ET';

  if (!isWeekend) {
    if (totalMinutes >= 4 * 60 && totalMinutes < 9 * 60 + 30) {
      session = 'PRE';
      label = 'Pre-Market Session';
      nextSessionNote = 'Regular session opens at 09:30 ET';
    } else if (totalMinutes >= 9 * 60 + 30 && totalMinutes < 16 * 60) {
      session = 'REGULAR';
      label = 'Regular Market Open';
      nextSessionNote = 'Regular session closes at 16:00 ET';
    } else if (totalMinutes >= 16 * 60 && totalMinutes < 20 * 60) {
      session = 'POST';
      label = 'After-Hours Session';
      nextSessionNote = 'Extended session closes at 20:00 ET';
    }
  } else {
    nextSessionNote = 'Weekend closure — next regular open Monday 09:30 ET';
  }

  return {
    session,
    label,
    timezone: 'America/New_York',
    nyTimeLabel,
    isTradingDay: !isWeekend,
    nextSessionNote,
  };
}

export function isFinitePositive(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val > 0;
}
