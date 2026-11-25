import { NextResponse } from 'next/server';
import { getPublicSettings, updateSettings } from '@/lib/store';
import { jsonError, requireAdminAuth } from '@/lib/auth';
import { corsHeadersFor } from '@/lib/security';

const METHODS = 'GET, POST, PUT, OPTIONS';

export async function OPTIONS(req: Request) {
  return NextResponse.json({}, { headers: corsHeadersFor(req, METHODS) });
}

export async function GET(req: Request) {
  try {
    const settings = await getPublicSettings();
    return NextResponse.json(settings, { headers: corsHeadersFor(req, METHODS) });
  } catch (err) {
    return jsonError(err, req, METHODS, 'Unable to load settings');
  }
}

async function handleUpdate(req: Request) {
  const auth = await requireAdminAuth(req, METHODS);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const updated = await updateSettings({
      brandName: typeof body?.brandName === 'string' ? body.brandName : undefined,
      whatsappNumber: typeof body?.whatsappNumber === 'string' ? body.whatsappNumber : undefined,
      primaryColor: typeof body?.primaryColor === 'string' ? body.primaryColor : undefined,
    });
    return NextResponse.json({ success: true, settings: updated }, { headers: auth.corsHeaders });
  } catch (err) {
    return jsonError(err, req, METHODS, 'Failed to update settings');
  }
}

export async function POST(req: Request) {
  return handleUpdate(req);
}

export async function PUT(req: Request) {
  return handleUpdate(req);
}
