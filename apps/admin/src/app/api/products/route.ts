import { NextResponse } from 'next/server';
import { getProducts, saveProduct, deleteProduct, bulkDeleteProducts, bulkSaveProducts } from '@/lib/store';
import { SeedProduct } from '@hg/database';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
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
    const body = await req.json();

    // Check if bulk array
    if (Array.isArray(body)) {
      const updated = bulkSaveProducts(body as SeedProduct[]);
      return NextResponse.json({ success: true, count: body.length, products: updated }, { headers: corsHeaders });
    }

    if (!body.code || !body.name || !body.listPrice) {
      return NextResponse.json({ error: 'Missing required product fields' }, { status: 400, headers: corsHeaders });
    }

    const updated = saveProduct(body as SeedProduct);
    return NextResponse.json({ success: true, products: updated }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const code = searchParams.get('code');
    const codesParam = searchParams.get('codes');

    let codes: string[] = [];
    if (codesParam) {
      codes = codesParam.split(',').map((s) => s.trim()).filter(Boolean);
    } else if (code) {
      codes = [code.trim()];
    } else {
      try {
        const body = await req.json();
        if (Array.isArray(body.codes)) {
          codes = body.codes.map((s: any) => String(s).trim()).filter(Boolean);
        } else if (body.code) {
          codes = [String(body.code).trim()];
        }
      } catch {}
    }

    if (codes.length === 0) {
      return NextResponse.json({ error: 'Product code(s) required' }, { status: 400, headers: corsHeaders });
    }

    const updated = bulkDeleteProducts(codes);
    return NextResponse.json({ success: true, count: codes.length, products: updated }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}
