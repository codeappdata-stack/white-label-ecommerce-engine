import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const SECRET_FILE = path.join(DATA_DIR, '.session-secret');

export const ADMIN_COOKIE_NAME = 'hg_admin_session';
const ADMIN_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const CUSTOMER_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function isHashedPassword(value?: string): boolean {
  return typeof value === 'string' && value.startsWith('scrypt$');
}

/**
 * Hashes a credential using scrypt with a 16-byte CSPRNG salt.
 */
export function hashPassword(password: string, normalizeUpper = false): string {
  const input = normalizeUpper ? password.trim().toUpperCase() : password.trim();
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(input, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

/**
 * Constant-time verification supporting salted scrypt hashes and legacy plaintext during migration.
 */
export function verifyPassword(
  attempt: string,
  stored: string,
  options: { caseInsensitive?: boolean } = {}
): boolean {
  if (!attempt || !stored) return false;
  const candidate = options.caseInsensitive ? attempt.trim().toUpperCase() : attempt.trim();

  if (isHashedPassword(stored)) {
    const parts = stored.split('$');
    if (parts.length !== 3 || !parts[1] || !parts[2]) return false;
    try {
      const expectedBuf = Buffer.from(parts[2], 'hex');
      const derivedBuf = crypto.scryptSync(candidate, parts[1], expectedBuf.length);
      return expectedBuf.length === derivedBuf.length && crypto.timingSafeEqual(expectedBuf, derivedBuf);
    } catch {
      return false;
    }
  }

  const storedVal = options.caseInsensitive ? stored.trim().toUpperCase() : stored.trim();
  const aBuf = Buffer.from(candidate, 'utf-8');
  const bBuf = Buffer.from(storedVal, 'utf-8');
  if (aBuf.length !== bBuf.length) {
    // Burn comparable time before rejecting mismatched lengths
    crypto.timingSafeEqual(Buffer.alloc(32), Buffer.alloc(32));
    return false;
  }
  return crypto.timingSafeEqual(aBuf, bBuf);
}

/**
 * Generates an unambiguous 10-character uppercase customer onboarding password via CSPRNG.
 */
export function generateRandomCustomerPassword(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(10);
  let out = '';
  for (let i = 0; i < 10; i++) {
    out += alphabet[bytes[i]! % alphabet.length];
  }
  return out;
}

export function passwordVersion(passwordHash: string): string {
  return crypto.createHash('sha256').update(passwordHash || '').digest('hex').slice(0, 16);
}

function getSessionSecret(): string {
  const envSecret = process.env.ADMIN_SESSION_SECRET || process.env.SESSION_SECRET;
  if (envSecret && envSecret.trim().length >= 32) {
    return envSecret.trim();
  }
  if (process.env.VERCEL === '1') {
    throw new Error('ADMIN_SESSION_SECRET (>= 32 chars) must be configured on Vercel.');
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(SECRET_FILE)) {
    const saved = fs.readFileSync(SECRET_FILE, 'utf-8').trim();
    if (saved.length >= 32) return saved;
  }
  const generated = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(SECRET_FILE, generated, { encoding: 'utf-8', mode: 0o600 });
  return generated;
}

function signPayload(payload: Record<string, unknown>): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySignedToken<T extends Record<string, unknown>>(token: string): T | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0 || dotIdx === token.length - 1) return null;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf-8');
  const expectedBuf = Buffer.from(expectedSig, 'utf-8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as T;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function signAdminToken(adminPasswordHash: string): string {
  const now = Date.now();
  return signPayload({
    role: 'admin',
    pv: passwordVersion(adminPasswordHash),
    iat: now,
    exp: now + ADMIN_TOKEN_TTL_MS,
  });
}

export function verifyAdminToken(token: string, currentPasswordHash: string): boolean {
  const payload = verifySignedToken<{ role?: string; pv?: string; exp?: number }>(token);
  if (!payload || payload.role !== 'admin') return false;
  return payload.pv === passwordVersion(currentPasswordHash);
}

export function signCustomerToken(customer: { id: string; phone: string; password: string }): string {
  const now = Date.now();
  return signPayload({
    role: 'customer',
    id: customer.id,
    phone: customer.phone,
    pv: passwordVersion(customer.password),
    iat: now,
    exp: now + CUSTOMER_TOKEN_TTL_MS,
  });
}

export function verifyCustomerTokenPayload(
  token: string
): { id: string; phone: string; pv: string } | null {
  const payload = verifySignedToken<{ role?: string; id?: string; phone?: string; pv?: string }>(token);
  if (!payload || payload.role !== 'customer' || !payload.id || !payload.phone || !payload.pv) {
    return null;
  }
  return { id: payload.id, phone: payload.phone, pv: payload.pv };
}

export function parseCookieValue(req: Request, name: string): string | null {
  const cookieHeader = req.headers.get('cookie');
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const eqIdx = pair.indexOf('=');
    if (eqIdx === -1) continue;
    const key = pair.slice(0, eqIdx).trim();
    if (key === name) {
      return decodeURIComponent(pair.slice(eqIdx + 1).trim());
    }
  }
  return null;
}

export function extractBearerToken(req: Request): string | null {
  const auth = req.headers.get('authorization');
  if (!auth) return null;
  const match = auth.match(/^Bearer\s+(.+)$/i);
  return match && match[1] ? match[1].trim() : null;
}

export function isHttpsRequest(req: Request): boolean {
  const proto = req.headers.get('x-forwarded-proto');
  if (proto) return proto.split(',')[0]?.trim().toLowerCase() === 'https';
  return req.url.startsWith('https://');
}

export function buildAdminCookieHeader(token: string, req: Request, maxAgeSec = 86400): string {
  const securePart = isHttpsRequest(req) ? '; Secure' : '';
  return `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSec}${securePart}`;
}

export function buildClearAdminCookieHeader(req: Request): string {
  const securePart = isHttpsRequest(req) ? '; Secure' : '';
  return `${ADMIN_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${securePart}`;
}

export function writeFileAtomic(targetPath: string, content: string): void {
  const dir = path.dirname(targetPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${targetPath}.tmp.${process.pid}.${crypto.randomBytes(6).toString('hex')}`;
  fs.writeFileSync(tmpPath, content, { encoding: 'utf-8', mode: 0o600 });
  fs.renameSync(tmpPath, targetPath);
}

/**
 * Restricts browser cross-origin access to explicitly configured origins or same-host requests.
 */
export function corsHeadersFor(req: Request, methods = 'GET, POST, OPTIONS'): Record<string, string> {
  const origin = req.headers.get('origin');
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': methods,
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Vary': 'Origin',
  };

  if (!origin) return headers;

  const configured = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (configured.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Credentials'] = 'true';
    return headers;
  }

  try {
    const parsedOrigin = new URL(origin);
    const reqHost = req.headers.get('host') || '';
    const reqHostname = reqHost.split(':')[0];
    const isSameHostname =
      reqHostname && parsedOrigin.hostname.toLowerCase() === reqHostname.toLowerCase();
    const isDevLocalPort =
      process.env.NODE_ENV !== 'production' &&
      (parsedOrigin.hostname === 'localhost' || parsedOrigin.hostname === '127.0.0.1' || isSameHostname);

    if (parsedOrigin.host === reqHost || isDevLocalPort) {
      headers['Access-Control-Allow-Origin'] = origin;
      headers['Access-Control-Allow-Credentials'] = 'true';
    }
  } catch {
    // Invalid origin header: omit Allow-Origin
  }

  return headers;
}

type RateEntry = { count: number; resetAt: number };
const rateStoreKey = '__hg_rate_limit_map__';

function getRateMap(): Map<string, RateEntry> {
  const g = globalThis as unknown as Record<string, unknown>;
  if (!(g[rateStoreKey] instanceof Map)) {
    g[rateStoreKey] = new Map<string, RateEntry>();
  }
  return g[rateStoreKey] as Map<string, RateEntry>;
}

export function getClientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0]?.trim() || 'unknown';
  const realIp = req.headers.get('x-real-ip');
  return realIp ? realIp.trim() : 'local';
}

export function checkRateLimit(
  bucketKey: string,
  maxAttempts = 10,
  windowMs = 15 * 60 * 1000
): { allowed: boolean; retryAfterSec: number } {
  const map = getRateMap();
  const now = Date.now();
  const existing = map.get(bucketKey);

  if (!existing || existing.resetAt <= now) {
    if (map.size > 10000) {
      for (const [k, v] of map.entries()) {
        if (v.resetAt <= now) map.delete(k);
      }
    }
    map.set(bucketKey, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (existing.count >= maxAttempts) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)) };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export function constantTimeStringEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, 'utf-8');
  const bBuf = Buffer.from(b, 'utf-8');
  if (aBuf.length !== bBuf.length) {
    crypto.timingSafeEqual(Buffer.alloc(32), Buffer.alloc(32));
    return false;
  }
  return crypto.timingSafeEqual(aBuf, bBuf);
}
