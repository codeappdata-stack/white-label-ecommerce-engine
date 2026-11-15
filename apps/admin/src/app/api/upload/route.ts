import { NextRequest, NextResponse } from 'next/server';
import { SignedUploadRequestSchema } from '@hg/core';
import { getAdminSupabase } from '@/lib/supabase';
import { activeTenantConfig } from '@/lib/tenant';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // 1. Input Validation with Zod
    const parseResult = SignedUploadRequestSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        { error: 'Invalid file upload request', details: parseResult.error.format() },
        { status: 400 }
      );
    }

    const { filename, fileType, fileSize } = parseResult.data;

    // 2. Validate maximum file size (5MB)
    if (fileSize > 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'File size exceeds maximum permitted limit of 5MB' },
        { status: 400 }
      );
    }

    // 3. Generate sanitized path
    const extension = filename.split('.').pop() || 'png';
    const cleanBasename = filename
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]/g, '-');
    const storagePath = `products/${Date.now()}-${cleanBasename}.${extension}`;

    const bucketName = activeTenantConfig.supabase.storageBucket || 'product-media';
    const supabase = getAdminSupabase();

    // 4. Request signed upload URL from Supabase Storage
    const { data, error } = await supabase.storage
      .from(bucketName)
      .createSignedUploadUrl(storagePath);

    if (error) {
      return NextResponse.json(
        {
          error: 'Failed to create signed upload URL',
          message: error.message,
          hint: 'Ensure Supabase storage bucket "product-media" exists and service role key is configured.',
        },
        { status: 500 }
      );
    }

    // 5. Compute permanent public URL for the file once uploaded
    const { data: publicUrlData } = supabase.storage
      .from(bucketName)
      .getPublicUrl(storagePath);

    return NextResponse.json({
      success: true,
      signedUrl: data.signedUrl,
      token: data.token,
      path: data.path,
      publicUrl: publicUrlData.publicUrl,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: 'Internal server error during upload preparation', message: err.message },
      { status: 500 }
    );
  }
}
