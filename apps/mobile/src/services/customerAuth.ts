import * as FileSystem from 'expo-file-system/legacy';
import { getApiBaseUrl } from './supabase';

export interface CustomerProfile {
  id: string;
  customerCode?: string;
  name: string;
  phone: string;
  gstin?: string;
  status: 'pending' | 'approved' | 'rejected';
  registeredAt?: string;
}

interface PersistedCustomerSession {
  customer: CustomerProfile;
  token?: string;
}

const getSessionFile = () => {
  const dir = FileSystem.cacheDirectory || FileSystem.documentDirectory || '';
  return `${dir}customer_session.json`;
};

const WEB_STORAGE_KEY = 'hg_customer_session';
let cachedCustomerToken: string | null = null;

function sanitizeProfile(raw: any): CustomerProfile | null {
  if (!raw || typeof raw !== 'object' || !raw.id || !raw.phone) return null;
  return {
    id: String(raw.id),
    customerCode: raw.customerCode ? String(raw.customerCode) : undefined,
    name: String(raw.name || ''),
    phone: String(raw.phone),
    gstin: raw.gstin ? String(raw.gstin) : undefined,
    status: raw.status === 'approved' || raw.status === 'rejected' ? raw.status : 'pending',
    registeredAt: raw.registeredAt ? String(raw.registeredAt) : undefined,
  };
}

export async function getCustomerAuthHeaders(): Promise<Record<string, string>> {
  if (cachedCustomerToken) {
    return { Authorization: `Bearer ${cachedCustomerToken}` };
  }
  await loadCustomerSession();
  return cachedCustomerToken ? { Authorization: `Bearer ${cachedCustomerToken}` } : {};
}

/**
 * Saves customer profile and signed token without plaintext passwords.
 */
export async function saveCustomerSession(
  customer: CustomerProfile,
  token?: string
): Promise<void> {
  const safeCustomer = sanitizeProfile(customer);
  if (!safeCustomer) return;
  if (token) cachedCustomerToken = token;

  const payload: PersistedCustomerSession = {
    customer: safeCustomer,
    token: token || cachedCustomerToken || undefined,
  };

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(WEB_STORAGE_KEY, JSON.stringify(payload));
    }

    const filePath = getSessionFile();
    if (filePath) {
      await FileSystem.writeAsStringAsync(filePath, JSON.stringify(payload));
    }
  } catch (err) {
    console.warn('Could not save customer session:', err);
  }
}

/**
 * Loads saved customer session from device.
 */
export async function loadCustomerSession(): Promise<CustomerProfile | null> {
  try {
    let parsed: any = null;
    if (typeof window !== 'undefined' && window.localStorage) {
      const stored = window.localStorage.getItem(WEB_STORAGE_KEY);
      if (stored) parsed = JSON.parse(stored);
    }

    if (!parsed) {
      const filePath = getSessionFile();
      if (filePath) {
        const info = await FileSystem.getInfoAsync(filePath);
        if (info.exists) {
          const raw = await FileSystem.readAsStringAsync(filePath);
          parsed = JSON.parse(raw);
        }
      }
    }

    if (!parsed) return null;
    if (parsed.customer) {
      cachedCustomerToken = typeof parsed.token === 'string' ? parsed.token : null;
      return sanitizeProfile(parsed.customer);
    }
    // Legacy format migration: strip password and return clean profile
    return sanitizeProfile(parsed);
  } catch (err) {
    console.warn('Could not load customer session:', err);
  }
  return null;
}

/**
 * Clears customer session (Logout)
 */
export async function clearCustomerSession(): Promise<void> {
  cachedCustomerToken = null;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(WEB_STORAGE_KEY);
    }

    const filePath = getSessionFile();
    if (filePath) {
      const info = await FileSystem.getInfoAsync(filePath);
      if (info.exists) {
        await FileSystem.deleteAsync(filePath, { idempotent: true });
      }
    }
  } catch (err) {
    console.warn('Could not clear customer session:', err);
  }
}

/**
 * Silently refreshes only the signed-in customer's own profile status via /api/customers/me.
 * Clears stored session if server rejects/revokes the token.
 */
export async function syncCustomerStatus(_phone?: string): Promise<CustomerProfile | null> {
  const existing = await loadCustomerSession();
  const headers = await getCustomerAuthHeaders();
  if (!headers.Authorization) {
    return existing;
  }

  try {
    const res = await fetch(`${getApiBaseUrl()}/api/customers/me`, { headers });
    if (res.status === 401 || res.status === 403) {
      await clearCustomerSession();
      return null;
    }
    if (res.ok) {
      const data = await res.json();
      const profile = sanitizeProfile(data?.customer);
      if (profile) {
        await saveCustomerSession(profile);
        return profile;
      }
    }
  } catch {
    // Keep local session if network unavailable
  }
  return existing;
}

/**
 * Fetches order history scoped to the authenticated customer.
 */
export async function fetchCustomerOrders(_phone?: string): Promise<any[]> {
  try {
    const headers = await getCustomerAuthHeaders();
    if (!headers.Authorization) return [];
    const res = await fetch(`${getApiBaseUrl()}/api/orders`, { headers });
    if (res.status === 401) {
      await clearCustomerSession();
      return [];
    }
    if (res.ok) {
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    }
  } catch (err) {
    console.warn('Could not fetch customer orders:', err);
  }
  return [];
}

/**
 * Registers a new customer
 */
export async function registerCustomer(params: {
  name: string;
  phone: string;
  gstin?: string;
}): Promise<{
  success: boolean;
  customer?: CustomerProfile;
  defaultPassword?: string;
  message?: string;
}> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/customers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    const data = await res.json();
    if (!res.ok) {
      return { success: false, message: data.error || 'Registration failed' };
    }

    return {
      success: true,
      customer: sanitizeProfile(data.customer) || undefined,
      defaultPassword: data.defaultPassword,
      message: data.message,
    };
  } catch (err: any) {
    return {
      success: false,
      message: err.message || 'Unable to connect to server. Please check your network.',
    };
  }
}

/**
 * Logs in customer with Phone and Password
 */
export async function loginCustomer(
  phone: string,
  password: string
): Promise<{
  success: boolean;
  customer?: CustomerProfile;
  message: string;
}> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/customers/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, password }),
    });

    const data = await res.json();
    if (res.ok && data.success && data.customer) {
      const safe = sanitizeProfile(data.customer);
      if (safe) {
        await saveCustomerSession(safe, data.token);
        return { success: true, customer: safe, message: data.message || 'Login successful' };
      }
    }
    return { success: false, message: data.message || 'Login failed' };
  } catch (err: any) {
    return {
      success: false,
      message: err.message || 'Unable to connect to server. Please check your network.',
    };
  }
}
