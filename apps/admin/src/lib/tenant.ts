import { TenantConfig } from '@hg/core';

export const activeTenantConfig: TenantConfig = {
  id: process.env.APP_TENANT || 'havery-gold',
  brandName: 'Havery Gold',
  tagline: 'Electrical products store',
  androidPackageId: 'com.haverygold.app',
  version: '1.0.0',
  buildNumber: 1,
  theme: {
    primaryColor: '#c91f31',
    primaryGradient: '#ff777f',
    accentColor: '#ffd700',
    backgroundColor: '#f5f6f8',
    surfaceColor: '#ffffff',
    borderColor: '#e4e5e7',
    textColor: '#202124',
    mutedColor: '#666666',
    errorColor: '#d32f2f',
    successColor: '#2e7d32',
  },
  contact: {
    whatsappNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '919876543210',
    whatsappGreeting: 'Hello Havery Gold team!',
    supportPhone: '+91 98765 43210',
    supportEmail: 'orders@haverygold.com',
  },
  supabase: {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://demo-haverygold.supabase.co',
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'demo-anon-key',
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
    storageBucket: process.env.NEXT_PUBLIC_STORAGE_BUCKET || 'product-media',
  },
  firebase: {
    projectId: process.env.FIREBASE_PROJECT_ID || 'havery-gold-app',
    fcmEnabled: true,
  },
  store: {
    currencySymbol: '₹',
    currencyCode: 'INR',
    defaultGstRate: 18,
    orderPrefix: 'HG',
  },
};
