import type { NextFunction, Request, Response } from 'express';

export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function sanitizeSymbolParam(raw: string): string {
  const trimmed = raw.trim().toUpperCase();
  if (!/^[A-Z0-9.-]{1,12}$/.test(trimmed)) {
    throw new ApiError(
      400,
      'INVALID_SYMBOL',
      'Symbol must be 1-12 alphanumeric, dot, or hyphen characters.'
    );
  }
  return trimmed;
}

export function securityHeadersMiddleware(
  _req: Request,
  res: Response,
  next: NextFunction
): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
}

export function corsMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const origin = req.headers.origin;
  const rawAllowed = process.env.ALLOWED_ORIGINS?.trim();

  if (origin) {
    if (!rawAllowed) {
      // Allow same-host localhost/preview origins when explicit allowlist is omitted
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    } else {
      const allowedList = rawAllowed
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
      if (allowedList.includes(origin) || allowedList.includes('*')) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
      }
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  next();
}

export function createApiRateLimiter(maxRequestsPerMinute = 120) {
  const hits = new Map<string, number[]>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const cutoff = now - 60_000;
    const recent = (hits.get(key) ?? []).filter((ts) => ts > cutoff);

    if (recent.length >= maxRequestsPerMinute) {
      res.setHeader('Retry-After', '60');
      res.status(429).json({
        error: 'Rate limit exceeded. Please wait before retrying.',
        code: 'RATE_LIMITED',
      });
      return;
    }

    recent.push(now);
    hits.set(key, recent);

    if (hits.size > 1000) {
      for (const [storedIp, timestamps] of hits.entries()) {
        if (timestamps.every((ts) => ts <= cutoff)) {
          hits.delete(storedIp);
        }
      }
    }

    next();
  };
}

export function centralizedErrorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ApiError) {
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
    });
    return;
  }

  const message =
    err instanceof Error ? err.message : 'Unexpected server error occurred.';

  res.status(503).json({
    error: 'Upstream financial service temporarily unavailable.',
    code: 'SERVICE_UNAVAILABLE',
    detail: process.env.NODE_ENV === 'production' ? undefined : message,
  });
}
