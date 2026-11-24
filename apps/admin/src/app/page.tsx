'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { SeedProduct, SeedCategory } from '@hg/database';
import { activeTenantConfig } from '@/lib/tenant';
import { formatCurrency } from '@hg/core';
import { MetricsSkeleton } from '@/components/Skeletons';

export default function AdminDashboardPage() {
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<SeedProduct[]>([]);
  const [categories, setCategories] = useState<SeedCategory[]>([]);
  const [whatsappNumber, setWhatsappNumber] = useState(activeTenantConfig.contact.whatsappNumber);
  const [todayOrderValue, setTodayOrderValue] = useState<number>(0);
  const [todayOrderCount, setTodayOrderCount] = useState<number>(0);
  const [brands, setBrands] = useState<any[]>([]);

  // Banner State
  const [banner, setBanner] = useState<any>(null);
  const [isEditingBanner, setIsEditingBanner] = useState(false);
  const [formTitle, setFormTitle] = useState('');
  const [formSubtitle, setFormSubtitle] = useState('');
  const [formBadge, setFormBadge] = useState('⚡ SPECIAL WHOLESALE OFFER');
  const [formImageUrl, setFormImageUrl] = useState('');
  const [isSavingBanner, setIsSavingBanner] = useState(false);

  // Category Selection State
  const [selectedCats, setSelectedCats] = useState<string[]>([]);
  const [isDeletingCats, setIsDeletingCats] = useState<boolean>(false);

  const handleBulkDeleteCategories = async () => {
    if (selectedCats.length === 0) return;
    const confirmed = window.confirm(
      `Are you sure you want to delete ${selectedCats.length} selected category(ies)? Products under these categories will remain but become unassigned.`
    );
    if (!confirmed) return;

    setIsDeletingCats(true);
    try {
      const res = await fetch('/api/categories', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ names: selectedCats }),
      });
      const data = await res.json();
      if (data.success && data.categories) {
        setCategories(data.categories);
        const count = selectedCats.length;
        setSelectedCats([]);
        alert(`Successfully deleted ${count} category(ies).`);
      } else {
        alert(data.error || 'Failed to delete categories');
      }
    } catch {
      alert('Network error deleting categories');
    } finally {
      setIsDeletingCats(false);
    }
  };

  const handleDeleteSingleCategory = async (name: string) => {
    if (!window.confirm(`Are you sure you want to delete category "${name}"?`)) return;
    try {
      const res = await fetch(`/api/categories?name=${encodeURIComponent(name)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success && data.categories) {
        setCategories(data.categories);
        setSelectedCats((prev) => prev.filter((c) => c !== name));
        alert(`Category "${name}" deleted.`);
      }
    } catch {
      alert('Failed to delete category');
    }
  };

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingBanner(true);
    try {
      const res = await fetch('/api/banners', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: banner?.id || 'banner-1',
          title: formTitle,
          subtitle: formSubtitle,
          badge: formBadge,
          imageUrl: formImageUrl,
          isActive: true,
        }),
      });
      const data = await res.json();
      if (data.success && data.banners) {
        setBanner(data.banners[0]);
        setIsEditingBanner(false);
        alert('Banner updated successfully! It is live on the mobile app.');
      }
    } catch {
      alert('Failed to save banner');
    } finally {
      setIsSavingBanner(false);
    }
  };

  const loadDashboardData = async () => {
    try {
      const [prodRes, catRes, setRes, ordRes, banRes, brandRes] = await Promise.all([
        fetch('/api/products').then((r) => r.json()),
        fetch('/api/categories').then((r) => r.json()),
        fetch('/api/settings').then((r) => r.json()),
        fetch('/api/orders').then((r) => r.json()),
        fetch('/api/banners').then((r) => r.json()),
        fetch('/api/brands').then((r) => r.json()),
      ]);

      if (Array.isArray(prodRes)) setProducts(prodRes);
      if (Array.isArray(catRes)) setCategories(catRes);
      if (Array.isArray(brandRes)) setBrands(brandRes);
      if (setRes && setRes.whatsappNumber) setWhatsappNumber(setRes.whatsappNumber);
      if (Array.isArray(banRes) && banRes.length > 0) {
        setBanner(banRes[0]);
        setFormTitle(banRes[0].title || '');
        setFormSubtitle(banRes[0].subtitle || '');
        setFormBadge(banRes[0].badge || '');
        setFormImageUrl(banRes[0].imageUrl || '');
      }

      if (Array.isArray(ordRes)) {
        // Calculate today's order total
        const todayStr = new Date().toDateString();
        const todayOrders = ordRes.filter((o) => {
          if (!o.createdAt) return false;
          return new Date(o.createdAt).toDateString() === todayStr;
        });

        const total = todayOrders.reduce((sum, o) => sum + (Number(o.grandTotal) || 0), 0);
        setTodayOrderValue(total);
        setTodayOrderCount(todayOrders.length);
      }
    } catch {
      // Ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
    const interval = setInterval(loadDashboardData, 4000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="space-y-8">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-red-700 to-rose-600 rounded-2xl p-8 text-white shadow-md relative overflow-hidden">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-white/20 text-white mb-3">
            Admin Console • Real-Time Order & Catalog Hub
          </div>
          <h1 className="text-3xl font-black tracking-tight mb-2">
            Welcome to {activeTenantConfig.brandName} Console
          </h1>
          <p className="text-white/80 text-sm leading-relaxed mb-6">
            Manage your electrical products catalog, bulk import via Excel/CSV, update wholesale discounts, and track incoming customer orders dispatched via WhatsApp in real-time.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/products"
              className="px-4 py-2 bg-white text-red-700 font-bold rounded-lg text-sm hover:bg-slate-100 transition shadow-sm"
            >
              Manage Products ({products.length} Items) →
            </Link>
            <Link
              href="/categories"
              className="px-4 py-2 bg-red-900/40 text-white font-semibold rounded-lg text-sm hover:bg-red-900/60 transition border border-white/20"
            >
              Categories ({categories.length})
            </Link>
            <Link
              href="/brands"
              className="px-4 py-2 bg-red-900/40 text-white font-semibold rounded-lg text-sm hover:bg-red-900/60 transition border border-white/20"
            >
              Brands ({brands.length})
            </Link>
            <Link
              href="/orders"
              className="px-4 py-2 bg-red-900/40 text-white font-semibold rounded-lg text-sm hover:bg-red-900/60 transition border border-white/20"
            >
              View Orders Live ({todayOrderCount} Today)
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
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          <Link href="/products" className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:border-red-400 transition block">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Catalog Products</p>
            <h3 className="text-3xl font-black text-slate-900 mt-2">{products.length}</h3>
            <p className="text-xs text-emerald-600 font-medium mt-1">✓ Live Sync Active</p>
          </Link>

          <Link href="/categories" className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:border-red-400 transition block">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Categories</p>
            <h3 className="text-3xl font-black text-slate-900 mt-2">{categories.length}</h3>
            <p className="text-xs text-slate-500 mt-1">Manage Categories →</p>
          </Link>

          <Link href="/brands" className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:border-red-400 transition block">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Wholesale Brands</p>
            <h3 className="text-3xl font-black text-slate-900 mt-2">{brands.length}</h3>
            <p className="text-xs text-slate-500 mt-1">Manage Brands →</p>
          </Link>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Today's Orders</p>
            <h3 className="text-2xl font-black text-slate-900 mt-2 truncate">
              {formatCurrency(todayOrderValue, activeTenantConfig.store.currencySymbol)}
            </h3>
            <p className="text-xs text-blue-600 font-semibold mt-1">
              {todayOrderCount} {todayOrderCount === 1 ? 'order' : 'orders'}
            </p>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm col-span-2 md:col-span-1">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">WhatsApp Dispatch</p>
            <h3 className="text-lg font-black text-emerald-700 mt-2.5 truncate font-mono">
              +{whatsappNumber}
            </h3>
            <p className="text-xs text-emerald-600 font-medium mt-1">✓ Live Hotline Synced</p>
          </div>
        </div>
      )}

      {/* Customer App Promotional Banner Configuration */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xl">📢</span>
              <h2 className="text-lg font-extrabold text-slate-900">
                Customer App Home Banner (Promotional)
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              This banner is displayed on the customer mobile app home screen right below the search bar.
            </p>
          </div>
          <button
            onClick={() => setIsEditingBanner(!isEditingBanner)}
            className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg transition"
          >
            {isEditingBanner ? '✕ Close Editor' : '✏️ Edit App Banner'}
          </button>
        </div>

        {/* Live Preview of the Banner */}
        <div className="rounded-xl overflow-hidden shadow-sm border border-slate-200">
          {banner?.imageUrl ? (
            <div className="h-32 relative bg-slate-900 flex items-end p-4">
              <img src={banner.imageUrl} alt="Banner" className="absolute inset-0 w-full h-full object-cover" />
              <div className="absolute inset-0 bg-black/40" />
              <div className="relative z-10 text-white">
                {banner.badge && (
                  <span className="inline-block px-2 py-0.5 rounded bg-white/20 text-[10px] font-bold mb-1">
                    {banner.badge}
                  </span>
                )}
                <h3 className="font-extrabold text-base">{banner.title}</h3>
                {banner.subtitle && <p className="text-xs text-white/90">{banner.subtitle}</p>}
              </div>
            </div>
          ) : (
            <div
              className="p-4 text-white"
              style={{ backgroundColor: banner?.backgroundColor || '#c91f31' }}
            >
              {banner?.badge && (
                <span className="inline-block px-2 py-0.5 rounded bg-white/20 text-[10px] font-bold mb-1">
                  {banner.badge}
                </span>
              )}
              <h3 className="font-extrabold text-base">{banner?.title || 'HG Store Modular Range 2026'}</h3>
              <p className="text-xs text-white/90 mt-0.5">
                {banner?.subtitle || 'Special Wholesale Margin: Flat 62% Off on Modular Switches & Metal Boxes'}
              </p>
            </div>
          )}
        </div>

        {/* Editor Form */}
        {isEditingBanner && (
          <form onSubmit={handleSaveBanner} className="mt-4 pt-4 border-t border-slate-100 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="formBadge" className="block text-xs font-bold text-slate-700 mb-1">Banner Badge Text</label>
                <input
                  id="formBadge"
                  name="formBadge"
                  aria-label="Banner Badge Text"
                  type="text"
                  value={formBadge}
                  onChange={(e) => setFormBadge(e.target.value)}
                  placeholder="e.g. ⚡ SPECIAL WHOLESALE OFFER"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div>
                <label htmlFor="formTitle" className="block text-xs font-bold text-slate-700 mb-1">Banner Title *</label>
                <input
                  id="formTitle"
                  name="formTitle"
                  aria-label="Banner Title"
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. HG Store Modular Range 2026"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>
            </div>

            <div>
              <label htmlFor="formSubtitle" className="block text-xs font-bold text-slate-700 mb-1">Banner Subtitle / Discount Highlight</label>
              <input
                id="formSubtitle"
                name="formSubtitle"
                aria-label="Banner Subtitle"
                type="text"
                value={formSubtitle}
                onChange={(e) => setFormSubtitle(e.target.value)}
                placeholder="e.g. Special Wholesale Margin: Flat 62% Off on Modular Switches"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              />
            </div>

            <div>
              <label htmlFor="formImageUrl" className="block text-xs font-bold text-slate-700 mb-1">
                Banner Photo (Recommended: 1200 × 675 px, 16:9 Widescreen)
              </label>
              <div className="flex gap-2">
                <input
                  id="formImageUrl"
                  name="formImageUrl"
                  aria-label="Banner Photo URL"
                  type="text"
                  value={formImageUrl}
                  onChange={(e) => setFormImageUrl(e.target.value)}
                  placeholder="https://... or upload local image"
                  className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
                <label className="px-3 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg text-xs font-bold text-slate-700 cursor-pointer flex items-center space-x-1">
                  <span>📁 Browse</span>
                  <input
                    aria-label="Upload Banner Photo File"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const fd = new FormData();
                      fd.append('file', file);
                      try {
                        const res = await fetch('/api/upload', { method: 'POST', body: fd });
                        const d = await res.json();
                        if (d.url) setFormImageUrl(d.url);
                      } catch {
                        alert('Image upload failed');
                      }
                    }}
                  />
                </label>
              </div>
              {formImageUrl && (
                <div className="mt-2 flex items-center space-x-2">
                  <img src={formImageUrl} alt="Banner Preview" className="h-14 w-28 object-cover rounded border border-slate-200 bg-white" />
                  <button type="button" onClick={() => setFormImageUrl('')} className="text-xs text-red-600 hover:underline">Remove Photo</button>
                </div>
              )}
            </div>

            <div className="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setIsEditingBanner(false)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingBanner}
                className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-lg shadow-sm disabled:opacity-50"
              >
                {isSavingBanner ? 'Saving...' : '✓ Save & Update App Banner'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Categories Breakdown */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Categories & Item Breakdown</h2>
            <p className="text-xs text-slate-500">
              Manage product families or select categories to bulk delete.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {categories.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (selectedCats.length === categories.length) setSelectedCats([]);
                  else setSelectedCats(categories.map((c) => c.name));
                }}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg transition border border-slate-300"
              >
                {selectedCats.length === categories.length ? 'Deselect All' : `Select All (${categories.length})`}
              </button>
            )}
            {selectedCats.length > 0 && (
              <button
                type="button"
                disabled={isDeletingCats}
                onClick={handleBulkDeleteCategories}
                className="px-3.5 py-1.5 bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs rounded-lg shadow-sm transition disabled:opacity-50 flex items-center space-x-1"
              >
                <span>🗑</span>
                <span>{isDeletingCats ? 'Deleting...' : `Delete Selected (${selectedCats.length})`}</span>
              </button>
            )}
            <Link href="/products" className="text-xs font-bold text-red-600 hover:text-red-700 px-2 py-1">
              View full catalog →
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((cat) => {
            const items = products.filter((p) => p.categoryName === cat.name);
            const prices = items.map((p) => p.listPrice).filter((p) => !isNaN(p));
            const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
            const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;
            const isSelected = selectedCats.includes(cat.name);

            return (
              <div
                key={cat.slug || cat.name}
                className={`bg-white rounded-xl border overflow-hidden shadow-sm transition flex flex-col relative ${
                  isSelected ? 'border-red-500 ring-2 ring-red-400 bg-red-50/20' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                {/* Select Checkbox */}
                <div className="absolute top-2.5 left-2.5 z-10 bg-white/90 backdrop-blur rounded p-1 shadow-sm border border-slate-200">
                  <input
                    aria-label={`Select category ${cat.name}`}
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => {
                      setSelectedCats((prev) =>
                        prev.includes(cat.name)
                          ? prev.filter((c) => c !== cat.name)
                          : [...prev, cat.name]
                      );
                    }}
                    className="w-4 h-4 rounded border-slate-300 text-red-600 focus:ring-red-500 cursor-pointer block"
                  />
                </div>

                {cat.imageUrl ? (
                  <div className="w-full h-32 bg-slate-100 relative">
                    <img src={cat.imageUrl} alt={cat.name} className="w-full h-full object-cover" />
                    <span className="absolute top-2 right-2 px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-900/75 text-white">
                      {items.length} items
                    </span>
                  </div>
                ) : (
                  <div className="p-5 pb-0 flex items-center justify-between mb-3 pl-12">
                    <span className="text-2xl">{cat.icon || '▤'}</span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
                      {items.length} items
                    </span>
                  </div>
                )}
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="font-extrabold text-slate-900 text-base">{cat.name}</h3>
                      <button
                        type="button"
                        onClick={() => handleDeleteSingleCategory(cat.name)}
                        className="text-xs text-red-600 hover:text-red-800 font-bold p-1 hover:bg-red-50 rounded"
                        title="Delete category"
                      >
                        🗑
                      </button>
                    </div>
                    <p className="text-xs text-slate-500 mt-1 font-mono">
                      Slug: {cat.slug || cat.name.toLowerCase().replace(/\s+/g, '-')}
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between text-xs text-slate-600">
                    <span>Price Range:</span>
                    <span className="font-bold text-slate-900">
                      {items.length > 0
                        ? `${formatCurrency(minPrice, activeTenantConfig.store.currencySymbol)} – ${formatCurrency(
                            maxPrice,
                            activeTenantConfig.store.currencySymbol
                          )}`
                        : 'No items yet'}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
