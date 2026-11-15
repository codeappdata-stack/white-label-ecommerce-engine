'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { SeedCategory, SeedProduct } from '@hg/database';
import { calculateItemPricing, formatCurrency } from '@hg/core';
import { activeTenantConfig } from '@/lib/tenant';
import { TableSkeleton } from '@/components/Skeletons';

export default function ProductsManagementPage() {
  const [products, setProducts] = useState<SeedProduct[]>([]);
  const [categories, setCategories] = useState<SeedCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [search, setSearch] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  // New/Edit product form state
  const [isProductModalOpen, setIsProductModalOpen] = useState<boolean>(false);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [formCode, setFormCode] = useState('');
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState('Premium Gold');
  const [formListPrice, setFormListPrice] = useState('850');
  const [formDiscount, setFormDiscount] = useState('0');
  const [formGst, setFormGst] = useState('18');
  const [formDescription, setFormDescription] = useState('');
  const [isSavingProduct, setIsSavingProduct] = useState(false);

  // New Category modal state
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState<boolean>(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryIcon, setNewCategoryIcon] = useState('▤');
  const [isSavingCategory, setIsSavingCategory] = useState(false);

  // Load live data from API
  const loadData = async () => {
    try {
      const [prodRes, catRes] = await Promise.all([
        fetch('/api/products').then((r) => r.json()),
        fetch('/api/categories').then((r) => r.json()),
      ]);

      if (Array.isArray(prodRes)) setProducts(prodRes);
      if (Array.isArray(catRes)) {
        setCategories(catRes);
        if (catRes.length > 0 && !formCategory) {
          setFormCategory(catRes[0].name);
        }
      }
    } catch (err) {
      console.warn('Could not load products/categories from API:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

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

  const handleUpdateDiscount = async (code: string, newDiscount: number) => {
    const safeDisc = Math.max(0, Math.min(100, newDiscount));
    const target = products.find((p) => p.code === code);
    if (!target) return;

    const updated = { ...target, discountPct: safeDisc };
    setProducts((prev) => prev.map((p) => (p.code === code ? updated : p)));

    try {
      await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated),
      });
    } catch {
      // Revert if error
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const listPrice = parseFloat(formListPrice) || 0;
    const discountPct = parseFloat(formDiscount) || 0;
    const gstRate = parseFloat(formGst) || 18;

    if (!formCode || !formName || listPrice <= 0) {
      alert('Please fill out all required fields with valid values.');
      return;
    }

    const payload: SeedProduct = {
      code: formCode.trim().toUpperCase(),
      categoryName: formCategory,
      name: formName.trim(),
      listPrice,
      discountPct,
      gstRate,
      icon: '▣',
      description: formDescription,
    };

    setIsSavingProduct(true);
    try {
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        setProducts(data.products);
        setIsProductModalOpen(false);
        setEditingCode(null);
        alert(`Product ${payload.code} saved successfully! It is now live in both Admin and Mobile App.`);
      } else {
        alert(data.error || 'Failed to save product');
      }
    } catch (err: any) {
      alert('Network error saving product: ' + err.message);
    } finally {
      setIsSavingProduct(false);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) {
      alert('Please enter a category name');
      return;
    }

    setIsSavingCategory(true);
    try {
      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newCategoryName.trim(),
          icon: newCategoryIcon || '▤',
        }),
      });
      const data = await res.json();
      if (data.success) {
        setCategories(data.categories);
        setFormCategory(newCategoryName.trim());
        setNewCategoryName('');
        setIsCategoryModalOpen(false);
        alert(`Category "${newCategoryName.trim()}" created successfully! It is now available in the app.`);
      } else {
        alert(data.error || 'Failed to save category');
      }
    } catch (err: any) {
      alert('Network error creating category: ' + err.message);
    } finally {
      setIsSavingCategory(false);
    }
  };

  const openAddModal = () => {
    setEditingCode(null);
    setFormCode('');
    setFormName('');
    setFormCategory(categories[0]?.name || 'Premium Gold');
    setFormListPrice('850');
    setFormDiscount('0');
    setFormGst('18');
    setFormDescription('');
    setIsProductModalOpen(true);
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
    setIsProductModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Page Title & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Products & Catalog</h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage wholesale products, list prices, discounts, and categories. All changes sync LIVE to the mobile app.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsCategoryModalOpen(true)}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl text-xs transition border border-slate-300 shadow-sm"
          >
            + Add Category
          </button>
          <button
            onClick={openAddModal}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-xs transition shadow-sm"
          >
            + Add Product
          </button>
        </div>
      </div>

      {/* Categories Horizontal Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        <button
          onClick={() => setSelectedCategory('All')}
          className={`px-4 py-1.5 rounded-full text-xs font-bold transition whitespace-nowrap ${
            selectedCategory === 'All'
              ? 'bg-red-600 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          All Categories ({products.length})
        </button>
        {categories.map((cat) => (
          <button
            key={cat.slug || cat.name}
            onClick={() => setSelectedCategory(cat.name)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition whitespace-nowrap ${
              selectedCategory === cat.name
                ? 'bg-red-600 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            {cat.icon} {cat.name}
          </button>
        ))}
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="w-full sm:w-96 relative">
          <input
            type="text"
            placeholder="Search by code (e.g. H2MB12MM) or name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full px-3.5 py-2 pl-9 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:bg-white focus:border-red-500 transition"
          />
          <span className="absolute left-3 top-2.5 text-slate-400 text-xs">🔍</span>
        </div>
        <div className="text-xs text-slate-500 font-medium">
          Showing <strong>{filteredProducts.length}</strong> products
        </div>
      </div>

      {/* Products Table */}
      {loading ? (
        <TableSkeleton rows={8} />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Category & Name</th>
                  <th className="px-4 py-3 text-right">List Price</th>
                  <th className="px-4 py-3 text-center">Disc %</th>
                  <th className="px-4 py-3 text-right">Taxable Base</th>
                  <th className="px-4 py-3 text-right">GST (18%)</th>
                  <th className="px-4 py-3 text-right font-black text-slate-900">Final (Incl. Tax)</th>
                  <th className="px-4 py-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredProducts.map((p) => {
                  const pricing = calculateItemPricing(p.listPrice, p.discountPct, p.gstRate, 'with_bill');

                  return (
                    <tr key={p.code} className="hover:bg-slate-50/70 transition">
                      <td className="px-4 py-3 font-mono font-bold text-slate-800">
                        {p.code}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{p.name}</div>
                        <div className="text-[11px] text-slate-400">{p.categoryName}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-slate-700">
                        {formatCurrency(p.listPrice, activeTenantConfig.store.currencySymbol)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={p.discountPct}
                          onChange={(e) => handleUpdateDiscount(p.code, parseFloat(e.target.value) || 0)}
                          className="w-14 px-1.5 py-1 text-center font-bold border border-slate-200 rounded text-xs bg-slate-50 focus:bg-white focus:border-red-500"
                        />
                        %
                      </td>
                      <td className="px-4 py-3 text-right text-slate-600 font-mono">
                        {formatCurrency(pricing.netPrice, activeTenantConfig.store.currencySymbol)}
                      </td>
                      <td className="px-4 py-3 text-right text-blue-600 font-mono">
                        +{formatCurrency(pricing.gstAmount, activeTenantConfig.store.currencySymbol)}
                      </td>
                      <td className="px-4 py-3 text-right font-black text-slate-900 font-mono">
                        {formatCurrency(pricing.finalPrice, activeTenantConfig.store.currencySymbol)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          onClick={() => openEditModal(p)}
                          className="px-2.5 py-1 text-[11px] font-bold text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded"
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
      )}

      {/* Add / Edit Product Modal */}
      {isProductModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-extrabold text-slate-900 mb-1">
              {editingCode ? `Edit Product: ${editingCode}` : 'Add New Wholesale Product'}
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Enter product code, name, category, and list price. Updates reflect immediately in the mobile catalog.
            </p>

            <form onSubmit={handleSaveProduct} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Product Code *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. H2MB12MM"
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono font-bold uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Category *</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-medium"
                  >
                    {categories.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Product Name / Variant *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 12 Module (12MM)"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">List Price (₹) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={formListPrice}
                    onChange={(e) => setFormListPrice(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-bold font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Default Disc %</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={formDiscount}
                    onChange={(e) => setFormDiscount(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">GST Rate %</label>
                  <input
                    type="number"
                    value={formGst}
                    onChange={(e) => setFormGst(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Description (Optional)</label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Product specifications, size, or pack quantity..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsProductModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingProduct}
                  className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-lg shadow-sm disabled:opacity-50"
                >
                  {isSavingProduct ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Category Modal */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-extrabold text-slate-900 mb-1">Create New Category</h3>
            <p className="text-xs text-slate-500 mb-4">
              Add a new category for grouping electrical products. It will show up immediately in filters and the mobile catalog.
            </p>

            <form onSubmit={handleSaveCategory} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Category Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Distribution Boxes, MCB Isolators..."
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Category Icon / Emoji</label>
                <input
                  type="text"
                  value={newCategoryIcon}
                  onChange={(e) => setNewCategoryIcon(e.target.value)}
                  placeholder="e.g. ▤, ▣, ⚡, 📦"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCategoryModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingCategory}
                  className="px-4 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg shadow-sm disabled:opacity-50"
                >
                  {isSavingCategory ? 'Saving...' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
