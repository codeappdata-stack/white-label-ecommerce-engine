import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://demo-haverygold.supabase.co';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'demo-anon-key';

/**
 * Public browser-safe Supabase client (respects RLS)
 */
export const browserSupabase: SupabaseClient = createClient(supabaseUrl, supabaseAnonKey);

/**
 * Server-only administrative Supabase client (bypasses RLS with service role key).
 * Fails closed if invoked client-side or without SUPABASE_SERVICE_ROLE_KEY configured.
 */
export function getAdminSupabase(): SupabaseClient {
  if (typeof window !== 'undefined') {
    throw new Error('getAdminSupabase cannot be called in browser context');
  }
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is required for server administrative operations');
  }
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
