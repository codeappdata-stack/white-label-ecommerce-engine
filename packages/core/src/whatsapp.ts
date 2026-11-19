import { BillingMode, OrderItem } from './types';
import { formatCurrency } from './math';

export interface WhatsAppOrderMessageParams {
  brandName: string;
  orderNumber: string;
  customerCode?: string;
  billingMode: BillingMode;
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  customerGstin?: string;
  items: OrderItem[];
  subtotal?: number;
  gstTotal?: number;
  grandTotal?: number;
  currencySymbol?: string;
  notes?: string;
}

/**
 * Builds a clean, simplified WhatsApp text message for order transmission
 * Format:
 * #NEW ORDER
 * ORDER ID : XYZ
 * UNQUIE CUSTOMER CODE : XYZ
 * BILLING TYPE : WITH BILL OR ESTIMATE
 * PRODUCT NAME - 10
 *
 * SENT VIA APP NAME
 */
export function buildWhatsAppOrderMessage(params: WhatsAppOrderMessageParams): string {
  const isWithBill = params.billingMode === 'with_bill';
  const lines: string[] = [];

  lines.push('#NEW ORDER');
  lines.push(`ORDER ID : #${params.orderNumber}`);
  lines.push(`UNQUIE CUSTOMER CODE : ${params.customerCode || 'GUEST'}`);
  lines.push(`BILLING TYPE : ${isWithBill ? 'WITH BILL' : 'ESTIMATE'}`);

  if (params.customerName && params.customerName.trim()) {
    lines.push(`CUSTOMER : ${params.customerName.trim()}`);
  }

  lines.push('');

  params.items.forEach((item) => {
    lines.push(`${item.productName} - ${item.quantity}`);
  });

  if (params.notes && params.notes.trim().length > 0) {
    lines.push('');
    lines.push(`NOTE : ${params.notes.trim()}`);
  }

  lines.push('');
  lines.push(`SENT VIA ${params.brandName.toUpperCase()} APP`);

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
