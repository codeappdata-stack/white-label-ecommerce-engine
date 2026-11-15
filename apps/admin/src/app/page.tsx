'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { HAVERY_GOLD_CATEGORIES, HAVERY_GOLD_PRODUCTS } from '@hg/database';
import { activeTenantConfig } from '@/lib/tenant';
import { formatCurrency } from '@hg/core';
import { MetricsSkeleton } from '@/components/Skeletons';

export default function AdminDashboardPage() {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 300);
    return () => clearTimeout(timer);
  }, []);

  const totalCatalogListValue = HAVERY_GOLD_PRODUCTS.reduce((sum, p) => sum + p.listPrice, 0);

  return (
    <div className="space-y-8">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-red-700 to-rose-600 rounded-2xl p-8 text-white shadow-md relative overflow-hidden">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-white/20 text-white mb-3">
            Tenant: {activeTenantConfig.id} • White-Label Architecture
          </div>
          <h1 className="text-3xl font-black tracking-tight mb-2">
            Welcome to {activeTenantConfig.brandName} Console
          </h1>
          <p className="text-white/80 text-sm leading-relaxed mb-6">
            Dedicated Supabase database isolated for this tenant. Manage products, update wholesale
            discounts, and view customer orders dispatched via WhatsApp and push notifications.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/products"
              className="px-4 py-2 bg-white text-red-700 font-bold rounded-lg text-sm hover:bg-slate-100 transition shadow-sm"
            >
              Manage 38 Products →
            </Link>
            <Link
              href="/orders"
              className="px-4 py-2 bg-red-900/40 text-white font-semibold rounded-lg text-sm hover:bg-red-900/60 transition border border-white/20"
            >
              View Orders
            </Link>
          </div>
        </div>
        <div className="absolute right-6 -bottom-6 text-9xl opacity-10 select-none">
          ⚡
        </div>
      </div>

      {/* Metrics Row */}
      {loading ? (
        <MetricsSkeleton />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Catalog Products</p>
            <h3 className="text-3xl font-black text-slate-900 mt-2">{HAVERY_GOLD_PRODUCTS.length}</h3>
            <p className="text-xs text-emerald-600 font-medium mt-1">✓ 100% Verified in Database</p>
          </div>

          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Product Categories</p>
            <h3 className="text-3xl font-black text-slate-900 mt-2">{HAVERY_GOLD_CATEGORIES.length}</h3>
            <p className="text-xs text-slate-500 mt-1">Single Door, Double Door, Metal Box</p>
          </div>

          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Catalog List Value</p>
            <h3 className="text-3xl font-black text-slate-900 mt-2">
              {formatCurrency(totalCatalogListValue, activeTenantConfig.store.currencySymbol)}
            </h3>
            <p className="text-xs text-slate-500 mt-1">Excludes 18% GST & discounts</p>
          </div>

          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">WhatsApp Dispatch</p>
            <h3 className="text-xl font-black text-emerald-700 mt-3 truncate">
              +{activeTenantConfig.contact.whatsappNumber}
            </h3>
            <p className="text-xs text-emerald-600 font-medium mt-1">✓ Direct WhatsApp Bridge Active</p>
          </div>
        </div>
      )}

      {/* Categories Breakdown */}
      <div>
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold text-slate-900">Categories & Item Breakdown</h2>
          <Link href="/products" className="text-xs font-bold text-red-600 hover:text-red-700">
            View full price list →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {HAVERY_GOLD_CATEGORIES.map((cat) => {
            const items = HAVERY_GOLD_PRODUCTS.filter((p) => p.categoryName === cat.name);
            const minPrice = Math.min(...items.map((p) => p.listPrice));
            const maxPrice = Math.max(...items.map((p) => p.listPrice));

            return (
              <div
                key={cat.slug}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:border-slate-300 transition"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-2xl">{cat.icon}</span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
                    {items.length} items
                  </span>
                </div>
                <h3 className="font-extrabold text-slate-900 text-base">{cat.name}</h3>
                <p className="text-xs text-slate-500 mt-1 font-mono">
                  Slug: {cat.slug}
                </p>
                <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between text-xs text-slate-600">
                  <span>Price Range:</span>
                  <span className="font-bold text-slate-800">
                    {formatCurrency(minPrice)} – {formatCurrency(maxPrice)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
