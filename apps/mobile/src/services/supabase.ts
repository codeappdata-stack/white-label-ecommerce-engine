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
 * Resolves the Admin Panel API base URL dynamically.
 * Enforces configured HTTPS URL in production builds; permits local LAN HTTP in __DEV__.
 */
export function getApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL || (extra.apiUrl as string | undefined);
  if (envUrl && typeof envUrl === 'string' && envUrl.trim()) {
    return envUrl.trim().replace(/\/+$/, '');
  }
  const isDev = typeof __DEV__ !== 'undefined' && __DEV__;
  if (typeof window !== 'undefined' && window.location && window.location.hostname) {
    const proto = !isDev && window.location.protocol !== 'https:' ? 'https:' : window.location.protocol;
    return `${proto}//${window.location.hostname}:3000`;
  }
  const hostUri = Constants.expoConfig?.hostUri || '';
  const hostIp = hostUri ? hostUri.split(':')[0] : '';
  if (isDev && hostIp) {
    return `http://${hostIp}:3000`;
  }
  return 'https://localhost:3000';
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
  imageUrl: c.imageUrl,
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
    brand: p.brand || 'Havery Gold',
    colour: p.colour || (p.categoryName === 'Metal Box' ? 'Silver GI' : 'White / Gold'),
    packing: p.packing || (p.categoryName === 'Metal Box' ? '10 Pcs/Box' : '1 Pc'),
    name: p.name,
    description: p.description,
    listPrice: p.listPrice,
    discountPct: p.discountPct,
    withoutBillDiscountPct: p.withoutBillDiscountPct,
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
      setTimeout(() => reject(new Error('API timeout')), 8000)
    );
    const res = await (Promise.race([apiPromise, timeoutPromise]) as Promise<Response>);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        return data.map((d: any, idx: number) => ({
          id: `cat-${d.slug || idx}`,
          name: d.name,
          slug: d.slug || d.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          icon: d.icon || '▤',
          imageUrl: d.imageUrl && typeof d.imageUrl === 'string' && d.imageUrl.startsWith('/')
            ? `${getApiBaseUrl()}${d.imageUrl}`
            : d.imageUrl || '',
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
      setTimeout(() => reject(new Error('API timeout')), 8000)
    );
    const res = await (Promise.race([apiPromise, timeoutPromise]) as Promise<Response>);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        return data.map((d: any, idx: number) => ({
          id: `prod-${d.code.toLowerCase()}`,
          code: d.code,
          categoryId: `cat-${(d.categoryName || 'General').toLowerCase().replace(/\s+/g, '-')}`,
          categoryName: d.categoryName || 'General',
          brand: d.brand || (d.categoryName === 'CONA' ? 'CONA' : d.categoryName === 'HI-FI' ? 'HI-FI' : 'HG STORE'),
          series: d.series || undefined,
          colour: d.colour || d.color || '',
          packing: d.packing || '',
          name: d.name,
          description: d.description || '',
          listPrice: Number(d.listPrice || d.list_price),
          discountPct: Number(d.discountPct || d.discount_pct || 0),
          withoutBillDiscountPct: d.withoutBillDiscountPct !== undefined ? Number(d.withoutBillDiscountPct) : undefined,
          gstRate: Number(d.gstRate || d.gst_rate || 18),
          icon: d.icon || '▣',
          images: (() => {
            const raw = Array.isArray(d.images) && d.images.length > 0
              ? d.images
              : d.imageUrl ? [d.imageUrl] : [];
            return raw.map((img: string) => {
              if (typeof img === 'string' && img.startsWith('/')) {
                return `${getApiBaseUrl()}${img}`;
              }
              return img;
            });
          })(),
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
export async function submitOrder(
  order: Partial<Order> & { authToken?: string }
): Promise<{ success: boolean; id?: string; error?: string }> {
  const orderNumber = order.orderNumber || `HG-${Date.now().toString().slice(-6)}`;
  const { getCustomerAuthHeaders } = await import('./customerAuth');
  const authHeaders = order.authToken
    ? { Authorization: `Bearer ${order.authToken}` }
    : await getCustomerAuthHeaders();

  try {
    const res = await fetch(`${getApiBaseUrl()}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify({
        orderNumber,
        billingMode: (order as any).billingMode || (Number(order.gstTotal) > 0 ? 'with_bill' : 'without_bill'),
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        customerAddress: order.customerAddress,
        customerGstin: (order as any).customerGstin,
        items: order.items,
        notes: order.notes,
      }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      return { success: false, error: errData.error || `Order rejected (HTTP ${res.status})` };
    }
  } catch (apiErr: any) {
    console.warn('Could not post order to Admin API:', apiErr);
    return { success: false, error: apiErr?.message || 'Network error posting order' };
  }

  return { success: true, id: orderNumber };
}

export interface CustomerBanner {
  id: string;
  title: string;
  subtitle: string;
  badge?: string;
  imageUrl?: string;
  backgroundColor?: string;
  textColor?: string;
  isActive: boolean;
}

export const fallbackBanner: CustomerBanner = {
  id: 'banner-default',
  title: 'Havery Gold Modular Range 2026',
  subtitle: 'Special Wholesale Margin: Flat 62% Off on Modular Switches & Metal Boxes',
  badge: '⚡ SPECIAL WHOLESALE OFFER',
  imageUrl: '',
  backgroundColor: '#c91f31',
  textColor: '#ffffff',
  isActive: true,
};

export async function fetchBanners(): Promise<CustomerBanner[]> {
  try {
    const apiPromise = fetch(`${getApiBaseUrl()}/api/banners`);
    const timeoutPromise = new Promise<Response>((_, reject) =>
      setTimeout(() => reject(new Error('API timeout')), 8000)
    );
    const res = await (Promise.race([apiPromise, timeoutPromise]) as Promise<Response>);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        return data.map((b: any) => ({
          id: b.id || 'banner-1',
          title: b.title || 'Havery Gold Modular Range',
          subtitle: b.subtitle || '',
          badge: b.badge || '⚡ WHOLESALE DEAL',
          imageUrl: b.imageUrl && b.imageUrl.startsWith('/') ? `${getApiBaseUrl()}${b.imageUrl}` : b.imageUrl,
          backgroundColor: b.backgroundColor || '#c91f31',
          textColor: b.textColor || '#ffffff',
          isActive: b.isActive !== undefined ? b.isActive : true,
        }));
      }
    }
  } catch {
    // fallback
  }
  return [fallbackBanner];
}
