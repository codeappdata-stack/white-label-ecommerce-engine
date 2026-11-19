import { NextResponse } from 'next/server';
import { getOrders, addOrder, updateOrderStatus } from '@/lib/store';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const phone = searchParams.get('phone');
  let orders = getOrders();
  if (phone) {
    const cleanPhone = phone.replace(/[^0-9]/g, '').slice(-10);
    orders = orders.filter((o) => {
      const orderPhone = (o.customerPhone || '').replace(/[^0-9]/g, '').slice(-10);
      return orderPhone === cleanPhone;
    });
  }
  return NextResponse.json(orders, { headers: corsHeaders });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const created = addOrder(body);
    return NextResponse.json({ success: true, order: created }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}

export async function PATCH(req: Request) {
  try {
    const { orderId, status } = await req.json();
    if (!orderId || !status) {
      return NextResponse.json({ error: 'orderId and status are required' }, { status: 400, headers: corsHeaders });
    }

    const updated = updateOrderStatus(orderId, status);
    return NextResponse.json({ success: true, orders: updated }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}
