import { createClient, SupabaseClient } from '@supabase/supabase-js';

export const STORAGE_BUCKET = process.env.NEXT_PUBLIC_STORAGE_BUCKET || 'product-media';

function resolveSupabaseUrl(): string {
  return (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '').trim();
}

function resolveServiceRoleKey(): string {
  return (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '').trim();
}

function isDemoOrEmpty(value: string): boolean {
  if (!value) return true;
  const lower = value.toLowerCase();
  return lower.includes('demo-haverygold') || lower.includes('demo-anon') || lower.includes('your-tenant');
}

export function isSupabasePersistenceConfigured(): boolean {
  return !isDemoOrEmpty(resolveSupabaseUrl()) && !isDemoOrEmpty(resolveServiceRoleKey());
}

const supabaseUrl = resolveSupabaseUrl() || 'https://demo-haverygold.supabase.co';
const supabaseAnonKey =
  (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '').trim() ||
  'demo-anon-key';

/**
 * Public browser-safe Supabase client (respects RLS)
 */
export const browserSupabase: SupabaseClient = createClient(supabaseUrl, supabaseAnonKey);

let cachedAdminClient: SupabaseClient | null = null;

/**
 * Server-only administrative Supabase client (bypasses RLS with service role key).
 * Fails closed if invoked client-side or without SUPABASE_SERVICE_ROLE_KEY / SUPABASE_SECRET_KEY.
 */
export function getAdminSupabase(): SupabaseClient {
  if (typeof window !== 'undefined') {
    throw new Error('getAdminSupabase cannot be called in browser context');
  }
  const url = resolveSupabaseUrl();
  const serviceRoleKey = resolveServiceRoleKey();
  if (isDemoOrEmpty(url) || isDemoOrEmpty(serviceRoleKey)) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is required for server administrative operations');
  }
  if (!cachedAdminClient) {
    cachedAdminClient = createClient(url, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }
  return cachedAdminClient;
}
