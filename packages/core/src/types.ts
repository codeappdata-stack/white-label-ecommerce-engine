export type BillingMode = 'with_bill' | 'without_bill';

export interface TenantTheme {
  primaryColor: string;       // Primary brand color (e.g. #c91f31)
  primaryGradient?: string;   // Secondary gradient tone (e.g. #ff777f)
  accentColor: string;        // Accent / highlight color (e.g. #ffd700)
  backgroundColor: string;    // App background (e.g. #f5f6f8)
  surfaceColor: string;       // Card / surface background (e.g. #ffffff)
  borderColor: string;        // Line / border color (e.g. #e4e5e7)
  textColor: string;          // Primary text (e.g. #202124)
  mutedColor: string;         // Secondary text (e.g. #666666)
  errorColor: string;         // Error alert (e.g. #d32f2f)
  successColor: string;       // Success alert (e.g. #2e7d32)
}

export interface TenantContact {
  whatsappNumber: string;     // E.164 digits without '+' (e.g. 919876543210)
  whatsappGreeting?: string;  // Introductory text when customer opens WhatsApp
  supportPhone?: string;
  supportEmail?: string;
  storeAddress?: string;
}

export interface TenantSupabaseConfig {
  url: string;
  anonKey: string;
  serviceRoleKey?: string;
  storageBucket?: string;
}

export interface TenantFirebaseConfig {
  projectId: string;
  fcmEnabled: boolean;
  clientEmail?: string;
  privateKey?: string;
}

export interface TenantStoreSettings {
  currencySymbol: string;     // e.g. "₹"
  currencyCode: string;       // e.g. "INR"
  defaultGstRate: number;     // e.g. 18 (%)
  orderPrefix: string;        // e.g. "HG" -> HG-1001
  minimumOrderValue?: number;
}

export interface TenantConfig {
  id: string;
  brandName: string;
  tagline: string;
  androidPackageId: string;
  version: string;
  buildNumber: number;
  theme: TenantTheme;
  contact: TenantContact;
  supabase: TenantSupabaseConfig;
  firebase: TenantFirebaseConfig;
  store: TenantStoreSettings;
}

/**
 * Client-safe tenant configuration excluding server-only secrets.
 */
export interface PublicTenantConfig {
  id: string;
  brandName: string;
  tagline: string;
  androidPackageId: string;
  version: string;
  buildNumber: number;
  theme: TenantTheme;
  contact: TenantContact;
  supabase: Omit<TenantSupabaseConfig, 'serviceRoleKey'>;
  firebase: Omit<TenantFirebaseConfig, 'clientEmail' | 'privateKey'>;
  store: TenantStoreSettings;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon?: string;
  imageUrl?: string;
  sortOrder: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Product {
  id: string;
  code: string;
  categoryId: string;
  categoryName?: string;
  brand?: string;
  brandAlias?: string;
  series?: string;
  seriesAlias?: string;
  colour?: string;
  packing?: string;
  name: string;
  description?: string;
  listPrice: number;
  discountPct: number;              // Default / With Bill discount %
  withoutBillDiscountPct?: number;  // Without Bill discount % (defaults to discountPct)
  gstRate: number;                  // 18%
  icon?: string;
  images: string[];
  stockQty: number;
  isActive: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface CalculatedPricing {
  billingMode: BillingMode;
  listPrice: number;
  discountPct: number;
  netPrice: number;
  gstRate: number;                  // 18 if with_bill, 0 if without_bill
  gstAmount: number;                // tax amount if with_bill, 0 if without_bill
  finalPrice: number;               // netPrice + gstAmount
}

export interface CartItem {
  product: Product;
  quantity: number;
  billingMode: BillingMode;
  customDiscountPct?: number;
}

export interface CartSummary {
  billingMode: BillingMode;
  itemsCount: number;
  totalQuantity: number;
  totalListPrice: number;
  totalDiscount: number;
  subtotal: number;
  gstTotal: number;                 // 0 if without_bill
  grandTotal: number;
}

export type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';

export interface OrderItem {
  productId: string;
  productCode: string;
  productName: string;
  categoryName: string;
  brand?: string;
  brandAlias?: string;
  series?: string;
  seriesAlias?: string;
  description?: string;
  quantity: number;
  billingMode: BillingMode;
  listPrice: number;
  discountPct: number;
  netPrice: number;
  gstRate: number;
  gstAmount: number;
  finalPrice: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  tenantId: string;
  billingMode: BillingMode;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerGstin?: string;
  recipientWhatsappNumber: string;
  items: OrderItem[];
  subtotal: number;
  gstTotal: number;
  grandTotal: number;
  status: OrderStatus;
  notes?: string;
  whatsappSent: boolean;
  createdAt: string;
  updatedAt?: string;
}
