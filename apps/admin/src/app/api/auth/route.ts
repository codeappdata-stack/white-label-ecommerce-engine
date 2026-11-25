import { NextResponse } from 'next/server';
import { getSettings, updateAdminPassword, verifyAdminCredential } from '@/lib/store';
import { isAdminAuthenticated, jsonError } from '@/lib/auth';
import {
  buildAdminCookieHeader,
  buildClearAdminCookieHeader,
  checkRateLimit,
  corsHeadersFor,
  getClientIp,
  signAdminToken,
} from '@/lib/security';

const METHODS = 'GET, POST, PUT, DELETE, OPTIONS';

export async function OPTIONS(req: Request) {
  return NextResponse.json({}, { headers: corsHeadersFor(req, METHODS) });
}

export async function GET(req: Request) {
  const corsHeaders = corsHeadersFor(req, METHODS);
  return NextResponse.json({ authenticated: await isAdminAuthenticated(req) }, { headers: corsHeaders });
}

export async function POST(req: Request) {
  const corsHeaders = corsHeadersFor(req, METHODS);
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`auth:post:${ip}`, 10, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many login attempts. Please try again later.' },
        { status: 429, headers: { ...corsHeaders, 'Retry-After': String(rl.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const password = typeof body?.password === 'string' ? body.password : '';
    if (await verifyAdminCredential(password)) {
      const hash = (await getSettings()).adminPassword || '';
      const token = signAdminToken(hash);
      const res = NextResponse.json({ success: true, token }, { headers: corsHeaders });
      res.headers.append('Set-Cookie', buildAdminCookieHeader(token, req));
      return res;
    }

    return NextResponse.json(
      { success: false, error: 'Invalid Admin Access Key' },
      { status: 401, headers: corsHeaders }
    );
  } catch (err) {
    return jsonError(err, req, METHODS, 'Authentication failed');
  }
}

export async function PUT(req: Request) {
  const corsHeaders = corsHeadersFor(req, METHODS);
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`auth:put:${ip}`, 5, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many password change attempts. Try again later.' },
        { status: 429, headers: { ...corsHeaders, 'Retry-After': String(rl.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';

    if (!(await verifyAdminCredential(currentPassword))) {
      return NextResponse.json(
        { success: false, error: 'Current password is incorrect' },
        { status: 401, headers: corsHeaders }
      );
    }

    if (newPassword.trim().length < 8) {
      return NextResponse.json(
        { success: false, error: 'New password must be at least 8 characters long' },
        { status: 400, headers: corsHeaders }
      );
    }

    await updateAdminPassword(newPassword);
    const updatedHash = (await getSettings()).adminPassword || '';
    const token = signAdminToken(updatedHash);
    const res = NextResponse.json(
      { success: true, token, message: 'Admin password updated successfully' },
      { headers: corsHeaders }
    );
    res.headers.append('Set-Cookie', buildAdminCookieHeader(token, req));
    return res;
  } catch (err) {
    return jsonError(err, req, METHODS, 'Could not update password');
  }
}

export async function DELETE(req: Request) {
  const corsHeaders = corsHeadersFor(req, METHODS);
  const res = NextResponse.json({ success: true }, { headers: corsHeaders });
  res.headers.append('Set-Cookie', buildClearAdminCookieHeader(req));
  return res;
}
