import fs from 'fs';
import path from 'path';
import { HAVERY_GOLD_CATEGORIES, HAVERY_GOLD_PRODUCTS, SeedCategory, SeedProduct } from '@hg/database';

export interface StoreSettings {
  brandName: string;
  whatsappNumber: string;
  primaryColor: string;
}

export interface StoreOrder {
  id: string;
  orderNumber: string;
  billingMode: 'with_bill' | 'without_bill';
  customerName: string;
  customerPhone: string;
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

export interface AppStoreData {
  settings: StoreSettings;
  categories: SeedCategory[];
  products: SeedProduct[];
  orders: StoreOrder[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');

// Ensure data directory exists
function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

// Initial seed data including H2MB12MM
const INITIAL_PRODUCTS: SeedProduct[] = [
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

export function getStore(): AppStoreData {
  ensureDataDir();
  if (!fs.existsSync(STORE_FILE)) {
    const initial: AppStoreData = {
      settings: {
        brandName: 'Havery Gold',
        whatsappNumber: '919876543210',
        primaryColor: '#c91f31',
      },
      categories: HAVERY_GOLD_CATEGORIES,
      products: INITIAL_PRODUCTS,
      orders: [
        {
          id: 'ord-init-1',
          orderNumber: 'HG-849201',
          billingMode: 'with_bill',
          customerName: 'Rajesh Sharma',
          customerPhone: '919876543210',
          customerAddress: 'Shop 12, Electrical Market, Chandni Chowk, Delhi',
          subtotal: 3100.0,
          gstTotal: 558.0,
          grandTotal: 3658.0,
          status: 'pending',
          itemsSummary: 'Premium Gold 4 Way (x2), Metal Box 4MM (x10)',
          createdAt: new Date().toISOString(),
        },
      ],
    };
    fs.writeFileSync(STORE_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }

  try {
    const raw = fs.readFileSync(STORE_FILE, 'utf-8');
    const parsed = JSON.parse(raw);

    // Make sure H2MB12MM exists in products if not already there
    if (!parsed.products.some((p: SeedProduct) => p.code.toUpperCase() === 'H2MB12MM')) {
      parsed.products.push({
        code: 'H2MB12MM',
        categoryName: 'Metal Box',
        name: '12 Module (12MM)',
        listPrice: 240,
        discountPct: 0,
        gstRate: 18,
        icon: '▧',
        description: 'Havery Gold Metal Box 12 Module (12MM)',
      });
      fs.writeFileSync(STORE_FILE, JSON.stringify(parsed, null, 2), 'utf-8');
    }

    return parsed;
  } catch {
    return {
      settings: {
        brandName: 'Havery Gold',
        whatsappNumber: '919876543210',
        primaryColor: '#c91f31',
      },
      categories: HAVERY_GOLD_CATEGORIES,
      products: INITIAL_PRODUCTS,
      orders: [],
    };
  }
}

export function saveStore(data: AppStoreData): void {
  ensureDataDir();
  fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

export function getProducts(): SeedProduct[] {
  return getStore().products;
}

export function saveProduct(product: SeedProduct): SeedProduct[] {
  const store = getStore();
  const existingIdx = store.products.findIndex(
    (p) => p.code.toUpperCase() === product.code.toUpperCase()
  );

  if (existingIdx >= 0) {
    store.products[existingIdx] = product;
  } else {
    store.products.unshift(product);
  }

  saveStore(store);
  return store.products;
}

export function getCategories(): SeedCategory[] {
  return getStore().categories;
}

export function saveCategory(category: SeedCategory): SeedCategory[] {
  const store = getStore();
  const existingIdx = store.categories.findIndex(
    (c) => c.name.toLowerCase() === category.name.toLowerCase() || c.slug === category.slug
  );

  if (existingIdx >= 0) {
    store.categories[existingIdx] = category;
  } else {
    store.categories.push(category);
  }

  saveStore(store);
  return store.categories;
}

export function getOrders(): StoreOrder[] {
  return getStore().orders;
}

export function addOrder(order: Partial<StoreOrder>): StoreOrder {
  const store = getStore();
  const newOrder: StoreOrder = {
    id: `ord-${Date.now()}`,
    orderNumber: order.orderNumber || `HG-${Date.now().toString().slice(-6)}`,
    billingMode: order.billingMode || 'with_bill',
    customerName: order.customerName || 'Anonymous Customer',
    customerPhone: order.customerPhone || '',
    customerAddress: order.customerAddress || 'Address not provided (admin will contact directly)',
    customerGstin: order.customerGstin,
    subtotal: Number(order.subtotal || 0),
    gstTotal: Number(order.gstTotal || 0),
    grandTotal: Number(order.grandTotal || 0),
    status: order.status || 'pending',
    itemsSummary:
      order.itemsSummary ||
      (order.items && Array.isArray(order.items)
        ? order.items.map((it) => `${it.productName || it.productCode} (x${it.quantity})`).join(', ')
        : 'Wholesale items'),
    items: order.items,
    notes: order.notes,
    createdAt: new Date().toISOString(),
  };

  store.orders.unshift(newOrder);
  saveStore(store);
  return newOrder;
}

export function updateOrderStatus(orderId: string, status: StoreOrder['status']): StoreOrder[] {
  const store = getStore();
  const target = store.orders.find((o) => o.id === orderId || o.orderNumber === orderId);
  if (target) {
    target.status = status;
    saveStore(store);
  }
  return store.orders;
}

export function getSettings(): StoreSettings {
  return getStore().settings;
}

export function updateSettings(newSettings: Partial<StoreSettings>): StoreSettings {
  const store = getStore();
  store.settings = { ...store.settings, ...newSettings };
  saveStore(store);

  // Also update tenants/havery-gold/tenant.config.ts if it exists
  try {
    const configPath = path.resolve(process.cwd(), '../../tenants/havery-gold/tenant.config.ts');
    if (fs.existsSync(configPath) && newSettings.whatsappNumber) {
      let content = fs.readFileSync(configPath, 'utf-8');
      content = content.replace(
        /whatsappNumber:\s*['"][0-9]+['"]/,
        `whatsappNumber: '${newSettings.whatsappNumber}'`
      );
      fs.writeFileSync(configPath, content, 'utf-8');
    }
  } catch (err) {
    console.warn('Could not sync tenant.config.ts:', err);
  }

  return store.settings;
}
