import { z } from 'zod';

export const HexColorRegex = /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/;
export const PackageIdRegex = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+[0-9a-z_]$/i;
export const PhoneRegex = /^[0-9]{10,15}$/;
export const TenantSlugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SafeLabelRegex = /^[a-zA-Z0-9\s.&,'()\-/|+]{2,100}$/;

/**
 * Validates HTTP(S) external URLs or local upload paths (/uploads/...).
 * Blocks javascript:, data:, vbscript:, file:, and other unsafe URI schemes.
 */
export const SafeImageUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine((val) => {
    if (!val) return false;
    if (val.startsWith('/uploads/')) {
      return !val.includes('..') && !val.includes('\\');
    }
    try {
      const parsed = new URL(val);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }, 'URL must be a valid http(s) URL or /uploads/ path');

/**
 * Neutralizes leading spreadsheet formula characters (=, +, -, @, \t, \r)
 * to prevent CSV/XLSX formula execution when opened in Excel or Sheets.
 */
export function sanitizeSpreadsheetCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (str.length > 0 && /^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export const TenantThemeSchema = z.object({
  primaryColor: z.string().regex(HexColorRegex, 'Must be a valid hex color code (e.g. #c91f31)'),
  primaryGradient: z.string().regex(HexColorRegex).optional(),
  accentColor: z.string().regex(HexColorRegex),
  backgroundColor: z.string().regex(HexColorRegex),
  surfaceColor: z.string().regex(HexColorRegex),
  borderColor: z.string().regex(HexColorRegex),
  textColor: z.string().regex(HexColorRegex),
  mutedColor: z.string().regex(HexColorRegex),
  errorColor: z.string().regex(HexColorRegex).default('#d32f2f'),
  successColor: z.string().regex(HexColorRegex).default('#2e7d32'),
});

export const TenantContactSchema = z.object({
  whatsappNumber: z.string().regex(PhoneRegex, 'Must be 10-15 digits without "+" or special characters'),
  whatsappGreeting: z.string().max(300).optional(),
  supportPhone: z.string().max(30).optional(),
  supportEmail: z.string().email().optional(),
  storeAddress: z.string().max(300).optional(),
});

export const PublicTenantSupabaseSchema = z.object({
  url: z.string().url('Must be a valid Supabase project URL (https://...)'),
  anonKey: z.string().min(12, 'Supabase anon key must be provided'),
  storageBucket: z.string().default('product-media'),
});

export const TenantSupabaseSchema = PublicTenantSupabaseSchema.extend({
  serviceRoleKey: z.string().min(20).optional(),
});

export const PublicTenantFirebaseSchema = z.object({
  projectId: z.string().regex(/^[a-z0-9-]+$/i, 'Firebase project ID must be alphanumeric/hyphens').min(2),
  fcmEnabled: z.boolean().default(true),
});

export const TenantFirebaseSchema = PublicTenantFirebaseSchema.extend({
  clientEmail: z.string().email().optional(),
  privateKey: z.string().optional(),
});

export const TenantStoreSchema = z.object({
  currencySymbol: z.string().max(5).default('₹'),
  currencyCode: z.string().regex(/^[A-Z]{3}$/).default('INR'),
  defaultGstRate: z.number().min(0).max(100).default(18),
  orderPrefix: z.string().regex(/^[A-Z0-9]{1,5}$/).default('HG'),
  minimumOrderValue: z.number().nonnegative().optional(),
});

export const TenantConfigSchema = z.object({
  id: z.string().min(2).max(64).regex(TenantSlugRegex, 'Tenant id must be lowercase alphanumeric with hyphens'),
  brandName: z.string().regex(SafeLabelRegex, 'Brand name contains unsupported characters'),
  tagline: z.string().min(2).max(160),
  androidPackageId: z.string().regex(PackageIdRegex, 'Must be a valid Android package ID (e.g. com.haverygold.app)'),
  version: z.string().regex(/^\d+\.\d+\.\d+$/, 'Version must follow semver format (e.g. 1.0.0)'),
  buildNumber: z.number().int().positive().default(1),
  theme: TenantThemeSchema,
  contact: TenantContactSchema,
  supabase: TenantSupabaseSchema,
  firebase: TenantFirebaseSchema,
  store: TenantStoreSchema,
});

export const PublicTenantConfigSchema = TenantConfigSchema.extend({
  supabase: PublicTenantSupabaseSchema,
  firebase: PublicTenantFirebaseSchema,
});

export const ProductInputSchema = z.object({
  code: z.string().min(1, 'Product code is required').max(30),
  categoryId: z.string().uuid().or(z.string().min(1).max(80)),
  name: z.string().min(1, 'Product name is required').max(100),
  description: z.string().max(1000).optional().default(''),
  listPrice: z.number().finite().positive('List price must be greater than zero').max(10_000_000),
  discountPct: z.number().finite().min(0).max(100).default(0),
  gstRate: z.number().finite().min(0).max(100).default(18),
  icon: z.string().max(16).optional().default('▣'),
  images: z.array(SafeImageUrlSchema).max(10).default([]),
  stockQty: z.number().int().min(0).max(1_000_000).default(100),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});

export const CategoryInputSchema = z.object({
  name: z.string().min(1, 'Category name is required').max(100),
  slug: z.string().min(1).max(100).regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
  icon: z.string().max(16).optional(),
  sortOrder: z.number().int().default(0),
  isActive: z.boolean().default(true),
});

export const OrderItemInputSchema = z.object({
  productId: z.string().max(80),
  productCode: z.string().max(60),
  productName: z.string().max(200),
  categoryName: z.string().max(100).default('General'),
  brand: z.string().max(100).optional(),
  brandAlias: z.string().max(20).optional(),
  series: z.string().max(100).optional(),
  seriesAlias: z.string().max(20).optional(),
  description: z.string().max(500).optional(),
  quantity: z.number().int().positive().max(100_000),
  listPrice: z.number().finite().positive().max(10_000_000),
  discountPct: z.number().finite().min(0).max(100).default(0),
  netPrice: z.number().finite().nonnegative().max(100_000_000),
  gstRate: z.number().finite().min(0).max(100).default(18),
  gstAmount: z.number().finite().nonnegative().max(100_000_000),
  finalPrice: z.number().finite().nonnegative().max(100_000_000),
});

export const OrderCreateSchema = z.object({
  customerName: z.string().min(2, 'Customer name must be at least 2 characters').max(100),
  customerPhone: z.string().regex(PhoneRegex, 'Enter a valid 10-15 digit phone number'),
  customerAddress: z.string().max(300).optional().default(''),
  items: z.array(OrderItemInputSchema).min(1, 'Order must contain at least one item').max(500),
  notes: z.string().max(500).optional(),
});

export const SignedUploadRequestSchema = z.object({
  filename: z.string().min(1).max(200),
  fileType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  fileSize: z.number().max(5 * 1024 * 1024, 'File size must not exceed 5MB'),
});
