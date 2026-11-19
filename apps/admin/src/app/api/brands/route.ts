import { NextResponse } from 'next/server';
import { getBrands, saveBrand, deleteBrand } from '@/lib/store';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function GET() {
  const brands = getBrands();
  return NextResponse.json(brands, { headers: corsHeaders });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body.name || !body.name.trim()) {
      return NextResponse.json({ error: 'Brand name is required' }, { status: 400, headers: corsHeaders });
    }

    const updated = saveBrand({
      name: body.name.trim(),
      icon: body.icon || '🏷️',
    });

    return NextResponse.json({ success: true, brands: updated }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const name = searchParams.get('name');
    if (!name) {
      return NextResponse.json({ error: 'Brand name is required' }, { status: 400, headers: corsHeaders });
    }

    const updated = deleteBrand(name);
    return NextResponse.json({ success: true, brands: updated }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}
