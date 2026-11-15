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
const fallbackCategories: Category[] = HAVERY_GOLD_CATEGORIES.map((c, i) => ({
  id: `cat-${i + 1}`,
  name: c.name,
  slug: c.slug,
  icon: c.icon,
  sortOrder: c.sortOrder,
  isActive: true,
}));

const fallbackProducts: Product[] = HAVERY_GOLD_PRODUCTS.map((p, i) => {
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

/**
 * Fetches categories with network error fallback
 */
export async function fetchCategories(): Promise<Category[]> {
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });

    if (error || !data || data.length === 0) {
      return fallbackCategories;
    }

    return data.map((d: any) => ({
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
 * Fetches all products with category joins
 */
export async function fetchProducts(): Promise<Product[]> {
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from('products')
      .select('*, categories(name)')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });

    if (error || !data || data.length === 0) {
      return fallbackProducts;
    }

    return data.map((d: any) => ({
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
      console.warn('Supabase order insert warning:', error.message);
      return { success: true, id: order.orderNumber }; // Still allow client flow
    }
    return { success: true, id: data.id };
  } catch (err: any) {
    console.warn('Submit order fallback:', err.message);
    return { success: true, id: order.orderNumber };
  }
}
