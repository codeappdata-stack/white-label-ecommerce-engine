'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { SeedProduct } from '@hg/database';
import { StoreBrand } from '@/lib/store';

const DEFAULT_ICONS = ['🏷️', '🏢', '⚡', '💎', '👑', '🛡️', '▣', '▤', '🌟', '📦', '💡', '🔌', '⚙️', '🔘'];

export default function BrandsManagementPage() {
  const [brands, setBrands] = useState<StoreBrand[]>([]);
  const [products, setProducts] = useState<SeedProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Bulk selection
  const [selectedBrandNames, setSelectedBrandNames] = useState<string[]>([]);
  const [isDeletingBulk, setIsDeletingBulk] = useState(false);

  // Modal State for Add / Edit
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBrand, setEditingBrand] = useState<StoreBrand | null>(null);
  const [formName, setFormName] = useState('');
  const [formAlias, setFormAlias] = useState('');
  const [formSlug, setFormSlug] = useState('');
  const [formIcon, setFormIcon] = useState('🏷️');
  const [formImageUrl, setFormImageUrl] = useState('');
  const [formSortOrder, setFormSortOrder] = useState<number>(1);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Single delete confirm modal
  const [deleteTarget, setDeleteTarget] = useState<StoreBrand | null>(null);
  const [isDeletingSingle, setIsDeletingSingle] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [brandRes, prodRes] = await Promise.all([
        fetch('/api/brands').then((r) => r.json()),
        fetch('/api/products').then((r) => r.json()),
      ]);

      if (Array.isArray(brandRes)) setBrands(brandRes);
      if (Array.isArray(prodRes)) setProducts(prodRes);
    } catch (err) {
      console.warn('Failed to fetch brands/products:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreateModal = () => {
    setEditingBrand(null);
    setFormName('');
    setFormAlias('');
    setFormSlug('');
    setFormIcon('🏷️');
    setFormImageUrl('');
    setFormSortOrder(brands.length + 1);
    setIsModalOpen(true);
  };

  const openEditModal = (b: StoreBrand) => {
    setEditingBrand(b);
    setFormName(b.name);
    setFormAlias(b.alias || '');
    setFormSlug(b.slug);
    setFormIcon(b.icon || '🏷️');
    setFormImageUrl(b.imageUrl || '');
    setFormSortOrder(b.sortOrder || 1);
    setIsModalOpen(true);
  };

  const handleNameChange = (val: string) => {
    setFormName(val);
    if (!editingBrand) {
      setFormSlug(val.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''));
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (data.success && data.url) {
        setFormImageUrl(data.url);
      } else {
        alert(data.error || 'Failed to upload photo');
      }
    } catch {
      alert('Error uploading photo');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSaveBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      alert('Brand name is required');
      return;
    }

    setIsSaving(true);
    try {
      const payload: any = {
        name: formName.trim(),
        alias: formAlias.trim() || undefined,
        slug: formSlug.trim() || formName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
        icon: formIcon || '🏷️',
        imageUrl: formImageUrl.trim(),
        sortOrder: Number(formSortOrder) || 1,
      };

      if (editingBrand) {
        payload.oldName = editingBrand.name;
      }

      const res = await fetch('/api/brands', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (data.success && data.brands) {
        setBrands(data.brands);
        setIsModalOpen(false);
        // Reload products in case renaming cascaded
        if (editingBrand && editingBrand.name !== payload.name) {
          fetch('/api/products')
            .then((r) => r.json())
            .then((p) => {
              if (Array.isArray(p)) setProducts(p);
            })
            .catch(() => {});
        }
      } else {
        alert(data.error || 'Failed to save brand');
      }
    } catch {
      alert('Network error saving brand');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteSingle = async () => {
    if (!deleteTarget) return;

    setIsDeletingSingle(true);
    try {
      const res = await fetch(`/api/brands?name=${encodeURIComponent(deleteTarget.name)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success && data.brands) {
        setBrands(data.brands);
        setSelectedBrandNames((prev) => prev.filter((n) => n !== deleteTarget.name));
        setDeleteTarget(null);
      } else {
        alert(data.error || 'Failed to delete brand');
      }
    } catch {
      alert('Network error deleting brand');
    } finally {
      setIsDeletingSingle(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedBrandNames.length === 0) return;
    const count = selectedBrandNames.length;
    if (!confirm(`Are you sure you want to delete ${count} selected brand(s)?`)) return;

    setIsDeletingBulk(true);
    try {
      const res = await fetch('/api/brands', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ names: selectedBrandNames }),
      });
      const data = await res.json();
      if (data.success && data.brands) {
        setBrands(data.brands);
        setSelectedBrandNames([]);
      } else {
        alert(data.error || 'Failed to delete selected brands');
      }
    } catch {
      alert('Network error deleting brands');
    } finally {
      setIsDeletingBulk(false);
    }
  };

  const toggleSelectBrand = (brandName: string) => {
    setSelectedBrandNames((prev) =>
      prev.includes(brandName) ? prev.filter((n) => n !== brandName) : [...prev, brandName]
    );
  };

  const toggleSelectAll = () => {
    if (selectedBrandNames.length === filteredBrands.length) {
      setSelectedBrandNames([]);
    } else {
      setSelectedBrandNames(filteredBrands.map((b) => b.name));
    }
  };

  // Product counts per brand
  const productCountMap = useMemo(() => {
    const map: Record<string, number> = {};
    products.forEach((p) => {
      if (p.brand && p.brand.trim()) {
        const key = p.brand.trim().toLowerCase();
        map[key] = (map[key] || 0) + 1;
      }
    });
    return map;
  }, [products]);

  const filteredBrands = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = brands.filter((b) => {
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.slug.toLowerCase().includes(q)
      );
    });
    return list.sort((a, b) => (a.sortOrder || 999) - (b.sortOrder || 999));
  }, [brands, search]);

  const allSelected = filteredBrands.length > 0 && selectedBrandNames.length === filteredBrands.length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-2xl">🏢</span>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Brands Management
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Organize manufacturers and wholesale brands (Havery Gold, Anchor, Hi-Fi, Cona, etc.) for catalog hierarchy and filtering.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedBrandNames.length > 0 && (
            <button
              onClick={handleBulkDelete}
              disabled={isDeletingBulk}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-xs transition shadow-sm flex items-center space-x-1.5"
            >
              <span>🗑️</span>
              <span>
                {isDeletingBulk
                  ? 'Deleting...'
                  : `Delete Selected (${selectedBrandNames.length})`}
              </span>
            </button>
          )}

          <button
            onClick={openCreateModal}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition shadow-sm flex items-center space-x-1.5"
          >
            <span>+</span>
            <span>Create Brand</span>
          </button>
        </div>
      </div>

      {/* Summary Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Brands</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{brands.length}</p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center text-lg font-bold">
            🏢
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Catalog Products</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{products.length}</p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center text-lg font-bold">
            ⚡
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Active Brands (with SKUs)</p>
            <p className="text-2xl font-black text-slate-900 mt-1">
              {brands.filter((b) => (productCountMap[b.name.toLowerCase()] || 0) > 0).length}
            </p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center text-lg font-bold">
            🏷️
          </div>
        </div>
      </div>

      {/* Search & Actions Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="w-full sm:w-80 relative">
          <input
            type="text"
            placeholder="Search brand name or slug..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full px-3.5 py-2 pl-9 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:bg-white focus:border-red-500 transition"
          />
          <span className="absolute left-3 top-2.5 text-slate-400 text-xs">🔍</span>
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 text-xs font-bold"
            >
              ✕
            </button>
          )}
        </div>

        {brands.length > 0 && (
          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            <button
              onClick={toggleSelectAll}
              className="px-3 py-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
            >
              {allSelected ? 'Deselect All' : `Select All (${brands.length})`}
            </button>
          </div>
        )}
      </div>

      {/* Brands Table / List */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-slate-400 text-xs">
            <p className="animate-pulse">Loading brands...</p>
          </div>
        ) : filteredBrands.length === 0 ? (
          <div className="py-16 text-center">
            <div className="text-4xl mb-3">🏢</div>
            <p className="text-base font-bold text-slate-800">
              {search ? 'No brands match your search.' : 'No brands created yet.'}
            </p>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              {search
                ? 'Try a different search term or clear the filter.'
                : 'Click "Create Brand" to add your first wholesale brand (e.g. Havery Gold, Anchor, Cona).'}
            </p>
            {!search && (
              <button
                onClick={openCreateModal}
                className="mt-4 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition"
              >
                + Create First Brand
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-black uppercase text-slate-500 tracking-wider">
                  <th className="py-3 px-4 w-10">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      className="rounded border-slate-300 text-red-600 focus:ring-red-500"
                    />
                  </th>
                  <th className="py-3 px-4">Brand</th>
                  <th className="py-3 px-4 text-center">Print Alias</th>
                  <th className="py-3 px-4">Slug</th>
                  <th className="py-3 px-4 text-center">Order</th>
                  <th className="py-3 px-4 text-center">Assigned Products</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredBrands.map((b) => {
                  const isChecked = selectedBrandNames.includes(b.name);
                  const pCount = productCountMap[b.name.toLowerCase()] || 0;

                  return (
                    <tr
                      key={b.slug || b.name}
                      className={`hover:bg-slate-50/80 transition ${
                        isChecked ? 'bg-red-50/30' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectBrand(b.name)}
                          className="rounded border-slate-300 text-red-600 focus:ring-red-500"
                        />
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                            {b.imageUrl ? (
                              <img
                                src={b.imageUrl}
                                alt={b.name}
                                className="w-full h-full object-contain p-1"
                              />
                            ) : (
                              <span className="text-xl">{b.icon || '🏷️'}</span>
                            )}
                          </div>
                          <div>
                            <div className="font-extrabold text-slate-900 text-sm">
                              {b.name}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              Wholesale Brand
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        {b.alias ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded font-black text-xs bg-red-50 text-red-700 border border-red-200">
                            {b.alias}
                          </span>
                        ) : (
                          <span className="text-slate-400 font-mono text-[11px]">-</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500">
                        {b.slug}
                      </td>

                      <td className="py-3.5 px-4 text-center font-bold text-slate-700">
                        {b.sortOrder || 1}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        {pCount > 0 ? (
                          <Link
                            href={`/products?brand=${encodeURIComponent(b.name)}`}
                            className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 hover:bg-blue-100 transition"
                            title="Click to view products in this brand"
                          >
                            <span>📦</span>
                            <span>{pCount} Products</span>
                            <span className="text-blue-400">→</span>
                          </Link>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-400">
                            0 Products
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end space-x-2">
                          <Link
                            href={`/products?brand=${encodeURIComponent(b.name)}`}
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                            title="View Products"
                          >
                            🔍
                          </Link>
                          <button
                            onClick={() => openEditModal(b)}
                            className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition font-bold"
                            title="Edit Brand"
                          >
                            ✏️
                          </button>
                          <button
                            onClick={() => setDeleteTarget(b)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition font-bold"
                            title="Delete Brand"
                          >
                            🗑️
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Brand Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <span className="text-xl">{editingBrand ? '✏️' : '➕'}</span>
                <h3 className="font-extrabold text-slate-900 text-base">
                  {editingBrand ? `Edit Brand: ${editingBrand.name}` : 'Create New Brand'}
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveBrand} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Brand Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. HAVERY GOLD, ANCHOR, CONA"
                  value={formName}
                  onChange={(e) => handleNameChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:bg-white focus:border-red-500 transition"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Brand Print Alias / Short Code
                </label>
                <input
                  type="text"
                  maxLength={6}
                  placeholder="e.g. H for HIFI, HG for Havery Gold, A for Anchor"
                  value={formAlias}
                  onChange={(e) => setFormAlias(e.target.value.toUpperCase())}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-red-700 uppercase outline-none focus:bg-white focus:border-red-500 transition"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Compact 1–3 letter code printed on physical counter estimate and invoice slips to save space.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  URL Slug *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. havery-gold"
                  value={formSlug}
                  onChange={(e) => setFormSlug(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-600 outline-none focus:bg-white focus:border-red-500 transition"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Unique identifier used in filters and internal references.
                </p>
              </div>

              {/* Icon Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Brand Icon Glyph
                </label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {DEFAULT_ICONS.map((ic) => (
                    <button
                      key={ic}
                      type="button"
                      onClick={() => setFormIcon(ic)}
                      className={`w-9 h-9 rounded-lg text-lg flex items-center justify-center transition ${
                        formIcon === ic
                          ? 'bg-red-50 border-2 border-red-500 shadow-xs'
                          : 'bg-slate-50 hover:bg-slate-100 border border-slate-200'
                      }`}
                    >
                      {ic}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  placeholder="Or custom icon/emoji (e.g. 🏢)"
                  value={formIcon}
                  onChange={(e) => setFormIcon(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:bg-white focus:border-red-500 transition"
                />
              </div>

              {/* Logo Image Upload */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Brand Logo Picture (Optional)
                </label>
                <div className="flex items-center space-x-3">
                  <div className="w-14 h-14 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                    {formImageUrl ? (
                      <img
                        src={formImageUrl}
                        alt="Logo Preview"
                        className="w-full h-full object-contain p-1"
                      />
                    ) : (
                      <span className="text-2xl">{formIcon || '🏷️'}</span>
                    )}
                  </div>

                  <div className="flex-1 space-y-1.5">
                    <input
                      type="file"
                      ref={fileInputRef}
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <div className="flex items-center space-x-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploading}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg transition"
                      >
                        {isUploading ? 'Uploading...' : 'Upload Logo'}
                      </button>
                      {formImageUrl && (
                        <button
                          type="button"
                          onClick={() => setFormImageUrl('')}
                          className="px-2.5 py-1.5 text-xs text-red-600 hover:bg-red-50 rounded-lg transition font-bold"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      placeholder="Or paste external image URL..."
                      value={formImageUrl}
                      onChange={(e) => setFormImageUrl(e.target.value)}
                      className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] outline-none focus:bg-white focus:border-red-500 transition"
                    />
                  </div>
                </div>
              </div>

              {/* Sort Order */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Sort Order
                </label>
                <input
                  type="number"
                  min="1"
                  value={formSortOrder}
                  onChange={(e) => setFormSortOrder(parseInt(e.target.value) || 1)}
                  className="w-24 px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:bg-white focus:border-red-500 transition"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Lower numbers appear first in product filters and dropdown menus.
                </p>
              </div>

              {editingBrand && editingBrand.name !== formName && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-800">
                  ⚠️ <strong>Renaming Brand:</strong> Saving will automatically cascade this brand name change to all products currently assigned to &ldquo;{editingBrand.name}&rdquo;.
                </div>
              )}

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition shadow-sm"
                >
                  {isSaving ? 'Saving...' : editingBrand ? 'Update Brand' : 'Create Brand'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-xl bg-red-100 text-red-600 flex items-center justify-center text-2xl mx-auto mb-3">
              🗑️
            </div>
            <h3 className="font-extrabold text-slate-900 text-center text-base">
              Delete Brand &ldquo;{deleteTarget.name}&rdquo;?
            </h3>

            {(productCountMap[deleteTarget.name.toLowerCase()] || 0) > 0 ? (
              <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 text-center">
                ⚠️ <strong>Notice:</strong> There are{' '}
                <strong>
                  {productCountMap[deleteTarget.name.toLowerCase()]} products
                </strong>{' '}
                currently assigned to this brand. Deleting this brand will remove it from filter choices, but products will remain in the catalog.
              </div>
            ) : (
              <p className="text-xs text-slate-500 text-center mt-2">
                No products are currently using this brand. This brand can be safely deleted.
              </p>
            )}

            <div className="mt-6 flex items-center justify-center space-x-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteSingle}
                disabled={isDeletingSingle}
                className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-xl transition shadow-sm"
              >
                {isDeletingSingle ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
