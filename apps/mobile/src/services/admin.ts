import { getApiBaseUrl } from './supabase';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';

export interface MobileStoreOrder {
  id: string;
  orderNumber: string;
  customerCode?: string;
  billingMode: 'with_bill' | 'without_bill';
  customerName: string;
  customerPhone: string;
  customerTtNumber?: string;
  customerAddress?: string;
  customerGstin?: string;
  subtotal: number;
  gstTotal: number;
  grandTotal: number;
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
  itemsSummary: string;
  items?: any[];
  notes?: string;
  createdAt: string;
}

export interface MobileStoreSettings {
  brandName: string;
  whatsappNumber: string;
  primaryColor: string;
}

let customApiUrl: string | null = null;
let adminSessionToken: string | null = null;

export function clearAdminSession(): void {
  adminSessionToken = null;
}

export function getAdminAuthHeaders(): Record<string, string> {
  return adminSessionToken ? { Authorization: `Bearer ${adminSessionToken}` } : {};
}

export function setCustomApiUrl(url: string | null) {
  if (!url || !url.trim()) {
    customApiUrl = null;
    return;
  }
  const trimmed = url.trim().replace(/\/+$/, '');
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Invalid API URL format. Enter a valid https:// server address.');
  }
  const isDev = typeof __DEV__ !== 'undefined' && __DEV__;
  const isHttpAllowed =
    isDev &&
    (parsed.protocol === 'http:' || parsed.protocol === 'https:');
  if (parsed.protocol !== 'https:' && !isHttpAllowed) {
    throw new Error('Production API URLs must use HTTPS.');
  }
  customApiUrl = parsed.origin + parsed.pathname.replace(/\/+$/, '');
}

export function getActiveApiUrl(): string {
  return customApiUrl || getApiBaseUrl();
}

async function adminFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers: Record<string, string> = {
    ...getAdminAuthHeaders(),
    ...((init.headers as Record<string, string>) || {}),
  };
  const res = await fetch(input, { ...init, headers });
  if (res.status === 401) {
    adminSessionToken = null;
  }
  return res;
}

export async function verifyAdminAuth(passcode: string): Promise<boolean> {
  try {
    const res = await fetch(`${getActiveApiUrl()}/api/auth`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: passcode }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.success && typeof data.token === 'string') {
        adminSessionToken = data.token;
        return true;
      }
    }
  } catch (err) {
    console.warn('Admin auth API error:', err);
  }
  adminSessionToken = null;
  return false;
}

export async function resetAdminPassword(
  recoveryKey: string,
  newPassword: string
): Promise<{ success: boolean; message?: string; error?: string }> {
  try {
    const res = await fetch(`${getActiveApiUrl()}/api/auth/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recoveryKey, newPassword }),
    });
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err.message || 'Connection error' };
  }
}

export async function fetchAdminOrders(): Promise<MobileStoreOrder[]> {
  const res = await adminFetch(`${getActiveApiUrl()}/api/orders`);
  if (!res.ok) throw new Error(`Failed to fetch orders: ${res.statusText}`);
  return await res.json();
}

export async function updateAdminOrderStatus(
  orderId: string,
  status: MobileStoreOrder['status']
): Promise<boolean> {
  const res = await adminFetch(`${getActiveApiUrl()}/api/orders`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId, status }),
  });
  return res.ok;
}

export async function fetchAdminSettings(): Promise<MobileStoreSettings> {
  const res = await adminFetch(`${getActiveApiUrl()}/api/settings`);
  if (!res.ok) throw new Error(`Failed to fetch settings: ${res.statusText}`);
  return await res.json();
}

export async function updateAdminWhatsAppNumber(whatsappNumber: string): Promise<boolean> {
  const res = await adminFetch(`${getActiveApiUrl()}/api/settings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ whatsappNumber }),
  });
  return res.ok;
}

export async function deleteProductByCode(code: string): Promise<boolean> {
  const res = await adminFetch(`${getActiveApiUrl()}/api/products?code=${encodeURIComponent(code)}`, {
    method: 'DELETE',
  });
  return res.ok;
}

export async function bulkDeleteAdminProducts(codes: string[]): Promise<boolean> {
  try {
    const res = await adminFetch(`${getActiveApiUrl()}/api/products`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ codes }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function saveAdminProduct(product: any): Promise<boolean> {
  const res = await adminFetch(`${getActiveApiUrl()}/api/products`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(product),
  });
  return res.ok;
}

export interface MobileAdminCustomer {
  id: string;
  customerCode?: string;
  name: string;
  phone: string;
  gstin: string;
  status: 'pending' | 'approved' | 'rejected';
  registeredAt: string;
  approvedAt?: string;
}

export async function fetchAdminCustomers(): Promise<MobileAdminCustomer[]> {
  const res = await adminFetch(`${getActiveApiUrl()}/api/customers`);
  if (!res.ok) throw new Error(`Failed to fetch customers: ${res.statusText}`);
  return await res.json();
}

export async function updateAdminCustomerStatus(
  customerId: string,
  status: 'approved' | 'rejected' | 'pending'
): Promise<boolean> {
  const res = await adminFetch(`${getActiveApiUrl()}/api/customers`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ customerId, status }),
  });
  return res.ok;
}

export async function deleteAdminCustomer(customerId: string): Promise<boolean> {
  const res = await adminFetch(`${getActiveApiUrl()}/api/customers?id=${encodeURIComponent(customerId)}`, {
    method: 'DELETE',
  });
  return res.ok;
}

export async function bulkDeleteAdminCustomers(customerIds: string[]): Promise<boolean> {
  try {
    const res = await adminFetch(`${getActiveApiUrl()}/api/customers`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: customerIds }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchAdminBrands(): Promise<{ name: string; slug: string; icon?: string }[]> {
  try {
    const res = await adminFetch(`${getActiveApiUrl()}/api/brands`);
    if (res.ok) {
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    }
  } catch (err) {
    console.warn('Could not fetch brands:', err);
  }
  return [
    { name: 'Havery Gold', slug: 'havery-gold' },
    { name: 'CONA', slug: 'cona' },
    { name: 'HI-FI', slug: 'hi-fi' },
  ];
}

export async function saveAdminBrand(name: string, icon?: string): Promise<boolean> {
  try {
    const res = await adminFetch(`${getActiveApiUrl()}/api/brands`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name.trim(), icon: icon || '🏷️' }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export interface MobileAdminCategory {
  name: string;
  slug: string;
  icon?: string;
  imageUrl?: string;
  sortOrder?: number;
}

export async function fetchAdminCategories(): Promise<MobileAdminCategory[]> {
  try {
    const res = await adminFetch(`${getActiveApiUrl()}/api/categories`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        return data.map((c: any) => ({
          name: c.name,
          slug: c.slug,
          icon: c.icon || '▤',
          imageUrl: c.imageUrl && c.imageUrl.startsWith('/') ? `${getActiveApiUrl()}${c.imageUrl}` : c.imageUrl || '',
          sortOrder: c.sortOrder,
        }));
      }
    }
  } catch (err) {
    console.warn('Could not fetch categories:', err);
  }
  return [];
}

export async function saveAdminCategory(
  category: { name: string; icon?: string; slug?: string; imageUrl?: string; sortOrder?: number },
  oldName?: string
): Promise<boolean> {
  try {
    const res = await adminFetch(`${getActiveApiUrl()}/api/categories`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: category.name.trim(),
        icon: category.icon || '▤',
        slug: category.slug,
        imageUrl: category.imageUrl,
        sortOrder: category.sortOrder,
        oldName,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function deleteAdminCategory(name: string): Promise<boolean> {
  try {
    const res = await adminFetch(`${getActiveApiUrl()}/api/categories?name=${encodeURIComponent(name)}`, {
      method: 'DELETE',
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function bulkDeleteAdminCategories(names: string[]): Promise<boolean> {
  try {
    const res = await adminFetch(`${getActiveApiUrl()}/api/categories`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ names }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export interface MobileAdminBanner {
  id: string;
  title: string;
  subtitle: string;
  badge?: string;
  imageUrl?: string;
  backgroundColor?: string;
  textColor?: string;
  isActive: boolean;
  sortOrder?: number;
}

export async function fetchAdminBanners(): Promise<MobileAdminBanner[]> {
  try {
    const res = await adminFetch(`${getActiveApiUrl()}/api/banners`);
    if (res.ok) {
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    }
  } catch (err) {
    console.warn('Could not fetch banners:', err);
  }
  return [];
}

export async function saveAdminBanner(banner: Partial<MobileAdminBanner> & { title: string }): Promise<boolean> {
  try {
    const res = await adminFetch(`${getActiveApiUrl()}/api/banners`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(banner),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function deleteAdminBanner(id: string): Promise<boolean> {
  try {
    const res = await adminFetch(`${getActiveApiUrl()}/api/banners?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function uploadAdminImage(base64: string, filename?: string): Promise<string | null> {
  try {
    const res = await adminFetch(`${getActiveApiUrl()}/api/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        base64,
        filename: filename || `product-${Date.now()}.jpg`,
        fileType: 'image/jpeg',
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.url) {
        return data.url.startsWith('/') ? `${getActiveApiUrl()}${data.url}` : data.url;
      }
    }
  } catch (err) {
    console.warn('Image upload error:', err);
  }
  return null;
}

export interface BulkImportResult {
  success: boolean;
  count?: number;
  importedCount?: number;
  ignoredCount?: number;
  updatedCount?: number;
  imported?: any[];
  ignored?: { code: string; name: string; reason: string }[];
  updated?: any[];
  message?: string;
  error?: string;
}

export async function bulkUploadAdminFile(
  fileUri: string,
  fileName: string,
  mimeType?: string,
  mode: 'skip' | 'update' = 'skip'
): Promise<BulkImportResult> {
  try {
    const formData = new FormData();
    formData.append('file', {
      uri: fileUri,
      name: fileName,
      type: mimeType || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    } as any);
    formData.append('mode', mode);

    const res = await adminFetch(`${getActiveApiUrl()}/api/products/bulk?mode=${mode}`, {
      method: 'POST',
      body: formData,
    });

    const data = await res.json();
    if (res.ok && data.success) {
      return {
        success: true,
        count: data.importedCount !== undefined ? data.importedCount : data.count,
        importedCount: data.importedCount,
        ignoredCount: data.ignoredCount,
        updatedCount: data.updatedCount,
        imported: data.imported,
        ignored: data.ignored,
        updated: data.updated,
        message: data.message,
      };
    }
    return { success: false, error: data.error || 'Failed to import file' };
  } catch (err: any) {
    return { success: false, error: err.message || 'Network error uploading file' };
  }
}

export async function bulkImportAdminProducts(
  products: any[],
  mode: 'skip' | 'update' = 'skip'
): Promise<BulkImportResult> {
  try {
    const res = await adminFetch(`${getActiveApiUrl()}/api/products/bulk`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ products, mode }),
    });

    const data = await res.json();
    if (res.ok && data.success) {
      return {
        success: true,
        count: data.importedCount !== undefined ? data.importedCount : data.count,
        importedCount: data.importedCount,
        ignoredCount: data.ignoredCount,
        updatedCount: data.updatedCount,
        imported: data.imported,
        ignored: data.ignored,
        updated: data.updated,
        message: data.message,
      };
    }
    return { success: false, error: data.error || 'Failed to import products' };
  } catch (err: any) {
    return { success: false, error: err.message || 'Network error importing products' };
  }
}

export async function exportAdminProducts(
  format: 'xlsx' | 'csv' = 'xlsx'
): Promise<{ success: boolean; filePath?: string; error?: string }> {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const fileName = `havery_gold_products_catalog_${today}.${format}`;
    const fileUri = `${FileSystem.cacheDirectory}${fileName}`;

    const downloadRes = await FileSystem.downloadAsync(
      `${getActiveApiUrl()}/api/products/bulk?action=export&format=${format}`,
      fileUri,
      { headers: getAdminAuthHeaders() }
    );

    if (downloadRes.status === 200) {
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(downloadRes.uri, {
          mimeType:
            format === 'xlsx'
              ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
              : 'text/csv',
          dialogTitle: 'Export Havery Gold Product Catalog',
          UTI:
            format === 'xlsx'
              ? 'org.openxmlformats.spreadsheetml.sheet'
              : 'public.comma-separated-values-text',
        });
      }
      return { success: true, filePath: downloadRes.uri };
    }
    return { success: false, error: `Failed to download file from server (Status ${downloadRes.status})` };
  } catch (err: any) {
    console.warn('Export catalog error:', err);
    return { success: false, error: err.message || 'Error exporting catalog' };
  }
}
