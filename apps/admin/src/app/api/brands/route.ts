import { NextResponse } from 'next/server';
import { getBrands, saveBrand, deleteBrand, bulkDeleteBrands } from '@/lib/store';
import { SafeImageUrlSchema } from '@hg/core';
import { jsonError, requireAdminAuth } from '@/lib/auth';
import { corsHeadersFor } from '@/lib/security';

const METHODS = 'GET, POST, DELETE, OPTIONS';

export async function OPTIONS(req: Request) {
  return NextResponse.json({}, { headers: corsHeadersFor(req, METHODS) });
}

export async function GET(req: Request) {
  try {
    const brands = await getBrands();
    return NextResponse.json(brands, { headers: corsHeadersFor(req, METHODS) });
  } catch (err) {
    return jsonError(err, req, METHODS, 'Unable to load brands');
  }
}

export async function POST(req: Request) {
  const auth = await requireAdminAuth(req, METHODS);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    if (typeof body?.name !== 'string' || !body.name.trim()) {
      return NextResponse.json(
        { error: 'Brand name is required' },
        { status: 400, headers: auth.corsHeaders }
      );
    }

    let imageUrl = '';
    if (typeof body.imageUrl === 'string' && body.imageUrl.trim()) {
      const checked = SafeImageUrlSchema.safeParse(body.imageUrl.trim());
      if (!checked.success) {
        return NextResponse.json(
          { error: 'Invalid brand image URL' },
          { status: 400, headers: auth.corsHeaders }
        );
      }
      imageUrl = checked.data;
    }

    const updated = await saveBrand({
      name: body.name.trim().slice(0, 100),
      slug: typeof body.slug === 'string' ? body.slug.trim() : undefined,
      alias: typeof body.alias === 'string' ? body.alias.trim().slice(0, 20) : undefined,
      icon: typeof body.icon === 'string' ? body.icon.slice(0, 16) : '🏷️',
      imageUrl,
      sortOrder: typeof body.sortOrder === 'number' ? body.sortOrder : undefined,
      oldName: typeof body.oldName === 'string' ? body.oldName : undefined,
    });

    return NextResponse.json({ success: true, brands: updated }, { headers: auth.corsHeaders });
  } catch (err) {
    return jsonError(err, req, METHODS, 'Failed to save brand');
  }
}

export async function DELETE(req: Request) {
  const auth = await requireAdminAuth(req, METHODS);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const queryName = searchParams.get('name');

    let bodyNames: string[] = [];
    try {
      const body = await req.json();
      if (Array.isArray(body?.names)) {
        bodyNames = body.names.map((n: unknown) => String(n).trim()).filter(Boolean);
      } else if (body?.name) {
        bodyNames = [String(body.name).trim()];
      }
    } catch {
      // Body empty or not JSON
    }

    if (bodyNames.length > 0) {
      const updated = await bulkDeleteBrands(bodyNames.slice(0, 500));
      return NextResponse.json({ success: true, brands: updated }, { headers: auth.corsHeaders });
    }

    if (queryName) {
      const updated = await deleteBrand(queryName);
      return NextResponse.json({ success: true, brands: updated }, { headers: auth.corsHeaders });
    }

    return NextResponse.json(
      { error: 'Brand name or names array is required' },
      { status: 400, headers: auth.corsHeaders }
    );
  } catch (err) {
    return jsonError(err, req, METHODS, 'Failed to delete brand');
  }
}
