import { TenantConfig } from '@hg/core';

export const tenantConfig: TenantConfig = {
  id: 'havery-gold',
  brandName: 'Havery Gold',
  tagline: 'Electrical products store',
  androidPackageId: 'com.haverygold.app',
  version: '1.0.0',
  buildNumber: 1,

  theme: {
    primaryColor: '#c91f31',       // Havery Crimson Red
    primaryGradient: '#ff777f',   // Warm vibrant gradient
    accentColor: '#ffd700',        // Gold metallic highlight
    backgroundColor: '#f5f6f8',    // Soft light background
    surfaceColor: '#ffffff',       // Pure white cards
    borderColor: '#e4e5e7',        // Crisp card outline
    textColor: '#202124',          // High-contrast ink dark
    mutedColor: '#666666',         // Muted descriptive labels
    errorColor: '#d32f2f',
    successColor: '#2e7d32',
  },

  contact: {
    whatsappNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '919876543210',
    whatsappGreeting: 'Hello Havery Gold team! I would like to place an order from your app catalog:',
    supportPhone: '+91 98765 43210',
    supportEmail: 'orders@haverygold.com',
    storeAddress: 'Havery Gold Electricals, Delhi, India',
  },

  supabase: {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://demo-haverygold.supabase.co',
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.demo-anon-key',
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
    minimumOrderValue: 0,
  },
};

export default tenantConfig;
