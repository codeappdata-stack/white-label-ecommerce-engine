import { TenantConfig } from '@hg/core';

export const tenantConfig: TenantConfig = {
  id: '{{TENANT_ID}}',
  brandName: '{{BRAND_NAME}}',
  tagline: '{{TAGLINE}}',
  androidPackageId: '{{ANDROID_PACKAGE_ID}}',
  version: '1.0.0',
  buildNumber: 1,

  theme: {
    primaryColor: '{{PRIMARY_COLOR}}',       // e.g. #0284c7
    primaryGradient: '{{PRIMARY_GRADIENT}}', // e.g. #38bdf8
    accentColor: '{{ACCENT_COLOR}}',         // e.g. #f59e0b
    backgroundColor: '#f8fafc',
    surfaceColor: '#ffffff',
    borderColor: '#e2e8f0',
    textColor: '#0f172a',
    mutedColor: '#64748b',
    errorColor: '#ef4444',
    successColor: '#10b981',
  },

  contact: {
    whatsappNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '{{WHATSAPP_NUMBER}}',
    whatsappGreeting: 'Hello {{BRAND_NAME}}! I would like to place an order from your app catalog:',
    supportPhone: '{{SUPPORT_PHONE}}',
    supportEmail: 'orders@{{TENANT_ID}}.com',
    storeAddress: 'Main Store Address',
  },

  supabase: {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://{{TENANT_ID}}.supabase.co',
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'your-supabase-anon-key',
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
    storageBucket: process.env.NEXT_PUBLIC_STORAGE_BUCKET || 'product-media',
  },

  firebase: {
    projectId: process.env.FIREBASE_PROJECT_ID || '{{TENANT_ID}}-app',
    fcmEnabled: true,
  },

  store: {
    currencySymbol: '₹',
    currencyCode: 'INR',
    defaultGstRate: 18,
    orderPrefix: '{{ORDER_PREFIX}}',
    minimumOrderValue: 0,
  },
};

export default tenantConfig;
