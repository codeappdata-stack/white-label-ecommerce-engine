import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://demo-haverygold.supabase.co';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'demo-anon-key';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

/**
 * Public browser-safe Supabase client (respects RLS)
 */
export const browserSupabase: SupabaseClient = createClient(supabaseUrl, supabaseAnonKey);

/**
 * Server-only administrative Supabase client (bypasses RLS with service role key)
 */
export function getAdminSupabase(): SupabaseClient {
  const key = serviceRoleKey || supabaseAnonKey;
  return createClient(supabaseUrl, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
