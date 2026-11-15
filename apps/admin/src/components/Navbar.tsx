import React from 'react';
import Link from 'next/link';
import { activeTenantConfig } from '@/lib/tenant';

export const Navbar: React.FC = () => {
  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex items-center space-x-8">
            <Link href="/" className="flex items-center space-x-3">
              <div
                className="w-9 h-9 rounded-lg flex items-center justify-center text-white font-black text-sm shadow-sm"
                style={{ backgroundColor: activeTenantConfig.theme.primaryColor }}
              >
                {activeTenantConfig.brandName.substring(0, 2).toUpperCase()}
              </div>
              <div>
                <span className="font-extrabold text-lg text-slate-900 tracking-tight">
                  {activeTenantConfig.brandName}
                </span>
                <span className="ml-2 px-2 py-0.5 text-xs font-semibold rounded bg-slate-100 text-slate-600 border border-slate-200">
                  Admin Panel
                </span>
              </div>
            </Link>

            <nav className="hidden md:flex space-x-6 text-sm font-semibold text-slate-600">
              <Link href="/" className="hover:text-slate-900 transition-colors py-2">
                Dashboard
              </Link>
              <Link href="/products" className="hover:text-slate-900 transition-colors py-2">
                Products & Catalog (38 Items)
              </Link>
              <Link href="/orders" className="hover:text-slate-900 transition-colors py-2">
                Orders & WhatsApp
              </Link>
            </nav>
          </div>

          <div className="flex items-center space-x-4">
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-xs text-slate-500">Tenant: <strong className="text-slate-800">{activeTenantConfig.id}</strong></span>
              <span className="text-xs text-slate-400 font-mono">{activeTenantConfig.androidPackageId}</span>
            </div>
            <a
              href={`https://wa.me/${activeTenantConfig.contact.whatsappNumber}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition shadow-sm"
            >
              WhatsApp Support
            </a>
          </div>
        </div>
      </div>
    </header>
  );
};
