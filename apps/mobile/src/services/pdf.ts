import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { BillingMode, buildOrderSlipHtml, SlipItem, formatItemPrintName } from '@hg/core';
import { HAVERY_GOLD_PRODUCTS } from '@hg/database';

export interface GeneratePdfParams {
  brandName: string;
  primaryColor?: string;
  orderNumber: string;
  orderDate?: string;
  billingMode: BillingMode;
  customerName: string;
  customerCode?: string;
  customerPhone: string;
  customerTtNumber?: string;
  customerAddress?: string;
  customerGstin?: string;
  items: any[];
  subtotal: number;
  gstTotal: number;
  grandTotal: number;
  currencySymbol?: string;
  notes?: string;
  supportPhone?: string;
  paperSize?: 'A6' | 'A5';
}

/**
 * Builds compact, paper-saving HTML slip according to standard Indian counter billing (Estimate / Tax Invoice).
 */
export function buildOrderHtml(params: GeneratePdfParams): string {
  const paperSize = params.paperSize || 'A6';
  const isWithBill = params.billingMode === 'with_bill';

  const slipItems: SlipItem[] = (params.items || []).map((it: any) => {
    const code = it.productCode || it.code || it.productId || '';
    const catProd = HAVERY_GOLD_PRODUCTS.find((p) => p.code === code || `prod-${p.code}` === code);
    const name = formatItemPrintName(it, catProd);
    const quantity = Number(it.quantity || it.qty || 1);

    let amount = 0;
    if (isWithBill) {
      if (it.netPrice !== undefined && it.netPrice > 0) {
        amount = Number((it.netPrice * quantity).toFixed(2));
      } else if (it.finalPrice !== undefined && it.finalPrice > 0) {
        const net = it.finalPrice / (1 + (it.gstRate || 18) / 100);
        amount = Number((net * quantity).toFixed(2));
      } else if (it.amount !== undefined) {
        amount = Number(it.amount);
      } else {
        const list = Number(it.price || it.listPrice || 0);
        const disc = Number(it.discountPct || 0);
        const gross = list * (1 - disc / 100);
        const net = gross / 1.18;
        amount = Number((net * quantity).toFixed(2));
      }
    } else {
      // without_bill (Estimate)
      if (it.finalPrice !== undefined && it.finalPrice > 0) {
        amount = Number((it.finalPrice * quantity).toFixed(2));
      } else if (it.listPrice !== undefined && it.listPrice > 0) {
        const disc = Number(it.discountPct || 0);
        const rate = it.listPrice * (1 - disc / 100);
        amount = Number((rate * quantity).toFixed(2));
      } else if (it.amount !== undefined) {
        amount = Number(it.amount);
      } else {
        amount = Number((Number(it.price || 0) * quantity).toFixed(2));
      }
    }

    const unit = it.unit || 'Nos';
    return {
      name,
      quantity,
      unit,
      amount,
    };
  });

  return buildOrderSlipHtml({
    paperSize,
    orderNumber: params.orderNumber,
    orderDate: params.orderDate,
    billingMode: params.billingMode,
    customerName: params.customerName,
    customerCode: params.customerCode,
    customerPhone: params.customerPhone,
    customerGstin: params.customerGstin,
    items: slipItems,
    subtotal: params.subtotal,
    gstTotal: params.gstTotal,
    grandTotal: params.grandTotal,
    brandName: params.brandName,
  });
}

/**
 * Generates the compact PDF slip (A6 Paper-Saver Slip or A5 Half Sheet) and shares via native share sheet.
 */
export async function generateAndShareOrderPdf(params: GeneratePdfParams): Promise<void> {
  const paperSize = params.paperSize || 'A6';
  const html = buildOrderHtml(params);

  // A6 Postscript points: 298 x 420; A5 Postscript points: 420 x 595
  const printResult = await Print.printToFileAsync({
    html,
    width: paperSize === 'A6' ? 298 : 420,
    height: paperSize === 'A6' ? 420 : 595,
    base64: true,
  });

  const cacheDir = FileSystem.cacheDirectory || FileSystem.documentDirectory;
  const cleanOrderNum = params.orderNumber.replace(/[^a-zA-Z0-9_-]/g, '');
  const cleanBrand = params.brandName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const targetFileName = `${cleanBrand}_${paperSize}_Slip_${cleanOrderNum}.pdf`;

  let finalShareUri = printResult.uri;
  let tempDestinationUri: string | null = null;

  if (cacheDir) {
    tempDestinationUri = `${cacheDir}${targetFileName}`;

    try {
      if (printResult.base64) {
        await FileSystem.writeAsStringAsync(tempDestinationUri, printResult.base64, {
          encoding: FileSystem.EncodingType.Base64,
        });
      } else {
        await FileSystem.copyAsync({
          from: printResult.uri,
          to: tempDestinationUri,
        });
      }

      const fileInfo = await FileSystem.getInfoAsync(tempDestinationUri);
      if (fileInfo.exists) {
        finalShareUri = tempDestinationUri;
      }
    } catch (err) {
      console.warn('Cache storage write fallback:', err);
      finalShareUri = printResult.uri;
    }
  }

  if (!finalShareUri.startsWith('file://')) {
    finalShareUri = `file://${finalShareUri}`;
  }

  try {
    const isAvailable = await Sharing.isAvailableAsync();
    if (isAvailable) {
      await Sharing.shareAsync(finalShareUri, {
        mimeType: 'application/pdf',
        dialogTitle: `${params.brandName} ${params.billingMode === 'with_bill' ? 'Tax Invoice' : 'Estimate'} (${paperSize} Slip) #${params.orderNumber}`,
        UTI: 'com.adobe.pdf',
      });
    } else {
      throw new Error('Sharing is not supported on this device');
    }
  } finally {
    if (tempDestinationUri) {
      FileSystem.deleteAsync(tempDestinationUri, { idempotent: true }).catch(() => {});
    }
    if (printResult.uri && printResult.uri !== tempDestinationUri) {
      FileSystem.deleteAsync(printResult.uri, { idempotent: true }).catch(() => {});
    }
  }
}
