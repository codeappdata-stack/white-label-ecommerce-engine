import { NextResponse } from 'next/server';
import { findCustomerByIdInternal, getSettings, sanitizeCustomer, StoreCustomer, PublicCustomer } from './store';
import {
  ADMIN_COOKIE_NAME,
  corsHeadersFor,
  extractBearerToken,
  parseCookieValue,
  passwordVersion,
  verifyAdminToken,
  verifyCustomerTokenPayload,
} from './security';

export type AuthActor =
  | { role: 'admin' }
  | { role: 'customer'; customer: PublicCustomer; internalCustomer: StoreCustomer };

export async function isAdminAuthenticated(req: Request): Promise<boolean> {
  const token = extractBearerToken(req) || parseCookieValue(req, ADMIN_COOKIE_NAME);
  if (!token) return false;
  try {
    const hash = (await getSettings()).adminPassword || '';
    return verifyAdminToken(token, hash);
  } catch {
    return false;
  }
}

export async function resolveAuthActor(req: Request): Promise<AuthActor | null> {
  if (await isAdminAuthenticated(req)) {
    return { role: 'admin' };
  }
  const bearer = extractBearerToken(req);
  if (!bearer) return null;
  const decoded = verifyCustomerTokenPayload(bearer);
  if (!decoded) return null;
  try {
    const customer = await findCustomerByIdInternal(decoded.id);
    if (!customer || customer.status !== 'approved') return null;
    if (passwordVersion(customer.password) !== decoded.pv) return null;
    return { role: 'customer', customer: sanitizeCustomer(customer), internalCustomer: customer };
  } catch {
    return null;
  }
}

export async function requireAdminAuth(
  req: Request,
  methods = 'GET, POST, PUT, PATCH, DELETE, OPTIONS'
): Promise<{ ok: true; corsHeaders: Record<string, string> } | { ok: false; response: NextResponse }> {
  const corsHeaders = corsHeadersFor(req, methods);
  if (!(await isAdminAuthenticated(req))) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: 'Unauthorized: admin session required' },
        { status: 401, headers: corsHeaders }
      ),
    };
  }
  return { ok: true, corsHeaders };
}

export function jsonError(
  err: unknown,
  req: Request,
  methods = 'GET, POST, OPTIONS',
  fallbackMessage = 'Request failed'
): NextResponse {
  const corsHeaders = corsHeadersFor(req, methods);
  const status =
    typeof (err as any)?.statusCode === 'number' ? (err as any).statusCode : 500;
  const message =
    status < 500 && typeof (err as any)?.message === 'string'
      ? (err as any).message
      : fallbackMessage;
  if (status >= 500) {
    console.error('[HG API Error]:', err);
  }
  return NextResponse.json({ success: false, error: message }, { status, headers: corsHeaders });
}
