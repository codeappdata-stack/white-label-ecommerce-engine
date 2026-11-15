import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import { Platform } from 'react-native';
import { BillingMode, OrderItem, formatCurrency } from '@hg/core';

export interface GeneratePdfParams {
  brandName: string;
  primaryColor: string;
  orderNumber: string;
  billingMode: BillingMode;
  customerName: string;
  customerPhone: string;
  customerAddress?: string;
  customerGstin?: string;
  items: OrderItem[];
  subtotal: number;
  gstTotal: number;
  grandTotal: number;
  currencySymbol?: string;
  notes?: string;
  supportPhone?: string;
}

export function buildOrderHtml(params: GeneratePdfParams): string {
  const isWithBill = params.billingMode === 'with_bill';
  const symbol = params.currencySymbol || '₹';
  const currentDate = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const currentTime = new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const docTitle = isWithBill ? 'TAX INVOICE (GST BILL)' : 'COMMERCIAL ESTIMATE / ORDER QUOTATION';
  const badgeColor = isWithBill ? params.primaryColor : '#0f766e';

  const rowsHtml = params.items
    .map((item, index) => {
      if (isWithBill) {
        return `
          <tr>
            <td style="text-align: center;">${index + 1}</td>
            <td>
              <strong>${item.categoryName} — ${item.productName}</strong>
              <div style="font-size: 11px; color: #64748b; font-family: monospace;">Code: ${item.productCode}</div>
            </td>
            <td style="text-align: center; font-weight: bold;">${item.quantity}</td>
            <td style="text-align: right;">${formatCurrency(item.listPrice, symbol)}</td>
            <td style="text-align: center;">${item.discountPct}%</td>
            <td style="text-align: right;">${formatCurrency(item.netPrice, symbol)}</td>
            <td style="text-align: right; color: #0284c7;">${formatCurrency(item.gstAmount, symbol)}</td>
            <td style="text-align: right; font-weight: bold;">${formatCurrency(item.finalPrice, symbol)}</td>
          </tr>
        `;
      } else {
        return `
          <tr>
            <td style="text-align: center;">${index + 1}</td>
            <td>
              <strong>${item.categoryName} — ${item.productName}</strong>
              <div style="font-size: 11px; color: #64748b; font-family: monospace;">Code: ${item.productCode}</div>
            </td>
            <td style="text-align: center; font-weight: bold;">${item.quantity}</td>
            <td style="text-align: right;">${formatCurrency(item.listPrice, symbol)}</td>
            <td style="text-align: center;">${item.discountPct}%</td>
            <td style="text-align: right; font-weight: bold; color: #0f766e;">${formatCurrency(item.finalPrice, symbol)}</td>
          </tr>
        `;
      }
    })
    .join('');

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${params.brandName} Order #${params.orderNumber}</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      margin: 0;
      padding: 30px;
      color: #1e293b;
      font-size: 13px;
      line-height: 1.5;
    }
    .header-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 25px;
      border-bottom: 2px solid ${params.primaryColor};
      padding-bottom: 15px;
    }
    .brand-title {
      font-size: 26px;
      font-weight: 900;
      color: ${params.primaryColor};
      letter-spacing: 1px;
      margin: 0;
    }
    .brand-subtitle {
      font-size: 12px;
      color: #64748b;
      margin-top: 3px;
    }
    .doc-badge {
      display: inline-block;
      padding: 6px 14px;
      background-color: ${badgeColor};
      color: #ffffff;
      font-weight: 800;
      font-size: 12px;
      border-radius: 6px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .meta-box {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 25px;
      background-color: #f8fafc;
      border-radius: 8px;
      padding: 12px;
      border: 1px solid #e2e8f0;
    }
    .meta-col {
      width: 50%;
      vertical-align: top;
      padding: 10px 14px;
    }
    .meta-label {
      font-size: 10px;
      text-transform: uppercase;
      font-weight: 800;
      color: #64748b;
      letter-spacing: 0.5px;
      margin-bottom: 2px;
    }
    .meta-value {
      font-size: 14px;
      font-weight: 700;
      color: #0f172a;
    }
    .items-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 25px;
    }
    .items-table th {
      background-color: #f1f5f9;
      color: #334155;
      font-size: 11px;
      text-transform: uppercase;
      font-weight: 800;
      padding: 10px 8px;
      border-bottom: 2px solid #cbd5e1;
    }
    .items-table td {
      padding: 10px 8px;
      border-bottom: 1px solid #e2e8f0;
      font-size: 12px;
    }
    .totals-table {
      width: 45%;
      margin-left: auto;
      border-collapse: collapse;
      margin-bottom: 25px;
    }
    .totals-table td {
      padding: 6px 10px;
      font-size: 13px;
    }
    .grand-total-row td {
      border-top: 2px solid #cbd5e1;
      border-bottom: 2px solid #cbd5e1;
      padding-top: 10px;
      padding-bottom: 10px;
      font-size: 16px;
      font-weight: 900;
      color: ${isWithBill ? params.primaryColor : '#0f766e'};
    }
    .footer {
      border-top: 1px dashed #cbd5e1;
      padding-top: 15px;
      font-size: 11px;
      color: #64748b;
      text-align: center;
      margin-top: 20px;
    }
  </style>
</head>
<body>
  <table class="header-table">
    <tr>
      <td>
        <h1 class="brand-title">${params.brandName.toUpperCase()}</h1>
        <div class="brand-subtitle">Electrical Products & Distribution Boards Catalog</div>
        ${params.supportPhone ? `<div style="font-size: 11px; color: #475569; margin-top: 2px;">Hotline: +${params.supportPhone}</div>` : ''}
      </td>
      <td style="text-align: right; vertical-align: top;">
        <div class="doc-badge">${docTitle}</div>
        <div style="font-size: 12px; font-weight: bold; margin-top: 8px;">Order #${params.orderNumber}</div>
        <div style="font-size: 11px; color: #64748b;">${currentDate} at ${currentTime}</div>
      </td>
    </tr>
  </table>

  <table class="meta-box">
    <tr>
      <td class="meta-col">
        <div class="meta-label">Customer Details:</div>
        <div class="meta-value">${params.customerName}</div>
        <div style="font-size: 13px; color: #334155; margin-top: 2px;">📞 Phone: +${params.customerPhone}</div>
        ${params.customerGstin ? `<div style="font-size: 12px; color: #0284c7; font-weight: bold; margin-top: 2px;">GSTIN: ${params.customerGstin}</div>` : ''}
        ${params.customerAddress ? `<div style="font-size: 12px; color: #64748b; margin-top: 4px;">📍 ${params.customerAddress}</div>` : '<div style="font-size: 11px; color: #94a3b8; margin-top: 3px;">📍 Address not provided (admin will contact directly)</div>'}
      </td>
      <td class="meta-col" style="border-left: 1px solid #e2e8f0;">
        <div class="meta-label">Billing Terms:</div>
        <div class="meta-value" style="color: ${badgeColor};">
          ${isWithBill ? 'With GST Tax Invoice (18%)' : 'Without Bill (Commercial Estimate)'}
        </div>
        <div style="font-size: 11px; color: #64748b; margin-top: 4px;">
          ${isWithBill ? 'Official input tax credit invoice breakdown included.' : 'Direct estimate pricing. Strictly no GST added.'}
        </div>
        ${params.notes ? `<div style="font-size: 11px; margin-top: 6px;"><strong>Note:</strong> ${params.notes}</div>` : ''}
      </td>
    </tr>
  </table>

  <table class="items-table">
    <thead>
      <tr>
        <th style="width: 40px; text-align: center;">#</th>
        <th>Product Description</th>
        <th style="width: 50px; text-align: center;">Qty</th>
        <th style="width: 80px; text-align: right;">List</th>
        <th style="width: 60px; text-align: center;">Disc</th>
        <th style="width: 80px; text-align: right;">Net Rate</th>
        ${isWithBill ? '<th style="width: 80px; text-align: right;">GST (18%)</th>' : ''}
        <th style="width: 90px; text-align: right;">Total</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <table class="totals-table">
    <tr>
      <td>Subtotal after discount:</td>
      <td style="text-align: right; font-weight: bold;">${formatCurrency(params.subtotal, symbol)}</td>
    </tr>
    ${
      isWithBill
        ? `
      <tr>
        <td style="color: #0284c7;">GST Total (18% Tax):</td>
        <td style="text-align: right; font-weight: bold; color: #0284c7;">+${formatCurrency(params.gstTotal, symbol)}</td>
      </tr>
    `
        : `
      <tr>
        <td style="color: #059669;">Tax Amount:</td>
        <td style="text-align: right; color: #059669;">₹0.00 (No Tax)</td>
      </tr>
    `
    }
    <tr class="grand-total-row">
      <td>${isWithBill ? 'Total (incl. GST):' : 'Grand Total Amount:'}</td>
      <td style="text-align: right;">${formatCurrency(params.grandTotal, symbol)}</td>
    </tr>
  </table>

  <div class="footer">
    <div><strong>${params.brandName}</strong> • Official White-Label Catalog System</div>
    <div>Thank you for your order! Our team will contact you directly on +${params.customerPhone} for fulfillment.</div>
  </div>
</body>
</html>
  `;
}

/**
 * Generates the PDF file, copies it to shareable storage, and opens native WhatsApp / System share sheet
 */
export async function generateAndShareOrderPdf(params: GeneratePdfParams): Promise<void> {
  const html = buildOrderHtml(params);

  // 1. Generate PDF file via expo-print
  const { uri } = await Print.printToFileAsync({
    html,
    base64: false,
  });

  // 2. Prepare persistent, shareable path in document/cache directory
  const baseDir = FileSystem.cacheDirectory || FileSystem.documentDirectory || '';
  const cleanOrderNum = params.orderNumber.replace(/[^a-zA-Z0-9_-]/g, '');
  const destinationFilename = `${params.brandName.replace(/\s+/g, '-')}-Order-${cleanOrderNum}.pdf`;
  const destinationUri = `${baseDir}${destinationFilename}`;

  // Copy to safe shareable location so FileProvider has full read access
  try {
    await FileSystem.copyAsync({
      from: uri,
      to: destinationUri,
    });
  } catch (copyErr) {
    console.warn('FileSystem copy fallback:', copyErr);
  }

  // 3. Resolve Content URI on Android (converts file:/// to content:// for FileProvider)
  let shareTarget = destinationUri;
  if (Platform.OS === 'android') {
    try {
      shareTarget = await FileSystem.getContentUriAsync(destinationUri);
    } catch {
      shareTarget = destinationUri;
    }
  }

  // 4. Open native sharing (allows choosing WhatsApp directly)
  const isAvailable = await Sharing.isAvailableAsync();
  if (isAvailable) {
    await Sharing.shareAsync(shareTarget, {
      mimeType: 'application/pdf',
      dialogTitle: `${params.brandName} Order #${params.orderNumber}`,
      UTI: 'com.adobe.pdf',
    });
  } else {
    throw new Error('Sharing is not supported on this device');
  }
}
