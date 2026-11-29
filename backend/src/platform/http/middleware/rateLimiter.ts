import type { Request, Response, NextFunction } from "express";

export interface RateLimitRecord {
  count: number;
  resetTime: number;
}

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number | (() => number);
  message?: string;
  keyGenerator?: (req: Request) => string;
}

export function getChatRateLimitPerMinute(): number {
  const envVal = process.env["CHAT_RATE_LIMIT_PER_MINUTE"];
  if (envVal) {
    const parsed = parseInt(envVal, 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return 30;
}

export function getChatMaxConcurrentStreamsPerUser(): number {
  const envVal = process.env["CHAT_MAX_CONCURRENT_STREAMS_PER_USER"];
  if (envVal) {
    const parsed = parseInt(envVal, 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return 3;
}

export function getChatUserKey(req: Request): string {
  const allowDevHeaders =
    process.env["NODE_ENV"] !== "production" &&
    process.env["ALLOW_DEV_HEADER_AUTH"] === "true";

  return (
    req.principal?.uid ||
    (allowDevHeaders && (req.headers["x-user-id"] as string)) ||
    req.ip ||
    req.socket.remoteAddress ||
    "global"
  );
}

export function createRateLimiter(options: RateLimiterOptions) {
  const {
    windowMs,
    maxRequests,
    message = "Too many requests. Please wait and try again.",
    keyGenerator = (req: Request) =>
      req.principal?.uid ||
      req.ip ||
      req.socket.remoteAddress ||
      "unknown",
  } = options;

  const hits = new Map<string, RateLimitRecord>();

  const cleanupInterval = setInterval(
    () => {
      const now = Date.now();
      for (const [key, record] of hits.entries()) {
        if (record.resetTime <= now) {
          hits.delete(key);
        }
      }
    },
    Math.min(windowMs, 60_000)
  );

  if (cleanupInterval.unref) {
    cleanupInterval.unref();
  }

  const middleware = function rateLimiterMiddleware(req: Request, res: Response, next: NextFunction): void {
    const key = keyGenerator(req);
    const now = Date.now();
    let record = hits.get(key);

    if (!record || record.resetTime <= now) {
      if (!record && hits.size >= 50_000) {
        // Prune oldest entry to prevent memory exhaustion under distributed spoofing attacks
        const oldestKey = hits.keys().next().value;
        if (oldestKey) hits.delete(oldestKey);
      }
      record = { count: 1, resetTime: now + windowMs };
      hits.set(key, record);
    } else {
      record.count += 1;
    }

    const resolvedMaxRequests =
      typeof maxRequests === "function" ? maxRequests() : maxRequests;
    const remaining = Math.max(0, resolvedMaxRequests - record.count);
    const resetSeconds = Math.max(1, Math.ceil((record.resetTime - now) / 1000));

    res.setHeader("RateLimit-Limit", String(resolvedMaxRequests));
    res.setHeader("RateLimit-Remaining", String(remaining));
    res.setHeader("RateLimit-Reset", String(resetSeconds));

    if (record.count > resolvedMaxRequests) {
      res.setHeader("Retry-After", String(resetSeconds));
      res.status(429).json({
        error: message,
        requestId: req.id,
        retryAfter: resetSeconds,
      });
      return;
    }

    next();
  };

  middleware.reset = (): void => hits.clear();
  middleware.getRecord = (key: string): RateLimitRecord | undefined => hits.get(key);

  return middleware;
}

export function createChatRateLimiter(options?: {
  maxRequests?: number | (() => number);
  windowMs?: number;
}) {
  return createRateLimiter({
    windowMs: options?.windowMs ?? 60_000,
    maxRequests: options?.maxRequests ?? getChatRateLimitPerMinute,
    message: "Too many chat requests. Please wait and try again.",
    keyGenerator: getChatUserKey,
  });
}

export interface ConcurrentStreamLimiterOptions {
  maxStreams?: number | (() => number);
  keyGenerator?: (req: Request) => string;
  message?: string;
}

export function createConcurrentStreamLimiter(options?: ConcurrentStreamLimiterOptions) {
  const getMaxStreams: () => number =
    typeof options?.maxStreams === "function"
      ? options.maxStreams
      : () =>
          typeof options?.maxStreams === "number"
            ? options.maxStreams
            : getChatMaxConcurrentStreamsPerUser();

  const keyGenerator = options?.keyGenerator ?? getChatUserKey;
  const message =
    options?.message ??
    "Too many concurrent streaming requests. Please wait for an existing stream to complete.";

  const activeStreams = new Map<string, number>();

  const middleware = function concurrentStreamLimiter(
    req: Request,
    res: Response,
    next: NextFunction
  ): void {
    const key = keyGenerator(req);
    const max = getMaxStreams();
    const current = activeStreams.get(key) || 0;

    if (current >= max) {
      res.setHeader("Retry-After", "1");
      res.status(429).json({
        error: message,
        code: "MAX_CONCURRENT_STREAMS",
        maxConcurrent: max,
      });
      return;
    }

    activeStreams.set(key, current + 1);

    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      const count = activeStreams.get(key) || 1;
      if (count <= 1) {
        activeStreams.delete(key);
      } else {
        activeStreams.set(key, count - 1);
      }
    };

    res.on("finish", release);
    res.on("close", release);
    res.on("error", release);

    next();
  };

  middleware.getActiveCount = (key: string): number => activeStreams.get(key) || 0;
  middleware.reset = (): void => activeStreams.clear();

  return middleware;
}
