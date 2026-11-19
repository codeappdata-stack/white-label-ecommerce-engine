import React from 'react';
import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Navbar } from '@/components/Navbar';
import { AdminAuthGate } from '@/components/AdminAuthGate';
import { activeTenantConfig } from '@/lib/tenant';

export const viewport: Viewport = {
  themeColor: '#c91f31',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL('http://localhost:3000'),
  title: `${activeTenantConfig.brandName} - Admin Dashboard`,
  description: `White-label e-commerce administration panel for ${activeTenantConfig.brandName}`,
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: `${activeTenantConfig.brandName} - Admin Dashboard`,
    description: `White-label e-commerce administration panel for ${activeTenantConfig.brandName}`,
    url: '/',
    siteName: `${activeTenantConfig.brandName} Admin`,
    images: [
      {
        url: '/og-image.png',
        width: 512,
        height: 512,
        alt: `${activeTenantConfig.brandName} Admin Portal`,
      },
    ],
    locale: 'en_IN',
    type: 'website',
  },
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: `${activeTenantConfig.brandName} Admin`,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <meta name="apple-mobile-web-app-capable" content="yes" />
      </head>
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <AdminAuthGate>
          <Navbar />
          <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-8">
            {children}
          </main>
        </AdminAuthGate>
      </body>
    </html>
  );
}
