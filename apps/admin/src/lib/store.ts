import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { calculateItemPricing, round2 } from '@hg/core';
import { HAVERY_GOLD_CATEGORIES, HAVERY_GOLD_PRODUCTS, SeedCategory, SeedProduct } from '@hg/database';
import {
  generateRandomCustomerPassword,
  hashPassword,
  isHashedPassword,
  verifyPassword,
  writeFileAtomic,
} from './security';

export interface StoreSettings {
  brandName: string;
  whatsappNumber: string;
  primaryColor: string;
  adminPassword?: string;
}

export interface PublicStoreSettings {
  brandName: string;
  whatsappNumber: string;
  primaryColor: string;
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
  password: string; // Stored salted scrypt$ hash
  status: 'pending' | 'approved' | 'rejected';
  registeredAt: string;
  approvedAt?: string;
}

export type PublicCustomer = Omit<StoreCustomer, 'password'>;

export function sanitizeCustomer(c: StoreCustomer): PublicCustomer {
  const { password: _omitted, ...safe } = c;
  return safe;
}

export class StoreError extends Error {
  statusCode: number;
  code: string;
  constructor(message: string, statusCode = 400, code = 'STORE_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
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
    const initialRawAdmin =
      process.env.ADMIN_PASSWORD?.trim() || crypto.randomBytes(9).toString('base64url');
    if (!process.env.ADMIN_PASSWORD?.trim()) {
      console.warn(
        `[HG Store] Initialized new store.json with generated bootstrap admin access key: ${initialRawAdmin} (please change after first login)`
      );
    }
    const initial: AppStoreData = {
      settings: {
        brandName: 'Havery Gold',
        whatsappNumber: '919876543210',
        primaryColor: '#c91f31',
        adminPassword: hashPassword(initialRawAdmin),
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
      customers: [],
    };
    writeFileAtomic(STORE_FILE, JSON.stringify(initial, null, 2));
    return initial;
  }

  let parsed: AppStoreData;
  try {
    const raw = fs.readFileSync(STORE_FILE, 'utf-8');
    parsed = JSON.parse(raw) as AppStoreData;
  } catch (err: any) {
    console.error('[HG Store] Failed to read or parse store.json:', err?.message || err);
    throw new StoreError('Data store is temporarily unavailable or corrupted.', 503, 'STORE_UNAVAILABLE');
  }

  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.products) || !Array.isArray(parsed.orders)) {
    throw new StoreError('Data store structure is invalid.', 503, 'STORE_INVALID');
  }

  let migrated = false;

  if (!parsed.settings) {
    const rawAdmin = process.env.ADMIN_PASSWORD?.trim() || crypto.randomBytes(9).toString('base64url');
    parsed.settings = {
      brandName: 'Havery Gold',
      whatsappNumber: '919876543210',
      primaryColor: '#c91f31',
      adminPassword: hashPassword(rawAdmin),
    };
    migrated = true;
  }

  if (!parsed.settings.adminPassword) {
    const rawAdmin = process.env.ADMIN_PASSWORD?.trim() || crypto.randomBytes(9).toString('base64url');
    parsed.settings.adminPassword = hashPassword(rawAdmin);
    migrated = true;
  } else if (!isHashedPassword(parsed.settings.adminPassword)) {
    parsed.settings.adminPassword = hashPassword(parsed.settings.adminPassword);
    migrated = true;
  }

  if (!parsed.customers || !Array.isArray(parsed.customers)) {
    parsed.customers = [];
    migrated = true;
  } else {
    for (const c of parsed.customers) {
      if (c.password && !isHashedPassword(c.password)) {
        c.password = hashPassword(c.password, true);
        migrated = true;
      } else if (!c.password) {
        c.password = hashPassword(generateRandomCustomerPassword(), true);
        migrated = true;
      }
    }
  }

  if (!parsed.brands || !Array.isArray(parsed.brands)) {
    parsed.brands = [
      { name: 'Havery Gold', slug: 'havery-gold', icon: '▣', sortOrder: 1 },
      { name: 'CONA', slug: 'cona', icon: '▤', sortOrder: 2 },
      { name: 'HI-FI', slug: 'hi-fi', icon: '▤', sortOrder: 3 },
    ];
    migrated = true;
  }

  if (!parsed.banners || !Array.isArray(parsed.banners)) {
    parsed.banners = [...INITIAL_BANNERS];
    migrated = true;
  }

  // Ensure every customer has a unique customerCode (e.g. HG-CUST-1001)
  if (parsed.customers.length > 0) {
    let maxSeq = 1000;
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
        migrated = true;
      }
    });
  }

  // Link customerCode to past orders if missing
  if (parsed.orders.length > 0 && parsed.customers.length > 0) {
    parsed.orders.forEach((o: StoreOrder) => {
      if (!o.customerCode && o.customerPhone) {
        const cleanP = o.customerPhone.replace(/[^0-9]/g, '').slice(-10);
        const matched = parsed.customers.find(
          (c: StoreCustomer) => c.phone && c.phone.replace(/[^0-9]/g, '').slice(-10) === cleanP
        );
        if (matched && matched.customerCode) {
          o.customerCode = matched.customerCode;
          migrated = true;
        }
      }
    });
  }

  if (migrated) {
    writeFileAtomic(STORE_FILE, JSON.stringify(parsed, null, 2));
  }

  return parsed;
}

export function saveStore(data: AppStoreData): void {
  ensureDataDir();
  writeFileAtomic(STORE_FILE, JSON.stringify(data, null, 2));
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

function normalizeLast10(phone: string): string {
  return String(phone || '').replace(/[^0-9]/g, '').slice(-10);
}

export function addOrder(
  order: Partial<StoreOrder>,
  actorContext?: { role: 'admin' | 'customer'; customerPhone?: string; customerCode?: string }
): StoreOrder {
  const store = getStore();
  const billingMode: 'with_bill' | 'without_bill' =
    order.billingMode === 'without_bill' ? 'without_bill' : 'with_bill';

  const rawItems = Array.isArray(order.items) ? order.items : [];
  if (rawItems.length === 0 || rawItems.length > 500) {
    throw new StoreError('Order must contain between 1 and 500 items.', 400, 'INVALID_ITEMS');
  }

  const customerPhoneClean = normalizeLast10(actorContext?.customerPhone || order.customerPhone || '');
  if (customerPhoneClean.length < 10) {
    throw new StoreError('Valid customer phone number is required.', 400, 'INVALID_PHONE');
  }

  const orderNumber =
    order.orderNumber && /^[A-Z0-9-]{4,30}$/i.test(order.orderNumber.trim())
      ? order.orderNumber.trim()
      : `HG-${Date.now().toString().slice(-6)}`;

  const existingOrder = store.orders.find((o) => o.orderNumber === orderNumber);
  if (existingOrder) {
    const existingPhone = normalizeLast10(existingOrder.customerPhone);
    const sameOwner = existingPhone === customerPhoneClean;
    if (!sameOwner && actorContext?.role !== 'admin') {
      throw new StoreError('Order number already exists.', 409, 'ORDER_COLLISION');
    }
    if (existingOrder.status !== 'pending' && actorContext?.role !== 'admin') {
      throw new StoreError('Processed orders cannot be modified.', 409, 'ORDER_LOCKED');
    }
    if (order.customerTtNumber) existingOrder.customerTtNumber = String(order.customerTtNumber).slice(0, 40);
    saveStore(store);
    return existingOrder;
  }

  // Build catalog lookup for authoritative server-side pricing
  const catalogByCode = new Map<string, SeedProduct>();
  for (const p of store.products) {
    const codeKey = p.code.trim().toUpperCase();
    catalogByCode.set(codeKey, p);
    catalogByCode.set(`PROD-${codeKey}`, p);
  }

  let serverSubtotal = 0;
  let serverGstTotal = 0;
  let serverGrandTotal = 0;

  const verifiedItems = rawItems.map((rawIt: any) => {
    const codeKey = String(rawIt.productCode || rawIt.code || rawIt.productId || '').trim().toUpperCase();
    const catProd = catalogByCode.get(codeKey);
    if (!catProd) {
      throw new StoreError(`Unknown catalog product: ${codeKey || 'missing'}`, 400, 'UNKNOWN_PRODUCT');
    }
    const qty = Math.floor(Number(rawIt.quantity || rawIt.qty || 0));
    if (!Number.isFinite(qty) || qty < 1 || qty > 100000) {
      throw new StoreError(`Invalid quantity for product ${catProd.code}.`, 400, 'INVALID_QUANTITY');
    }

    const catalogDiscount =
      billingMode === 'without_bill' && catProd.withoutBillDiscountPct !== undefined
        ? Number(catProd.withoutBillDiscountPct)
        : Number(catProd.discountPct || 0);
    const catalogGst = Number(catProd.gstRate ?? 18);
    const pricing = calculateItemPricing(Number(catProd.listPrice), catalogDiscount, catalogGst, billingMode);

    serverSubtotal += round2(pricing.netPrice * qty);
    serverGstTotal += round2(pricing.gstAmount * qty);
    serverGrandTotal += round2(pricing.finalPrice * qty);

    return {
      productId: `prod-${catProd.code.toLowerCase()}`,
      productCode: catProd.code,
      productName: catProd.name,
      categoryName: catProd.categoryName || 'General',
      brand: catProd.brand || 'HG STORE',
      brandAlias: (catProd as any).brandAlias,
      series: (catProd as any).series,
      seriesAlias: (catProd as any).seriesAlias,
      description: catProd.description || catProd.name,
      quantity: qty,
      listPrice: pricing.listPrice,
      discountPct: pricing.discountPct,
      netPrice: pricing.netPrice,
      gstRate: pricing.gstRate,
      gstAmount: pricing.gstAmount,
      finalPrice: pricing.finalPrice,
    };
  });

  serverSubtotal = billingMode === 'without_bill' ? round2(serverGrandTotal) : round2(serverSubtotal);
  serverGstTotal = billingMode === 'without_bill' ? 0 : round2(serverGstTotal);
  serverGrandTotal = round2(serverGrandTotal);

  let customerCode = actorContext?.customerCode || order.customerCode;
  if (!customerCode) {
    const matched = store.customers?.find((c) => normalizeLast10(c.phone) === customerPhoneClean);
    if (matched?.customerCode) customerCode = matched.customerCode;
  }

  const safePhone = String(actorContext?.customerPhone || order.customerPhone || '').replace(/[^0-9]/g, '');

  const newOrder: StoreOrder = {
    id: `ord-${crypto.randomUUID()}`,
    orderNumber,
    customerCode: customerCode || undefined,
    billingMode,
    customerName: String(order.customerName || 'Wholesale Customer').trim().slice(0, 120),
    customerPhone: safePhone,
    customerTtNumber: order.customerTtNumber ? String(order.customerTtNumber).trim().slice(0, 40) : undefined,
    customerAddress:
      String(order.customerAddress || '').trim().slice(0, 300) ||
      'Address not provided (admin will contact directly)',
    customerGstin: order.customerGstin ? String(order.customerGstin).trim().toUpperCase().slice(0, 20) : undefined,
    subtotal: serverSubtotal,
    gstTotal: serverGstTotal,
    grandTotal: serverGrandTotal,
    status: 'pending',
    itemsSummary: verifiedItems.map((it) => `${it.productName} (x${it.quantity})`).join(', '),
    items: verifiedItems,
    notes: order.notes ? String(order.notes).trim().slice(0, 500) : undefined,
    createdAt: new Date().toISOString(),
  };

  store.orders.unshift(newOrder);
  saveStore(store);
  return newOrder;
}

export function updateOrderStatus(orderId: string, status: StoreOrder['status']): StoreOrder[] {
  const store = getStore();
  const allowed: StoreOrder['status'][] = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];
  if (!allowed.includes(status)) {
    throw new StoreError('Invalid order status.', 400, 'INVALID_STATUS');
  }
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

export function getPublicSettings(): PublicStoreSettings {
  const s = getStore().settings;
  return {
    brandName: s.brandName,
    whatsappNumber: s.whatsappNumber,
    primaryColor: s.primaryColor,
  };
}

export function verifyAdminCredential(passwordAttempt: string): boolean {
  const settings = getStore().settings;
  if (!settings.adminPassword) return false;
  return verifyPassword(passwordAttempt, settings.adminPassword);
}

export function updateAdminPassword(newPassword: string): void {
  const clean = newPassword.trim();
  if (clean.length < 8) {
    throw new StoreError('New password must be at least 8 characters long.', 400, 'WEAK_PASSWORD');
  }
  const store = getStore();
  store.settings.adminPassword = hashPassword(clean);
  saveStore(store);
}

export function updateSettings(newSettings: Partial<PublicStoreSettings>): PublicStoreSettings {
  const store = getStore();
  if (typeof newSettings.brandName === 'string' && newSettings.brandName.trim().length >= 2) {
    store.settings.brandName = newSettings.brandName.trim().slice(0, 100);
  }
  if (typeof newSettings.whatsappNumber === 'string') {
    const cleanPhone = newSettings.whatsappNumber.replace(/[^0-9]/g, '');
    if (!/^[0-9]{10,15}$/.test(cleanPhone)) {
      throw new StoreError('WhatsApp number must be 10-15 digits.', 400, 'INVALID_WHATSAPP');
    }
    store.settings.whatsappNumber = cleanPhone;
  }
  if (typeof newSettings.primaryColor === 'string') {
    if (!/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(newSettings.primaryColor.trim())) {
      throw new StoreError('Primary color must be a valid hex code.', 400, 'INVALID_COLOR');
    }
    store.settings.primaryColor = newSettings.primaryColor.trim();
  }
  saveStore(store);
  return {
    brandName: store.settings.brandName,
    whatsappNumber: store.settings.whatsappNumber,
    primaryColor: store.settings.primaryColor,
  };
}

export function getCustomers(): PublicCustomer[] {
  const store = getStore();
  return (store.customers || []).map(sanitizeCustomer);
}

export function findCustomerByIdInternal(id: string): StoreCustomer | undefined {
  const store = getStore();
  return (store.customers || []).find((c) => c.id === id);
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
}): { customer: PublicCustomer; defaultPassword: string; isNew: boolean } {
  const store = getStore();
  if (!store.customers) store.customers = [];

  const cleanName = String(data.name || '').trim().slice(0, 120);
  if (cleanName.length < 2) {
    throw new StoreError('Customer name must be at least 2 characters.', 400, 'INVALID_NAME');
  }

  const cleanPhone = String(data.phone || '').replace(/[^0-9]/g, '');
  if (cleanPhone.length < 10 || cleanPhone.length > 15) {
    throw new StoreError('Enter a valid 10-15 digit mobile number.', 400, 'INVALID_PHONE');
  }

  const localDigits =
    cleanPhone.length > 10 && cleanPhone.startsWith('91') ? cleanPhone.slice(2) : cleanPhone.slice(-10);

  const existingIdx = store.customers.findIndex((c) => {
    const cp = c.phone.replace(/[^0-9]/g, '');
    const cLocal = cp.length > 10 && cp.startsWith('91') ? cp.slice(2) : cp.slice(-10);
    return cLocal === localDigits;
  });

  if (existingIdx >= 0) {
    throw new StoreError(
      'An account with this mobile number already exists. Please log in or contact Admin.',
      409,
      'PHONE_EXISTS'
    );
  }

  const rawPassword = generateRandomCustomerPassword();

  const newCustomer: StoreCustomer = {
    id: `cust-${crypto.randomUUID()}`,
    customerCode: generateCustomerCode(store.customers),
    name: cleanName,
    phone: cleanPhone,
    gstin: (data.gstin || '').trim().toUpperCase().slice(0, 20),
    password: hashPassword(rawPassword, true),
    status: 'pending',
    registeredAt: new Date().toISOString(),
  };

  store.customers.unshift(newCustomer);
  saveStore(store);
  return { customer: sanitizeCustomer(newCustomer), defaultPassword: rawPassword, isNew: true };
}

export function updateCustomerStatus(
  customerId: string,
  status: 'approved' | 'rejected' | 'pending'
): PublicCustomer[] {
  const allowed: Array<'approved' | 'rejected' | 'pending'> = ['approved', 'rejected', 'pending'];
  if (!allowed.includes(status)) {
    throw new StoreError('Invalid customer status.', 400, 'INVALID_STATUS');
  }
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

  return store.customers.map(sanitizeCustomer);
}

export function verifyCustomerLogin(
  phone: string,
  passwordAttempt: string
): {
  success: boolean;
  status?: 'pending' | 'approved' | 'rejected';
  customer?: PublicCustomer;
  internalCustomer?: StoreCustomer;
  message: string;
} {
  const store = getStore();
  const cleanPhone = String(phone || '').replace(/[^0-9]/g, '');
  const localDigits =
    cleanPhone.length > 10 && cleanPhone.startsWith('91') ? cleanPhone.slice(2) : cleanPhone.slice(-10);

  const customer = (store.customers || []).find((c) => {
    const cp = c.phone.replace(/[^0-9]/g, '');
    const cLocal = cp.length > 10 && cp.startsWith('91') ? cp.slice(2) : cp.slice(-10);
    return cLocal === localDigits;
  });

  if (!customer || !verifyPassword(passwordAttempt || '', customer.password || '', { caseInsensitive: true })) {
    return {
      success: false,
      message: 'Incorrect mobile number or password. Please check your credentials and try again.',
    };
  }

  if (customer.status === 'pending') {
    return {
      success: false,
      status: 'pending',
      message:
        'Your registration is currently PENDING Admin approval. Once approved by Havery Gold Admin, your login will activate automatically.',
    };
  }

  if (customer.status === 'rejected') {
    return {
      success: false,
      status: 'rejected',
      message: 'Your registration was rejected by Admin. Please contact support.',
    };
  }

  return {
    success: true,
    status: 'approved',
    customer: sanitizeCustomer(customer),
    internalCustomer: customer,
    message: 'Login successful',
  };
}

export function deleteCustomer(customerId: string): PublicCustomer[] {
  return bulkDeleteCustomers([customerId]);
}

export function bulkDeleteCustomers(customerIds: string[]): PublicCustomer[] {
  const store = getStore();
  const set = new Set(customerIds.map((id) => id.trim()));
  store.customers = (store.customers || []).filter((c) => !set.has(c.id));
  saveStore(store);
  return store.customers.map(sanitizeCustomer);
}
