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
  serviceRoleKey?: string;    // Only available server-side or in local scripts
  storageBucket?: string;     // Defaults to 'product-media'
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
  id: string;                 // Tenant slug: 'havery-gold'
  brandName: string;          // "Havery Gold"
  tagline: string;            // "Electrical products store"
  androidPackageId: string;   // "com.haverygold.app"
  version: string;            // "1.0.0"
  buildNumber: number;        // 1
  theme: TenantTheme;
  contact: TenantContact;
  supabase: TenantSupabaseConfig;
  firebase: TenantFirebaseConfig;
  store: TenantStoreSettings;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon?: string;
  sortOrder: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Product {
  id: string;
  code: string;               // e.g. "H4PG"
  categoryId: string;
  categoryName?: string;
  name: string;               // e.g. "4 Way"
  description?: string;
  listPrice: number;          // Base price before discount
  discountPct: number;        // Product discount % (default: 0)
  gstRate: number;            // Applicable GST % (default: 18)
  icon?: string;              // Fallback glyph/icon
  images: string[];           // Array of Supabase public or signed URLs
  stockQty: number;
  isActive: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface CalculatedPricing {
  listPrice: number;
  discountPct: number;
  netPrice: number;           // listPrice - (listPrice * discountPct / 100)
  gstRate: number;
  gstAmount: number;          // netPrice * (gstRate / 100)
  finalPrice: number;         // netPrice + gstAmount
}

export interface CartItem {
  product: Product;
  quantity: number;
  customDiscountPct?: number; // User or negotiated discount rate
}

export interface CartSummary {
  itemsCount: number;
  totalQuantity: number;
  totalListPrice: number;
  totalDiscount: number;
  subtotal: number;           // Net price after discount
  gstTotal: number;           // Total GST at 18%
  grandTotal: number;         // Subtotal + GST Total
}

export type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';

export interface OrderItem {
  productId: string;
  productCode: string;
  productName: string;
  categoryName: string;
  quantity: number;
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
  customerName: string;
  customerPhone: string;
  customerAddress: string;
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
