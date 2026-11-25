import { NextResponse } from 'next/server';
import { getBanners, saveBanner, deleteBanner } from '@/lib/store';
import { SafeImageUrlSchema } from '@hg/core';
import { jsonError, requireAdminAuth } from '@/lib/auth';
import { corsHeadersFor } from '@/lib/security';

const METHODS = 'GET, POST, DELETE, OPTIONS';

export async function OPTIONS(req: Request) {
  return NextResponse.json({}, { headers: corsHeadersFor(req, METHODS) });
}

export async function GET(req: Request) {
  try {
    const banners = await getBanners();
    return NextResponse.json(banners, { headers: corsHeadersFor(req, METHODS) });
  } catch (err) {
    return jsonError(err, req, METHODS, 'Unable to load banners');
  }
}

export async function POST(req: Request) {
  const auth = await requireAdminAuth(req, METHODS);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    if (typeof body?.title !== 'string' || !body.title.trim()) {
      return NextResponse.json(
        { error: 'Banner title is required' },
        { status: 400, headers: auth.corsHeaders }
      );
    }

    let safeImageUrl = '';
    if (typeof body.imageUrl === 'string' && body.imageUrl.trim()) {
      const checked = SafeImageUrlSchema.safeParse(body.imageUrl.trim());
      if (!checked.success) {
        return NextResponse.json(
          { error: 'Invalid banner image URL' },
          { status: 400, headers: auth.corsHeaders }
        );
      }
      safeImageUrl = checked.data;
    }

    const updated = await saveBanner({
      id: typeof body.id === 'string' ? body.id : undefined,
      title: body.title.trim().slice(0, 150),
      subtitle: typeof body.subtitle === 'string' ? body.subtitle.slice(0, 300) : '',
      badge: typeof body.badge === 'string' ? body.badge.slice(0, 80) : undefined,
      imageUrl: safeImageUrl,
      backgroundColor: typeof body.backgroundColor === 'string' ? body.backgroundColor : undefined,
      textColor: typeof body.textColor === 'string' ? body.textColor : undefined,
      isActive: typeof body.isActive === 'boolean' ? body.isActive : undefined,
      sortOrder: typeof body.sortOrder === 'number' ? body.sortOrder : undefined,
    });
    return NextResponse.json({ success: true, banners: updated }, { headers: auth.corsHeaders });
  } catch (err) {
    return jsonError(err, req, METHODS, 'Failed to save banner');
  }
}

export async function DELETE(req: Request) {
  const auth = await requireAdminAuth(req, METHODS);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json(
        { error: 'Banner ID is required' },
        { status: 400, headers: auth.corsHeaders }
      );
    }

    const updated = await deleteBanner(id);
    return NextResponse.json({ success: true, banners: updated }, { headers: auth.corsHeaders });
  } catch (err) {
    return jsonError(err, req, METHODS, 'Failed to delete banner');
  }
}
