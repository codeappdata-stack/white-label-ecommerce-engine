import { BillingMode, OrderItem } from './types';
import { formatCurrency } from './math';

export interface WhatsAppOrderMessageParams {
  brandName: string;
  orderNumber: string;
  billingMode: BillingMode;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerGstin?: string;
  items: OrderItem[];
  subtotal: number;
  gstTotal: number;
  grandTotal: number;
  currencySymbol?: string;
  notes?: string;
}

/**
 * Builds a formatted WhatsApp text message for order transmission
 */
export function buildWhatsAppOrderMessage(params: WhatsAppOrderMessageParams): string {
  const symbol = params.currencySymbol || '₹';
  const lines: string[] = [];
  const isWithBill = params.billingMode === 'with_bill';

  lines.push(`🛍️ *NEW ORDER - ${params.brandName.toUpperCase()}*`);
  lines.push(`Order ID: #${params.orderNumber}`);
  lines.push('────────────────────────');
  lines.push(
    isWithBill
      ? `📋 *BILLING TYPE:* 🧾 WITH GST BILL (Tax Invoice)`
      : `📋 *BILLING TYPE:* 📄 WITHOUT BILL (Estimate / Cash)`
  );
  lines.push('────────────────────────');
  lines.push(`👤 *Customer:* ${params.customerName}`);
  lines.push(`📞 *Phone:* ${params.customerPhone}`);
  if (params.customerGstin && params.customerGstin.trim()) {
    lines.push(`🏢 *GSTIN:* ${params.customerGstin.trim()}`);
  }
  lines.push(`📍 *Delivery Address:* ${params.customerAddress}`);

  if (params.notes && params.notes.trim().length > 0) {
    lines.push(`📝 *Note:* ${params.notes.trim()}`);
  }

  lines.push('────────────────────────');
  lines.push('*ITEMS ORDERED:*');

  params.items.forEach((item, index) => {
    lines.push(
      `${index + 1}. *${item.categoryName} — ${item.productName}* [Code: ${item.productCode}]`
    );

    if (isWithBill) {
      lines.push(
        `   Qty: ${item.quantity} × List ${formatCurrency(item.listPrice, symbol)} (Disc: ${item.discountPct}%) = Net ${formatCurrency(item.netPrice, symbol)}`
      );
      lines.push(
        `   + GST (${item.gstRate}%): ${formatCurrency(item.gstAmount, symbol)} | Item Total: ${formatCurrency(item.finalPrice, symbol)}`
      );
    } else {
      lines.push(
        `   Qty: ${item.quantity} × List ${formatCurrency(item.listPrice, symbol)} (Disc: ${item.discountPct}%) = Amount ${formatCurrency(item.finalPrice, symbol)}`
      );
    }
  });

  lines.push('────────────────────────');
  if (isWithBill) {
    lines.push(`*Subtotal (Net):* ${formatCurrency(params.subtotal, symbol)}`);
    lines.push(`*GST Total (18% Tax):* ${formatCurrency(params.gstTotal, symbol)}`);
    lines.push(`*Grand Total (incl. GST):* ${formatCurrency(params.grandTotal, symbol)}`);
  } else {
    lines.push(`*Total Amount (Without Bill):* ${formatCurrency(params.grandTotal, symbol)}`);
    lines.push(`_(No GST / Tax invoice included)_`);
  }
  lines.push('────────────────────────');
  lines.push(`_Sent via ${params.brandName} App_`);

  return lines.join('\n');
}

/**
 * Generates the wa.me deep link URL
 */
export function buildWhatsAppLink(
  whatsappNumber: string,
  message: string
): string {
  const cleanNumber = whatsappNumber.replace(/[^0-9]/g, '');
  const encodedMessage = encodeURIComponent(message);
  return `https://wa.me/${cleanNumber}?text=${encodedMessage}`;
}
