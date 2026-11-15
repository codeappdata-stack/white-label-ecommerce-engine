import { BillingMode, CalculatedPricing, CartItem, CartSummary } from './types';

export function round2(num: number): number {
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

/**
 * Calculates pricing for a single item based on With Bill vs Without Bill
 * NOTE: Pricing is Tax-Inclusive:
 * Example: List 100, Discount 62% = 38.
 * In With Bill: 38 includes base and 18% tax (32.20 base + 5.80 tax = 38.00). No addition on top of 38!
 * In Without Bill: Rate is 38.00. No tax is added or shown.
 */
export function calculateItemPricing(
  listPrice: number,
  discountPct: number = 0,
  gstRate: number = 18,
  billingMode: BillingMode = 'with_bill'
): CalculatedPricing {
  const safeDiscountPct = Math.max(0, Math.min(100, discountPct));
  // The gross rate after discount (e.g. 100 - 62% = 38.00)
  const finalPrice = round2(listPrice * (1 - safeDiscountPct / 100));

  if (billingMode === 'without_bill') {
    return {
      billingMode: 'without_bill',
      listPrice: round2(listPrice),
      discountPct: safeDiscountPct,
      netPrice: finalPrice,
      gstRate: 0,
      gstAmount: 0,
      finalPrice: finalPrice,
    };
  }

  // With Bill: 18% GST is included in finalPrice (Backward / Inclusive Tax Calculation)
  // Base = finalPrice / 1.18 = 32.20
  // Tax = finalPrice - Base = 5.80
  const safeGstRate = Math.max(0, Math.min(100, gstRate));
  const netPrice = round2(finalPrice / (1 + safeGstRate / 100));
  const gstAmount = round2(finalPrice - netPrice);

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
  let subtotal = 0; // Base amount before tax
  let gstTotal = 0; // Tax amount
  let grandTotal = 0; // Total payable

  const effectiveBillingMode =
    overrideBillingMode || (items.length > 0 && items[0] ? items[0].billingMode : 'with_bill');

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
    grandTotal += round2(pricing.finalPrice * qty);
  }

  const totalDiscount = round2(totalListPrice - grandTotal);

  return {
    billingMode: effectiveBillingMode,
    itemsCount: items.length,
    totalQuantity,
    totalListPrice: round2(totalListPrice),
    totalDiscount,
    subtotal: effectiveBillingMode === 'without_bill' ? round2(grandTotal) : round2(subtotal),
    gstTotal: effectiveBillingMode === 'without_bill' ? 0 : round2(gstTotal),
    grandTotal: round2(grandTotal),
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
