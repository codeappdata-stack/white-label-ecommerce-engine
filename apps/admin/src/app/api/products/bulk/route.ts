import { NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { getStore, saveStore, bulkSaveProducts } from '@/lib/store';
import { SeedProduct } from '@hg/database';
import { resolveBrandAlias, resolveSeriesAlias, sanitizeSpreadsheetCell } from '@hg/core';
import { jsonError, requireAdminAuth } from '@/lib/auth';
import { corsHeadersFor } from '@/lib/security';

const METHODS = 'GET, POST, OPTIONS';
const MAX_BULK_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_BULK_ROWS = 5000;

export async function OPTIONS(req: Request) {
  return NextResponse.json({}, { headers: corsHeadersFor(req, METHODS) });
}

const TEMPLATE_SAMPLE_DATA = [
  {
    'Category': 'Metal Box',
    'Brand': 'HG STORE',
    'Brand Alias': 'HG',
    'Series': '1.0 MM Standard',
    'Series Alias': '1MM',
    'Product Code': 'H2MB12MM',
    'Product Name': '12 Module (12MM)',
    'Colour': 'Silver GI',
    'Packing': '10 Pcs/Box',
    'List Price': 240,
    'With Bill Discount %': 0,
    'Without Bill Discount %': 0,
    'GST %': 18,
    'Photo URL': '',
    'Description': 'HG Store Metal Box 12 Module (12MM)',
  },
  {
    'Category': 'Distribution Box',
    'Brand': 'HG STORE',
    'Brand Alias': 'HG',
    'Series': 'Premium Gold',
    'Series Alias': 'PG',
    'Product Code': 'H4PG',
    'Product Name': '4 Way Distribution Board',
    'Colour': 'White / Gold',
    'Packing': '1 Pc',
    'List Price': 755,
    'With Bill Discount %': 10,
    'Without Bill Discount %': 15,
    'GST %': 18,
    'Photo URL': 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=600&q=80',
    'Description': 'HG Store Premium Gold 4 Way Distribution Board',
  },
  {
    'Category': 'Distribution Box',
    'Brand': 'HG STORE',
    'Brand Alias': 'HG',
    'Series': 'Deluxe Gold',
    'Series Alias': 'DG',
    'Product Code': 'H6DLX',
    'Product Name': '6 Way Distribution Board',
    'Colour': 'White / Gold',
    'Packing': '1 Pc',
    'List Price': 835,
    'With Bill Discount %': 10,
    'Without Bill Discount %': 15,
    'GST %': 18,
    'Photo URL': 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&q=80',
    'Description': 'HG Store Deluxe Gold 6 Way Distribution Board',
  },
  {
    'Category': 'CONA',
    'Brand': 'CONA',
    'Brand Alias': 'C',
    'Series': 'Modular Switches',
    'Series Alias': 'MS',
    'Product Code': 'CONA-SW-6A',
    'Product Name': '6A 1 Way Modular Switch',
    'Colour': 'Glossy White',
    'Packing': '20 Pcs/Box',
    'List Price': 48,
    'With Bill Discount %': 35,
    'Without Bill Discount %': 40,
    'GST %': 18,
    'Photo URL': '',
    'Description': 'CONA Modular Switch 6A White',
  },
  {
    'Category': 'HI-FI',
    'Brand': 'HI-FI',
    'Brand Alias': 'H',
    'Series': 'Modular Sockets',
    'Series Alias': 'SKT',
    'Product Code': 'HIFI-SC-16A',
    'Product Name': '16A Heavy Socket with Shutter',
    'Colour': 'Pure White',
    'Packing': '10 Pcs/Box',
    'List Price': 110,
    'With Bill Discount %': 30,
    'Without Bill Discount %': 35,
    'GST %': 18,
    'Photo URL': '',
    'Description': 'HI-FI Heavy Duty 16A 3-Pin Socket',
  },
];

function parseProductRow(row: any): SeedProduct | null {
  if (!row || typeof row !== 'object') return null;

  const code = (
    row['Product Code'] ||
    row['Code'] ||
    row['code'] ||
    row['SKU'] ||
    row['Item Code'] ||
    row['product_code'] ||
    ''
  ).toString().trim().toUpperCase();

  const name = (
    row['Product Name'] ||
    row['Name'] ||
    row['name'] ||
    row['Item Name'] ||
    row['Title'] ||
    row['product_name'] ||
    ''
  ).toString().trim();

  const listPriceRaw = row['List Price'] || row['Price'] || row['listPrice'] || row['MRP'] || row['List'] || row['list_price'];
  const listPrice = parseFloat(listPriceRaw);

  if (!code || !name || isNaN(listPrice)) {
    return null;
  }

  const categoryName = (
    row['Category'] ||
    row['Category Name'] ||
    row['categoryName'] ||
    row['category'] ||
    row['category_name'] ||
    'Metal Box'
  ).toString().trim();

  const brand = (
    row['Brand'] ||
    row['Brand Name'] ||
    row['brand'] ||
    row['brand_name'] ||
    (categoryName === 'CONA' ? 'CONA' : categoryName === 'HI-FI' ? 'HI-FI' : 'HG STORE')
  ).toString().trim();

  const brandAliasRaw = (
    row['Brand Alias'] ||
    row['brand_alias'] ||
    row['brandAlias'] ||
    row['Brand Code'] ||
    row['brand_code'] ||
    ''
  ).toString().trim();
  const brandAlias = resolveBrandAlias(brand, brandAliasRaw) || undefined;

  const series = (
    row['Series'] ||
    row['Series Name'] ||
    row['series'] ||
    row['series_name'] ||
    ''
  ).toString().trim();

  const seriesAliasRaw = (
    row['Series Alias'] ||
    row['series_alias'] ||
    row['seriesAlias'] ||
    row['Series Code'] ||
    row['series_code'] ||
    ''
  ).toString().trim();
  const seriesAlias = resolveSeriesAlias(series, seriesAliasRaw) || undefined;

  const colour = (
    row['Colour'] ||
    row['Color'] ||
    row['colour'] ||
    row['color'] ||
    (categoryName === 'Metal Box' ? 'Silver GI' : 'White / Gold')
  ).toString().trim();

  const packing = (
    row['Packing'] ||
    row['packing'] ||
    row['Pack'] ||
    row['Package'] ||
    (categoryName === 'Metal Box' ? '10 Pcs/Box' : '1 Pc')
  ).toString().trim();

  const discountPct = parseFloat(
    row['With Bill Discount %'] ||
    row['With Bill Disc %'] ||
    row['Discount %'] ||
    row['discountPct'] ||
    row['discount_pct'] ||
    row['Discount'] ||
    '0'
  ) || 0;

  const withoutBillDiscountPctRaw =
    row['Without Bill Discount %'] ||
    row['Without Bill Disc %'] ||
    row['withoutBillDiscountPct'] ||
    row['without_bill_discount_pct'] ||
    row['Without Bill Discount'];

  const withoutBillDiscountPct =
    withoutBillDiscountPctRaw !== undefined && withoutBillDiscountPctRaw !== '' && !isNaN(parseFloat(withoutBillDiscountPctRaw))
      ? parseFloat(withoutBillDiscountPctRaw)
      : undefined;

  const gstRate = parseFloat(row['GST %'] || row['GST Rate %'] || row['gstRate'] || row['gst_rate'] || row['GST'] || '18') || 18;
  const photoUrl = (row['Photo URL'] || row['Image URL'] || row['imageUrl'] || row['image_url'] || row['images'] || row['Image'] || '').toString().trim();
  const description = (row['Description'] || row['description'] || row['Details'] || row['Notes'] || '').toString().trim();

  return {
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
  };
}

function sanitizeRowForExport<T extends Record<string, unknown>>(rows: T[]): Record<string, unknown>[] {
  return rows.map((row) => {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row)) {
      clean[k] = typeof v === 'string' ? sanitizeSpreadsheetCell(v) : v;
    }
    return clean;
  });
}

/**
 * GET: Download Updated Excel / CSV Product Template OR Export Current Catalog
 */
export async function GET(req: Request) {
  const auth = requireAdminAuth(req, METHODS);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const format = (searchParams.get('format') || 'xlsx').toLowerCase();
    const action = (searchParams.get('action') || searchParams.get('type') || 'template').toLowerCase();

    let exportRows: Record<string, unknown>[] = [];
    let sheetName = 'Products Template';
    let filePrefix = 'hg_store_products_template';

    if (action === 'export') {
      const store = getStore();
      sheetName = 'Product Catalog';
      const today = new Date().toISOString().slice(0, 10);
      filePrefix = `hg_store_products_catalog_${today}`;

      if (store.products && store.products.length > 0) {
        exportRows = store.products.map((p) => ({
          'Category': p.categoryName || 'General',
          'Brand': p.brand || 'HG STORE',
          'Brand Alias': (p as any).brandAlias || resolveBrandAlias(p.brand),
          'Series': (p as any).series || '',
          'Series Alias': (p as any).seriesAlias || resolveSeriesAlias((p as any).series),
          'Product Code': p.code,
          'Product Name': p.name,
          'Colour': (p as any).colour || '',
          'Packing': (p as any).packing || '',
          'List Price': p.listPrice,
          'With Bill Discount %': p.discountPct || 0,
          'Without Bill Discount %': (p as any).withoutBillDiscountPct !== undefined ? (p as any).withoutBillDiscountPct : 0,
          'GST %': p.gstRate || 18,
          'Photo URL': p.images && p.images.length > 0 ? p.images[0] : '',
          'Description': p.description || '',
        }));
      } else {
        exportRows = TEMPLATE_SAMPLE_DATA;
      }
    } else {
      exportRows = TEMPLATE_SAMPLE_DATA;
    }

    const safeExportRows = sanitizeRowForExport(exportRows);
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(safeExportRows);

    // Set auto column widths for neat Excel appearance
    const colWidths = [
      { wch: 22 }, // Category
      { wch: 18 }, // Brand
      { wch: 14 }, // Brand Alias
      { wch: 20 }, // Series
      { wch: 14 }, // Series Alias
      { wch: 16 }, // Product Code
      { wch: 32 }, // Product Name
      { wch: 16 }, // Colour
      { wch: 14 }, // Packing
      { wch: 14 }, // List Price
      { wch: 22 }, // With Bill Discount %
      { wch: 24 }, // Without Bill Discount %
      { wch: 10 }, // GST %
      { wch: 36 }, // Photo URL
      { wch: 36 }, // Description
    ];
    ws['!cols'] = colWidths;

    XLSX.utils.book_append_sheet(wb, ws, sheetName);

    if (format === 'csv') {
      const csvOutput = XLSX.utils.sheet_to_csv(ws);
      return new NextResponse(csvOutput, {
        headers: {
          ...auth.corsHeaders,
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${filePrefix}.csv"`,
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }

    // Default to genuine .xlsx file
    const xlsxBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    return new NextResponse(xlsxBuffer, {
      headers: {
        ...auth.corsHeaders,
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filePrefix}.xlsx"`,
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err) {
    return jsonError(err, req, METHODS, 'Failed to export catalog');
  }
}

/**
 * POST: Bulk Import from Excel / CSV file or JSON array
 * Mode: 'skip' (default - ignores existing duplicates) | 'update' (overwrites prices/details)
 */
export async function POST(req: Request) {
  const auth = requireAdminAuth(req, METHODS);
  if (!auth.ok) return auth.response;

  try {
    const contentLengthHeader = req.headers.get('content-length');
    const contentLength = contentLengthHeader ? parseInt(contentLengthHeader, 10) : 0;
    if (Number.isFinite(contentLength) && contentLength > MAX_BULK_BYTES) {
      return NextResponse.json(
        { error: 'Uploaded payload exceeds the 10MB limit' },
        { status: 413, headers: auth.corsHeaders }
      );
    }

    const { searchParams } = new URL(req.url);
    const contentType = req.headers.get('content-type') || '';
    let parsedProducts: SeedProduct[] = [];
    let mode: 'skip' | 'update' = (searchParams.get('mode') as 'skip' | 'update') || 'skip';

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const formMode = formData.get('mode') as string | null;
      if (formMode === 'update' || formMode === 'skip') {
        mode = formMode;
      }

      const file = formData.get('file') as File | null;
      if (!file) {
        return NextResponse.json({ error: 'No file uploaded' }, { status: 400, headers: auth.corsHeaders });
      }
      if (file.size > MAX_BULK_BYTES) {
        return NextResponse.json(
          { error: 'Spreadsheet exceeds 10MB file size limit' },
          { status: 413, headers: auth.corsHeaders }
        );
      }

      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      // Parse bounded row range without formula/HTML/format execution
      const wb = XLSX.read(buffer, {
        type: 'buffer',
        sheetRows: MAX_BULK_ROWS + 5,
        cellFormula: false,
        cellHTML: false,
        cellNF: false,
      });
      const firstSheetName = wb.SheetNames[0];
      if (!firstSheetName) {
        return NextResponse.json({ error: 'Excel file contains no sheets' }, { status: 400, headers: auth.corsHeaders });
      }

      const sheet = wb.Sheets[firstSheetName];
      if (!sheet) {
        return NextResponse.json({ error: 'Excel sheet is empty or invalid' }, { status: 400, headers: auth.corsHeaders });
      }
      const rawRows: unknown[] = XLSX.utils.sheet_to_json(sheet);

      if (!Array.isArray(rawRows) || rawRows.length === 0) {
        return NextResponse.json({ error: 'No product rows found in the uploaded file' }, { status: 400, headers: auth.corsHeaders });
      }
      if (rawRows.length > MAX_BULK_ROWS) {
        return NextResponse.json(
          { error: `Maximum ${MAX_BULK_ROWS} rows per import supported` },
          { status: 400, headers: auth.corsHeaders }
        );
      }

      for (const row of rawRows) {
        const prod = parseProductRow(row);
        if (prod) parsedProducts.push(prod);
      }
    } else {
      // JSON body
      const body = await req.json();
      if (body && (body.mode === 'update' || body.mode === 'skip')) {
        mode = body.mode;
      }
      const items = Array.isArray(body) ? body : body?.products;

      if (!Array.isArray(items) || items.length === 0) {
        return NextResponse.json({ error: 'No products provided in request body' }, { status: 400, headers: auth.corsHeaders });
      }
      if (items.length > MAX_BULK_ROWS) {
        return NextResponse.json(
          { error: `Maximum ${MAX_BULK_ROWS} products per import supported` },
          { status: 400, headers: auth.corsHeaders }
        );
      }

      for (const item of items) {
        const prod = parseProductRow(item);
        if (prod) parsedProducts.push(prod);
      }
    }

    if (parsedProducts.length === 0) {
      return NextResponse.json(
        { error: 'Could not find any valid product rows. Please check column headers (Product Code, Product Name, List Price).' },
        { status: 400, headers: auth.corsHeaders }
      );
    }

    // Auto-create any new categories or brands specified in the bulk file
    const store = getStore();
    let storeChanged = false;

    for (const p of parsedProducts) {
      // 1. Category check
      if (p.categoryName) {
        const catExists = store.categories.some(
          (c) => c.name.toLowerCase() === p.categoryName.toLowerCase()
        );
        if (!catExists) {
          const newSlug = p.categoryName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
          store.categories.push({
            name: p.categoryName,
            slug: newSlug,
            icon: '▤',
            sortOrder: store.categories.length + 1,
          });
          storeChanged = true;
        }
      }

      // 2. Brand check
      if (p.brand) {
        if (!store.brands) store.brands = [];
        const brandMatch = store.brands.find(
          (b) => b.name.toLowerCase() === p.brand?.toLowerCase()
        );
        if (!brandMatch) {
          const brandSlug = p.brand.toLowerCase().replace(/[^a-z0-9]+/g, '-');
          store.brands.push({
            name: p.brand,
            slug: brandSlug,
            alias: (p as any).brandAlias || resolveBrandAlias(p.brand),
            icon: '🏷️',
            sortOrder: store.brands.length + 1,
          });
          storeChanged = true;
        } else if ((p as any).brandAlias && !brandMatch.alias) {
          brandMatch.alias = (p as any).brandAlias;
          storeChanged = true;
        }
      }
    }

    if (storeChanged) {
      saveStore(store);
    }

    // Save products into store according to chosen mode ('skip' or 'update')
    const result = bulkSaveProducts(parsedProducts, mode);

    // Build human-friendly summary message
    let message = '';
    if (mode === 'update') {
      message = `Updated ${result.updatedCount} existing product(s) and added ${result.importedCount} new product(s).`;
    } else {
      if (result.ignoredCount > 0) {
        const ignoredSummary = result.ignored
          .slice(0, 10)
          .map((i) => `• ${i.code} (${i.name})`)
          .join('\n');
        const moreNotice = result.ignoredCount > 10 ? `\n...and ${result.ignoredCount - 10} more` : '';
        message = `Imported ${result.importedCount} new product(s).\n\n⚠️ ${result.ignoredCount} product(s) ignored because they were already present:\n${ignoredSummary}${moreNotice}`;
      } else {
        message = `Successfully imported all ${result.importedCount} new product(s) into the catalog!`;
      }
    }

    return NextResponse.json(
      {
        success: true,
        count: result.importedCount,
        importedCount: result.importedCount,
        ignoredCount: result.ignoredCount,
        updatedCount: result.updatedCount,
        imported: result.imported,
        ignored: result.ignored,
        updated: result.updated,
        message,
        mode,
        products: result.products,
        categories: store.categories,
        brands: store.brands,
      },
      { headers: auth.corsHeaders }
    );
  } catch (err) {
    return jsonError(err, req, METHODS, 'Server error importing products');
  }
}
