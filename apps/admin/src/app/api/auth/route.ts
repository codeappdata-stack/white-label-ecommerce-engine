import { NextResponse } from 'next/server';
import { getSettings, updateSettings } from '@/lib/store';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function POST(req: Request) {
  try {
    const { password } = await req.json();
    const settings = getSettings();
    const validPassword = settings.adminPassword || 'admin123';

    if (password === validPassword) {
      return NextResponse.json({ success: true, message: 'Authenticated' }, { headers: corsHeaders });
    } else {
      return NextResponse.json({ success: false, error: 'Invalid Admin Access Key' }, { status: 401, headers: corsHeaders });
    }
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}

export async function PUT(req: Request) {
  try {
    const { currentPassword, newPassword } = await req.json();
    const settings = getSettings();
    const validPassword = settings.adminPassword || 'admin123';

    if (currentPassword !== validPassword) {
      return NextResponse.json({ success: false, error: 'Current password incorrect' }, { status: 401, headers: corsHeaders });
    }

    if (!newPassword || newPassword.length < 4) {
      return NextResponse.json({ success: false, error: 'New password must be at least 4 characters' }, { status: 400, headers: corsHeaders });
    }

    updateSettings({ adminPassword: newPassword });
    return NextResponse.json({ success: true, message: 'Password updated successfully' }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}
