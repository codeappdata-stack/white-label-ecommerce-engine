import { NextResponse } from 'next/server';
import {
  bulkDeleteCustomers,
  getCustomers,
  registerCustomer,
  updateCustomerStatus,
} from '@/lib/store';
import { jsonError, requireAdminAuth } from '@/lib/auth';
import { checkRateLimit, corsHeadersFor, getClientIp } from '@/lib/security';

const METHODS = 'GET, POST, PATCH, DELETE, OPTIONS';

export async function OPTIONS(req: Request) {
  return NextResponse.json({}, { headers: corsHeadersFor(req, METHODS) });
}

export async function GET(req: Request) {
  const auth = await requireAdminAuth(req, METHODS);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const limitParam = searchParams.get('limit');
    const offsetParam = searchParams.get('offset');
    let customers = await getCustomers();
    if (limitParam) {
      const limit = Math.min(500, Math.max(1, parseInt(limitParam, 10) || 100));
      const offset = Math.max(0, parseInt(offsetParam || '0', 10) || 0);
      customers = customers.slice(offset, offset + limit);
    }
    return NextResponse.json(customers, { headers: auth.corsHeaders });
  } catch (err) {
    return jsonError(err, req, METHODS, 'Unable to load customers');
  }
}

export async function POST(req: Request) {
  const corsHeaders = corsHeadersFor(req, METHODS);
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`customers:reg:${ip}`, 10, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many registration requests. Please try again later.' },
        { status: 429, headers: { ...corsHeaders, 'Retry-After': String(rl.retryAfterSec) } }
      );
    }

    const body = await req.json();
    if (typeof body?.name !== 'string' || typeof body?.phone !== 'string') {
      return NextResponse.json(
        { error: 'Name and Mobile Number are required.' },
        { status: 400, headers: corsHeaders }
      );
    }

    const { customer, defaultPassword, isNew } = await registerCustomer({
      name: body.name,
      phone: body.phone,
      gstin: typeof body?.gstin === 'string' ? body.gstin : undefined,
    });

    return NextResponse.json(
      {
        success: true,
        isNew,
        customer,
        defaultPassword,
        message: 'Registration submitted successfully. Pending admin approval.',
      },
      { status: 201, headers: corsHeaders }
    );
  } catch (err) {
    return jsonError(err, req, METHODS, 'Registration failed');
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAdminAuth(req, METHODS);
  if (!auth.ok) return auth.response;

  try {
    const { customerId, status } = await req.json();
    if (typeof customerId !== 'string' || typeof status !== 'string') {
      return NextResponse.json(
        { error: 'customerId and status are required' },
        { status: 400, headers: auth.corsHeaders }
      );
    }

    const updated = await updateCustomerStatus(customerId, status as 'approved' | 'rejected' | 'pending');
    return NextResponse.json({ success: true, customers: updated }, { headers: auth.corsHeaders });
  } catch (err) {
    return jsonError(err, req, METHODS, 'Failed to update customer status');
  }
}

export async function DELETE(req: Request) {
  const auth = await requireAdminAuth(req, METHODS);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    const idsParam = searchParams.get('ids');

    let ids: string[] = [];
    if (idsParam) {
      ids = idsParam.split(',').map((s) => s.trim()).filter(Boolean);
    } else if (id) {
      ids = [id.trim()];
    } else {
      try {
        const body = await req.json();
        if (Array.isArray(body?.ids)) {
          ids = body.ids.map((s: unknown) => String(s).trim()).filter(Boolean);
        } else if (body?.id) {
          ids = [String(body.id).trim()];
        }
      } catch {
        // Ignore empty JSON body
      }
    }

    if (ids.length === 0 || ids.length > 500) {
      return NextResponse.json(
        { error: 'Between 1 and 500 customer ID(s) required' },
        { status: 400, headers: auth.corsHeaders }
      );
    }

    const updated = await bulkDeleteCustomers(ids);
    return NextResponse.json(
      { success: true, count: ids.length, customers: updated },
      { headers: auth.corsHeaders }
    );
  } catch (err) {
    return jsonError(err, req, METHODS, 'Failed to delete customer(s)');
  }
}
