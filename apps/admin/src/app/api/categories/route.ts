import { NextResponse } from 'next/server';
import { getCategories, saveCategory } from '@/lib/store';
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
    const body = (await req.json()) as SeedCategory;
    if (!body.name) {
      return NextResponse.json({ error: 'Category name is required' }, { status: 400, headers: corsHeaders });
    }

    const slug = body.slug || body.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const category: SeedCategory = {
      name: body.name.trim(),
      slug,
      icon: body.icon || '▤',
      sortOrder: body.sortOrder || 99,
    };

    const updated = saveCategory(category);
    return NextResponse.json({ success: true, categories: updated }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}
