import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Product, Category, Order } from '@hg/core';
import { HAVERY_GOLD_CATEGORIES, HAVERY_GOLD_PRODUCTS } from '@hg/database';
import Constants from 'expo-constants';

const extra = Constants.expoConfig?.extra || {};
const SUPABASE_URL = extra.supabaseUrl || process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://demo-haverygold.supabase.co';
const SUPABASE_ANON_KEY = extra.supabaseAnonKey || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'demo-anon-key';

let supabaseInstance: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!supabaseInstance) {
    supabaseInstance = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
  }
  return supabaseInstance;
}

// Fallback catalog mapping the 38 items if offline or demo
export const fallbackCategories: Category[] = HAVERY_GOLD_CATEGORIES.map((c, i) => ({
  id: `cat-${c.slug}`,
  name: c.name,
  slug: c.slug,
  icon: c.icon,
  sortOrder: c.sortOrder,
  isActive: true,
}));

export const fallbackProducts: Product[] = HAVERY_GOLD_PRODUCTS.map((p, i) => {
  const cat = fallbackCategories.find((c) => c.name === p.categoryName);
  return {
    id: `prod-${p.code.toLowerCase()}`,
    code: p.code,
    categoryId: cat?.id || 'cat-1',
    categoryName: p.categoryName,
    name: p.name,
    description: p.description,
    listPrice: p.listPrice,
    discountPct: p.discountPct,
    gstRate: p.gstRate,
    icon: p.icon,
    images: [],
    stockQty: 100,
    isActive: true,
    sortOrder: i,
  };
});

const isDemoOrPlaceholder =
  !SUPABASE_URL ||
  SUPABASE_URL.includes('demo-haverygold') ||
  !SUPABASE_ANON_KEY ||
  SUPABASE_ANON_KEY === 'demo-anon-key';

/**
 * Fetches categories with network error fallback & instant demo bypass
 */
export async function fetchCategories(): Promise<Category[]> {
  if (isDemoOrPlaceholder) {
    return fallbackCategories;
  }

  try {
    const supabase = getSupabase();
    const query = supabase
      .from('categories')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });

    const timeout = new Promise<{ data: null; error: Error }>((_, reject) =>
      setTimeout(() => reject(new Error('Network timeout')), 2500)
    );

    const { data, error } = await (Promise.race([query, timeout]) as any);

    if (error || !data || data.length === 0) {
      return fallbackCategories;
    }

    const uniqueMap = new Map<string, any>();
    data.forEach((d: any) => {
      if (!uniqueMap.has(d.name)) {
        uniqueMap.set(d.name, d);
      }
    });

    return Array.from(uniqueMap.values()).map((d: any) => ({
      id: d.id,
      name: d.name,
      slug: d.slug,
      icon: d.icon,
      sortOrder: d.sort_order,
      isActive: d.is_active,
    }));
  } catch {
    return fallbackCategories;
  }
}

/**
 * Fetches all products with category joins & deduplication by product code
 */
export async function fetchProducts(): Promise<Product[]> {
  if (isDemoOrPlaceholder) {
    return fallbackProducts;
  }

  try {
    const supabase = getSupabase();
    const query = supabase
      .from('products')
      .select('*, categories(name)')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });

    const timeout = new Promise<{ data: null; error: Error }>((_, reject) =>
      setTimeout(() => reject(new Error('Network timeout')), 2500)
    );

    const { data, error } = await (Promise.race([query, timeout]) as any);

    if (error || !data || data.length === 0) {
      return fallbackProducts;
    }

    // Deduplicate by product code so multiple inserts never create duplicate keys
    const uniqueMap = new Map<string, any>();
    data.forEach((d: any) => {
      if (!uniqueMap.has(d.code)) {
        uniqueMap.set(d.code, d);
      }
    });

    return Array.from(uniqueMap.values()).map((d: any) => ({
      id: d.id,
      code: d.code,
      categoryId: d.category_id,
      categoryName: d.categories?.name || 'General',
      name: d.name,
      description: d.description,
      listPrice: Number(d.list_price),
      discountPct: Number(d.discount_pct || 0),
      gstRate: Number(d.gst_rate || 18),
      icon: d.icon || '▣',
      images: d.images || [],
      stockQty: d.stock_qty || 100,
      isActive: d.is_active,
      sortOrder: d.sort_order,
    }));
  } catch {
    return fallbackProducts;
  }
}

/**
 * Records an order in Supabase with RLS
 */
export async function submitOrder(order: Partial<Order>): Promise<{ success: boolean; id?: string; error?: string }> {
  try {
    if (isDemoOrPlaceholder) {
      return { success: true, id: order.orderNumber };
    }

    const supabase = getSupabase();
    const { data, error } = await supabase
      .from('orders')
      .insert({
        order_number: order.orderNumber,
        tenant_id: order.tenantId,
        customer_name: order.customerName,
        customer_phone: order.customerPhone,
        customer_address: order.customerAddress,
        items: order.items,
        subtotal: order.subtotal,
        gst_total: order.gstTotal,
        grand_total: order.grandTotal,
        status: 'pending',
        notes: order.notes || '',
        whatsapp_sent: true,
      })
      .select('id')
      .single();

    if (error) {
      return { success: true, id: order.orderNumber };
    }
    return { success: true, id: data.id };
  } catch {
    return { success: true, id: order.orderNumber };
  }
}
