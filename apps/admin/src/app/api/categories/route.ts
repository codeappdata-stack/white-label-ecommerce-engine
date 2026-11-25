import { NextResponse } from 'next/server';
import { getCategories, saveCategory, bulkDeleteCategories } from '@/lib/store';
import { SeedCategory } from '@hg/database';
import { SafeImageUrlSchema } from '@hg/core';
import { jsonError, requireAdminAuth } from '@/lib/auth';
import { corsHeadersFor } from '@/lib/security';

const METHODS = 'GET, POST, PUT, DELETE, OPTIONS';

export async function OPTIONS(req: Request) {
  return NextResponse.json({}, { headers: corsHeadersFor(req, METHODS) });
}

export async function GET(req: Request) {
  try {
    const categories = await getCategories();
    return NextResponse.json(categories, { headers: corsHeadersFor(req, METHODS) });
  } catch (err) {
    return jsonError(err, req, METHODS, 'Unable to load categories');
  }
}

async function handleUpsert(req: Request) {
  const auth = await requireAdminAuth(req, METHODS);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    if (typeof body?.name !== 'string' || !body.name.trim()) {
      return NextResponse.json(
        { error: 'Category name is required' },
        { status: 400, headers: auth.corsHeaders }
      );
    }

    let safeImageUrl: string | undefined;
    if (typeof body.imageUrl === 'string' && body.imageUrl.trim()) {
      const checked = SafeImageUrlSchema.safeParse(body.imageUrl.trim());
      if (!checked.success) {
        return NextResponse.json(
          { error: 'Invalid category image URL' },
          { status: 400, headers: auth.corsHeaders }
        );
      }
      safeImageUrl = checked.data;
    }

    const slug =
      typeof body.slug === 'string' && body.slug.trim()
        ? body.slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-')
        : body.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');

    const category: SeedCategory = {
      name: body.name.trim().slice(0, 100),
      slug,
      icon: typeof body.icon === 'string' ? body.icon.slice(0, 16) : '▤',
      sortOrder: typeof body.sortOrder === 'number' ? body.sortOrder : 99,
      imageUrl: safeImageUrl,
    };

    const updated = await saveCategory(category, typeof body.oldName === 'string' ? body.oldName : undefined);
    return NextResponse.json({ success: true, categories: updated }, { headers: auth.corsHeaders });
  } catch (err) {
    return jsonError(err, req, METHODS, 'Failed to save category');
  }
}

export async function POST(req: Request) {
  return handleUpsert(req);
}

export async function PUT(req: Request) {
  return handleUpsert(req);
}

export async function DELETE(req: Request) {
  const auth = await requireAdminAuth(req, METHODS);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const name = searchParams.get('name') || searchParams.get('slug');
    const namesParam = searchParams.get('names') || searchParams.get('slugs');

    let targets: string[] = [];
    if (namesParam) {
      targets = namesParam.split(',').map((s) => s.trim()).filter(Boolean);
    } else if (name) {
      targets = [name.trim()];
    } else {
      try {
        const body = await req.json();
        if (Array.isArray(body?.names)) {
          targets = body.names.map((s: unknown) => String(s).trim()).filter(Boolean);
        } else if (body?.name) {
          targets = [String(body.name).trim()];
        } else if (Array.isArray(body?.slugs)) {
          targets = body.slugs.map((s: unknown) => String(s).trim()).filter(Boolean);
        } else if (body?.slug) {
          targets = [String(body.slug).trim()];
        }
      } catch {
        // Ignore empty JSON body
      }
    }

    if (targets.length === 0 || targets.length > 500) {
      return NextResponse.json(
        { error: 'Category name(s) or slug(s) required' },
        { status: 400, headers: auth.corsHeaders }
      );
    }

    const updated = await bulkDeleteCategories(targets);
    return NextResponse.json(
      { success: true, count: targets.length, categories: updated },
      { headers: auth.corsHeaders }
    );
  } catch (err) {
    return jsonError(err, req, METHODS, 'Failed to delete category');
  }
}
