import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { NextResponse } from 'next/server';
import { jsonError, requireAdminAuth } from '@/lib/auth';
import { corsHeadersFor } from '@/lib/security';
import { getAdminSupabase, isSupabasePersistenceConfigured, STORAGE_BUCKET } from '@/lib/supabase';
import { activeTenantConfig } from '@/lib/tenant';

const METHODS = 'POST, OPTIONS';
const UPLOAD_DIR = path.resolve(process.cwd(), 'public', 'uploads');
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const CONTENT_TYPES: Record<'.jpg' | '.png' | '.webp', string> = {
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

function ensureUploadDir() {
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
}

/**
 * Verifies raster image magic bytes for JPEG, PNG, or WebP (rejects SVG/HTML/executables).
 */
function detectRasterImageExtension(buffer: Buffer): '.jpg' | '.png' | '.webp' | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return '.jpg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return '.png';
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return '.webp';
  }

  return null;
}

export async function OPTIONS(req: Request) {
  return NextResponse.json({}, { headers: corsHeadersFor(req, METHODS) });
}

export async function POST(req: Request) {
  const auth = await requireAdminAuth(req, METHODS);
  if (!auth.ok) return auth.response;

  try {
    const contentLengthHeader = req.headers.get('content-length');
    const contentLength = contentLengthHeader ? parseInt(contentLengthHeader, 10) : 0;
    if (Number.isFinite(contentLength) && contentLength > MAX_UPLOAD_BYTES + 1024 * 1024) {
      return NextResponse.json(
        { error: 'File payload exceeds the 5MB upload limit' },
        { status: 413, headers: auth.corsHeaders }
      );
    }

    const contentType = req.headers.get('content-type') || '';
    let buffer: Buffer;

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const file = formData.get('file') as File | null;
      if (!file) {
        return NextResponse.json(
          { error: 'No file provided' },
          { status: 400, headers: auth.corsHeaders }
        );
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        return NextResponse.json(
          { error: 'File exceeds 5MB upload size limit' },
          { status: 413, headers: auth.corsHeaders }
        );
      }
      const arrayBuffer = await file.arrayBuffer();
      buffer = Buffer.from(arrayBuffer);
    } else {
      const body = await req.json();
      const base64 = typeof body?.base64 === 'string' ? body.base64 : '';
      if (!base64 || base64.length > MAX_UPLOAD_BYTES * 1.5) {
        return NextResponse.json(
          { error: 'Missing or oversized image data (max 5MB)' },
          { status: 400, headers: auth.corsHeaders }
        );
      }
      const cleanBase64 = base64.replace(/^data:image\/[a-zA-Z+.-]+;base64,/, '');
      buffer = Buffer.from(cleanBase64, 'base64');
    }

    if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: 'Uploaded file must be non-empty and under 5MB' },
        { status: 400, headers: auth.corsHeaders }
      );
    }

    const ext = detectRasterImageExtension(buffer);
    if (!ext) {
      return NextResponse.json(
        { error: 'Unsupported or invalid image content. Only JPEG, PNG, and WebP raster images are allowed.' },
        { status: 400, headers: auth.corsHeaders }
      );
    }

    const safeName = `${crypto.randomUUID()}${ext}`;

    if (isSupabasePersistenceConfigured()) {
      const supabase = getAdminSupabase();
      const tenantPrefix = (activeTenantConfig.id || 'havery-gold').replace(/[^a-z0-9-_]/gi, '');
      const objectPath = `${tenantPrefix}/${safeName}`;
      const mimeType = CONTENT_TYPES[ext];

      let { error: uploadError } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(objectPath, buffer, { contentType: mimeType, upsert: false });

      if (uploadError && /not found/i.test(uploadError.message || '')) {
        await supabase.storage.createBucket(STORAGE_BUCKET, {
          public: true,
          fileSizeLimit: MAX_UPLOAD_BYTES,
          allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
        });
        const retry = await supabase.storage
          .from(STORAGE_BUCKET)
          .upload(objectPath, buffer, { contentType: mimeType, upsert: false });
        uploadError = retry.error;
      }

      if (uploadError) {
        console.error('[HG Upload] Supabase storage error:', uploadError.message);
        return NextResponse.json(
          { error: 'Cloud image upload failed' },
          { status: 503, headers: auth.corsHeaders }
        );
      }

      const { data: pub } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(objectPath);
      return NextResponse.json({ success: true, url: pub.publicUrl }, { headers: auth.corsHeaders });
    }

    ensureUploadDir();
    const filePath = path.join(UPLOAD_DIR, safeName);
    await fs.promises.writeFile(filePath, buffer, { mode: 0o644 });

    return NextResponse.json({ success: true, url: `/uploads/${safeName}` }, { headers: auth.corsHeaders });
  } catch (err) {
    return jsonError(err, req, METHODS, 'Upload failed');
  }
}
