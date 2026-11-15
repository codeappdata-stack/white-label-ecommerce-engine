import { CalculatedPricing, CartItem, CartSummary } from './types';

/**
 * Rounds a number to exactly two decimal places avoiding standard float drift
 */
export function round2(num: number): number {
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

/**
 * Calculates pricing for a single item with discount and GST
 */
export function calculateItemPricing(
  listPrice: number,
  discountPct: number = 0,
  gstRate: number = 18
): CalculatedPricing {
  const safeDiscountPct = Math.max(0, Math.min(100, discountPct));
  const safeGstRate = Math.max(0, Math.min(100, gstRate));

  const netPrice = round2(listPrice * (1 - safeDiscountPct / 100));
  const gstAmount = round2(netPrice * (safeGstRate / 100));
  const finalPrice = round2(netPrice + gstAmount);

  return {
    listPrice: round2(listPrice),
    discountPct: safeDiscountPct,
    netPrice,
    gstRate: safeGstRate,
    gstAmount,
    finalPrice,
  };
}

/**
 * Computes complete cart totals across all items
 */
export function calculateCartTotals(
  items: CartItem[],
  defaultGstRate: number = 18
): CartSummary {
  let totalQuantity = 0;
  let totalListPrice = 0;
  let subtotal = 0;
  let gstTotal = 0;

  for (const item of items) {
    const qty = Math.max(1, Math.floor(item.quantity));
    const disc = item.customDiscountPct !== undefined ? item.customDiscountPct : item.product.discountPct;
    const gstRate = item.product.gstRate !== undefined ? item.product.gstRate : defaultGstRate;

    const pricing = calculateItemPricing(item.product.listPrice, disc, gstRate);

    totalQuantity += qty;
    totalListPrice += round2(pricing.listPrice * qty);
    subtotal += round2(pricing.netPrice * qty);
    gstTotal += round2(pricing.gstAmount * qty);
  }

  const totalDiscount = round2(totalListPrice - subtotal);
  const grandTotal = round2(subtotal + gstTotal);

  return {
    itemsCount: items.length,
    totalQuantity,
    totalListPrice: round2(totalListPrice),
    totalDiscount,
    subtotal: round2(subtotal),
    gstTotal: round2(gstTotal),
    grandTotal,
  };
}

/**
 * Formats a numeric amount with standard Indian or International currency representation
 */
export function formatCurrency(
  amount: number,
  currencySymbol: string = '₹',
  locale: string = 'en-IN'
): string {
  const formatted = amount.toLocaleString(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${currencySymbol}${formatted}`;
}
