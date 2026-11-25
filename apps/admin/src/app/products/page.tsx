'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import { SeedCategory, SeedProduct } from '@hg/database';
import { calculateItemPricing, formatCurrency, resolveBrandAlias, resolveSeriesAlias } from '@hg/core';
import { activeTenantConfig } from '@/lib/tenant';
import { TableSkeleton } from '@/components/Skeletons';

export default function ProductsManagementPage() {
  const [products, setProducts] = useState<SeedProduct[]>([]);
  const [categories, setCategories] = useState<SeedCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedBrand, setSelectedBrand] = useState<string>('All');
  const [selectedSeries, setSelectedSeries] = useState<string>('All');
  const [search, setSearch] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  // Single Add/Edit Product Modal State
  const [isProductModalOpen, setIsProductModalOpen] = useState<boolean>(false);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [formCode, setFormCode] = useState('');
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState('Metal Box');
  const [formBrand, setFormBrand] = useState('HG STORE');
  const [formBrandAlias, setFormBrandAlias] = useState('HG');
  const [formSeries, setFormSeries] = useState('');
  const [formSeriesAlias, setFormSeriesAlias] = useState('');
  const [formColour, setFormColour] = useState('');
  const [formPacking, setFormPacking] = useState('');
  const [formListPrice, setFormListPrice] = useState('850');
  const [formDiscount, setFormDiscount] = useState('0');
  const [formGst, setFormGst] = useState('18');
  const [formDescription, setFormDescription] = useState('');
  const [formImage, setFormImage] = useState('');
  const [isSavingProduct, setIsSavingProduct] = useState(false);

  // New Category Modal State
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState<boolean>(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryIcon, setNewCategoryIcon] = useState('▤');
  const [newCategoryImage, setNewCategoryImage] = useState('');
  const [isSavingCategory, setIsSavingCategory] = useState(false);

  // New Brand Modal State
  const [brands, setBrands] = useState<{ name: string; slug: string; icon?: string }[]>([]);
  const [isBrandModalOpen, setIsBrandModalOpen] = useState<boolean>(false);
  const [newBrandName, setNewBrandName] = useState('');
  const [newBrandIcon, setNewBrandIcon] = useState('🏷️');
  const [isSavingBrand, setIsSavingBrand] = useState(false);

  // Bulk Product Listing Modal State (Excel/CSV & Online)
  const [isBulkModalOpen, setIsBulkModalOpen] = useState<boolean>(false);
  const [bulkMode, setBulkMode] = useState<'excel' | 'online'>('excel');
  const [bulkOnlineText, setBulkOnlineText] = useState('');
  const [bulkParsedProducts, setBulkParsedProducts] = useState<SeedProduct[]>([]);
  const [isImportingBulk, setIsImportingBulk] = useState(false);
  const [importMode, setImportMode] = useState<'skip' | 'update'>('skip');

  // Bulk Product Selection State
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [isDeletingBulk, setIsDeletingBulk] = useState<boolean>(false);

  // Manage Categories Modal State
  const [isManageCategoriesOpen, setIsManageCategoriesOpen] = useState<boolean>(false);
  const [selectedCategoryNames, setSelectedCategoryNames] = useState<string[]>([]);
  const [isDeletingBulkCategories, setIsDeletingBulkCategories] = useState<boolean>(false);

  // Load live data from API
  const loadData = async () => {
    try {
      const [prodRes, catRes, brandRes] = await Promise.all([
        fetch('/api/products').then((r) => r.json()),
        fetch('/api/categories').then((r) => r.json()),
        fetch('/api/brands').then((r) => r.json()),
      ]);

      if (Array.isArray(prodRes)) setProducts(prodRes);
      if (Array.isArray(catRes)) {
        setCategories(catRes);
        if (catRes.length > 0 && !formCategory) {
          setFormCategory(catRes[0].name);
        }
      }
      if (Array.isArray(brandRes)) {
        setBrands(brandRes);
        if (brandRes.length > 0 && !formBrand) {
          setFormBrand(brandRes[0].name);
        }
      }
    } catch (err) {
      console.warn('Could not load products/categories/brands from API:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const b = params.get('brand');
      const c = params.get('category');
      if (b) setSelectedBrand(b);
      if (c) setSelectedCategory(c);
    }
  }, []);

  // Hierarchy Level 2: Available Brands based on Selected Category
  const availableBrands = useMemo(() => {
    const brandSet = new Set<string>();
    products.forEach((p) => {
      const matchCat = selectedCategory === 'All' || p.categoryName === selectedCategory;
      if (matchCat && p.brand && p.brand.trim()) {
        brandSet.add(p.brand.trim());
      }
    });
    return ['All', ...Array.from(brandSet)];
  }, [products, selectedCategory]);

  // Hierarchy Level 3: Available Series based on Selected Category + Brand
  const availableSeries = useMemo(() => {
    const seriesSet = new Set<string>();
    products.forEach((p) => {
      const matchCat = selectedCategory === 'All' || p.categoryName === selectedCategory;
      const matchBrand = selectedBrand === 'All' || p.brand === selectedBrand;
      if (matchCat && matchBrand && (p as any).series && (p as any).series.trim()) {
        seriesSet.add((p as any).series.trim());
      }
    });
    return ['All', ...Array.from(seriesSet)];
  }, [products, selectedCategory, selectedBrand]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchCat = selectedCategory === 'All' || p.categoryName === selectedCategory;
      const matchBrand = selectedBrand === 'All' || p.brand === selectedBrand;
      const matchSeries = selectedSeries === 'All' || (p as any).series === selectedSeries;
      const q = search.toLowerCase();
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q) ||
        (p.brand && p.brand.toLowerCase().includes(q)) ||
        ((p as any).series && (p as any).series.toLowerCase().includes(q));
      return matchCat && matchBrand && matchSeries && matchSearch;
    });
  }, [products, selectedCategory, selectedBrand, selectedSeries, search]);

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

  const toggleSelectProduct = (code: string) => {
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const toggleSelectAllProducts = () => {
    const filteredCodes = filteredProducts.map((p) => p.code);
    const allSelected =
      filteredCodes.length > 0 && filteredCodes.every((c) => selectedCodes.includes(c));
    if (allSelected) {
      setSelectedCodes((prev) => prev.filter((c) => !filteredCodes.includes(c)));
    } else {
      setSelectedCodes((prev) => Array.from(new Set([...prev, ...filteredCodes])));
    }
  };

  const handleBulkDeleteProducts = async () => {
    if (selectedCodes.length === 0) return;
    const confirmed = window.confirm(
      `Are you sure you want to PERMANENTLY delete ${selectedCodes.length} selected product(s)? This action cannot be undone.`
    );
    if (!confirmed) return;

    setIsDeletingBulk(true);
    try {
      const res = await fetch('/api/products', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codes: selectedCodes }),
      });
      const data = await res.json();
      if (data.success && data.products) {
        setProducts(data.products);
        const count = selectedCodes.length;
        setSelectedCodes([]);
        alert(`Successfully deleted ${count} product(s) from catalog.`);
      } else {
        alert(data.error || 'Failed to delete selected products');
      }
    } catch (err: any) {
      alert('Network error deleting products: ' + err.message);
    } finally {
      setIsDeletingBulk(false);
    }
  };

  const handleDeleteCategory = async (name: string) => {
    const confirmed = window.confirm(`Are you sure you want to delete category "${name}"?`);
    if (!confirmed) return;
    try {
      const res = await fetch(`/api/categories?name=${encodeURIComponent(name)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success && data.categories) {
        setCategories(data.categories);
        setSelectedCategoryNames((prev) => prev.filter((n) => n !== name));
        alert(`Category "${name}" deleted.`);
      } else {
        alert(data.error || 'Failed to delete category');
      }
    } catch (err: any) {
      alert('Error deleting category: ' + err.message);
    }
  };

  const handleBulkDeleteCategories = async () => {
    if (selectedCategoryNames.length === 0) return;
    const confirmed = window.confirm(
      `Are you sure you want to delete ${selectedCategoryNames.length} selected category(ies)?`
    );
    if (!confirmed) return;

    setIsDeletingBulkCategories(true);
    try {
      const res = await fetch('/api/categories', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ names: selectedCategoryNames }),
      });
      const data = await res.json();
      if (data.success && data.categories) {
        setCategories(data.categories);
        const count = selectedCategoryNames.length;
        setSelectedCategoryNames([]);
        alert(`Successfully deleted ${count} category(ies).`);
      } else {
        alert(data.error || 'Failed to delete categories');
      }
    } catch (err: any) {
      alert('Error deleting categories: ' + err.message);
    } finally {
      setIsDeletingBulkCategories(false);
    }
  };

  const handleDeleteProduct = async (code: string, name: string) => {
    const confirmed = window.confirm(`Are you sure you want to permanently delete product: ${code} (${name})?`);
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/products?code=${encodeURIComponent(code)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        setProducts(data.products);
        setSelectedCodes((prev) => prev.filter((c) => c !== code));
        alert(`Product ${code} deleted successfully.`);
      } else {
        alert(data.error || 'Failed to delete product');
      }
    } catch (err: any) {
      alert('Network error deleting product: ' + err.message);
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
      brand: formBrand.trim() || 'HG STORE',
      brandAlias: formBrandAlias.trim() || resolveBrandAlias(formBrand),
      series: formSeries.trim() || undefined,
      seriesAlias: formSeriesAlias.trim() || resolveSeriesAlias(formSeries) || undefined,
      colour: formColour.trim(),
      packing: formPacking.trim(),
      name: formName.trim(),
      listPrice,
      discountPct,
      gstRate,
      icon: '▣',
      images: formImage ? [formImage] : [],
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
        alert(`Product ${payload.code} saved successfully! It is live on both Admin and Mobile App.`);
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
          imageUrl: newCategoryImage.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setCategories(data.categories);
        setFormCategory(newCategoryName.trim());
        setNewCategoryName('');
        setNewCategoryImage('');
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

  const handleSaveBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBrandName.trim()) {
      alert('Please enter a brand name');
      return;
    }

    setIsSavingBrand(true);
    try {
      const res = await fetch('/api/brands', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newBrandName.trim(),
          icon: newBrandIcon || '🏷️',
        }),
      });
      const data = await res.json();
      if (data.success) {
        setBrands(data.brands);
        setFormBrand(newBrandName.trim());
        setNewBrandName('');
        setIsBrandModalOpen(false);
        alert(`Brand "${newBrandName.trim()}" created successfully! It is now available in both Admin and Mobile App.`);
      } else {
        alert(data.error || 'Failed to save brand');
      }
    } catch (err: any) {
      alert('Network error creating brand: ' + err.message);
    } finally {
      setIsSavingBrand(false);
    }
  };

  // Bulk Upload Handlers
  const handleDownloadSampleXlsx = () => {
    window.location.href = '/api/products/bulk?format=xlsx';
  };

  const handleDownloadSampleCsv = () => {
    window.location.href = '/api/products/bulk?format=csv';
  };

  const handleExportCatalog = (format: 'xlsx' | 'csv' = 'xlsx') => {
    window.location.href = `/api/products/bulk?action=export&format=${format}`;
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      alert('File exceeds the 10MB import limit.');
      return;
    }

    try {
      const arrayBuffer = await file.arrayBuffer();
      const wb = XLSX.read(new Uint8Array(arrayBuffer), {
        type: 'array',
        sheetRows: 5005,
        cellFormula: false,
        cellHTML: false,
        cellNF: false,
      });
      const firstSheetName = wb.SheetNames[0];
      if (!firstSheetName) {
        alert('File contains no sheets');
        return;
      }

      const sheet = wb.Sheets[firstSheetName];
      if (!sheet) {
        alert('File contains no readable sheet');
        return;
      }
      const rawRows: any[] = XLSX.utils.sheet_to_json(sheet);

      if (!Array.isArray(rawRows) || rawRows.length === 0) {
        alert('No data rows found in the uploaded file');
        return;
      }

      const parsed: SeedProduct[] = [];

      for (const row of rawRows) {
        const code = (
          row['Product Code'] ||
          row['Code'] ||
          row['code'] ||
          row['SKU'] ||
          row['Item Code'] ||
          ''
        ).toString().trim().toUpperCase();

        const name = (
          row['Product Name'] ||
          row['Name'] ||
          row['name'] ||
          row['Item Name'] ||
          row['Title'] ||
          ''
        ).toString().trim();

        const listPriceRaw = row['List Price'] || row['Price'] || row['listPrice'] || row['MRP'] || row['List'];
        const listPrice = parseFloat(listPriceRaw);

        if (!code || !name || isNaN(listPrice)) continue;

        const categoryName = (
          row['Category'] ||
          row['Category Name'] ||
          row['categoryName'] ||
          row['category'] ||
          'Metal Box'
        ).toString().trim();

        const brand = (
          row['Brand'] ||
          row['Brand Name'] ||
          row['brand'] ||
          'Havery Gold'
        ).toString().trim();

        const brandAliasRaw = (
          row['Brand Alias'] ||
          row['brand_alias'] ||
          row['brandAlias'] ||
          row['Brand Code'] ||
          ''
        ).toString().trim();
        const brandAlias = resolveBrandAlias(brand, brandAliasRaw) || undefined;

        const series = (
          row['Series'] ||
          row['Series Name'] ||
          row['series'] ||
          row['series_name'] ||
          row['SeriesName'] ||
          ''
        ).toString().trim();

        const seriesAliasRaw = (
          row['Series Alias'] ||
          row['series_alias'] ||
          row['seriesAlias'] ||
          row['Series Code'] ||
          ''
        ).toString().trim();
        const seriesAlias = resolveSeriesAlias(series, seriesAliasRaw) || undefined;

        const colour = (
          row['Colour'] ||
          row['Color'] ||
          row['colour'] ||
          row['color'] ||
          ''
        ).toString().trim();

        const packing = (
          row['Packing'] ||
          row['packing'] ||
          row['Pack'] ||
          row['Package'] ||
          ''
        ).toString().trim();

        const discountPct = parseFloat(
          row['With Bill Discount %'] ||
          row['With Bill Disc %'] ||
          row['Discount %'] ||
          row['discountPct'] ||
          row['Discount'] ||
          '0'
        ) || 0;

        const withoutBillDiscountPctRaw =
          row['Without Bill Discount %'] ||
          row['Without Bill Disc %'] ||
          row['withoutBillDiscountPct'] ||
          row['Without Bill Discount'];

        const withoutBillDiscountPct =
          withoutBillDiscountPctRaw !== undefined && withoutBillDiscountPctRaw !== '' && !isNaN(parseFloat(withoutBillDiscountPctRaw))
            ? parseFloat(withoutBillDiscountPctRaw)
            : undefined;

        const gstRate = parseFloat(row['GST %'] || row['GST Rate %'] || row['gstRate'] || row['GST'] || '18') || 18;
        const photoUrl = (row['Photo URL'] || row['Image URL'] || row['imageUrl'] || row['images'] || row['Image'] || '').toString().trim();
        const description = (row['Description'] || row['description'] || row['Details'] || row['Notes'] || '').toString().trim();

        parsed.push({
          code,
          categoryName,
          brand,
          brandAlias,
          series: series || undefined,
          seriesAlias,
          name,
          colour,
          packing,
          listPrice,
          discountPct,
          withoutBillDiscountPct,
          gstRate,
          icon: '▣',
          images: photoUrl ? [photoUrl] : [],
          description,
        });
      }

      if (parsed.length === 0) {
        alert('Could not find valid product rows. Please ensure your Excel file includes columns: Code, Name, List Price.');
        return;
      }

      setBulkParsedProducts(parsed);
    } catch (err: any) {
      console.error('File parsing error:', err);
      alert('Error parsing Excel file: ' + err.message);
    }
  };

  const handleParseOnlineText = () => {
    if (!bulkOnlineText.trim()) return;
    const lines = bulkOnlineText.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const parsed: SeedProduct[] = [];

    // Check if first line is a header
    const firstLine = lines[0] || '';
    const firstCols = firstLine.toLowerCase();
    const hasHeader = firstCols.includes('code') || firstCols.includes('name') || firstCols.includes('category');
    const startIdx = hasHeader ? 1 : 0;

    for (let i = startIdx; i < lines.length; i++) {
      const line = lines[i];
      if (!line) continue;
      // Supports tab-separated (from Excel copy-paste) or comma-separated
      const cols = line.includes('\t')
        ? line.split('\t').map((c) => c.trim().replace(/^"|"$/g, ''))
        : line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));

      if (cols.length >= 3) {
        let categoryName = 'Metal Box';
        let brand = 'Havery Gold';
        let brandAlias: string | undefined = undefined;
        let series = '';
        let seriesAlias: string | undefined = undefined;
        let code = '';
        let name = '';
        let colour = '';
        let packing = '';
        let listPrice = 100;
        let discountPct = 0;
        let withoutBillDiscountPct: number | undefined = undefined;
        let gstRate = 18;
        let photoUrl = '';
        let description = '';

        if (cols.length >= 8) {
          // Check if format includes 15 cols (with Brand Alias & Series Alias):
          // Category, Brand, BrandAlias, Series, SeriesAlias, Code, Name, Colour, Packing, ListPrice...
          const has15Cols = cols.length >= 11 && !isNaN(parseFloat(cols[9] || '')) && isNaN(parseFloat(cols[6] || ''));
          // Check if format includes Series (13 cols): Category, Brand, Series, Code, Name, Colour, Packing, ListPrice...
          const hasSeriesCol = cols.length >= 9 && !isNaN(parseFloat(cols[7] || '')) && isNaN(parseFloat(cols[4] || ''));

          if (has15Cols) {
            categoryName = cols[0] || 'Metal Box';
            brand = cols[1] || 'Havery Gold';
            brandAlias = cols[2] || undefined;
            series = cols[3] || '';
            seriesAlias = cols[4] || undefined;
            code = cols[5] || '';
            name = cols[6] || '';
            colour = cols[7] || '';
            packing = cols[8] || '';
            listPrice = parseFloat(cols[9] || '0') || 0;
            discountPct = parseFloat(cols[10] || '0') || 0;
            if (cols[11]) withoutBillDiscountPct = parseFloat(cols[11]);
            if (cols[12]) gstRate = parseFloat(cols[12]) || 18;
            if (cols[13]) photoUrl = cols[13];
            if (cols[14]) description = cols[14];
          } else if (hasSeriesCol) {
            categoryName = cols[0] || 'Metal Box';
            brand = cols[1] || 'Havery Gold';
            series = cols[2] || '';
            code = cols[3] || '';
            name = cols[4] || '';
            colour = cols[5] || '';
            packing = cols[6] || '';
            listPrice = parseFloat(cols[7] || '0') || 0;
            discountPct = parseFloat(cols[8] || '0') || 0;
            if (cols[9]) withoutBillDiscountPct = parseFloat(cols[9]);
            if (cols[10]) gstRate = parseFloat(cols[10]) || 18;
            if (cols[11]) photoUrl = cols[11];
            if (cols[12]) description = cols[12];
          } else {
            // Standard 12 cols: Category, Brand, Code, Name, Colour, Packing, ListPrice...
            categoryName = cols[0] || 'Metal Box';
            brand = cols[1] || 'Havery Gold';
            code = cols[2] || '';
            name = cols[3] || '';
            colour = cols[4] || '';
            packing = cols[5] || '';
            listPrice = parseFloat(cols[6] || '0') || 0;
            discountPct = parseFloat(cols[7] || '0') || 0;
            if (cols[8]) withoutBillDiscountPct = parseFloat(cols[8]);
            if (cols[9]) gstRate = parseFloat(cols[9]) || 18;
            if (cols[10]) photoUrl = cols[10];
            if (cols[11]) description = cols[11];
          }
        } else {
          // Fallback legacy shorthand: Code, Category, Name, ListPrice, DiscountPct, GstRate
          code = cols[0] || '';
          categoryName = cols[1] || 'Metal Box';
          name = cols[2] || '';
          listPrice = parseFloat(cols[3] || '0') || 0;
          discountPct = parseFloat(cols[4] || '0') || 0;
          gstRate = parseFloat(cols[5] || '18') || 18;
        }

        if (code && name && listPrice > 0) {
          const finalBrandAlias = resolveBrandAlias(brand, brandAlias) || undefined;
          const finalSeriesAlias = resolveSeriesAlias(series, seriesAlias) || undefined;
          parsed.push({
            code: code.toUpperCase(),
            categoryName,
            brand,
            brandAlias: finalBrandAlias,
            series: series || undefined,
            seriesAlias: finalSeriesAlias,
            name,
            colour,
            packing,
            listPrice,
            discountPct,
            withoutBillDiscountPct,
            gstRate,
            icon: '▣',
            images: photoUrl ? [photoUrl] : [],
            description,
          });
        }
      }
    }

    if (parsed.length === 0) {
      alert('Could not parse any valid rows. Please check format.');
      return;
    }

    setBulkParsedProducts(parsed);
  };

  const handleExecuteBulkImport = async () => {
    if (bulkParsedProducts.length === 0) {
      alert('No valid products to import. Please select a file or paste products.');
      return;
    }

    setIsImportingBulk(true);
    try {
      const res = await fetch('/api/products/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ products: bulkParsedProducts, mode: importMode }),
      });

      const data = await res.json();
      if (data.success) {
        setProducts(data.products);
        if (data.categories) setCategories(data.categories);
        if (data.brands) setBrands(data.brands);
        setIsBulkModalOpen(false);
        setBulkParsedProducts([]);
        setBulkOnlineText('');
        alert(data.message || `Successfully processed ${data.count || bulkParsedProducts.length} products!`);
      } else {
        alert(data.error || 'Failed to import products');
      }
    } catch (err: any) {
      alert('Error during bulk import: ' + err.message);
    } finally {
      setIsImportingBulk(false);
    }
  };

  const openAddModal = () => {
    setEditingCode(null);
    setFormCode('');
    setFormName('');
    setFormCategory(categories[0]?.name || 'Metal Box');
    const initBrand = brands[0]?.name || 'HG STORE';
    setFormBrand(initBrand);
    setFormBrandAlias(resolveBrandAlias(initBrand));
    setFormSeries('');
    setFormSeriesAlias('');
    setFormColour('');
    setFormPacking('');
    setFormListPrice('850');
    setFormDiscount('0');
    setFormGst('18');
    setFormDescription('');
    setFormImage('');
    setIsProductModalOpen(true);
  };

  const openEditModal = (prod: SeedProduct) => {
    setEditingCode(prod.code);
    setFormCode(prod.code);
    setFormName(prod.name);
    setFormCategory(prod.categoryName);
    const prodBrand = (prod as any).brand || 'HG STORE';
    setFormBrand(prodBrand);
    setFormBrandAlias((prod as any).brandAlias || resolveBrandAlias(prodBrand));
    const prodSeries = (prod as any).series || '';
    setFormSeries(prodSeries);
    setFormSeriesAlias((prod as any).seriesAlias || resolveSeriesAlias(prodSeries));
    setFormColour((prod as any).colour || '');
    setFormPacking((prod as any).packing || '');
    setFormListPrice(prod.listPrice.toString());
    setFormDiscount(prod.discountPct.toString());
    setFormGst(prod.gstRate.toString());
    setFormDescription(prod.description || '');
    setFormImage((prod as any).images?.[0] || '');
    setIsProductModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Title & Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Products & Catalog</h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage wholesale products, bulk import via Excel/Online, update discounts, and add categories.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => handleExportCatalog('xlsx')}
            className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs transition shadow-sm flex items-center space-x-1.5"
            title="Export all current products with current prices to Excel"
          >
            <span>📤</span>
            <span>Export Catalog (.xlsx)</span>
          </button>
          <button
            onClick={() => setIsBulkModalOpen(true)}
            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition shadow-sm flex items-center space-x-1.5"
          >
            <span>📥</span>
            <span>Bulk Listing (Excel/Online)</span>
          </button>
          <button
            onClick={() => setIsCategoryModalOpen(true)}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl text-xs transition border border-slate-300 shadow-sm"
          >
            + Add Category
          </button>
          <Link
            href="/categories"
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl text-xs transition border border-slate-300 shadow-sm flex items-center space-x-1"
          >
            <span>📁</span>
            <span>Manage Categories</span>
          </Link>
          <button
            onClick={() => setIsBrandModalOpen(true)}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl text-xs transition border border-slate-300 shadow-sm"
          >
            🏷️ + Add Brand
          </button>
          <button
            onClick={openAddModal}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-xs transition shadow-sm"
          >
            + Add Single Product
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

      {/* Search & Hierarchy Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="w-full md:w-80 relative">
          <input
            type="text"
            aria-label="Search catalog by product code or name"
            placeholder="Search code, name, series..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full px-3.5 py-2 pl-9 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:bg-white focus:border-red-500 transition"
          />
          <span className="absolute left-3 top-2.5 text-slate-400 text-xs">🔍</span>
        </div>

        {/* 2nd Brand & 3rd Series Hierarchy Controls */}
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          {/* Brand Selector */}
          <div className="flex items-center space-x-1.5">
            <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider">2nd Brand:</span>
            <select
              value={selectedBrand}
              onChange={(e) => {
                setSelectedBrand(e.target.value);
                setSelectedSeries('All');
              }}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-red-500"
            >
              <option value="All">✦ All Brands</option>
              {availableBrands.filter((b) => b !== 'All').map((b) => (
                <option key={b} value={b}>
                  🏷️ {b}
                </option>
              ))}
            </select>
            <Link
              href="/brands"
              className="text-[11px] font-bold text-slate-400 hover:text-red-600 transition"
              title="Manage all Brands in Admin Portal"
            >
              ⚙️
            </Link>
          </div>

          {/* Series Selector */}
          <div className="flex items-center space-x-1.5">
            <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider">3rd Series:</span>
            <select
              value={selectedSeries}
              onChange={(e) => setSelectedSeries(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-red-500"
            >
              <option value="All">✦ All Series ({availableSeries.length - 1})</option>
              {availableSeries.filter((s) => s !== 'All').map((s) => (
                <option key={s} value={s}>
                  ✨ {s}
                </option>
              ))}
            </select>
          </div>

          {(selectedCategory !== 'All' || selectedBrand !== 'All' || selectedSeries !== 'All' || search) && (
            <button
              onClick={() => {
                setSelectedCategory('All');
                setSelectedBrand('All');
                setSelectedSeries('All');
                setSearch('');
              }}
              className="text-xs text-red-600 hover:text-red-800 font-bold underline px-1 cursor-pointer"
            >
              ✕ Reset
            </button>
          )}
        </div>

        <div className="text-xs text-slate-500 font-medium whitespace-nowrap">
          Showing <strong>{filteredProducts.length}</strong> of {products.length} products
        </div>
      </div>

      {/* Bulk Product Selection Action Banner */}
      {selectedCodes.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 shadow-sm animate-in fade-in duration-200">
          <div className="flex items-center space-x-3">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-red-600 text-white text-xs font-bold">
              {selectedCodes.length}
            </span>
            <span className="text-red-900 font-extrabold text-sm">
              {selectedCodes.length} product{selectedCodes.length === 1 ? '' : 's'} selected
            </span>
            <span className="text-slate-300">|</span>
            <button
              type="button"
              onClick={toggleSelectAllProducts}
              className="text-xs text-red-700 hover:text-red-900 font-bold underline cursor-pointer"
            >
              {filteredProducts.length > 0 && filteredProducts.every((p) => selectedCodes.includes(p.code))
                ? 'Deselect All Filtered'
                : `Select All ${filteredProducts.length} Filtered`}
            </button>
          </div>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setSelectedCodes([])}
              className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-lg border border-slate-300 transition"
            >
              ✕ Clear Selection
            </button>
            <button
              type="button"
              disabled={isDeletingBulk}
              onClick={handleBulkDeleteProducts}
              className="px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs rounded-lg shadow-sm transition disabled:opacity-50 flex items-center space-x-1.5"
            >
              <span>🗑</span>
              <span>
                {isDeletingBulk
                  ? 'Deleting...'
                  : `Delete Selected (${selectedCodes.length})`}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Products Table */}
      {loading ? (
        <TableSkeleton rows={8} />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider">
                <tr>
                  <th className="w-10 px-4 py-3 text-center">
                    <input
                      type="checkbox"
                      checked={
                        filteredProducts.length > 0 &&
                        filteredProducts.every((p) => selectedCodes.includes(p.code))
                      }
                      onChange={toggleSelectAllProducts}
                      className="w-4 h-4 rounded border-slate-300 text-red-600 focus:ring-red-500 cursor-pointer"
                      title="Select all filtered products"
                    />
                  </th>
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
                  const isSelected = selectedCodes.includes(p.code);

                  return (
                    <tr
                      key={p.code}
                      className={`transition ${
                        isSelected ? 'bg-red-50/60' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <td className="w-10 px-4 py-3 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectProduct(p.code)}
                          className="w-4 h-4 rounded border-slate-300 text-red-600 focus:ring-red-500 cursor-pointer"
                        />
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-slate-800">
                        {p.code}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{p.name}</div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-medium">{p.categoryName}</span>
                          {(p as any).brand && <span className="text-[10px] bg-red-50 text-red-700 px-1.5 py-0.5 rounded font-bold">🏷️ {(p as any).brand}</span>}
                          {(p as any).series && <span className="text-[10px] bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded font-bold">✨ {(p as any).series}</span>}
                          {(p as any).colour && <span className="text-[10px] bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded font-medium">🎨 {(p as any).colour}</span>}
                          {(p as any).packing && <span className="text-[10px] bg-sky-50 text-sky-700 px-1.5 py-0.5 rounded font-medium">📦 {(p as any).packing}</span>}
                        </div>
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
                        <div className="flex items-center justify-center space-x-1.5">
                          <button
                            onClick={() => openEditModal(p)}
                            className="px-2.5 py-1 text-[11px] font-bold text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(p.code, p.name)}
                            className="px-2.5 py-1 text-[11px] font-bold text-red-600 hover:text-red-800 hover:bg-red-50 rounded"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Bulk Product Listing Modal (Excel/CSV & Online) */}
      {isBulkModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h3 className="text-lg font-black text-slate-900">Bulk Product Listing</h3>
                <p className="text-xs text-slate-500">Upload multiple products using an Excel/CSV file or online paste.</p>
              </div>
              <button onClick={() => setIsBulkModalOpen(false)} className="text-slate-400 hover:text-slate-600 font-bold text-lg">✕</button>
            </div>

            {/* Mode Switcher */}
            <div className="flex border-b border-slate-200 mb-4">
              <button
                onClick={() => setBulkMode('excel')}
                className={`px-4 py-2 text-xs font-bold border-b-2 transition ${
                  bulkMode === 'excel' ? 'border-red-600 text-red-600' : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                📊 Option 1: Excel / CSV File Upload
              </button>
              <button
                onClick={() => setBulkMode('online')}
                className={`px-4 py-2 text-xs font-bold border-b-2 transition ${
                  bulkMode === 'online' ? 'border-red-600 text-red-600' : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                📝 Option 2: Online Direct Grid Entry
              </button>
            </div>

            {bulkMode === 'excel' ? (
              <div className="space-y-4">
                {/* Export Current Catalog Section */}
                <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="text-xs font-black text-blue-950 flex items-center gap-1.5">
                      <span>📤</span>
                      <span>Export Current Catalog to Update Prices</span>
                    </h4>
                    <p className="text-[11px] text-blue-700 mt-0.5">
                      Download all {products.length} catalog products with current prices and details. Update prices in Excel and upload them back.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleExportCatalog('xlsx')}
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg text-xs shadow-xs flex items-center space-x-1"
                    >
                      <span>📤 Export (.xlsx)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportCatalog('csv')}
                      className="px-3 py-1.5 bg-white border border-blue-300 hover:bg-blue-100 text-blue-800 font-bold rounded-lg text-xs shadow-xs"
                    >
                      <span>📄 Export (.csv)</span>
                    </button>
                  </div>
                </div>

                {/* Empty Sample Template Section */}
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="text-xs font-black text-slate-900">Blank 2026 Excel / CSV Product Template</h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Sample template with columns: Category, Brand, Code, Name, Colour, Packing, List Price, With Bill Disc %, Without Bill Disc %, GST %, Photo URL, Description
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadSampleXlsx}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs shadow-xs flex items-center space-x-1"
                    >
                      <span>📊 Template (.xlsx)</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadSampleCsv}
                      className="px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold rounded-lg text-xs shadow-xs"
                    >
                      <span>📄 Template (.csv)</span>
                    </button>
                  </div>
                </div>

                {/* Duplicate Product Handling Selector */}
                <div className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-xl">
                  <span className="text-xs font-bold text-amber-950 block mb-2">
                    Duplicate Product Handling (If Product Code already exists in catalog):
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <label className="flex items-start gap-2 cursor-pointer p-2 bg-white rounded-lg border border-amber-200/80">
                      <input
                        type="radio"
                        name="importMode"
                        value="skip"
                        checked={importMode === 'skip'}
                        onChange={() => setImportMode('skip')}
                        className="mt-0.5 text-emerald-600 focus:ring-emerald-500"
                      />
                      <div>
                        <span className="font-bold text-slate-900 block">🛡️ Ignore Duplicates (Recommended)</span>
                        <span className="text-[11px] text-slate-500 block mt-0.5">
                          Do not overwrite existing products. Any repeated items are safely ignored and reported.
                        </span>
                      </div>
                    </label>
                    <label className="flex items-start gap-2 cursor-pointer p-2 bg-white rounded-lg border border-amber-200/80">
                      <input
                        type="radio"
                        name="importMode"
                        value="update"
                        checked={importMode === 'update'}
                        onChange={() => setImportMode('update')}
                        className="mt-0.5 text-blue-600 focus:ring-blue-500"
                      />
                      <div>
                        <span className="font-bold text-slate-900 block">🔄 Update Existing Prices</span>
                        <span className="text-[11px] text-slate-500 block mt-0.5">
                          Overwrites existing products with new prices & details from the Excel file.
                        </span>
                      </div>
                    </label>
                  </div>
                </div>

                <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center hover:border-red-400 transition bg-slate-50/50">
                  <input
                    type="file"
                    accept=".xlsx, .xls, .csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel, text/csv"
                    onChange={handleFileUpload}
                    className="block w-full text-xs text-slate-500 file:mr-4 file:py-2.5 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-red-50 file:text-red-700 hover:file:bg-red-100 cursor-pointer"
                  />
                  <span className="text-[11px] text-slate-400 mt-2 block font-medium">
                    Upload `.xlsx` Excel workbook or `.csv` sheet. Auto-creates new categories and brands!
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-600">
                  Paste rows directly from Excel or type comma/tab-separated values:{'\n'}
                  <span className="font-mono text-[11px] text-slate-400 block mt-1 leading-relaxed">
                    Format: Category, Brand, Series, Code, Name, Colour, Packing, List Price, With Bill Disc %, Without Bill Disc %, GST %, Photo URL, Description{'\n'}
                    Example: Metal Box, HG Store, Modular Series, H2MB12MM, 12 Module (12MM), Silver GI, 10 Pcs/Box, 240, 0, 0, 18
                  </span>
                </p>
                <textarea
                  rows={6}
                  value={bulkOnlineText}
                  onChange={(e) => setBulkOnlineText(e.target.value)}
                  placeholder="Paste your copied Excel rows or comma-separated rows here..."
                  className="w-full p-3 border border-slate-300 rounded-xl text-xs font-mono outline-none focus:ring-2 focus:ring-red-500"
                />
                <button
                  onClick={handleParseOnlineText}
                  className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-lg text-xs"
                >
                  ⚡ Parse Pasted Rows
                </button>
              </div>
            )}

            {/* Preview of Parsed Products */}
            {bulkParsedProducts.length > 0 && (
              <div className="mt-4 pt-4 border-t border-slate-200">
                <div className="flex justify-between items-center mb-2">
                  <h4 className="text-xs font-bold text-slate-800">
                    Preview: <span className="text-emerald-700 font-extrabold">{bulkParsedProducts.length} Valid Products Ready to Import</span>
                  </h4>
                  <span className="text-[11px] text-slate-400">Review items before final confirmation</span>
                </div>
                <div className="max-h-60 overflow-y-auto border border-slate-200 rounded-lg">
                  <table className="min-w-full text-left text-[11px]">
                    <thead className="bg-slate-100 font-bold text-slate-600 sticky top-0">
                      <tr>
                        <th className="p-2">Code</th>
                        <th className="p-2">Category</th>
                        <th className="p-2">Brand (Alias)</th>
                        <th className="p-2">Series (Alias)</th>
                        <th className="p-2">Name</th>
                        <th className="p-2">Colour</th>
                        <th className="p-2">Packing</th>
                        <th className="p-2 text-right">List (₹)</th>
                        <th className="p-2 text-center">With Bill %</th>
                        <th className="p-2 text-center">Without Bill %</th>
                        <th className="p-2 text-center">GST %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {bulkParsedProducts.map((p, idx) => (
                        <tr key={idx} className="hover:bg-slate-50">
                          <td className="p-2 font-mono font-bold text-slate-900">{p.code}</td>
                          <td className="p-2 font-medium">{p.categoryName}</td>
                          <td className="p-2 text-slate-600">
                            <span>{p.brand || 'HG Store'}</span>
                            {(p as any).brandAlias && (
                              <span className="ml-1.5 text-[10px] bg-red-50 text-red-700 border border-red-200 px-1 py-0.2 rounded font-black">
                                {(p as any).brandAlias}
                              </span>
                            )}
                          </td>
                          <td className="p-2">
                            {p.series ? (
                              <span className="text-[10px] bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded font-bold">
                                ✨ {p.series} {(p as any).seriesAlias ? `(${(p as any).seriesAlias})` : ''}
                              </span>
                            ) : (
                              <span className="text-slate-400 text-xs">-</span>
                            )}
                          </td>
                          <td className="p-2 font-semibold text-slate-800">{p.name}</td>
                          <td className="p-2 text-slate-500">{p.colour || '-'}</td>
                          <td className="p-2 text-slate-500">{p.packing || '-'}</td>
                          <td className="p-2 text-right font-mono font-bold text-slate-900">₹{p.listPrice}</td>
                          <td className="p-2 text-center text-emerald-700 font-semibold">{p.discountPct}%</td>
                          <td className="p-2 text-center text-blue-700 font-semibold">{p.withoutBillDiscountPct !== undefined ? `${p.withoutBillDiscountPct}%` : '-'}</td>
                          <td className="p-2 text-center">{p.gstRate}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end space-x-2 mt-4">
                  <button
                    onClick={() => setBulkParsedProducts([])}
                    className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg"
                  >
                    Clear Preview
                  </button>
                  <button
                    onClick={handleExecuteBulkImport}
                    disabled={isImportingBulk}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-lg text-xs shadow-sm disabled:opacity-50"
                  >
                    {isImportingBulk ? 'Importing...' : `✓ Confirm & Import ${bulkParsedProducts.length} Products →`}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {isProductModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between mb-2 shrink-0">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900 mb-0.5">
                  {editingCode ? `Edit Product: ${editingCode}` : 'Add New Wholesale Product'}
                </h3>
                <p className="text-xs text-slate-500">
                  Enter product code, name, category, and list price. Updates reflect immediately in the catalog.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsProductModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-lg p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-3 overflow-y-auto pr-1 flex-1">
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
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-700">Category *</label>
                    <button
                      type="button"
                      onClick={() => setIsCategoryModalOpen(true)}
                      className="text-[11px] font-bold text-red-600 hover:text-red-700 underline"
                      title="Add a new category"
                    >
                      + New
                    </button>
                  </div>
                  <select
                    value={formCategory}
                    onChange={(e) => {
                      if (e.target.value === '__add_new__') {
                        setIsCategoryModalOpen(true);
                      } else {
                        setFormCategory(e.target.value);
                      }
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-medium"
                  >
                    {categories.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                    <option value="__add_new__">+ Add New Category...</option>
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

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Brand *</label>
                  <select
                    value={formBrand}
                    onChange={(e) => {
                      if (e.target.value === '__add_new__') {
                        setIsBrandModalOpen(true);
                      } else {
                        const bName = e.target.value;
                        setFormBrand(bName);
                        const bObj = brands.find((b) => b.name === bName);
                        setFormBrandAlias((bObj as any)?.alias || resolveBrandAlias(bName));
                      }
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-medium bg-white"
                  >
                    {brands.map((b) => (
                      <option key={b.name} value={b.name}>
                        {b.name}
                      </option>
                    ))}
                    <option value="__add_new__">+ Add New Brand...</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Brand Print Alias (e.g. H for HIFI)</label>
                  <input
                    type="text"
                    maxLength={6}
                    placeholder="e.g. H, HG, A"
                    value={formBrandAlias}
                    onChange={(e) => setFormBrandAlias(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-bold text-red-700 uppercase"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Series</label>
                  <input
                    type="text"
                    placeholder="e.g. Premium Gold, 1.0 MM"
                    value={formSeries}
                    onChange={(e) => {
                      const sVal = e.target.value;
                      setFormSeries(sVal);
                      if (!formSeriesAlias) {
                        setFormSeriesAlias(resolveSeriesAlias(sVal));
                      }
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Series Print Alias (e.g. PG)</label>
                  <input
                    type="text"
                    maxLength={8}
                    placeholder="e.g. PG, DG, 1MM"
                    value={formSeriesAlias}
                    onChange={(e) => setFormSeriesAlias(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-bold text-amber-700 uppercase"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Colour</label>
                  <input
                    type="text"
                    placeholder="e.g. White / Silver GI"
                    value={formColour}
                    onChange={(e) => setFormColour(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Packing</label>
                  <input
                    type="text"
                    placeholder="e.g. 10 Pcs/Box"
                    value={formPacking}
                    onChange={(e) => setFormPacking(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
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
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Product Photo (Recommended: 800 × 800 px, 1:1 Square)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="https://... or upload local image"
                    value={formImage}
                    onChange={(e) => setFormImage(e.target.value)}
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                  <label className="px-3 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg text-xs font-bold text-slate-700 cursor-pointer flex items-center space-x-1">
                    <span>📁 Browse</span>
                    <input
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
                          if (d.url) setFormImage(d.url);
                        } catch {
                          alert('Image upload failed');
                        }
                      }}
                    />
                  </label>
                </div>
                {formImage && (
                  <div className="mt-2 flex items-center space-x-2">
                    <img src={formImage} alt="Preview" className="w-12 h-12 object-contain rounded border border-slate-200 bg-white" />
                    <button type="button" onClick={() => setFormImage('')} className="text-xs text-red-600 hover:underline">Remove Photo</button>
                  </div>
                )}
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

              <div className="sticky bottom-0 bg-white pt-3 pb-1 border-t border-slate-100 flex justify-end space-x-2">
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

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Category Photo (Recommended: 600 × 450 px, 4:3 Ratio)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCategoryImage}
                    onChange={(e) => setNewCategoryImage(e.target.value)}
                    placeholder="https://... or upload local image"
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                  <label className="px-3 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg text-xs font-bold text-slate-700 cursor-pointer flex items-center space-x-1">
                    <span>📁 Browse</span>
                    <input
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
                          if (d.url) setNewCategoryImage(d.url);
                        } catch {
                          alert('Image upload failed');
                        }
                      }}
                    />
                  </label>
                </div>
                {newCategoryImage && (
                  <div className="mt-2 flex items-center space-x-2">
                    <img src={newCategoryImage} alt="Category Preview" className="w-12 h-12 object-cover rounded border border-slate-200 bg-white" />
                    <button type="button" onClick={() => setNewCategoryImage('')} className="text-xs text-red-600 hover:underline">Remove Photo</button>
                  </div>
                )}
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

      {/* Add Brand Modal */}
      {isBrandModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-extrabold text-slate-900 mb-1">🏷️ Create New Brand</h3>
            <p className="text-xs text-slate-500 mb-4">
              Add a new wholesale brand (e.g. Anchor, Havells, Polycab). It avoids typing mistakes when adding or filtering products.
            </p>

            <form onSubmit={handleSaveBrand} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Brand Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Anchor, Havells, Polycab..."
                  value={newBrandName}
                  onChange={(e) => setNewBrandName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Brand Icon / Emoji</label>
                <input
                  type="text"
                  value={newBrandIcon}
                  onChange={(e) => setNewBrandIcon(e.target.value)}
                  placeholder="e.g. 🏷️, ⚡, ✦"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsBrandModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingBrand}
                  className="px-4 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg shadow-sm disabled:opacity-50"
                >
                  {isSavingBrand ? 'Saving...' : 'Create Brand'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manage & Bulk Delete Categories Modal */}
      {isManageCategoriesOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col">
            <div className="flex justify-between items-center pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-black text-slate-900">📂 Manage & Delete Categories</h3>
                <p className="text-xs text-slate-500">
                  Select multiple categories to bulk delete, or delete individual ones.
                </p>
              </div>
              <button
                onClick={() => setIsManageCategoriesOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-lg"
              >
                ✕
              </button>
            </div>

            {/* Selection Toolbar */}
            <div className="py-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="cat-select-all"
                  checked={
                    categories.length > 0 &&
                    categories.every((c) => selectedCategoryNames.includes(c.name))
                  }
                  onChange={() => {
                    const allSelected =
                      categories.length > 0 &&
                      categories.every((c) => selectedCategoryNames.includes(c.name));
                    if (allSelected) {
                      setSelectedCategoryNames([]);
                    } else {
                      setSelectedCategoryNames(categories.map((c) => c.name));
                    }
                  }}
                  className="w-4 h-4 rounded border-slate-300 text-red-600 focus:ring-red-500 cursor-pointer"
                />
                <label
                  htmlFor="cat-select-all"
                  className="text-xs font-bold text-slate-700 cursor-pointer select-none"
                >
                  {selectedCategoryNames.length > 0
                    ? `Selected ${selectedCategoryNames.length} of ${categories.length}`
                    : `Select All (${categories.length})`}
                </label>
              </div>

              <div className="flex items-center space-x-2">
                {selectedCategoryNames.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategoryNames([])}
                    className="px-2.5 py-1 text-xs text-slate-600 hover:text-slate-900 font-bold"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  disabled={selectedCategoryNames.length === 0 || isDeletingBulkCategories}
                  onClick={handleBulkDeleteCategories}
                  className="px-3.5 py-1.5 bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs rounded-lg shadow-sm transition disabled:opacity-40 flex items-center space-x-1"
                >
                  <span>🗑</span>
                  <span>
                    {isDeletingBulkCategories
                      ? 'Deleting...'
                      : `Delete Selected (${selectedCategoryNames.length})`}
                  </span>
                </button>
              </div>
            </div>

            {/* Categories List */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 py-1">
              {categories.length === 0 ? (
                <div className="py-12 text-center">
                  <div className="text-3xl mb-2">📁</div>
                  <p className="font-bold text-slate-700 text-xs">No categories found</p>
                  <p className="text-slate-400 text-[11px] mt-1 mb-3">All categories have been deleted or none exist.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setIsManageCategoriesOpen(false);
                      setIsCategoryModalOpen(true);
                    }}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs"
                  >
                    + Create Category
                  </button>
                </div>
              ) : (
                categories.map((cat) => {
                const assignedProducts = products.filter((p) => p.categoryName === cat.name);
                const isSelected = selectedCategoryNames.includes(cat.name);

                return (
                  <div
                    key={cat.slug || cat.name}
                    className={`py-3 px-2 flex items-center justify-between rounded-lg transition ${
                      isSelected ? 'bg-red-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {
                          setSelectedCategoryNames((prev) =>
                            prev.includes(cat.name)
                              ? prev.filter((n) => n !== cat.name)
                              : [...prev, cat.name]
                          );
                        }}
                        className="w-4 h-4 rounded border-slate-300 text-red-600 focus:ring-red-500 cursor-pointer"
                      />
                      <div className="w-10 h-10 rounded-lg overflow-hidden bg-slate-100 flex items-center justify-center border border-slate-200 shrink-0">
                        {cat.imageUrl ? (
                          <img
                            src={cat.imageUrl}
                            alt={cat.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-lg">{cat.icon || '▤'}</span>
                        )}
                      </div>
                      <div>
                        <div className="font-bold text-slate-900 text-xs">{cat.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {assignedProducts.length} product
                          {assignedProducts.length === 1 ? '' : 's'} assigned
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(cat.name)}
                      className="px-2.5 py-1 text-xs font-bold text-red-600 hover:text-red-800 hover:bg-red-50 rounded"
                    >
                      🗑 Delete
                    </button>
                  </div>
                );
              }))}
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setIsManageCategoriesOpen(false)}
                className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
