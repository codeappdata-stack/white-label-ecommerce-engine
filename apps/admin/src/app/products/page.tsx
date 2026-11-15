'use client';

import React, { useState, useMemo } from 'react';
import { HAVERY_GOLD_CATEGORIES, HAVERY_GOLD_PRODUCTS, SeedProduct } from '@hg/database';
import { calculateItemPricing, formatCurrency } from '@hg/core';
import { activeTenantConfig } from '@/lib/tenant';
import { TableSkeleton } from '@/components/Skeletons';

export default function ProductsManagementPage() {
  const [products, setProducts] = useState<SeedProduct[]>(HAVERY_GOLD_PRODUCTS);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [search, setSearch] = useState<string>('');
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingCode, setEditingCode] = useState<string | null>(null);

  // New/Edit product form state
  const [formCode, setFormCode] = useState('');
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState(HAVERY_GOLD_CATEGORIES[0]?.name || 'Premium Gold');
  const [formListPrice, setFormListPrice] = useState('500');
  const [formDiscount, setFormDiscount] = useState('0');
  const [formGst, setFormGst] = useState('18');
  const [formDescription, setFormDescription] = useState('');

  // Image upload state
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchCat = selectedCategory === 'All' || p.categoryName === selectedCategory;
      const q = search.toLowerCase();
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [products, selectedCategory, search]);

  const handleUpdateDiscount = (code: string, newDiscount: number) => {
    const safeDisc = Math.max(0, Math.min(100, newDiscount));
    setProducts((prev) =>
      prev.map((p) => (p.code === code ? { ...p, discountPct: safeDisc } : p))
    );
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingImage(true);
    try {
      // 1. Request signed upload URL from backend API
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: file.name,
          fileType: file.type,
          fileSize: file.size,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to request signed upload URL');
      }

      // 2. Direct upload to Supabase Storage via signed URL
      const uploadRes = await fetch(data.signedUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type },
        body: file,
      });

      if (!uploadRes.ok) {
        throw new Error('Failed to upload file to storage bucket');
      }

      setUploadedImageUrl(data.publicUrl);
    } catch (err: any) {
      alert(`Upload notice: ${err.message}. (Storage requires Supabase setup).`);
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const listPrice = parseFloat(formListPrice) || 0;
    const discountPct = parseFloat(formDiscount) || 0;
    const gstRate = parseFloat(formGst) || 18;

    if (!formCode || !formName || listPrice <= 0) {
      alert('Please fill out all required fields with valid values.');
      return;
    }

    if (editingCode) {
      setProducts((prev) =>
        prev.map((p) =>
          p.code === editingCode
            ? {
                ...p,
                name: formName,
                categoryName: formCategory,
                listPrice,
                discountPct,
                gstRate,
                description: formDescription,
              }
            : p
        )
      );
    } else {
      const newProd: SeedProduct = {
        code: formCode.toUpperCase(),
        categoryName: formCategory,
        name: formName,
        listPrice,
        discountPct,
        gstRate,
        icon: '▣',
        description: formDescription,
      };
      setProducts((prev) => [newProd, ...prev]);
    }

    setIsModalOpen(false);
    setEditingCode(null);
  };

  const openAddModal = () => {
    setEditingCode(null);
    setFormCode(`H${Math.floor(100 + Math.random() * 900)}PG`);
    setFormName('');
    setFormCategory('Premium Gold');
    setFormListPrice('850');
    setFormDiscount('0');
    setFormGst('18');
    setFormDescription('');
    setUploadedImageUrl(null);
    setIsModalOpen(true);
  };

  const openEditModal = (prod: SeedProduct) => {
    setEditingCode(prod.code);
    setFormCode(prod.code);
    setFormName(prod.name);
    setFormCategory(prod.categoryName);
    setFormListPrice(prod.listPrice.toString());
    setFormDiscount(prod.discountPct.toString());
    setFormGst(prod.gstRate.toString());
    setFormDescription(prod.description);
    setUploadedImageUrl(null);
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Product Catalog Management</h1>
          <p className="text-slate-500 text-sm mt-0.5">
            Manage your 38 Havery Gold products, adjust client discount margins, and update GST rates.
          </p>
        </div>
        <button
          onClick={openAddModal}
          className="inline-flex items-center px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold text-sm shadow-sm transition"
        >
          + Add New Product
        </button>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-4 justify-between items-center">
        <div className="flex-1 w-full md:max-w-md">
          <input
            type="text"
            placeholder="Search by code, product name, or category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto w-full md:w-auto pb-2 md:pb-0">
          <button
            onClick={() => setSelectedCategory('All')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
              selectedCategory === 'All'
                ? 'bg-red-50 text-red-700 border border-red-200'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All ({products.length})
          </button>
          {HAVERY_GOLD_CATEGORIES.map((cat) => (
            <button
              key={cat.slug}
              onClick={() => setSelectedCategory(cat.name)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                selectedCategory === cat.name
                  ? 'bg-red-50 text-red-700 border border-red-200'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase font-bold text-slate-500 tracking-wider">
              <tr>
                <th className="px-6 py-3.5">Code</th>
                <th className="px-6 py-3.5">Product & Category</th>
                <th className="px-6 py-3.5">List Price</th>
                <th className="px-6 py-3.5">Discount %</th>
                <th className="px-6 py-3.5">Net Price</th>
                <th className="px-6 py-3.5">GST (18%)</th>
                <th className="px-6 py-3.5">Incl. GST</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredProducts.map((p) => {
                const pricing = calculateItemPricing(p.listPrice, p.discountPct, p.gstRate);

                return (
                  <tr key={p.code} className="hover:bg-slate-50/70 transition">
                    <td className="px-6 py-4 font-mono font-bold text-slate-900 text-xs">
                      {p.code}
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-900">{p.name}</div>
                      <div className="text-xs text-slate-500">{p.categoryName}</div>
                    </td>
                    <td className="px-6 py-4 font-semibold text-slate-900">
                      {formatCurrency(pricing.listPrice)}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center space-x-1.5">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={p.discountPct}
                          onChange={(e) =>
                            handleUpdateDiscount(p.code, parseFloat(e.target.value) || 0)
                          }
                          className="w-16 px-2 py-1 border border-slate-300 rounded text-xs font-semibold text-center"
                        />
                        <span className="text-xs text-slate-400">%</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-xs font-semibold text-slate-700">
                      {formatCurrency(pricing.netPrice)}
                    </td>
                    <td className="px-6 py-4 text-xs text-sky-700 font-medium">
                      +{formatCurrency(pricing.gstAmount)}
                    </td>
                    <td className="px-6 py-4 font-bold text-slate-900">
                      {formatCurrency(pricing.finalPrice)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => openEditModal(p)}
                        className="text-xs font-bold text-slate-600 hover:text-red-600 px-2.5 py-1 rounded hover:bg-slate-100 transition"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100">
            <div className="flex justify-between items-center mb-5 pb-3 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">
                {editingCode ? `Edit Product: ${editingCode}` : 'Add New Product'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Product Code</label>
                  <input
                    type="text"
                    required
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    disabled={!!editingCode}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm uppercase font-mono disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Category</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    {HAVERY_GOLD_CATEGORIES.map((c) => (
                      <option key={c.slug} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Product Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 4 Way or 8 Way TPN DD"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">List Price (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={formListPrice}
                    onChange={(e) => setFormListPrice(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Discount %</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={formDiscount}
                    onChange={(e) => setFormDiscount(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">GST Rate %</label>
                  <input
                    type="number"
                    value={formGst}
                    onChange={(e) => setFormGst(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              {/* Secure Signed Image Upload */}
              <div className="pt-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Product Image (Supabase Signed Upload URL)
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileUpload}
                  className="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-red-50 file:text-red-700 hover:file:bg-red-100"
                />
                {uploadingImage && <p className="text-xs text-slate-400 mt-1">Generating signed URL & uploading...</p>}
                {uploadedImageUrl && (
                  <p className="text-xs text-emerald-600 font-semibold mt-1 truncate">
                    ✓ Uploaded: {uploadedImageUrl}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div className="flex justify-end space-x-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold shadow-sm"
                >
                  Save Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
