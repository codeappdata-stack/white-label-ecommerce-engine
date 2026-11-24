import { z } from 'zod';

export const HexColorRegex = /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/;
export const PackageIdRegex = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+[0-9a-z_]$/i;
export const PhoneRegex = /^[0-9]{10,15}$/;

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
  whatsappGreeting: z.string().optional(),
  supportPhone: z.string().optional(),
  supportEmail: z.string().email().optional(),
  storeAddress: z.string().optional(),
});

export const TenantSupabaseSchema = z.object({
  url: z.string().url('Must be a valid Supabase project URL (https://...)'),
  anonKey: z.string().min(20, 'Supabase anon key must be provided'),
  serviceRoleKey: z.string().min(20).optional(),
  storageBucket: z.string().default('product-media'),
});

export const TenantFirebaseSchema = z.object({
  projectId: z.string().min(2, 'Firebase project ID is required'),
  fcmEnabled: z.boolean().default(true),
  clientEmail: z.string().email().optional(),
  privateKey: z.string().optional(),
});

export const TenantStoreSchema = z.object({
  currencySymbol: z.string().default('₹'),
  currencyCode: z.string().default('INR'),
  defaultGstRate: z.number().min(0).max(100).default(18),
  orderPrefix: z.string().min(1).max(5).default('HG'),
  minimumOrderValue: z.number().nonnegative().optional(),
});

export const TenantConfigSchema = z.object({
  id: z.string().min(2).regex(/^[a-z0-9-]+$/, 'Tenant id must be lowercase alphanumeric with hyphens'),
  brandName: z.string().min(2, 'Brand name must be at least 2 characters'),
  tagline: z.string().min(2),
  androidPackageId: z.string().regex(PackageIdRegex, 'Must be a valid Android package ID (e.g. com.haverygold.app)'),
  version: z.string().regex(/^\d+\.\d+\.\d+$/, 'Version must follow semver format (e.g. 1.0.0)'),
  buildNumber: z.number().int().positive().default(1),
  theme: TenantThemeSchema,
  contact: TenantContactSchema,
  supabase: TenantSupabaseSchema,
  firebase: TenantFirebaseSchema,
  store: TenantStoreSchema,
});

export const ProductInputSchema = z.object({
  code: z.string().min(1, 'Product code is required').max(30),
  categoryId: z.string().uuid().or(z.string().min(1)),
  name: z.string().min(1, 'Product name is required').max(100),
  description: z.string().max(1000).optional().default(''),
  listPrice: z.number().positive('List price must be greater than zero'),
  discountPct: z.number().min(0).max(100).default(0),
  gstRate: z.number().min(0).max(100).default(18),
  icon: z.string().optional().default('▣'),
  images: z.array(z.string().url()).default([]),
  stockQty: z.number().int().min(0).default(100),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});

export const CategoryInputSchema = z.object({
  name: z.string().min(1, 'Category name is required').max(100),
  slug: z.string().min(1).regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
  icon: z.string().optional(),
  sortOrder: z.number().int().default(0),
  isActive: z.boolean().default(true),
});

export const OrderItemInputSchema = z.object({
  productId: z.string(),
  productCode: z.string(),
  productName: z.string(),
  categoryName: z.string().default('General'),
  brand: z.string().optional(),
  brandAlias: z.string().optional(),
  series: z.string().optional(),
  seriesAlias: z.string().optional(),
  description: z.string().optional(),
  quantity: z.number().int().positive(),
  listPrice: z.number().positive(),
  discountPct: z.number().min(0).max(100).default(0),
  netPrice: z.number().positive(),
  gstRate: z.number().min(0).max(100).default(18),
  gstAmount: z.number().nonnegative(),
  finalPrice: z.number().positive(),
});

export const OrderCreateSchema = z.object({
  customerName: z.string().min(2, 'Customer name must be at least 2 characters').max(100),
  customerPhone: z.string().regex(PhoneRegex, 'Enter a valid 10-15 digit phone number'),
  customerAddress: z.string().max(300).optional().default(''),
  items: z.array(OrderItemInputSchema).min(1, 'Order must contain at least one item'),
  notes: z.string().max(500).optional(),
});

export const SignedUploadRequestSchema = z.object({
  filename: z.string().min(1),
  fileType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']),
  fileSize: z.number().max(5 * 1024 * 1024, 'File size must not exceed 5MB'),
});
