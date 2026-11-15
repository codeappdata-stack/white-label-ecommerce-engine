import { NextResponse } from 'next/server';
import { getProducts, saveProduct } from '@/lib/store';
import { SeedProduct } from '@hg/database';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function GET() {
  const products = getProducts();
  return NextResponse.json(products, { headers: corsHeaders });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as SeedProduct;
    if (!body.code || !body.name || !body.listPrice) {
      return NextResponse.json({ error: 'Missing required product fields' }, { status: 400, headers: corsHeaders });
    }

    const updated = saveProduct(body);
    return NextResponse.json({ success: true, products: updated }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}
