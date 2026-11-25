import { NextResponse } from 'next/server';
import { addOrder, getOrders, updateOrderStatus } from '@/lib/store';
import { jsonError, requireAdminAuth, resolveAuthActor } from '@/lib/auth';
import { corsHeadersFor } from '@/lib/security';

const METHODS = 'GET, POST, PATCH, OPTIONS';

export async function OPTIONS(req: Request) {
  return NextResponse.json({}, { headers: corsHeadersFor(req, METHODS) });
}

export async function GET(req: Request) {
  const corsHeaders = corsHeadersFor(req, METHODS);
  try {
    const actor = await resolveAuthActor(req);
    if (!actor) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: authentication required' },
        { status: 401, headers: corsHeaders }
      );
    }

    const { searchParams } = new URL(req.url);
    const limitParam = searchParams.get('limit');
    const offsetParam = searchParams.get('offset');
    let orders = await getOrders();

    if (actor.role === 'customer') {
      const ownPhone = actor.customer.phone.replace(/[^0-9]/g, '').slice(-10);
      orders = orders.filter((o) => {
        const orderPhone = (o.customerPhone || '').replace(/[^0-9]/g, '').slice(-10);
        return (ownPhone && orderPhone === ownPhone) || (actor.customer.customerCode && o.customerCode === actor.customer.customerCode);
      });
    } else {
      const phone = searchParams.get('phone');
      if (phone) {
        const cleanPhone = phone.replace(/[^0-9]/g, '').slice(-10);
        orders = orders.filter((o) => {
          const orderPhone = (o.customerPhone || '').replace(/[^0-9]/g, '').slice(-10);
          return orderPhone === cleanPhone;
        });
      }
    }

    if (limitParam) {
      const limit = Math.min(500, Math.max(1, parseInt(limitParam, 10) || 100));
      const offset = Math.max(0, parseInt(offsetParam || '0', 10) || 0);
      orders = orders.slice(offset, offset + limit);
    }

    return NextResponse.json(orders, { headers: corsHeaders });
  } catch (err) {
    return jsonError(err, req, METHODS, 'Failed to fetch orders');
  }
}

export async function POST(req: Request) {
  const corsHeaders = corsHeadersFor(req, METHODS);
  try {
    const actor = await resolveAuthActor(req);
    if (!actor) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: approved customer or admin session required to place orders' },
        { status: 401, headers: corsHeaders }
      );
    }

    const body = await req.json();
    const created = await addOrder(
      body,
      actor.role === 'customer'
        ? {
            role: 'customer',
            customerPhone: actor.customer.phone,
            customerCode: actor.customer.customerCode,
          }
        : { role: 'admin' }
    );

    return NextResponse.json({ success: true, order: created }, { headers: corsHeaders });
  } catch (err) {
    return jsonError(err, req, METHODS, 'Could not create order');
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAdminAuth(req, METHODS);
  if (!auth.ok) return auth.response;

  try {
    const { orderId, status } = await req.json();
    if (typeof orderId !== 'string' || typeof status !== 'string') {
      return NextResponse.json(
        { error: 'orderId and status are required' },
        { status: 400, headers: auth.corsHeaders }
      );
    }

    const updated = await updateOrderStatus(orderId, status as 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled');
    return NextResponse.json({ success: true, orders: updated }, { headers: auth.corsHeaders });
  } catch (err) {
    return jsonError(err, req, METHODS, 'Could not update order');
  }
}
