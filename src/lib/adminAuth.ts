import crypto from 'crypto';

/**
 * Vaultzet Admin Authorization, Session Tokens, Rate Limiting & CORS Helper
 * Hardened: removes open empty-origin/referer bypasses and wildcard CORS.
 */

const SESSION_PREFIX = 'vz_sess';
const SESSION_TTL_SECONDS = 12 * 60 * 60; // 12 hours

const ALLOWED_PRODUCTION_ORIGINS = new Set([
  'https://adminp.vaultzet.shop',
  'https://vaultzet-shop-ukph.vercel.app',
  'https://www.vaultzet.shop',
  'https://vaultzet.shop',
]);

const ALLOWED_DEV_ORIGINS = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
]);

function sha256Buffer(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

export function timingSafeCompare(a: string, b: string): boolean {
  if (!a || !b) return false;
  return crypto.timingSafeEqual(sha256Buffer(a), sha256Buffer(b));
}

export function getConfiguredAdminSecrets(): string[] {
  const candidates = [
    process.env.ADMIN_KEY,
    process.env.ADMIN_SECRET,
    process.env.ADMIN_API_KEY,
    process.env.ADMIN_PASSWORD,
    process.env.VITE_ADMIN_PASSWORD,
    process.env.TELEGRAM_BOT_TOKEN,
  ];
  const unique = new Set<string>();
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim().length > 0) {
      unique.add(c.trim());
    }
  }
  return Array.from(unique);
}

function getSessionSigningKey(): string {
  const seed = [
    process.env.ADMIN_KEY,
    process.env.ADMIN_SECRET,
    process.env.ADMIN_API_KEY,
    process.env.ADMIN_PASSWORD,
    process.env.VITE_ADMIN_PASSWORD,
    process.env.TELEGRAM_BOT_TOKEN,
    process.env.CASHFREE_SECRET_KEY,
  ]
    .map((v) => (typeof v === 'string' ? v.trim() : ''))
    .filter(Boolean)
    .join('|');

  return crypto
    .createHash('sha256')
    .update(`vaultzet-admin-session:${seed || 'ephemeral-fallback'}`)
    .digest('hex');
}

export function createAdminSessionToken(): { token: string; expiresAt: string } {
  const expUnix = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = `${SESSION_PREFIX}.${expUnix}`;
  const sig = crypto
    .createHmac('sha256', getSessionSigningKey())
    .update(payload)
    .digest('hex');
  return {
    token: `${payload}.${sig}`,
    expiresAt: new Date(expUnix * 1000).toISOString(),
  };
}

export function verifyAdminSessionToken(token: string): boolean {
  if (!token || typeof token !== 'string') return false;
  const parts = token.trim().split('.');
  if (parts.length !== 3 || parts[0] !== SESSION_PREFIX) return false;

  const expUnix = Number(parts[1]);
  const providedSig = parts[2];
  if (!Number.isFinite(expUnix) || expUnix <= Math.floor(Date.now() / 1000)) {
    return false;
  }

  const payload = `${SESSION_PREFIX}.${expUnix}`;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSigningKey())
    .update(payload)
    .digest('hex');

  return timingSafeCompare(providedSig, expectedSig);
}

export function verifyAdminSecret(candidate: string): boolean {
  const trimmed = String(candidate || '').trim();
  if (!trimmed) return false;

  if (verifyAdminSessionToken(trimmed)) {
    return true;
  }

  const secrets = getConfiguredAdminSecrets();
  for (const secret of secrets) {
    if (timingSafeCompare(trimmed, secret)) {
      return true;
    }
  }
  return false;
}

export function isAuthorizedAdmin(request: Request): boolean {
  const adminKey = request.headers.get('x-admin-key');
  if (adminKey && verifyAdminSecret(adminKey)) {
    return true;
  }

  const authHeader = request.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.slice(7).trim();
    if (bearerToken && verifyAdminSecret(bearerToken)) {
      return true;
    }
  }

  return false;
}

export function getAdminAuthFailure(
  request: Request
): { status: number; error: string } | null {
  if (isAuthorizedAdmin(request)) {
    return null;
  }
  if (getConfiguredAdminSecrets().length === 0) {
    return {
      status: 503,
      error: 'Server ADMIN_KEY is not configured in Vercel environment variables.',
    };
  }
  return {
    status: 401,
    error: 'Unauthorized admin request. Please refresh or re-login to the admin portal.',
  };
}

export function getAdminCorsHeaders(
  request: Request,
  methods = 'GET, POST, PATCH, DELETE, OPTIONS'
): Record<string, string> {
  const origin = (request.headers.get('origin') || '').trim();
  const isDev = process.env.NODE_ENV !== 'production';
  const isAllowedOrigin =
    ALLOWED_PRODUCTION_ORIGINS.has(origin) || (isDev && ALLOWED_DEV_ORIGINS.has(origin));

  return {
    'Access-Control-Allow-Origin': isAllowedOrigin ? origin : 'https://adminp.vaultzet.shop',
    'Access-Control-Allow-Methods': methods,
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-admin-key, x-vaultzet-portal',
    Vary: 'Origin',
  };
}

// ==========================================
// In-Memory Sliding Rate Limiter (Auth & Notify)
// ==========================================
interface RateEntry {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateEntry>();

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return (request.headers.get('x-real-ip') || 'unknown').trim();
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();

  // Prune expired buckets when map grows large
  if (rateBuckets.size > 2000) {
    for (const [k, entry] of rateBuckets.entries()) {
      if (entry.resetAt <= now) {
        rateBuckets.delete(k);
      }
    }
  }

  const current = rateBuckets.get(key);
  if (!current || current.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (current.count >= maxRequests) {
    const retryAfterSec = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
    return { allowed: false, retryAfterSec };
  }

  current.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}
