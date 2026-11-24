import { NextResponse } from 'next/server';
import { getBrands, saveBrand, deleteBrand, bulkDeleteBrands } from '@/lib/store';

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
      slug: body.slug,
      alias: body.alias?.trim(),
      icon: body.icon || '🏷️',
      imageUrl: body.imageUrl || '',
      sortOrder: typeof body.sortOrder === 'number' ? body.sortOrder : undefined,
      oldName: body.oldName,
    });

    return NextResponse.json({ success: true, brands: updated }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const queryName = searchParams.get('name');

    // Check if json body with { names: [...] } or { name: ... } is provided
    let bodyNames: string[] = [];
    try {
      const body = await req.json();
      if (body.names && Array.isArray(body.names)) {
        bodyNames = body.names;
      } else if (body.name) {
        bodyNames = [body.name];
      }
    } catch {
      // Body empty or not JSON
    }

    if (bodyNames.length > 0) {
      const updated = bulkDeleteBrands(bodyNames);
      return NextResponse.json({ success: true, brands: updated }, { headers: corsHeaders });
    }

    if (queryName) {
      const updated = deleteBrand(queryName);
      return NextResponse.json({ success: true, brands: updated }, { headers: corsHeaders });
    }

    return NextResponse.json({ error: 'Brand name or names array is required' }, { status: 400, headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}
