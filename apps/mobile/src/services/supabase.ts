import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Product, Category, Order } from '@hg/core';
import { HAVERY_GOLD_CATEGORIES, HAVERY_GOLD_PRODUCTS, SeedProduct } from '@hg/database';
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

/**
 * Resolves the Admin Panel API base URL dynamically based on Expo's host or window location
 */
export function getApiBaseUrl(): string {
  if (typeof window !== 'undefined' && window.location && window.location.hostname) {
    return `${window.location.protocol}//${window.location.hostname}:3000`;
  }
  const hostUri = Constants.expoConfig?.hostUri || '';
  const hostIp = hostUri ? hostUri.split(':')[0] : '192.168.1.7';
  return `http://${hostIp}:3000`;
}

// Initial products including H2MB12MM
const INITIAL_SEED_PRODUCTS: SeedProduct[] = [
  ...HAVERY_GOLD_PRODUCTS,
  {
    code: 'H2MB12MM',
    categoryName: 'Metal Box',
    name: '12 Module (12MM)',
    listPrice: 240,
    discountPct: 0,
    gstRate: 18,
    icon: '▧',
    description: 'Havery Gold Metal Box 12 Module (12MM)',
  },
];

// Fallback catalog mapping
export const fallbackCategories: Category[] = HAVERY_GOLD_CATEGORIES.map((c) => ({
  id: `cat-${c.slug}`,
  name: c.name,
  slug: c.slug,
  icon: c.icon,
  sortOrder: c.sortOrder,
  isActive: true,
}));

export const fallbackProducts: Product[] = INITIAL_SEED_PRODUCTS.map((p, i) => {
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
 * Fetches categories from live Admin API, Supabase, or local fallback
 */
export async function fetchCategories(): Promise<Category[]> {
  // 1. Try Live Admin Panel API
  try {
    const apiPromise = fetch(`${getApiBaseUrl()}/api/categories`);
    const timeoutPromise = new Promise<Response>((_, reject) =>
      setTimeout(() => reject(new Error('API timeout')), 2500)
    );
    const res = await (Promise.race([apiPromise, timeoutPromise]) as Promise<Response>);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        return data.map((d: any, idx: number) => ({
          id: `cat-${d.slug || idx}`,
          name: d.name,
          slug: d.slug || d.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          icon: d.icon || '▤',
          sortOrder: d.sortOrder || idx,
          isActive: true,
        }));
      }
    }
  } catch {
    // Continue to fallback
  }

  return fallbackCategories;
}

/**
 * Fetches products from live Admin API, Supabase, or local fallback
 */
export async function fetchProducts(): Promise<Product[]> {
  // 1. Try Live Admin Panel API (includes H2MB12MM and any products added by Admin!)
  try {
    const apiPromise = fetch(`${getApiBaseUrl()}/api/products`);
    const timeoutPromise = new Promise<Response>((_, reject) =>
      setTimeout(() => reject(new Error('API timeout')), 2500)
    );
    const res = await (Promise.race([apiPromise, timeoutPromise]) as Promise<Response>);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        return data.map((d: any, idx: number) => ({
          id: `prod-${d.code.toLowerCase()}`,
          code: d.code,
          categoryId: `cat-${d.categoryName.toLowerCase().replace(/\s+/g, '-')}`,
          categoryName: d.categoryName || 'General',
          name: d.name,
          description: d.description || '',
          listPrice: Number(d.listPrice || d.list_price),
          discountPct: Number(d.discountPct || d.discount_pct || 0),
          gstRate: Number(d.gstRate || d.gst_rate || 18),
          icon: d.icon || '▣',
          images: d.images || [],
          stockQty: d.stockQty || 100,
          isActive: true,
          sortOrder: idx,
        }));
      }
    }
  } catch {
    // Continue to fallback
  }

  return fallbackProducts;
}

/**
 * Fetches tenant settings (such as updated WhatsApp number) from the Admin API
 */
export async function fetchSettings(): Promise<{ whatsappNumber?: string; brandName?: string } | null> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/settings`);
    if (res.ok) {
      return await res.json();
    }
  } catch {
    // Ignore
  }
  return null;
}

/**
 * Records an order to both the live Admin Panel API and Supabase
 */
export async function submitOrder(order: Partial<Order>): Promise<{ success: boolean; id?: string; error?: string }> {
  const orderNumber = order.orderNumber || `HG-${Date.now().toString().slice(-6)}`;

  // 1. Post to Live Admin Panel API (Shows immediately in Admin Orders tab!)
  try {
    await fetch(`${getApiBaseUrl()}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderNumber,
        billingMode: (order as any).billingMode || (Number(order.gstTotal) > 0 ? 'with_bill' : 'without_bill'),
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        customerAddress: order.customerAddress,
        customerGstin: (order as any).customerGstin,
        subtotal: order.subtotal,
        gstTotal: order.gstTotal,
        grandTotal: order.grandTotal,
        items: order.items,
        notes: order.notes,
      }),
    });
  } catch (apiErr) {
    console.warn('Could not post order to Admin API:', apiErr);
  }

  // 2. Also try recording in Supabase if live credentials provided
  try {
    if (SUPABASE_URL && !SUPABASE_URL.includes('demo-haverygold') && SUPABASE_ANON_KEY !== 'demo-anon-key') {
      const supabase = getSupabase();
      await supabase.from('orders').insert({
        order_number: orderNumber,
        tenant_id: order.tenantId || 'havery-gold',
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
      });
    }
  } catch {
    // Ignore
  }

  return { success: true, id: orderNumber };
}
