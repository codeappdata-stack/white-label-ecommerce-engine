import { Order, OrderItem } from './types';
import { formatCurrency } from './math';

export interface WhatsAppOrderMessageParams {
  brandName: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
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

  lines.push(`🛍️ *NEW ORDER - ${params.brandName.toUpperCase()}*`);
  lines.push(`Order ID: #${params.orderNumber}`);
  lines.push('────────────────────────');
  lines.push(`👤 *Customer:* ${params.customerName}`);
  lines.push(`📞 *Phone:* ${params.customerPhone}`);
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
    lines.push(
      `   Qty: ${item.quantity} × ${formatCurrency(item.netPrice, symbol)} (List: ${formatCurrency(item.listPrice, symbol)}, Disc: ${item.discountPct}%)`
    );
    lines.push(
      `   Item Total: ${formatCurrency(item.finalPrice, symbol)} (incl. ${item.gstRate}% GST: ${formatCurrency(item.gstAmount, symbol)})`
    );
  });

  lines.push('────────────────────────');
  lines.push(`*Subtotal (Net):* ${formatCurrency(params.subtotal, symbol)}`);
  lines.push(`*GST Total:* ${formatCurrency(params.gstTotal, symbol)}`);
  lines.push(`*Grand Total:* ${formatCurrency(params.grandTotal, symbol)}`);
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
  // Clean phone number (keep only digits)
  const cleanNumber = whatsappNumber.replace(/[^0-9]/g, '');
  const encodedMessage = encodeURIComponent(message);
  return `https://wa.me/${cleanNumber}?text=${encodedMessage}`;
}
