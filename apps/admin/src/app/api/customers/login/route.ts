import { NextResponse } from 'next/server';
import { verifyCustomerLogin } from '@/lib/store';
import { jsonError } from '@/lib/auth';
import { checkRateLimit, corsHeadersFor, getClientIp, signCustomerToken } from '@/lib/security';

const METHODS = 'POST, OPTIONS';

export async function OPTIONS(req: Request) {
  return NextResponse.json({}, { headers: corsHeadersFor(req, METHODS) });
}

export async function POST(req: Request) {
  const corsHeaders = corsHeadersFor(req, METHODS);
  try {
    const body = await req.json();
    const phone = typeof body?.phone === 'string' ? body.phone : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!phone || !password) {
      return NextResponse.json(
        { success: false, message: 'Mobile number and password are required.' },
        { status: 400, headers: corsHeaders }
      );
    }

    const ip = getClientIp(req);
    const cleanPhone = phone.replace(/[^0-9]/g, '').slice(-10);
    const rl = checkRateLimit(`cust:login:${ip}:${cleanPhone}`, 10, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, message: 'Too many login attempts. Please wait and try again.' },
        { status: 429, headers: { ...corsHeaders, 'Retry-After': String(rl.retryAfterSec) } }
      );
    }

    const result = await verifyCustomerLogin(phone, password);
    if (result.success && result.internalCustomer && result.customer) {
      const token = signCustomerToken(result.internalCustomer);
      return NextResponse.json(
        {
          success: true,
          status: 'approved',
          token,
          customer: result.customer,
          message: result.message,
        },
        { headers: corsHeaders }
      );
    }

    const status = result.status === 'pending' || result.status === 'rejected' ? 403 : 401;
    return NextResponse.json(
      {
        success: false,
        status: result.status,
        message: result.message,
      },
      { status, headers: corsHeaders }
    );
  } catch (err) {
    return jsonError(err, req, METHODS, 'Login failed');
  }
}
