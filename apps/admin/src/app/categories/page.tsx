'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { SeedCategory, SeedProduct } from '@hg/database';

const DEFAULT_ICONS = ['📁', '⚡', '🔌', '💡', '▣', '▤', '⚙️', '💎', '🏷️', '📦', '🏠', '🛠️', '🔘', '🔲'];

export default function CategoriesPage() {
  const [categories, setCategories] = useState<SeedCategory[]>([]);
  const [products, setProducts] = useState<SeedProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Bulk selection
  const [selectedCategoryNames, setSelectedCategoryNames] = useState<string[]>([]);
  const [isDeletingBulk, setIsDeletingBulk] = useState(false);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<SeedCategory | null>(null);
  const [formName, setFormName] = useState('');
  const [formSlug, setFormSlug] = useState('');
  const [formIcon, setFormIcon] = useState('📁');
  const [formImageUrl, setFormImageUrl] = useState('');
  const [formSortOrder, setFormSortOrder] = useState<number>(1);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Single delete confirm modal
  const [deleteTarget, setDeleteTarget] = useState<SeedCategory | null>(null);
  const [isDeletingSingle, setIsDeletingSingle] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [catRes, prodRes] = await Promise.all([
        fetch('/api/categories').then((r) => r.json()),
        fetch('/api/products').then((r) => r.json()),
      ]);

      if (Array.isArray(catRes)) setCategories(catRes);
      if (Array.isArray(prodRes)) setProducts(prodRes);
    } catch (err) {
      console.warn('Failed to fetch categories/products:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreateModal = () => {
    setEditingCategory(null);
    setFormName('');
    setFormSlug('');
    setFormIcon('📁');
    setFormImageUrl('');
    setFormSortOrder(categories.length + 1);
    setIsModalOpen(true);
  };

  const openEditModal = (cat: SeedCategory) => {
    setEditingCategory(cat);
    setFormName(cat.name);
    setFormSlug(cat.slug);
    setFormIcon(cat.icon || '📁');
    setFormImageUrl(cat.imageUrl || '');
    setFormSortOrder(cat.sortOrder || 1);
    setIsModalOpen(true);
  };

  const handleNameChange = (val: string) => {
    setFormName(val);
    if (!editingCategory) {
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
      alert('Network error uploading category photo');
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      alert('Category name is required.');
      return;
    }

    setIsSaving(true);
    try {
      const slug = formSlug.trim() || formName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      const payload = {
        name: formName.trim(),
        slug,
        icon: formIcon || '📁',
        imageUrl: formImageUrl.trim() || undefined,
        sortOrder: Number(formSortOrder) || 1,
        oldName: editingCategory ? editingCategory.name : undefined,
      };

      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (data.success && data.categories) {
        setCategories(data.categories);
        setIsModalOpen(false);
      } else {
        alert(data.error || 'Failed to save category');
      }
    } catch (err: any) {
      alert('Error saving category: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteCategory = async () => {
    if (!deleteTarget) return;

    setIsDeletingSingle(true);
    try {
      const res = await fetch(`/api/categories?name=${encodeURIComponent(deleteTarget.name)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success && data.categories) {
        setCategories(data.categories);
        setSelectedCategoryNames((prev) => prev.filter((n) => n !== deleteTarget.name));
        setDeleteTarget(null);
      } else {
        alert(data.error || 'Failed to delete category');
      }
    } catch (err: any) {
      alert('Error deleting category: ' + err.message);
    } finally {
      setIsDeletingSingle(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedCategoryNames.length === 0) return;
    if (!confirm(`Are you sure you want to delete ${selectedCategoryNames.length} selected category(ies)?`)) {
      return;
    }

    setIsDeletingBulk(true);
    try {
      const res = await fetch('/api/categories', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ names: selectedCategoryNames }),
      });
      const data = await res.json();
      if (data.success && data.categories) {
        setCategories(data.categories);
        setSelectedCategoryNames([]);
      } else {
        alert(data.error || 'Failed to delete categories');
      }
    } catch (err: any) {
      alert('Error deleting categories: ' + err.message);
    } finally {
      setIsDeletingBulk(false);
    }
  };

  const filteredCategories = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return categories;
    return categories.filter((c) =>
      c.name.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q)
    );
  }, [categories, search]);

  const allSelected =
    categories.length > 0 &&
    categories.every((c) => selectedCategoryNames.includes(c.name));

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedCategoryNames([]);
    } else {
      setSelectedCategoryNames(categories.map((c) => c.name));
    }
  };

  const toggleSelectCategory = (name: string) => {
    setSelectedCategoryNames((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  };

  return (
    <div className="space-y-6">
      {/* Page Title & Main Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center space-x-2">
            <span>📁</span>
            <span>Category Management</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Create, edit, organize and manage product categories for your catalog.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {selectedCategoryNames.length > 0 && (
            <button
              onClick={handleBulkDelete}
              disabled={isDeletingBulk}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-xs transition shadow-sm flex items-center space-x-1.5"
            >
              <span>🗑️</span>
              <span>
                {isDeletingBulk
                  ? 'Deleting...'
                  : `Delete Selected (${selectedCategoryNames.length})`}
              </span>
            </button>
          )}

          <button
            onClick={openCreateModal}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition shadow-sm flex items-center space-x-1.5"
          >
            <span>+</span>
            <span>Create Category</span>
          </button>
        </div>
      </div>

      {/* Summary Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Categories</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{categories.length}</p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center text-lg font-bold">
            📁
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Catalog Products</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{products.length}</p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center text-lg font-bold">
            🏷️
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Active Categories</p>
            <p className="text-2xl font-black text-slate-900 mt-1">
              {categories.filter((c) => products.some((p) => p.categoryName === c.name)).length}
            </p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center text-lg font-bold">
            ⚡
          </div>
        </div>
      </div>

      {/* Search & Actions Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="w-full sm:w-80 relative">
          <input
            type="text"
            placeholder="Search category name or slug..."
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

        {categories.length > 0 && (
          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            <button
              onClick={toggleSelectAll}
              className="px-3 py-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
            >
              {allSelected ? 'Deselect All' : `Select All (${categories.length})`}
            </button>
          </div>
        )}
      </div>

      {/* Categories Table / List */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-slate-400 text-xs">
            <p className="animate-pulse">Loading categories...</p>
          </div>
        ) : filteredCategories.length === 0 ? (
          <div className="py-16 text-center">
            <div className="text-4xl mb-3">📁</div>
            <p className="text-base font-bold text-slate-800">
              {search ? 'No categories matching search' : 'No categories found'}
            </p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-4">
              {search
                ? `No categories match "${search}". Try clearing your search.`
                : 'Get started by creating your first product category.'}
            </p>
            {search ? (
              <button
                onClick={() => setSearch('')}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition"
              >
                Clear Search
              </button>
            ) : (
              <button
                onClick={openCreateModal}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition shadow-sm"
              >
                + Create First Category
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-bold">
                  <th className="py-3 px-4 w-10">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      className="rounded border-slate-300 text-red-600 focus:ring-red-500 cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Slug</th>
                  <th className="py-3 px-4 text-center">Products</th>
                  <th className="py-3 px-4 text-center">Sort Order</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCategories.map((cat) => {
                  const prodCount = products.filter((p) => p.categoryName === cat.name).length;
                  const isSelected = selectedCategoryNames.includes(cat.name);

                  return (
                    <tr
                      key={cat.slug || cat.name}
                      className={`hover:bg-slate-50/60 transition ${
                        isSelected ? 'bg-red-50/40' : ''
                      }`}
                    >
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectCategory(cat.name)}
                          className="rounded border-slate-300 text-red-600 focus:ring-red-500 cursor-pointer"
                        />
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center space-x-3">
                          {cat.imageUrl ? (
                            <img
                              src={cat.imageUrl}
                              alt={cat.name}
                              className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-lg shrink-0">
                              {cat.icon || '📁'}
                            </div>
                          )}
                          <div>
                            <p className="font-extrabold text-slate-900 text-xs">{cat.name}</p>
                            <p className="text-[10px] text-slate-400">Icon: {cat.icon || '📁'}</p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <code className="px-2 py-0.5 bg-slate-100 border border-slate-200 rounded text-[11px] font-mono text-slate-600">
                          {cat.slug}
                        </code>
                      </td>

                      <td className="py-3 px-4 text-center">
                        <Link
                          href={`/products?category=${encodeURIComponent(cat.name)}`}
                          className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                        >
                          {prodCount} item{prodCount === 1 ? '' : 's'}
                        </Link>
                      </td>

                      <td className="py-3 px-4 text-center font-bold text-slate-500">
                        {cat.sortOrder ?? '-'}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end space-x-2">
                          <button
                            onClick={() => openEditModal(cat)}
                            className="px-2.5 py-1 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 font-bold transition text-xs"
                          >
                            ✏️ Edit
                          </button>
                          <button
                            onClick={() => setDeleteTarget(cat)}
                            className="px-2.5 py-1 rounded-lg text-red-600 hover:text-red-700 hover:bg-red-50 font-bold transition text-xs"
                          >
                            🗑️ Delete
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

      {/* Modal: Create or Edit Category */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-100">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-black text-slate-900 text-sm flex items-center space-x-1.5">
                <span>📁</span>
                <span>{editingCategory ? 'Edit Category' : 'Create New Category'}</span>
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-sm w-7 h-7 flex items-center justify-center rounded-lg hover:bg-slate-100 transition"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Category Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Surface Box, Modular Range"
                  value={formName}
                  onChange={(e) => handleNameChange(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs outline-none focus:border-red-500 font-medium transition"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Slug (URL identifier)
                </label>
                <input
                  type="text"
                  placeholder="surface-box"
                  value={formSlug}
                  onChange={(e) => setFormSlug(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs outline-none focus:border-red-500 font-mono transition"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Category Icon Glyph
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {DEFAULT_ICONS.map((icon) => (
                    <button
                      key={icon}
                      type="button"
                      onClick={() => setFormIcon(icon)}
                      className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm transition ${
                        formIcon === icon
                          ? 'bg-red-50 border-2 border-red-500 font-bold'
                          : 'bg-slate-50 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {icon}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  placeholder="Custom emoji or icon..."
                  value={formIcon}
                  onChange={(e) => setFormIcon(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Category Photo / Banner Image (Optional)
                </label>
                <div className="flex items-center space-x-3 mb-2">
                  {formImageUrl ? (
                    <img
                      src={formImageUrl}
                      alt="Category preview"
                      className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-xl shrink-0">
                      {formIcon || '📁'}
                    </div>
                  )}

                  <div className="flex-1 space-y-1">
                    <input
                      type="file"
                      ref={fileInputRef}
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading}
                      className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg text-xs transition border border-slate-200 flex items-center space-x-1"
                    >
                      <span>📷</span>
                      <span>{isUploading ? 'Uploading...' : 'Upload Image'}</span>
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  placeholder="Or paste image URL (https://...)"
                  value={formImageUrl}
                  onChange={(e) => setFormImageUrl(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs outline-none focus:border-red-500 font-mono transition"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Display Sort Order
                </label>
                <input
                  type="number"
                  min="1"
                  value={formSortOrder}
                  onChange={(e) => setFormSortOrder(Number(e.target.value))}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs outline-none focus:border-red-500 transition"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold rounded-xl text-xs transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition shadow-sm"
                >
                  {isSaving ? 'Saving...' : editingCategory ? '✓ Update Category' : '✓ Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Single Category Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-sm overflow-hidden p-5 animate-in fade-in zoom-in-95 duration-100">
            <div className="text-center">
              <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center text-xl mx-auto mb-3">
                🗑️
              </div>
              <h3 className="text-sm font-black text-slate-900">
                Delete Category &quot;{deleteTarget.name}&quot;?
              </h3>
              {products.filter((p) => p.categoryName === deleteTarget.name).length > 0 && (
                <p className="text-xs text-amber-600 font-bold mt-2 bg-amber-50 p-2 rounded-lg border border-amber-200">
                  ⚠️ Warning: {products.filter((p) => p.categoryName === deleteTarget.name).length} product(s) are currently in this category. Their category will become &quot;Uncategorized&quot;.
                </p>
              )}
              <p className="text-xs text-slate-500 mt-2">
                This category will be permanently removed from both web admin and customer mobile apps.
              </p>
            </div>

            <div className="mt-5 flex items-center justify-center space-x-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold rounded-xl text-xs transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteCategory}
                disabled={isDeletingSingle}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-xs transition shadow-sm"
              >
                {isDeletingSingle ? 'Deleting...' : 'Delete Category'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
