import { BillingMode, CalculatedPricing, CartItem, CartSummary } from './types';

export function round2(num: number): number {
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

/**
 * Calculates pricing for a single item based on With Bill vs Without Bill
 */
export function calculateItemPricing(
  listPrice: number,
  discountPct: number = 0,
  gstRate: number = 18,
  billingMode: BillingMode = 'with_bill'
): CalculatedPricing {
  const safeDiscountPct = Math.max(0, Math.min(100, discountPct));
  const netPrice = round2(listPrice * (1 - safeDiscountPct / 100));

  if (billingMode === 'without_bill') {
    return {
      billingMode: 'without_bill',
      listPrice: round2(listPrice),
      discountPct: safeDiscountPct,
      netPrice,
      gstRate: 0,
      gstAmount: 0,
      finalPrice: netPrice,
    };
  }

  const safeGstRate = Math.max(0, Math.min(100, gstRate));
  const gstAmount = round2(netPrice * (safeGstRate / 100));
  const finalPrice = round2(netPrice + gstAmount);

  return {
    billingMode: 'with_bill',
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
  defaultGstRate: number = 18,
  overrideBillingMode?: BillingMode
): CartSummary {
  let totalQuantity = 0;
  let totalListPrice = 0;
  let subtotal = 0;
  let gstTotal = 0;

  const effectiveBillingMode = overrideBillingMode || (items.length > 0 && items[0] ? items[0].billingMode : 'with_bill');

  for (const item of items) {
    const qty = Math.max(1, Math.floor(item.quantity));
    const disc = item.customDiscountPct !== undefined ? item.customDiscountPct : item.product.discountPct;
    const gstRate = item.product.gstRate !== undefined ? item.product.gstRate : defaultGstRate;
    const mode = overrideBillingMode || item.billingMode;

    const pricing = calculateItemPricing(item.product.listPrice, disc, gstRate, mode);

    totalQuantity += qty;
    totalListPrice += round2(pricing.listPrice * qty);
    subtotal += round2(pricing.netPrice * qty);
    gstTotal += round2(pricing.gstAmount * qty);
  }

  const totalDiscount = round2(totalListPrice - subtotal);
  const grandTotal = round2(subtotal + gstTotal);

  return {
    billingMode: effectiveBillingMode,
    itemsCount: items.length,
    totalQuantity,
    totalListPrice: round2(totalListPrice),
    totalDiscount,
    subtotal: round2(subtotal),
    gstTotal: effectiveBillingMode === 'without_bill' ? 0 : round2(gstTotal),
    grandTotal: effectiveBillingMode === 'without_bill' ? round2(subtotal) : grandTotal,
  };
}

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
