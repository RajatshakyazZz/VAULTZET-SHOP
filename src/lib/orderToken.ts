import crypto from 'crypto';

function getOrderSecret(): string {
  const configured = (process.env.ORDER_TOKEN_SECRET || process.env.CASHFREE_SECRET_KEY || '').trim();
  if (configured) return configured;
  const g = globalThis as typeof globalThis & { __vzOrderEphemeralSecret?: string };
  if (!g.__vzOrderEphemeralSecret) {
    g.__vzOrderEphemeralSecret = crypto.randomBytes(32).toString('hex');
  }
  return g.__vzOrderEphemeralSecret;
}

/**
 * Generates an unguessable, tamper-proof cryptographic token for an order.
 */
export function generateOrderToken(orderNumber: string): string {
  const hmac = crypto.createHmac('sha256', getOrderSecret());
  hmac.update(`order_token_${orderNumber}`);
  return hmac.digest('hex').slice(0, 32);
}

/**
 * Verifies if the provided token matches the expected order token.
 */
export function verifyOrderToken(expectedOrderNumber: string, candidateToken: string | null | undefined): boolean {
  if (!candidateToken || !expectedOrderNumber) return false;
  const expectedToken = generateOrderToken(expectedOrderNumber);
  try {
    return crypto.timingSafeEqual(
      Buffer.from(candidateToken.trim()),
      Buffer.from(expectedToken)
    );
  } catch {
    return false;
  }
}

const OTP_TTL_MS = 10 * 60 * 1000;

/**
 * Generates an HMAC-signed, time-limited stateless challenge for email OTP verification.
 */
export function createOrderOtpChallenge(email: string, code: string): string {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const cleanCode = String(code || '').trim();
  const expiresAt = Date.now() + OTP_TTL_MS;
  const payload = `${normalizedEmail}|${expiresAt}`;
  const sig = crypto
    .createHmac('sha256', getOrderSecret())
    .update(`otp:${payload}:${cleanCode}`)
    .digest('hex');
  return `${Buffer.from(payload).toString('base64url')}.${sig}`;
}

/**
 * Verifies an email + 6-digit OTP against a previously issued HMAC challenge token.
 */
export function verifyOrderOtpChallenge(
  email: string,
  candidateCode: string,
  challengeToken: string | null | undefined
): { valid: boolean; reason?: string } {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const cleanCode = String(candidateCode || '').trim();
  if (!normalizedEmail || !/^\d{6}$/.test(cleanCode) || !challengeToken) {
    return { valid: false, reason: 'Invalid verification code or expired session.' };
  }

  const dotIdx = challengeToken.indexOf('.');
  if (dotIdx <= 0) {
    return { valid: false, reason: 'Invalid verification session.' };
  }

  const encodedPayload = challengeToken.slice(0, dotIdx);
  const providedSig = challengeToken.slice(dotIdx + 1).trim();

  let decoded = '';
  try {
    decoded = Buffer.from(encodedPayload, 'base64url').toString('utf8');
  } catch {
    return { valid: false, reason: 'Corrupted verification session.' };
  }

  const sepIdx = decoded.lastIndexOf('|');
  if (sepIdx <= 0) {
    return { valid: false, reason: 'Invalid verification session.' };
  }

  const tokenEmail = decoded.slice(0, sepIdx);
  const expiresAt = Number(decoded.slice(sepIdx + 1));

  if (tokenEmail !== normalizedEmail) {
    return { valid: false, reason: 'Email does not match requested OTP.' };
  }

  if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) {
    return { valid: false, reason: 'Verification code expired. Please request a new OTP.' };
  }

  const expectedSig = crypto
    .createHmac('sha256', getOrderSecret())
    .update(`otp:${decoded}:${cleanCode}`)
    .digest('hex');

  try {
    const ok =
      providedSig.length === expectedSig.length &&
      crypto.timingSafeEqual(Buffer.from(providedSig), Buffer.from(expectedSig));
    return ok ? { valid: true } : { valid: false, reason: 'Incorrect OTP code. Please check your inbox and try again.' };
  } catch {
    return { valid: false, reason: 'Incorrect OTP code.' };
  }
}

/**
 * Extracts client metadata (IP, User-Agent, _fbp, _fbc) from incoming Request for Meta CAPI.
 */
export function extractClientMetadata(request: Request): {
  clientIp: string;
  clientUserAgent: string;
  fbp?: string;
  fbc?: string;
  gaClientId?: string;
} {
  const headers = request.headers;
  
  // Extract real client IP through common proxies (Cloudflare, Vercel, Nginx)
  const forwardedFor = headers.get('x-forwarded-for') || '';
  const realIp = headers.get('x-real-ip') || '';
  const cfConnectingIp = headers.get('cf-connecting-ip') || '';

  const clientIp = (cfConnectingIp || realIp || forwardedFor.split(',')[0] || '').trim();
  const clientUserAgent = (headers.get('user-agent') || '').trim();

  // Extract cookies
  const cookieHeader = headers.get('cookie') || '';
  let fbp: string | undefined;
  let fbc: string | undefined;
  let gaClientId: string | undefined;

  if (cookieHeader) {
    const cookies = cookieHeader.split(';').map((c) => c.trim());
    for (const c of cookies) {
      if (c.startsWith('_fbp=')) {
        fbp = c.slice(5).trim();
      } else if (c.startsWith('_fbc=')) {
        fbc = c.slice(5).trim();
      } else if (c.startsWith('_ga=')) {
        const rawGa = c.slice(4).trim();
        const parts = rawGa.split('.');
        if (parts.length >= 4) {
          gaClientId = `${parts[2]}.${parts[3]}`;
        } else if (parts.length >= 2) {
          gaClientId = parts.slice(-2).join('.');
        }
      }
    }
  }

  return {
    clientIp,
    clientUserAgent,
    fbp,
    fbc,
    gaClientId,
  };
}
