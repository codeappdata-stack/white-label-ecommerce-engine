import * as FileSystem from 'expo-file-system/legacy';
import { getApiBaseUrl } from './supabase';

export interface CustomerProfile {
  id: string;
  customerCode?: string;
  name: string;
  phone: string;
  gstin?: string;
  status: 'pending' | 'approved' | 'rejected';
  password?: string;
  registeredAt?: string;
}

const getSessionFile = () => {
  const dir = FileSystem.documentDirectory || FileSystem.cacheDirectory || '';
  return `${dir}customer_session.json`;
};

const WEB_STORAGE_KEY = 'hg_customer_session';

/**
 * Saves customer session to device
 */
export async function saveCustomerSession(customer: CustomerProfile): Promise<void> {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(WEB_STORAGE_KEY, JSON.stringify(customer));
    }

    const filePath = getSessionFile();
    if (filePath) {
      await FileSystem.writeAsStringAsync(filePath, JSON.stringify(customer));
    }
  } catch (err) {
    console.warn('Could not save customer session:', err);
  }
}

/**
 * Loads saved customer session from device
 */
export async function loadCustomerSession(): Promise<CustomerProfile | null> {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const stored = window.localStorage.getItem(WEB_STORAGE_KEY);
      if (stored) return JSON.parse(stored);
    }

    const filePath = getSessionFile();
    if (filePath) {
      const info = await FileSystem.getInfoAsync(filePath);
      if (info.exists) {
        const raw = await FileSystem.readAsStringAsync(filePath);
        return JSON.parse(raw);
      }
    }
  } catch (err) {
    console.warn('Could not load customer session:', err);
  }
  return null;
}

/**
 * Clears customer session (Logout)
 */
export async function clearCustomerSession(): Promise<void> {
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
 * Silently refreshes customer profile from the server to check for admin approval
 */
export async function syncCustomerStatus(phone: string): Promise<CustomerProfile | null> {
  try {
    const cleanPhone = phone.replace(/[^0-9]/g, '').slice(-10);
    const res = await fetch(`${getApiBaseUrl()}/api/customers`);
    if (res.ok) {
      const customers: any[] = await res.json();
      const match = customers.find(
        (c) => (c.phone || '').replace(/[^0-9]/g, '').slice(-10) === cleanPhone
      );
      if (match) {
        const profile: CustomerProfile = {
          id: match.id,
          customerCode: match.customerCode,
          name: match.name,
          phone: match.phone,
          gstin: match.gstin,
          status: match.status,
          password: match.password,
          registeredAt: match.registeredAt,
        };
        await saveCustomerSession(profile);
        return profile;
      }
    }
  } catch {
    // Keep local session if network unavailable
  }
  return null;
}

/**
 * Fetches order history for a specific customer by phone number
 */
export async function fetchCustomerOrders(phone: string): Promise<any[]> {
  try {
    const cleanPhone = phone.replace(/[^0-9]/g, '').slice(-10);
    const res = await fetch(`${getApiBaseUrl()}/api/orders?phone=${cleanPhone}`);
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
      customer: data.customer,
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
    if (data.success && data.customer) {
      await saveCustomerSession(data.customer);
    }
    return data;
  } catch (err: any) {
    return {
      success: false,
      message: err.message || 'Unable to connect to server. Please check your network.',
    };
  }
}
