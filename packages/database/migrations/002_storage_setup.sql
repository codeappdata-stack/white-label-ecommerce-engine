-- ==============================================================================
-- Schema Migration 002: Storage Bucket Setup & Security Policies
-- Bucket: product-media
-- ==============================================================================

-- Create public storage bucket (raster images only; SVG disallowed to prevent inline script XSS)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'product-media',
    'product-media',
    true,
    5242880, -- 5 MB limit
    ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
    public = true,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

-- RLS for Storage: Public Read
CREATE POLICY "Public Read Product Images"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (bucket_id = 'product-media');

-- RLS for Storage: Admin Upload
CREATE POLICY "Admin Upload Product Images"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'product-media' AND
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);

-- RLS for Storage: Admin Update
CREATE POLICY "Admin Update Product Images"
ON storage.objects FOR UPDATE
TO authenticated
USING (
    bucket_id = 'product-media' AND
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);

-- RLS for Storage: Admin Delete
CREATE POLICY "Admin Delete Product Images"
ON storage.objects FOR DELETE
TO authenticated
USING (
    bucket_id = 'product-media' AND
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);
