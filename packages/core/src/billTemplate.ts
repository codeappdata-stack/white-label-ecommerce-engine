export interface SlipItem {
  name: string;
  quantity: number;
  unit?: string; // e.g. 'Nos', 'Mtr', 'Dz', 'Pcs'
  amount: number;
}

// Built-in fallback alias dictionaries for standard electrical wholesale brands & series
export const DEFAULT_BRAND_ALIASES: Record<string, string> = {
  'havery gold': 'HG',
  'hg store': 'HG',
  'hifi': 'H',
  'hi-fi': 'H',
  'anchor': 'A',
  'cona': 'C',
  'indo': 'IN',
  'havells': 'HV',
  'polycab': 'PC',
};

export const DEFAULT_SERIES_ALIASES: Record<string, string> = {
  'premium gold': 'PG',
  'deluxe gold': 'DG',
  'royal gold': 'RG',
  '1.0 mm standard': '1MM',
  '1.2 mm heavy': '1.2MM',
  '1mm': '1MM',
  '1.2mm': '1.2MM',
  'modular switches': 'MS',
  'modular sockets': 'SKT',
  'modular mcb': 'MCB',
  'regular switches': 'REG',
  'regular': 'REG',
  'flatino switches': 'FLT',
  'flatino series': 'FLT',
  'hi-class series': 'HIC',
  'anchor standard': 'STD',
};

export function resolveBrandAlias(brand?: string, explicitAlias?: string): string {
  if (explicitAlias && explicitAlias.trim()) return explicitAlias.trim();
  if (!brand || !brand.trim()) return '';
  const clean = brand.trim().toLowerCase();
  if (DEFAULT_BRAND_ALIASES[clean]) return DEFAULT_BRAND_ALIASES[clean];
  return brand.trim();
}

export function resolveSeriesAlias(series?: string, explicitAlias?: string): string {
  if (explicitAlias && explicitAlias.trim()) return explicitAlias.trim();
  if (!series || !series.trim()) return '';
  const clean = series.trim().toLowerCase();
  if (DEFAULT_SERIES_ALIASES[clean]) return DEFAULT_SERIES_ALIASES[clean];
  return series.trim();
}

/**
 * Formats an item description for printing as: [brandAlias] + [seriesAlias] + [description]
 * e.g. "H MS 10 AX. 1 Way Switch" or "HG PG 4 Way Distribution Board"
 * If description is omitted, product name is used as fallback.
 * Automatically cleans leading duplicated brand/series words to prevent clutter.
 */
export function formatItemPrintName(
  item: {
    brand?: string;
    brandAlias?: string;
    series?: string;
    seriesAlias?: string;
    description?: string;
    name?: string;
    productName?: string;
    productCode?: string;
    code?: string;
  },
  catalogProduct?: {
    brand?: string;
    brandAlias?: string;
    series?: string;
    seriesAlias?: string;
    description?: string;
    name?: string;
  }
): string {
  const brand = (item.brand || catalogProduct?.brand || '').trim();
  const explicitBrandAlias = (item.brandAlias || catalogProduct?.brandAlias || '').trim();
  const brandText = resolveBrandAlias(brand, explicitBrandAlias);

  const series = (item.series || catalogProduct?.series || '').trim();
  const explicitSeriesAlias = (item.seriesAlias || catalogProduct?.seriesAlias || '').trim();
  const seriesText = resolveSeriesAlias(series, explicitSeriesAlias);

  const description = (
    item.description ||
    catalogProduct?.description ||
    item.productName ||
    item.name ||
    catalogProduct?.name ||
    ''
  ).trim();

  const parts: string[] = [];
  if (brandText) parts.push(brandText);
  if (seriesText && !brandText.toLowerCase().includes(seriesText.toLowerCase())) {
    parts.push(seriesText);
  }

  if (description) {
    let cleanDesc = description;
    // Clean leading brand name or brand alias
    if (brand && cleanDesc.toLowerCase().startsWith(brand.toLowerCase() + ' ')) {
      cleanDesc = cleanDesc.slice(brand.length).trim();
    }
    if (brandText && cleanDesc.toLowerCase().startsWith(brandText.toLowerCase() + ' ')) {
      cleanDesc = cleanDesc.slice(brandText.length).trim();
    }
    // Clean leading series name or series alias
    if (series && cleanDesc.toLowerCase().startsWith(series.toLowerCase() + ' ')) {
      cleanDesc = cleanDesc.slice(series.length).trim();
    }
    if (seriesText && cleanDesc.toLowerCase().startsWith(seriesText.toLowerCase() + ' ')) {
      cleanDesc = cleanDesc.slice(seriesText.length).trim();
    }
    parts.push(cleanDesc);
  }

  return parts.join(' ').replace(/\s+/g, ' ').trim() || description || 'Item';
}

export interface OrderSlipMargins {
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
}

export interface BuildOrderSlipParams {
  paperSize?: 'A6' | 'A5';
  margins?: OrderSlipMargins;
  orderNumber: string;
  orderDate?: string;
  billingMode?: 'with_bill' | 'without_bill';
  customerName: string;
  customerCode?: string;
  customerPhone?: string;
  customerGstin?: string;
  items: SlipItem[];
  subtotal?: number;
  gstTotal?: number;
  roundOff?: number;
  grandTotal: number;
  brandName?: string;
}

/**
 * Splits items across pages for A6 / A5 paper sizes.
 * Optimized to fit 24–26 items comfortably on a SINGLE A6 page with totals block.
 * A6: up to 26 items on page with totals; up to 30 items on full pages without totals.
 * A5: up to 38 items on page with totals; up to 45 items on full pages without totals.
 */
export function chunkSlipItems(items: SlipItem[], paperSize: 'A6' | 'A5' = 'A6'): SlipItem[][] {
  const maxWithoutTotals = paperSize === 'A6' ? 30 : 45;
  const maxWithTotals = paperSize === 'A6' ? 26 : 38;

  if (items.length <= maxWithTotals) {
    return [items];
  }

  const pages: SlipItem[][] = [];
  let remaining = [...items];

  while (remaining.length > 0) {
    if (remaining.length <= maxWithTotals) {
      pages.push(remaining);
      break;
    } else {
      const takeCount = Math.min(remaining.length, maxWithoutTotals);
      pages.push(remaining.slice(0, takeCount));
      remaining = remaining.slice(takeCount);
    }
  }

  return pages;
}

/**
 * Builds compact, paper-saving HTML for A6 / A5 printing & PDF sharing.
 * Exactly follows the physical counter estimate / invoice slip format:
 * - Estimate / Tax Invoice header
 * - Estimate No. : [ORDER ID]
 * - Date [DATE]
 * - To, [CUSTOMER NAME]
 * - S.N. | Description | Qty | Amount
 * - Total, Round Off, Grand Total with Sum of Quantities
 * 
 * Density calibrated to fit up to 26 items on a single A6 page (saves maximum paper).
 */
export function escapeHtml(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildOrderSlipHtml(params: BuildOrderSlipParams): string {
  const paperSize = params.paperSize || 'A6';
  const isWithBill = params.billingMode === 'with_bill';
  const docTitle = isWithBill ? 'Tax Invoice' : 'Estimate';
  const docNumberLabel = isWithBill ? 'Invoice No. :' : 'Estimate No. :';

  // Format date (e.g. 05-Nov-2026)
  let formattedDate = params.orderDate;
  if (!formattedDate || formattedDate.includes('T')) {
    const d = params.orderDate ? new Date(params.orderDate) : new Date();
    const day = String(d.getDate()).padStart(2, '0');
    const month = d.toLocaleString('en-IN', { month: 'short' });
    const year = d.getFullYear();
    formattedDate = `${day}-${month}-${year}`;
  }

  // Calculate totals
  const totalQty = params.items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  const calculatedItemsTotal = params.items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const itemsTotal = params.subtotal !== undefined ? params.subtotal : calculatedItemsTotal;
  const gstTotal = params.gstTotal || 0;
  const grandTotal = params.grandTotal !== undefined ? params.grandTotal : (itemsTotal + gstTotal);

  // Round off calculation
  let roundOff = params.roundOff;
  if (roundOff === undefined) {
    const rawSum = itemsTotal + (isWithBill ? gstTotal : 0);
    const diff = Number((grandTotal - rawSum).toFixed(2));
    roundOff = diff;
  }

  // Format amount with 2 decimal places
  const fmtAmt = (amt: number) => {
    return amt.toFixed(2);
  };

  // Chunk items into pages
  const pages = chunkSlipItems(params.items, paperSize);
  const totalPages = pages.length;

  let globalIndex = 0;

  const pagesHtml = pages.map((pageItems, pageIdx) => {
    const pageNum = pageIdx + 1;
    const isLastPage = pageNum === totalPages;

    const rowsHtml = pageItems.map((item) => {
      globalIndex += 1;
      const unit = escapeHtml(item.unit || 'Nos');
      const itemName = escapeHtml(item.name);
      const qtyNum = Number(item.quantity) || 0;
      return `
        <tr>
          <td class="col-sn">${globalIndex}</td>
          <td class="col-desc">${itemName}</td>
          <td class="col-qty">${qtyNum} ${unit}</td>
          <td class="col-amt">${fmtAmt(Number(item.amount) || 0)}</td>
        </tr>
      `;
    }).join('');

    let totalsHtml = '';
    if (isLastPage) {
      totalsHtml = `
        <tr class="total-row">
          <td colspan="2" class="total-label-cell">Total</td>
          <td class="col-qty"></td>
          <td class="col-amt font-bold">${fmtAmt(itemsTotal)}</td>
        </tr>
        ${isWithBill && gstTotal > 0 ? `
          <tr class="round-row">
            <td colspan="2" class="total-label-cell">GST 18%</td>
            <td class="col-qty"></td>
            <td class="col-amt">${fmtAmt(gstTotal)}</td>
          </tr>
        ` : ''}
        ${roundOff !== 0 ? `
          <tr class="round-row">
            <td colspan="2" class="total-label-cell">Round Off</td>
            <td class="col-qty"></td>
            <td class="col-amt">${roundOff < 0 ? `(-)${Math.abs(roundOff).toFixed(2)}` : `(+)` + roundOff.toFixed(2)}</td>
          </tr>
        ` : ''}
        <tr class="grand-total-row">
          <td colspan="2" class="grand-label-cell">Grand Total</td>
          <td class="col-qty grand-qty-cell">${totalQty}</td>
          <td class="col-amt grand-amt-cell">${fmtAmt(grandTotal)}</td>
        </tr>
      `;
    }

    const safeCustomerName = escapeHtml((params.customerName || '').toUpperCase());
    const safeCustomerCode = params.customerCode ? escapeHtml(params.customerCode) : '';
    const safeCustomerGstin = params.customerGstin ? escapeHtml(params.customerGstin) : '';
    const safeCustomerPhone = params.customerPhone ? escapeHtml(params.customerPhone) : '';
    const safeOrderNumber = escapeHtml(params.orderNumber);
    const safeFormattedDate = escapeHtml(formattedDate);

    return `
      <div class="slip-page ${paperSize.toLowerCase()}">
        <div class="top-header-row">
          <div class="customer-to-block">
            <div class="to-text">To,</div>
            <div class="customer-name">${safeCustomerName}</div>
            ${safeCustomerCode ? `<div class="customer-sub">Code: ${safeCustomerCode}</div>` : ''}
            ${safeCustomerGstin ? `<div class="customer-sub">GSTIN: ${safeCustomerGstin}</div>` : ''}
            ${safeCustomerPhone ? `<div class="customer-sub">Mob: +${safeCustomerPhone}</div>` : ''}
          </div>

          <div class="title-and-meta-block">
            <div class="copy-badge">Copy ${pageNum} of ${totalPages}</div>
            <div class="doc-title">${escapeHtml(docTitle)}</div>
            <div class="doc-meta-line">${escapeHtml(docNumberLabel)} &nbsp;<strong>${safeOrderNumber}</strong></div>
            <div class="doc-meta-line">Date &nbsp;<strong>${safeFormattedDate}</strong></div>
          </div>
        </div>

        <table class="slip-table">
          <thead>
            <tr>
              <th class="col-sn">S.N.</th>
              <th class="col-desc">Description</th>
              <th class="col-qty">Qty</th>
              <th class="col-amt">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
            ${totalsHtml}
          </tbody>
        </table>

        ${isLastPage ? `
          <div class="bottom-spacer-box"></div>
        ` : ''}
      </div>
    `;
  }).join('');

  // Styles calibrated for exact A6 (105x148mm) & A5 (148x210mm) paper output
  // Safe print margins: A6 defaults (T/B 3mm, L/R 5mm), A5 defaults (T/B 5mm, L/R 7mm), overridable by admin
  const isA6 = paperSize === 'A6';
  const clampMm = (val: unknown, fallback: number): number => {
    const num = Number(val);
    return Number.isFinite(num) && num >= 0 && num <= 25 ? Number(num.toFixed(2)) : fallback;
  };
  const padTop = clampMm(params.margins?.top, isA6 ? 3 : 5);
  const padBottom = clampMm(params.margins?.bottom, isA6 ? 3 : 5);
  const padLeft = clampMm(params.margins?.left, isA6 ? 5 : 7);
  const padRight = clampMm(params.margins?.right, isA6 ? 5 : 7);

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(docTitle)} - #${escapeHtml(params.orderNumber)}</title>
  <style>
    @page {
      size: ${isA6 ? '105mm 148mm' : '148mm 210mm'};
      margin: 0;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    body {
      font-family: Arial, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #000000;
    }
    .slip-page {
      width: 100%;
      margin: 0 auto;
      box-sizing: border-box;
      padding: ${padTop}mm ${padRight}mm ${padBottom}mm ${padLeft}mm;
      page-break-after: always;
      position: relative;
    }
    @media print {
      .slip-page.a6 {
        width: 105mm;
        max-width: 100%;
        margin: 0 auto;
      }
      .slip-page.a5 {
        width: 148mm;
        max-width: 100%;
        margin: 0 auto;
      }
    }
    .slip-page:last-child {
      page-break-after: auto;
    }

    .top-header-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 2px;
      width: 100%;
    }

    .customer-to-block {
      text-align: left;
      max-width: 55%;
    }
    .to-text {
      font-size: ${isA6 ? '10px' : '12px'};
      color: #111111;
      line-height: 1.1;
    }
    .customer-name {
      font-size: ${isA6 ? '12px' : '15px'};
      font-weight: 900;
      color: #000000;
      letter-spacing: 0.1px;
      margin-top: 1px;
      line-height: 1.15;
    }
    .customer-sub {
      font-size: ${isA6 ? '8px' : '10px'};
      color: #333333;
      font-family: monospace;
      margin-top: 0.5px;
      line-height: 1.1;
    }

    .title-and-meta-block {
      text-align: right;
      max-width: 45%;
    }
    .copy-badge {
      font-size: ${isA6 ? '9px' : '11px'};
      color: #222222;
      font-weight: 500;
      line-height: 1;
    }
    .doc-title {
      font-size: ${isA6 ? '17px' : '23px'};
      font-weight: 900;
      letter-spacing: -0.3px;
      margin: 1px 0 2px 0;
      color: #000000;
      text-transform: capitalize;
      line-height: 1.1;
    }
    .doc-meta-line {
      font-size: ${isA6 ? '9.5px' : '12px'};
      color: #111111;
      margin-top: 1px;
      line-height: 1.15;
    }

    .slip-table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #000000;
      font-size: ${isA6 ? '8.5px' : '11px'};
      margin-top: 2px;
    }
    .slip-table th {
      border-top: 1px solid #000000;
      border-bottom: 1px solid #000000;
      border-right: 1px solid #000000;
      padding: ${isA6 ? '1.5px 2px' : '3.5px 6px'};
      font-weight: 900;
      background: #ffffff;
      color: #000000;
      font-size: ${isA6 ? '8.5px' : '11px'};
    }
    .slip-table th:last-child {
      border-right: none;
    }
    .slip-table td {
      border-right: 1px solid #000000;
      padding: ${isA6 ? '1px 3px' : '2.5px 5px'};
      vertical-align: middle;
      line-height: 1.15;
      color: #000000;
    }
    .slip-table td:last-child {
      border-right: none;
    }

    .col-sn {
      width: 7%;
      text-align: center;
      font-weight: 700;
    }
    .col-desc {
      width: 59%;
      text-align: left;
      font-weight: 700;
      word-break: break-word;
    }
    .col-qty {
      width: 17%;
      text-align: right;
      white-space: nowrap;
      font-weight: 600;
    }
    .col-amt {
      width: 17%;
      text-align: right;
      font-weight: 600;
      white-space: nowrap;
    }

    .total-row td {
      border-top: 1px solid #000000;
      padding-top: ${isA6 ? '2px' : '4px'};
      padding-bottom: ${isA6 ? '2px' : '4px'};
    }
    .round-row td {
      padding-top: 1px;
      padding-bottom: 1px;
    }
    .total-label-cell {
      text-align: right !important;
      font-weight: 900;
      padding-right: 8px !important;
    }

    .grand-total-row td {
      border-top: 1px solid #000000;
      border-bottom: 1px solid #000000;
      padding-top: ${isA6 ? '2.5px' : '5px'};
      padding-bottom: ${isA6 ? '2.5px' : '5px'};
      font-weight: 900;
      font-size: ${isA6 ? '9.5px' : '13px'};
    }
    .grand-label-cell {
      text-align: right !important;
      font-weight: 900;
      padding-right: 8px !important;
    }
    .grand-qty-cell {
      text-align: right !important;
      font-weight: 900;
    }
    .grand-amt-cell {
      text-align: right !important;
      font-weight: 900;
    }

    .bottom-spacer-box {
      border-left: 1px solid #000000;
      border-right: 1px solid #000000;
      border-bottom: 1px solid #000000;
      height: ${isA6 ? '10px' : '16px'};
      margin-top: -1px;
    }
  </style>
</head>
<body>
  ${pagesHtml}
</body>
</html>`;
}
