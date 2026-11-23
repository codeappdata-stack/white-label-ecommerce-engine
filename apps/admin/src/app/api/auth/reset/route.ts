import { NextResponse } from 'next/server';
import { getSettings, updateSettings } from '@/lib/store';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function POST(req: Request) {
  try {
    const { recoveryKey, newPassword } = await req.json();

    const expectedRecoveryKey = process.env.ADMIN_RECOVERY_KEY || 'HG-RESET-2026';

    if (!recoveryKey || recoveryKey.trim() !== expectedRecoveryKey) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid Master Recovery Key. Please enter the correct recovery key or run `npm run reset:password` on the server.',
        },
        { status: 401, headers: corsHeaders }
      );
    }

    if (!newPassword || newPassword.trim().length < 4) {
      return NextResponse.json(
        {
          success: false,
          error: 'New password must be at least 4 characters long.',
        },
        { status: 400, headers: corsHeaders }
      );
    }

    const cleanPassword = newPassword.trim();
    updateSettings({ adminPassword: cleanPassword });

    return NextResponse.json(
      {
        success: true,
        message: 'Admin access key has been successfully reset! You can now log in.',
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}
