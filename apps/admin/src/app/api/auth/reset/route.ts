import { NextResponse } from 'next/server';
import { updateAdminPassword } from '@/lib/store';
import { jsonError } from '@/lib/auth';
import {
  checkRateLimit,
  constantTimeStringEqual,
  corsHeadersFor,
  getClientIp,
} from '@/lib/security';

const METHODS = 'POST, OPTIONS';

export async function OPTIONS(req: Request) {
  return NextResponse.json({}, { headers: corsHeadersFor(req, METHODS) });
}

export async function POST(req: Request) {
  const corsHeaders = corsHeadersFor(req, METHODS);
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`auth:reset:${ip}`, 5, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many recovery attempts. Please wait before trying again.' },
        { status: 429, headers: { ...corsHeaders, 'Retry-After': String(rl.retryAfterSec) } }
      );
    }

    const expectedRecoveryKey = process.env.ADMIN_RECOVERY_KEY?.trim();
    if (!expectedRecoveryKey || expectedRecoveryKey.length < 8) {
      return NextResponse.json(
        {
          success: false,
          error:
            'HTTP password recovery is disabled because ADMIN_RECOVERY_KEY is not configured. Run `npm run reset:password -- <new-password>` on the server.',
        },
        { status: 503, headers: corsHeaders }
      );
    }

    const body = await req.json();
    const recoveryKey = typeof body?.recoveryKey === 'string' ? body.recoveryKey.trim() : '';
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword.trim() : '';

    if (!recoveryKey || !constantTimeStringEqual(recoveryKey, expectedRecoveryKey)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid Master Recovery Key. Check ADMIN_RECOVERY_KEY or run `npm run reset:password` on the server.',
        },
        { status: 401, headers: corsHeaders }
      );
    }

    if (newPassword.length < 8) {
      return NextResponse.json(
        {
          success: false,
          error: 'New password must be at least 8 characters long.',
        },
        { status: 400, headers: corsHeaders }
      );
    }

    await updateAdminPassword(newPassword);

    return NextResponse.json(
      {
        success: true,
        message: 'Admin access key has been successfully reset! You can now log in.',
      },
      { headers: corsHeaders }
    );
  } catch (err) {
    return jsonError(err, req, METHODS, 'Failed to reset password');
  }
}
