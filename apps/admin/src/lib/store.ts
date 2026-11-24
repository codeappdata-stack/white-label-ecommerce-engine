import fs from 'fs';
import path from 'path';
import { HAVERY_GOLD_CATEGORIES, HAVERY_GOLD_PRODUCTS, SeedCategory, SeedProduct } from '@hg/database';

export interface StoreSettings {
  brandName: string;
  whatsappNumber: string;
  primaryColor: string;
  adminPassword?: string;
}

export interface StoreOrder {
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

export interface StoreCustomer {
  id: string;
  customerCode?: string;
  name: string;
  phone: string;
  gstin: string;
  password: string; // First 4 letters of name (UPPERCASE) + first 4 digits of phone
  status: 'pending' | 'approved' | 'rejected';
  registeredAt: string;
  approvedAt?: string;
}

export interface StoreBrand {
  name: string;
  slug: string;
  alias?: string;
  icon?: string;
  imageUrl?: string;
  sortOrder?: number;
}

export interface StoreBanner {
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

export interface AppStoreData {
  settings: StoreSettings;
  categories: SeedCategory[];
  brands: StoreBrand[];
  banners?: StoreBanner[];
  products: SeedProduct[];
  orders: StoreOrder[];
  customers: StoreCustomer[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export const INITIAL_BANNERS: StoreBanner[] = [
  {
    id: 'banner-1',
    title: 'HG Store Modular Range 2026',
    subtitle: 'Special Wholesale Margin: Flat 62% Off on Modular Switches & Metal Boxes',
    badge: '⚡ SPECIAL WHOLESALE OFFER',
    imageUrl: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=1200&auto=format&fit=crop&q=80',
    backgroundColor: '#c91f31',
    textColor: '#ffffff',
    isActive: true,
    sortOrder: 1,
  },
];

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
    description: 'HG Store Metal Box 12 Module (12MM)',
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
        adminPassword: process.env.ADMIN_PASSWORD || 'admin123',
      },
      categories: HAVERY_GOLD_CATEGORIES,
      brands: [
        { name: 'Havery Gold', slug: 'havery-gold', icon: '▣', sortOrder: 1 },
        { name: 'CONA', slug: 'cona', icon: '▤', sortOrder: 2 },
        { name: 'HI-FI', slug: 'hi-fi', icon: '▤', sortOrder: 3 },
      ],
      banners: INITIAL_BANNERS,
      products: INITIAL_PRODUCTS,
      orders: [
        {
          id: 'ord-init-1',
          orderNumber: 'HG-849201',
          billingMode: 'with_bill',
          customerName: 'Rajesh Sharma',
          customerPhone: '919876543210',
          customerTtNumber: '4821',
          customerAddress: 'Shop 12, Electrical Market, Chandni Chowk, Delhi',
          subtotal: 3100.0,
          gstTotal: 558.0,
          grandTotal: 3658.0,
          status: 'pending',
          itemsSummary: 'Premium Gold 4 Way (x2), Metal Box 4MM (x10)',
          createdAt: new Date().toISOString(),
        },
      ],
      customers: [
        {
          id: 'cust-demo-1',
          name: 'Rajesh Sharma',
          phone: '9876543210',
          gstin: '29ABCDE1234F1Z5',
          password: 'RAJE9876',
          status: 'approved',
          registeredAt: new Date().toISOString(),
          approvedAt: new Date().toISOString(),
        },
      ],
    };
    fs.writeFileSync(STORE_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }

  try {
    const raw = fs.readFileSync(STORE_FILE, 'utf-8');
    const parsed = JSON.parse(raw);

    if (!parsed.settings) {
      parsed.settings = {
        brandName: 'Havery Gold',
        whatsappNumber: '919876543210',
        primaryColor: '#c91f31',
        adminPassword: 'admin123',
      };
    }
    if (!parsed.settings.adminPassword) {
      parsed.settings.adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
    }

    if (!parsed.customers || !Array.isArray(parsed.customers)) {
      parsed.customers = [
        {
          id: 'cust-demo-1',
          name: 'Rajesh Sharma',
          phone: '9876543210',
          gstin: '29ABCDE1234F1Z5',
          password: 'RAJE9876',
          status: 'approved',
          registeredAt: new Date().toISOString(),
          approvedAt: new Date().toISOString(),
        },
      ];
      fs.writeFileSync(STORE_FILE, JSON.stringify(parsed, null, 2), 'utf-8');
    }

    if (!parsed.brands || !Array.isArray(parsed.brands)) {
      parsed.brands = [
        { name: 'Havery Gold', slug: 'havery-gold', icon: '▣', sortOrder: 1 },
        { name: 'CONA', slug: 'cona', icon: '▤', sortOrder: 2 },
        { name: 'HI-FI', slug: 'hi-fi', icon: '▤', sortOrder: 3 },
      ];
      fs.writeFileSync(STORE_FILE, JSON.stringify(parsed, null, 2), 'utf-8');
    }

    if (!parsed.banners || !Array.isArray(parsed.banners)) {
      parsed.banners = [...INITIAL_BANNERS];
      fs.writeFileSync(STORE_FILE, JSON.stringify(parsed, null, 2), 'utf-8');
    }

    // Ensure every customer has a unique customerCode (e.g. HG-CUST-1001)
    if (parsed.customers && Array.isArray(parsed.customers)) {
      let maxSeq = 1000;
      let hasMissing = false;
      parsed.customers.forEach((c: StoreCustomer) => {
        if (c.customerCode) {
          const match = c.customerCode.match(/(\d+)$/);
          if (match && match[1]) {
            const num = parseInt(match[1], 10);
            if (num > maxSeq) maxSeq = num;
          }
        }
      });
      parsed.customers.forEach((c: StoreCustomer) => {
        if (!c.customerCode) {
          maxSeq += 1;
          c.customerCode = `HG-CUST-${maxSeq}`;
          hasMissing = true;
        }
      });
      if (hasMissing) {
        fs.writeFileSync(STORE_FILE, JSON.stringify(parsed, null, 2), 'utf-8');
      }
    }

    // Link customerCode to past orders if missing
    if (parsed.orders && Array.isArray(parsed.orders) && parsed.customers) {
      let ordersUpdated = false;
      parsed.orders.forEach((o: StoreOrder) => {
        if (!o.customerCode && o.customerPhone) {
          const cleanP = o.customerPhone.replace(/[^0-9]/g, '').slice(-10);
          const matched = parsed.customers.find(
            (c: StoreCustomer) => c.phone && c.phone.replace(/[^0-9]/g, '').slice(-10) === cleanP
          );
          if (matched && matched.customerCode) {
            o.customerCode = matched.customerCode;
            ordersUpdated = true;
          }
        }
      });
      if (ordersUpdated) {
        fs.writeFileSync(STORE_FILE, JSON.stringify(parsed, null, 2), 'utf-8');
      }
    }

    return parsed;
  } catch {
    return {
      settings: {
        brandName: 'Havery Gold',
        whatsappNumber: '919876543210',
        primaryColor: '#c91f31',
        adminPassword: 'admin123',
      },
      categories: HAVERY_GOLD_CATEGORIES,
      brands: [
        { name: 'Havery Gold', slug: 'havery-gold', icon: '▣', sortOrder: 1 },
        { name: 'CONA', slug: 'cona', icon: '▤', sortOrder: 2 },
        { name: 'HI-FI', slug: 'hi-fi', icon: '▤', sortOrder: 3 },
      ],
      banners: INITIAL_BANNERS,
      products: INITIAL_PRODUCTS,
      orders: [],
      customers: [
        {
          id: 'cust-demo-1',
          name: 'Rajesh Sharma',
          phone: '9876543210',
          gstin: '29ABCDE1234F1Z5',
          password: 'RAJE9876',
          status: 'approved',
          registeredAt: new Date().toISOString(),
          approvedAt: new Date().toISOString(),
        },
      ],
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

  // Auto-register category if not existing
  if (product.categoryName && product.categoryName.trim()) {
    const catName = product.categoryName.trim();
    const hasCategory = store.categories.some(
      (c) => c.name.toLowerCase() === catName.toLowerCase()
    );
    if (!hasCategory) {
      store.categories.push({
        name: catName,
        slug: catName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        icon: '▤',
        sortOrder: store.categories.length + 1,
      });
    }
  }

  saveStore(store);
  return store.products;
}

export function deleteProduct(code: string): SeedProduct[] {
  return bulkDeleteProducts([code]);
}

export function bulkDeleteProducts(codes: string[]): SeedProduct[] {
  const store = getStore();
  const set = new Set(codes.map((c) => c.trim().toUpperCase()));
  store.products = store.products.filter(
    (p) => !set.has(p.code.toUpperCase())
  );
  saveStore(store);
  return store.products;
}

export interface BulkSaveResult {
  products: SeedProduct[];
  importedCount: number;
  ignoredCount: number;
  updatedCount: number;
  imported: SeedProduct[];
  ignored: { code: string; name: string; reason: string }[];
  updated: SeedProduct[];
}

export function bulkSaveProducts(
  products: SeedProduct[],
  mode: 'skip' | 'update' = 'skip'
): BulkSaveResult {
  const store = getStore();
  const imported: SeedProduct[] = [];
  const ignored: { code: string; name: string; reason: string }[] = [];
  const updated: SeedProduct[] = [];

  // Track seen codes within this file/batch to prevent duplicate insertions from within the same file
  const seenBatchCodes = new Set<string>();

  for (const item of products) {
    if (!item.code || !item.name) continue;
    const upperCode = item.code.trim().toUpperCase();

    // Check if the uploaded file itself has duplicate entries for this code
    if (seenBatchCodes.has(upperCode)) {
      ignored.push({
        code: item.code,
        name: item.name,
        reason: 'Duplicate product code repeated inside uploaded file',
      });
      continue;
    }
    seenBatchCodes.add(upperCode);

    const existingIdx = store.products.findIndex(
      (p) => p.code.trim().toUpperCase() === upperCode
    );

    if (existingIdx >= 0) {
      const existingItem = store.products[existingIdx]!;
      if (mode === 'update') {
        // Update prices, discounts, and attributes
        const updatedItem: SeedProduct = {
          ...existingItem,
          ...item,
          series: item.series !== undefined && item.series !== '' ? item.series : existingItem.series,
          brandAlias: item.brandAlias !== undefined && item.brandAlias !== '' ? item.brandAlias : (existingItem as any).brandAlias,
          seriesAlias: item.seriesAlias !== undefined && item.seriesAlias !== '' ? item.seriesAlias : (existingItem as any).seriesAlias,
          images:
            item.images && item.images.length > 0
              ? item.images
              : existingItem.images,
        };
        store.products[existingIdx] = updatedItem;
        updated.push(updatedItem);
      } else {
        // Default 'skip' mode: DO NOT rewrite, ignore item as it is already present
        ignored.push({
          code: item.code,
          name: item.name,
          reason: 'Product already present in catalog',
        });
      }
    } else {
      // New product
      store.products.push(item);
      imported.push(item);
    }
  }

  saveStore(store);

  return {
    products: store.products,
    importedCount: imported.length,
    ignoredCount: ignored.length,
    updatedCount: updated.length,
    imported,
    ignored,
    updated,
  };
}

export function getCategories(): SeedCategory[] {
  return getStore().categories;
}

export function saveCategory(category: SeedCategory, oldName?: string): SeedCategory[] {
  const store = getStore();
  const searchName = (oldName || category.name).trim().toLowerCase();
  const existingIdx = store.categories.findIndex(
    (c) => c.name.toLowerCase() === searchName || c.slug === category.slug
  );

  const prevName = existingIdx >= 0 ? store.categories[existingIdx]?.name || null : null;

  if (existingIdx >= 0) {
    store.categories[existingIdx] = {
      ...store.categories[existingIdx],
      ...category,
      imageUrl: category.imageUrl !== undefined ? category.imageUrl : store.categories[existingIdx]?.imageUrl,
    };
  } else {
    store.categories.push(category);
  }

  // If category name was renamed, cascade update products' categoryName
  if (prevName && prevName.toLowerCase() !== category.name.trim().toLowerCase()) {
    store.products.forEach((p) => {
      if (p.categoryName && p.categoryName.toLowerCase() === prevName.toLowerCase()) {
        p.categoryName = category.name.trim();
      }
    });
  }

  saveStore(store);
  return store.categories;
}

export function deleteCategory(nameOrSlug: string): SeedCategory[] {
  return bulkDeleteCategories([nameOrSlug]);
}

export function bulkDeleteCategories(namesOrSlugs: string[]): SeedCategory[] {
  const store = getStore();
  const targets = new Set(namesOrSlugs.map((s) => s.trim().toLowerCase()));
  store.categories = store.categories.filter(
    (c) => !targets.has(c.name.toLowerCase()) && !targets.has(c.slug.toLowerCase())
  );
  // Clear deleted category association from products
  store.products.forEach((p) => {
    if (p.categoryName && targets.has(p.categoryName.trim().toLowerCase())) {
      p.categoryName = 'Uncategorized';
    }
  });
  saveStore(store);
  return store.categories;
}

export function getBanners(): StoreBanner[] {
  const store = getStore();
  if (!store.banners || store.banners.length === 0) {
    store.banners = [...INITIAL_BANNERS];
    saveStore(store);
  }
  return store.banners;
}

export function saveBanner(banner: Partial<StoreBanner> & { title: string }): StoreBanner[] {
  const store = getStore();
  if (!store.banners) store.banners = [...INITIAL_BANNERS];

  const id = banner.id || `banner-${Date.now()}`;
  const newBanner: StoreBanner = {
    id,
    title: banner.title.trim(),
    subtitle: banner.subtitle || '',
    badge: banner.badge || '⚡ SPECIAL OFFER',
    imageUrl: banner.imageUrl || '',
    backgroundColor: banner.backgroundColor || '#c91f31',
    textColor: banner.textColor || '#ffffff',
    isActive: banner.isActive !== undefined ? banner.isActive : true,
    sortOrder: banner.sortOrder || 1,
  };

  const existingIdx = store.banners.findIndex((b) => b.id === id);
  if (existingIdx >= 0) {
    store.banners[existingIdx] = newBanner;
  } else {
    store.banners.unshift(newBanner);
  }

  saveStore(store);
  return store.banners;
}

export function deleteBanner(id: string): StoreBanner[] {
  const store = getStore();
  if (!store.banners) return [];
  store.banners = store.banners.filter((b) => b.id !== id);
  saveStore(store);
  return store.banners;
}

export const INITIAL_BRANDS: StoreBrand[] = [
  { name: 'Havery Gold', slug: 'havery-gold', alias: 'HG', icon: '▣', sortOrder: 1 },
  { name: 'CONA', slug: 'cona', alias: 'C', icon: '▤', sortOrder: 2 },
  { name: 'HI-FI', slug: 'hi-fi', alias: 'H', icon: '▤', sortOrder: 3 },
];

export function getBrands(): StoreBrand[] {
  const store = getStore();
  if (!store.brands || store.brands.length === 0) {
    store.brands = [...INITIAL_BRANDS];
    saveStore(store);
  }
  return store.brands;
}

export function saveBrand(brand: {
  name: string;
  alias?: string;
  icon?: string;
  imageUrl?: string;
  slug?: string;
  sortOrder?: number;
  oldName?: string;
}): StoreBrand[] {
  const store = getStore();
  if (!store.brands) store.brands = [...INITIAL_BRANDS];

  const cleanName = brand.name.trim();
  const slug = brand.slug?.trim() || cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const lookupName = (brand.oldName || cleanName).toLowerCase();
  const existingIdx = store.brands.findIndex(
    (b) => b.name.toLowerCase() === lookupName || (brand.oldName ? b.slug === slug : false)
  );

  const cleanAlias = brand.alias?.trim() || '';

  const newBrand: StoreBrand = {
    name: cleanName,
    slug,
    alias: cleanAlias || undefined,
    icon: brand.icon || '🏷️',
    imageUrl: brand.imageUrl || '',
    sortOrder: typeof brand.sortOrder === 'number' ? brand.sortOrder : store.brands.length + 1,
  };

  if (existingIdx >= 0 && store.brands) {
    const oldBrandName = store.brands[existingIdx]?.name || cleanName;
    store.brands[existingIdx] = newBrand;
    // Cascade brand name or alias change to products
    if (store.products) {
      store.products.forEach((p) => {
        if (p.brand && (p.brand.toLowerCase() === oldBrandName.toLowerCase() || p.brand.toLowerCase() === cleanName.toLowerCase())) {
          if (oldBrandName.toLowerCase() !== cleanName.toLowerCase()) {
            p.brand = cleanName;
          }
          if (cleanAlias) {
            (p as any).brandAlias = cleanAlias;
          }
        }
      });
    }
  } else {
    store.brands.push(newBrand);
  }

  saveStore(store);
  return store.brands;
}

export function deleteBrand(name: string): StoreBrand[] {
  const store = getStore();
  if (!store.brands) return [];
  const target = name.trim().toLowerCase();
  store.brands = store.brands.filter(
    (b) => b.name.toLowerCase() !== target && b.slug !== target
  );
  saveStore(store);
  return store.brands;
}

export function bulkDeleteBrands(names: string[]): StoreBrand[] {
  const store = getStore();
  if (!store.brands) return [];
  const targets = new Set(names.map((n) => n.trim().toLowerCase()));
  store.brands = store.brands.filter(
    (b) => !targets.has(b.name.toLowerCase()) && !targets.has(b.slug.toLowerCase())
  );
  saveStore(store);
  return store.brands;
}

export function getOrders(): StoreOrder[] {
  return getStore().orders;
}

export function addOrder(order: Partial<StoreOrder>): StoreOrder {
  const store = getStore();
  const orderNumber = order.orderNumber || `HG-${Date.now().toString().slice(-6)}`;

  // Strict deduplication: if this orderNumber already exists, update & return it without duplicate insertion
  const existingOrder = store.orders.find((o) => o.orderNumber === orderNumber);
  if (existingOrder) {
    existingOrder.customerName = order.customerName || existingOrder.customerName;
    existingOrder.customerPhone = order.customerPhone || existingOrder.customerPhone;
    if (order.customerTtNumber) existingOrder.customerTtNumber = order.customerTtNumber;
    if (order.customerCode) existingOrder.customerCode = order.customerCode;
    saveStore(store);
    return existingOrder;
  }

  let customerCode = order.customerCode;
  if (!customerCode && order.customerPhone) {
    const cleanP = order.customerPhone.replace(/[^0-9]/g, '').slice(-10);
    const matched = store.customers?.find(
      (c) => c.phone && c.phone.replace(/[^0-9]/g, '').slice(-10) === cleanP
    );
    if (matched && matched.customerCode) {
      customerCode = matched.customerCode;
    }
  }

  const newOrder: StoreOrder = {
    id: `ord-${Date.now()}`,
    orderNumber,
    customerCode: customerCode || undefined,
    billingMode: order.billingMode || 'with_bill',
    customerName: order.customerName || 'Anonymous Customer',
    customerPhone: order.customerPhone || '',
    customerTtNumber: order.customerTtNumber || undefined,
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

  // Sync to tenants/havery-gold/tenant.config.ts if it exists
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

/**
 * Customer Default Password Rule:
 * First 4 letters of customer name (UPPERCASE) + first 4 digits of mobile number
 * Example: Name "Rajesh Sharma", Mobile "9876543210" -> "RAJE9876"
 */
export function generateDefaultPassword(name: string, phone: string): string {
  const lettersOnly = name.replace(/[^a-zA-Z]/g, '').toUpperCase();
  const namePart = lettersOnly.length >= 4 ? lettersOnly.slice(0, 4) : lettersOnly.padEnd(4, 'X');
  const digitsOnly = phone.replace(/[^0-9]/g, '');
  const localDigits =
    digitsOnly.length > 10 && digitsOnly.startsWith('91') ? digitsOnly.slice(2) : digitsOnly;
  const phonePart = localDigits.length >= 4 ? localDigits.slice(0, 4) : localDigits.padEnd(4, '0');
  return `${namePart}${phonePart}`;
}

export function getCustomers(): StoreCustomer[] {
  const store = getStore();
  return store.customers || [];
}

export function generateCustomerCode(existingCustomers: StoreCustomer[] = []): string {
  let maxSeq = 1000;
  for (const c of existingCustomers) {
    if (c.customerCode) {
      const match = c.customerCode.match(/(\d+)$/);
      if (match && match[1]) {
        const num = parseInt(match[1], 10);
        if (num > maxSeq) maxSeq = num;
      }
    }
  }
  return `HG-CUST-${maxSeq + 1}`;
}

export function registerCustomer(data: {
  name: string;
  phone: string;
  gstin?: string;
}): { customer: StoreCustomer; isNew: boolean } {
  const store = getStore();
  if (!store.customers) store.customers = [];

  const cleanPhone = data.phone.replace(/[^0-9]/g, '');
  const localDigits =
    cleanPhone.length > 10 && cleanPhone.startsWith('91') ? cleanPhone.slice(2) : cleanPhone;

  const defaultPassword = generateDefaultPassword(data.name, data.phone);

  const existingIdx = store.customers.findIndex((c) => {
    const cp = c.phone.replace(/[^0-9]/g, '');
    const cLocal = cp.length > 10 && cp.startsWith('91') ? cp.slice(2) : cp;
    return cLocal === localDigits;
  });

  if (existingIdx >= 0 && store.customers[existingIdx]) {
    const existing = store.customers[existingIdx]!;
    existing.name = data.name.trim();
    if (data.gstin) existing.gstin = data.gstin.trim().toUpperCase();
    existing.password = defaultPassword;
    if (!existing.customerCode) {
      existing.customerCode = generateCustomerCode(store.customers);
    }
    saveStore(store);
    return { customer: existing, isNew: false };
  }

  const newCustomer: StoreCustomer = {
    id: `cust-${Date.now()}`,
    customerCode: generateCustomerCode(store.customers),
    name: data.name.trim(),
    phone: cleanPhone,
    gstin: (data.gstin || '').trim().toUpperCase(),
    password: defaultPassword,
    status: 'pending', // Requires admin approval!
    registeredAt: new Date().toISOString(),
  };

  store.customers.unshift(newCustomer);
  saveStore(store);
  return { customer: newCustomer, isNew: true };
}

export function updateCustomerStatus(
  customerId: string,
  status: 'approved' | 'rejected' | 'pending'
): StoreCustomer[] {
  const store = getStore();
  const target = store.customers.find(
    (c) => c.id === customerId || c.phone.replace(/[^0-9]/g, '') === customerId.replace(/[^0-9]/g, '')
  );

  if (target) {
    target.status = status;
    if (status === 'approved') {
      target.approvedAt = new Date().toISOString();
    }
    saveStore(store);
  }

  return store.customers;
}

export function verifyCustomerLogin(
  phone: string,
  passwordAttempt: string
): { success: boolean; customer?: StoreCustomer; message: string } {
  const store = getStore();
  const cleanPhone = phone.replace(/[^0-9]/g, '');
  const localDigits =
    cleanPhone.length > 10 && cleanPhone.startsWith('91') ? cleanPhone.slice(2) : cleanPhone;

  const customer = (store.customers || []).find((c) => {
    const cp = c.phone.replace(/[^0-9]/g, '');
    const cLocal = cp.length > 10 && cp.startsWith('91') ? cp.slice(2) : cp;
    return cLocal === localDigits;
  });

  if (!customer) {
    return {
      success: false,
      message: 'Mobile number not found. Please tap "Register New Account" first.',
    };
  }

  const expectedPass = generateDefaultPassword(customer.name, customer.phone).toUpperCase();
  const inputPass = (passwordAttempt || '').trim().toUpperCase();
  const storedPass = (customer.password || '').trim().toUpperCase();

  const isPasswordCorrect = inputPass === storedPass || inputPass === expectedPass;

  if (!isPasswordCorrect) {
    return {
      success: false,
      message: 'Incorrect password. Please check your password and try again.',
    };
  }

  if (customer.status === 'pending') {
    return {
      success: false,
      customer,
      message:
        'Your registration is currently PENDING Admin approval. Once approved by Havery Gold Admin, your login will activate automatically.',
    };
  }

  if (customer.status === 'rejected') {
    return {
      success: false,
      customer,
      message: 'Your registration was rejected by Admin. Please contact support.',
    };
  }

  return {
    success: true,
    customer,
    message: 'Login successful',
  };
}

export function deleteCustomer(customerId: string): StoreCustomer[] {
  return bulkDeleteCustomers([customerId]);
}

export function bulkDeleteCustomers(customerIds: string[]): StoreCustomer[] {
  const store = getStore();
  const set = new Set(customerIds.map((id) => id.trim()));
  store.customers = (store.customers || []).filter((c) => !set.has(c.id));
  saveStore(store);
  return store.customers;
}
