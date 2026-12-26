import crypto from 'crypto';
import { doc, getDoc, setDoc, type Firestore } from 'firebase/firestore';
import { db } from '@/lib/firebase';

/**
 * Vaultzet Admin Authorization, 2-Step OTP Challenge, Session Tokens, Rate Limiting & CORS Helper
 * Hardened: Admin sessions are issued ONLY after master password + 6-digit OTP verification.
 */

const SESSION_PREFIX = 'vz_sess';
const SESSION_TTL_SECONDS = 12 * 60 * 60; // 12 hours
const PWD_PROOF_PREFIX = 'vz_pwd';
const PWD_PROOF_TTL_SECONDS = 10 * 60; // 10 minutes
const OTP_CHALLENGE_PREFIX = 'vz_otp';
export const OTP_TTL_SECONDS = 10 * 60; // 10 minutes
export const OTP_RESEND_COOLDOWN_SECONDS = 45;
const OTP_MAX_ATTEMPTS = 5;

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

function getSigningSeed(): string {
  return [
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
}

function getEphemeralAdminSeed(): string {
  const g = globalThis as typeof globalThis & { __vzAdminEphemeralSeed?: string };
  if (!g.__vzAdminEphemeralSeed) {
    g.__vzAdminEphemeralSeed = crypto.randomBytes(32).toString('hex');
  }
  return g.__vzAdminEphemeralSeed;
}

export function getScopedSigningKey(purpose: string): string {
  const seed = getSigningSeed();
  return crypto
    .createHash('sha256')
    .update(`${purpose}:${seed || getEphemeralAdminSeed()}`)
    .digest('hex');
}

function hmacHex(key: string, data: string): string {
  return crypto.createHmac('sha256', key).update(data).digest('hex');
}

/**
 * Verifies the raw master Admin Password / Key.
 * Used strictly in Step 1 (/api/admin/session verify_password) — never directly authorizes admin APIs.
 */
export function verifyAdminPasswordCandidate(candidate: string): boolean {
  const trimmed = String(candidate || '').trim();
  if (!trimmed) return false;

  const secrets = getConfiguredAdminSecrets();
  for (const secret of secrets) {
    if (timingSafeCompare(trimmed, secret)) {
      return true;
    }
  }
  return false;
}

export function createPasswordProofToken(): { proofToken: string; expiresAt: string } {
  const expUnix = Math.floor(Date.now() / 1000) + PWD_PROOF_TTL_SECONDS;
  const nonce = crypto.randomBytes(10).toString('hex');
  const payload = `${PWD_PROOF_PREFIX}.${expUnix}.${nonce}`;
  const sig = hmacHex(getScopedSigningKey('vaultzet-admin-pwd-proof-v1'), payload);
  return {
    proofToken: `${payload}.${sig}`,
    expiresAt: new Date(expUnix * 1000).toISOString(),
  };
}

export function verifyPasswordProofToken(token: string): boolean {
  if (!token || typeof token !== 'string') return false;
  const parts = token.trim().split('.');
  if (parts.length !== 4 || parts[0] !== PWD_PROOF_PREFIX) return false;

  const expUnix = Number(parts[1]);
  const nonce = parts[2];
  const providedSig = parts[3];
  if (!nonce || !Number.isFinite(expUnix) || expUnix <= Math.floor(Date.now() / 1000)) {
    return false;
  }

  const payload = `${PWD_PROOF_PREFIX}.${expUnix}.${nonce}`;
  const expectedSig = hmacHex(getScopedSigningKey('vaultzet-admin-pwd-proof-v1'), payload);
  return timingSafeCompare(providedSig, expectedSig);
}

interface OtpAttemptEntry {
  attempts: number;
  consumed: boolean;
  expUnix: number;
}

const otpAttemptState = new Map<string, OtpAttemptEntry>();
let lastOtpSentAtMs = 0;

function pruneOtpAttemptState(nowSec: number) {
  if (otpAttemptState.size <= 300) return;
  for (const [id, entry] of otpAttemptState.entries()) {
    if (entry.expUnix <= nowSec || entry.consumed) {
      otpAttemptState.delete(id);
    }
  }
}

export function getAdminOtpCooldownRemainingSec(): number {
  if (!lastOtpSentAtMs) return 0;
  const elapsedMs = Date.now() - lastOtpSentAtMs;
  const remainingMs = OTP_RESEND_COOLDOWN_SECONDS * 1000 - elapsedMs;
  return remainingMs > 0 ? Math.ceil(remainingMs / 1000) : 0;
}

export function markAdminOtpSentNow(): void {
  lastOtpSentAtMs = Date.now();
}

export function createAdminOtpChallenge(): {
  otp: string;
  challengeToken: string;
  expiresAt: string;
} {
  const nowSec = Math.floor(Date.now() / 1000);
  pruneOtpAttemptState(nowSec);

  const challengeId = crypto.randomBytes(12).toString('hex');
  const expUnix = nowSec + OTP_TTL_SECONDS;
  const otp = String(crypto.randomInt(100000, 1000000));
  const otpKey = getScopedSigningKey('vaultzet-admin-otp-v1');
  const otpMac = hmacHex(otpKey, `${challengeId}:${expUnix}:${otp}`).slice(0, 32);
  const payload = `${OTP_CHALLENGE_PREFIX}.${challengeId}.${expUnix}.${otpMac}`;
  const outerSig = hmacHex(otpKey, payload);

  otpAttemptState.set(challengeId, {
    attempts: 0,
    consumed: false,
    expUnix,
  });

  return {
    otp,
    challengeToken: `${payload}.${outerSig}`,
    expiresAt: new Date(expUnix * 1000).toISOString(),
  };
}

export async function verifyAdminOtpChallenge(
  challengeToken: string,
  otpInput: string
): Promise<{ ok: boolean; error?: string }> {
  const cleanToken = String(challengeToken || '').trim();
  const parts = cleanToken.split('.');
  if (parts.length !== 5 || parts[0] !== OTP_CHALLENGE_PREFIX) {
    return { ok: false, error: 'Invalid or missing OTP session. Please click Send OTP again.' };
  }

  const [, challengeId, expRaw, providedOtpMac, providedOuterSig] = parts;
  const expUnix = Number(expRaw);
  const nowSec = Math.floor(Date.now() / 1000);

  if (!challengeId || !providedOtpMac || !providedOuterSig || !Number.isFinite(expUnix)) {
    return { ok: false, error: 'Malformed OTP session. Please click Send OTP again.' };
  }

  const otpKey = getScopedSigningKey('vaultzet-admin-otp-v1');
  const payload = `${OTP_CHALLENGE_PREFIX}.${challengeId}.${expUnix}.${providedOtpMac}`;
  const expectedOuterSig = hmacHex(otpKey, payload);
  if (!timingSafeCompare(providedOuterSig, expectedOuterSig)) {
    return { ok: false, error: 'Invalid OTP challenge signature. Please click Send OTP again.' };
  }

  if (expUnix <= nowSec) {
    return { ok: false, error: 'OTP expired (10 min limit). Click Send OTP to receive a fresh code.' };
  }

  let state = otpAttemptState.get(challengeId);
  if (!state) {
    state = { attempts: 0, consumed: false, expUnix };
    otpAttemptState.set(challengeId, state);
  }

  if (state.consumed) {
    return { ok: false, error: 'This OTP was already used or locked. Please click Send OTP again.' };
  }
  if (state.attempts >= OTP_MAX_ATTEMPTS) {
    state.consumed = true;
    return { ok: false, error: 'Too many incorrect OTP tries. Please click Send OTP for a new code.' };
  }

  const cleanOtp = String(otpInput || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleanOtp)) {
    state.attempts += 1;
    const remaining = Math.max(0, OTP_MAX_ATTEMPTS - state.attempts);
    if (remaining === 0) state.consumed = true;
    return {
      ok: false,
      error: `Enter the exact 6-digit numeric OTP (${remaining} attempts left).`,
    };
  }

  const expectedOtpMac = hmacHex(otpKey, `${challengeId}:${expUnix}:${cleanOtp}`).slice(0, 32);
  if (!timingSafeCompare(providedOtpMac, expectedOtpMac)) {
    state.attempts += 1;
    const remaining = Math.max(0, OTP_MAX_ATTEMPTS - state.attempts);
    if (remaining === 0) {
      state.consumed = true;
      return { ok: false, error: 'Too many wrong OTP attempts. Please click Send OTP for a new code.' };
    }
    return {
      ok: false,
      error: `Incorrect 6-digit OTP (${remaining} attempts remaining).`,
    };
  }

  // Acquire synchronous lock before async Firestore replay check
  state.consumed = true;

  if (db) {
    try {
      const firestoreDb = db as Firestore;
      const markerRef = doc(firestoreDb, 'admin_audit_logs', `otp_used_${challengeId}`);
      const existing = await getDoc(markerRef);
      if (existing.exists()) {
        return { ok: false, error: 'This OTP was already used. Please click Send OTP for a new code.' };
      }
      await setDoc(markerRef, {
        adminEmail: 'security@vaultzet.shop',
        action: 'ADMIN_OTP_CONSUMED',
        module: 'AdminOtp',
        details: `challenge=${challengeId}`,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      if (String(err?.code || '').toLowerCase().includes('permission-denied')) {
        return { ok: false, error: 'This OTP was already used. Please click Send OTP for a new code.' };
      }
      // Best-effort durable lock if Firestore temporarily unavailable; in-memory lock still holds
    }
  }

  return { ok: true };
}

export function createAdminSessionToken(): { token: string; expiresAt: string } {
  const expUnix = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = `${SESSION_PREFIX}.${expUnix}`;
  const sig = hmacHex(getScopedSigningKey('vaultzet-admin-session-v2-otp'), payload);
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
  const expectedSig = hmacHex(getScopedSigningKey('vaultzet-admin-session-v2-otp'), payload);

  return timingSafeCompare(providedSig, expectedSig);
}

/**
 * Only signed 2FA-verified HMAC session tokens are valid for authenticated admin APIs.
 */
export function verifyAdminSecret(candidate: string): boolean {
  const trimmed = String(candidate || '').trim();
  if (!trimmed) return false;
  return verifyAdminSessionToken(trimmed);
}

export function isAuthorizedAdmin(request: Request): boolean {
  const adminKey = request.headers.get('x-admin-key');
  if (adminKey && verifyAdminSessionToken(adminKey)) {
    return true;
  }

  const authHeader = request.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.slice(7).trim();
    if (bearerToken && verifyAdminSessionToken(bearerToken)) {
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
      error: 'Server ADMIN_PASSWORD is not configured in environment variables.',
    };
  }
  return {
    status: 401,
    error: 'Unauthorized admin session. Please log in with password and 6-digit OTP.',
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
