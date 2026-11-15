import React, { createContext, useContext, ReactNode } from 'react';
import { TenantTheme, TenantConfig } from '@hg/core';

const defaultTheme: TenantTheme = {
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
};

interface TenantThemeContextType {
  theme: TenantTheme;
  brandName: string;
  tagline: string;
  whatsappNumber: string;
  currencySymbol: string;
}

const TenantThemeContext = createContext<TenantThemeContextType>({
  theme: defaultTheme,
  brandName: 'Havery Gold',
  tagline: 'Electrical products store',
  whatsappNumber: '919876543210',
  currencySymbol: '₹',
});

export const TenantThemeProvider: React.FC<{
  config?: Partial<TenantConfig>;
  children: ReactNode;
}> = ({ config, children }) => {
  const value: TenantThemeContextType = {
    theme: { ...defaultTheme, ...(config?.theme || {}) },
    brandName: config?.brandName || 'Havery Gold',
    tagline: config?.tagline || 'Electrical products store',
    whatsappNumber: config?.contact?.whatsappNumber || '919876543210',
    currencySymbol: config?.store?.currencySymbol || '₹',
  };

  return (
    <TenantThemeContext.Provider value={value}>
      {children}
    </TenantThemeContext.Provider>
  );
};

export const useTenantTheme = () => useContext(TenantThemeContext);
