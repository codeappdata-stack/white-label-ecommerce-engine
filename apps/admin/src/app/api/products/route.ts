import { NextResponse } from 'next/server';
import { getProducts, saveProduct, bulkDeleteProducts, bulkSaveProducts } from '@/lib/store';
import { SeedProduct } from '@hg/database';
import { jsonError, requireAdminAuth } from '@/lib/auth';
import { corsHeadersFor } from '@/lib/security';

const METHODS = 'GET, POST, DELETE, OPTIONS';

export async function OPTIONS(req: Request) {
  return NextResponse.json({}, { headers: corsHeadersFor(req, METHODS) });
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const limitParam = searchParams.get('limit');
    const offsetParam = searchParams.get('offset');
    let products = await getProducts();
    if (limitParam) {
      const limit = Math.min(1000, Math.max(1, parseInt(limitParam, 10) || 200));
      const offset = Math.max(0, parseInt(offsetParam || '0', 10) || 0);
      products = products.slice(offset, offset + limit);
    }
    return NextResponse.json(products, { headers: corsHeadersFor(req, METHODS) });
  } catch (err) {
    return jsonError(err, req, METHODS, 'Unable to load products');
  }
}

export async function POST(req: Request) {
  const auth = await requireAdminAuth(req, METHODS);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();

    if (Array.isArray(body)) {
      if (body.length > 5000) {
        return NextResponse.json(
          { error: 'Maximum 5000 products per bulk operation' },
          { status: 400, headers: auth.corsHeaders }
        );
      }
      const result = await bulkSaveProducts(body as SeedProduct[]);
      return NextResponse.json(
        { success: true, count: body.length, products: result.products },
        { headers: auth.corsHeaders }
      );
    }

    if (!body?.code || !body?.name || !body?.listPrice) {
      return NextResponse.json(
        { error: 'Missing required product fields' },
        { status: 400, headers: auth.corsHeaders }
      );
    }

    const updated = await saveProduct(body as SeedProduct);
    return NextResponse.json({ success: true, products: updated }, { headers: auth.corsHeaders });
  } catch (err) {
    return jsonError(err, req, METHODS, 'Failed to save product');
  }
}

export async function DELETE(req: Request) {
  const auth = await requireAdminAuth(req, METHODS);
  if (!auth.ok) return auth.response;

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
        if (Array.isArray(body?.codes)) {
          codes = body.codes.map((s: unknown) => String(s).trim()).filter(Boolean);
        } else if (body?.code) {
          codes = [String(body.code).trim()];
        }
      } catch {
        // Ignore empty JSON body
      }
    }

    if (codes.length === 0 || codes.length > 1000) {
      return NextResponse.json(
        { error: 'Between 1 and 1000 product code(s) required' },
        { status: 400, headers: auth.corsHeaders }
      );
    }

    const updated = await bulkDeleteProducts(codes);
    return NextResponse.json(
      { success: true, count: codes.length, products: updated },
      { headers: auth.corsHeaders }
    );
  } catch (err) {
    return jsonError(err, req, METHODS, 'Failed to delete product(s)');
  }
}
