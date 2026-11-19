import { NextResponse } from 'next/server';
import { getCustomers, registerCustomer, updateCustomerStatus, deleteCustomer, bulkDeleteCustomers } from '@/lib/store';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function GET() {
  const customers = getCustomers();
  return NextResponse.json(customers, { headers: corsHeaders });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body.name || !body.phone) {
      return NextResponse.json(
        { error: 'Name and Mobile Number are required.' },
        { status: 400, headers: corsHeaders }
      );
    }

    const { customer, isNew } = registerCustomer({
      name: body.name,
      phone: body.phone,
      gstin: body.gstin,
    });

    return NextResponse.json(
      {
        success: true,
        isNew,
        customer,
        defaultPassword: customer.password,
        message: 'Registration submitted successfully. Pending admin approval.',
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}

export async function PATCH(req: Request) {
  try {
    const { customerId, status } = await req.json();
    if (!customerId || !status) {
      return NextResponse.json(
        { error: 'customerId and status are required' },
        { status: 400, headers: corsHeaders }
      );
    }

    const updated = updateCustomerStatus(customerId, status);
    return NextResponse.json({ success: true, customers: updated }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}

export async function DELETE(req: Request) {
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
        if (Array.isArray(body.ids)) {
          ids = body.ids.map((s: any) => String(s).trim()).filter(Boolean);
        } else if (body.id) {
          ids = [String(body.id).trim()];
        }
      } catch {}
    }

    if (ids.length === 0) {
      return NextResponse.json(
        { error: 'Customer ID(s) required' },
        { status: 400, headers: corsHeaders }
      );
    }

    const updated = bulkDeleteCustomers(ids);
    return NextResponse.json({ success: true, count: ids.length, customers: updated }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}
