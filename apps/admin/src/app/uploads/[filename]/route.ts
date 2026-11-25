import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';
import { NextResponse } from 'next/server';
import { corsHeadersFor } from '@/lib/security';

const UPLOAD_DIR = path.resolve(process.cwd(), 'public', 'uploads');
const SAFE_FILENAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,120}\.(jpg|jpeg|png|webp)$/i;

const MIME_TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

export async function GET(
  req: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const corsHeaders = corsHeadersFor(req, 'GET, OPTIONS');
  try {
    const { filename } = await context.params;
    const safeFilename = path.basename(filename);

    if (!SAFE_FILENAME_RE.test(safeFilename) || safeFilename.includes('..')) {
      return new NextResponse('Invalid filename', { status: 400, headers: corsHeaders });
    }

    const filePath = path.resolve(UPLOAD_DIR, safeFilename);
    if (!filePath.startsWith(UPLOAD_DIR + path.sep)) {
      return new NextResponse('Forbidden', { status: 403, headers: corsHeaders });
    }

    const stat = await fs.promises.stat(filePath).catch(() => null);
    if (!stat || !stat.isFile()) {
      return new NextResponse('Image not found', { status: 404, headers: corsHeaders });
    }

    const ext = path.extname(safeFilename).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const nodeStream = fs.createReadStream(filePath);
    const webStream = Readable.toWeb(nodeStream) as ReadableStream;

    return new NextResponse(webStream, {
      headers: {
        ...corsHeaders,
        'Content-Type': contentType,
        'Content-Length': String(stat.size),
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Content-Security-Policy': "sandbox; default-src 'none'",
      },
    });
  } catch {
    return new NextResponse('Error serving file', { status: 500, headers: corsHeaders });
  }
}
