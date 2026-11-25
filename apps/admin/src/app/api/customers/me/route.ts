import { NextResponse } from 'next/server';
import { jsonError, resolveAuthActor } from '@/lib/auth';
import { corsHeadersFor } from '@/lib/security';

const METHODS = 'GET, OPTIONS';

export async function OPTIONS(req: Request) {
  return NextResponse.json({}, { headers: corsHeadersFor(req, METHODS) });
}

export async function GET(req: Request) {
  const corsHeaders = corsHeadersFor(req, METHODS);
  try {
    const actor = await resolveAuthActor(req);
    if (!actor || actor.role !== 'customer') {
      return NextResponse.json(
        { success: false, error: 'Unauthorized customer session' },
        { status: 401, headers: corsHeaders }
      );
    }

    return NextResponse.json({ success: true, customer: actor.customer }, { headers: corsHeaders });
  } catch (err) {
    return jsonError(err, req, METHODS, 'Could not refresh profile');
  }
}
