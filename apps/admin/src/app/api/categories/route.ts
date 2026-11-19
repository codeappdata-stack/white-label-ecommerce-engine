import { NextResponse } from 'next/server';
import { getCategories, saveCategory, deleteCategory, bulkDeleteCategories } from '@/lib/store';
import { SeedCategory } from '@hg/database';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function GET() {
  const categories = getCategories();
  return NextResponse.json(categories, { headers: corsHeaders });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body.name) {
      return NextResponse.json({ error: 'Category name is required' }, { status: 400, headers: corsHeaders });
    }

    const slug = body.slug || body.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const category: SeedCategory = {
      name: body.name.trim(),
      slug,
      icon: body.icon || '▤',
      sortOrder: body.sortOrder || 99,
      imageUrl: body.imageUrl ? body.imageUrl.trim() : undefined,
    };

    const updated = saveCategory(category, body.oldName);
    return NextResponse.json({ success: true, categories: updated }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    if (!body.name) {
      return NextResponse.json({ error: 'Category name is required' }, { status: 400, headers: corsHeaders });
    }

    const slug = body.slug || body.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const category: SeedCategory = {
      name: body.name.trim(),
      slug,
      icon: body.icon || '▤',
      sortOrder: body.sortOrder || 99,
      imageUrl: body.imageUrl ? body.imageUrl.trim() : undefined,
    };

    const updated = saveCategory(category, body.oldName);
    return NextResponse.json({ success: true, categories: updated }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}

export async function DELETE(req: Request) {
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
        if (Array.isArray(body.names)) {
          targets = body.names.map((s: any) => String(s).trim()).filter(Boolean);
        } else if (body.name) {
          targets = [String(body.name).trim()];
        } else if (Array.isArray(body.slugs)) {
          targets = body.slugs.map((s: any) => String(s).trim()).filter(Boolean);
        } else if (body.slug) {
          targets = [String(body.slug).trim()];
        }
      } catch {}
    }

    if (targets.length === 0) {
      return NextResponse.json({ error: 'Category name(s) or slug(s) required' }, { status: 400, headers: corsHeaders });
    }

    const updated = bulkDeleteCategories(targets);
    return NextResponse.json({ success: true, count: targets.length, categories: updated }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}
