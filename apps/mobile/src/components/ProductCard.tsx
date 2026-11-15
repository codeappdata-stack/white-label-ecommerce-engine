import React, { useState, memo } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity } from 'react-native';
import { Product, BillingMode, calculateItemPricing, formatCurrency } from '@hg/core';
import { LazyImage } from './LazyImage';
import { useTenantTheme } from '../theme/TenantThemeProvider';

interface ProductCardProps {
  product: Product;
  billingMode: BillingMode;
  onAddToCart: (product: Product, customDiscountPct: number, billingMode: BillingMode) => void;
}

export const ProductCard = memo<ProductCardProps>(({
  product,
  billingMode,
  onAddToCart,
}) => {
  const { theme, currencySymbol } = useTenantTheme();

  // Custom discount % (defaults to product.discountPct or 0)
  const [discountStr, setDiscountStr] = useState<string>(
    product.discountPct > 0 ? product.discountPct.toString() : ''
  );

  const isWithBill = billingMode === 'with_bill';
  const currentDiscount = Math.max(0, Math.min(100, parseFloat(discountStr) || 0));

  // Tax-Inclusive pricing: 100 - 62% = 38 (With Bill: Base 32.20 + 18% GST 5.80 = 38.00)
  const pricing = calculateItemPricing(
    product.listPrice,
    currentDiscount,
    product.gstRate || 18,
    billingMode
  );

  const handleDiscountChange = (val: string) => {
    const sanitized = val.replace(/[^0-9.]/g, '');
    setDiscountStr(sanitized);
  };

  return (
    <View style={[styles.card, { borderColor: theme.borderColor }]}>
      <LazyImage
        uri={product.images && product.images.length > 0 ? product.images[0] : undefined}
        fallbackIcon={product.icon}
        height={116}
        alt={product.name}
      />

      <View style={styles.content}>
        <Text style={[styles.name, { color: theme.textColor }]} numberOfLines={2}>
          {product.categoryName} — {product.name}
        </Text>
        <Text style={[styles.code, { color: theme.mutedColor }]}>Code: {product.code}</Text>

        <Text style={[styles.listPrice, { color: theme.textColor }]}>
          List: {formatCurrency(pricing.listPrice, currencySymbol)}
        </Text>

        {/* Dynamic Price Display syncing immediately with top With Bill / Without Bill toggle */}
        {isWithBill ? (
          <View style={styles.breakdown}>
            <View style={styles.priceRow}>
              <Text style={[styles.finalPriceText, { color: theme.primaryColor }]}>
                {formatCurrency(pricing.finalPrice, currencySymbol)}
              </Text>
              <View style={[styles.badge, { backgroundColor: '#fee2e2' }]}>
                <Text style={[styles.badgeText, { color: theme.primaryColor }]}>Incl. 18% GST</Text>
              </View>
            </View>
            <Text style={styles.taxSplitText}>
              Base: {formatCurrency(pricing.netPrice, currencySymbol)} + GST: {formatCurrency(pricing.gstAmount, currencySymbol)}
            </Text>
          </View>
        ) : (
          <View style={[styles.breakdown, styles.breakdownWithoutBill]}>
            <View style={styles.priceRow}>
              <Text style={[styles.finalPriceText, { color: '#0f766e' }]}>
                {formatCurrency(pricing.finalPrice, currencySymbol)}
              </Text>
              <View style={[styles.badge, { backgroundColor: '#dcfce7' }]}>
                <Text style={[styles.badgeText, { color: '#166534' }]}>No Tax</Text>
              </View>
            </View>
            <Text style={styles.noTaxSubtext}>
              Estimate Rate {currentDiscount > 0 ? `(${currentDiscount}% off)` : ''}
            </Text>
          </View>
        )}

        {/* Discount Input */}
        <View style={styles.discountRow}>
          <Text style={styles.discountLabel}>Discount %:</Text>
          <TextInput
            style={[styles.discountInput, { borderColor: theme.borderColor }]}
            keyboardType="numeric"
            placeholder="0"
            placeholderTextColor="#94a3b8"
            value={discountStr}
            onChangeText={handleDiscountChange}
            maxLength={4}
          />
        </View>

        <TouchableOpacity
          style={[
            styles.addButton,
            { backgroundColor: isWithBill ? theme.primaryColor : '#0f766e' },
          ]}
          onPress={() => onAddToCart(product, currentDiscount, billingMode)}
          activeOpacity={0.8}
        >
          <Text style={styles.addButtonText}>ADD TO CART</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2.5,
  },
  content: {
    padding: 10,
  },
  name: {
    fontSize: 13,
    fontWeight: '700',
    minHeight: 34,
    lineHeight: 17,
  },
  code: {
    fontSize: 11,
    marginTop: 2,
    marginBottom: 6,
  },
  listPrice: {
    fontSize: 13.5,
    fontWeight: '700',
    marginBottom: 6,
  },
  breakdown: {
    backgroundColor: '#fff5f5',
    borderRadius: 8,
    padding: 7,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#fed7d7',
  },
  breakdownWithoutBill: {
    backgroundColor: '#f0fdf4',
    borderColor: '#bbf7d0',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  finalPriceText: {
    fontSize: 14,
    fontWeight: '900',
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  taxSplitText: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 3,
    fontWeight: '500',
  },
  noTaxSubtext: {
    fontSize: 10,
    color: '#047857',
    marginTop: 2,
    fontWeight: '600',
  },
  discountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  discountLabel: {
    fontSize: 11,
    color: '#475569',
    fontWeight: '600',
  },
  discountInput: {
    width: 52,
    height: 30,
    borderWidth: 1,
    borderRadius: 6,
    textAlign: 'center',
    fontSize: 12,
    paddingVertical: 1,
    backgroundColor: '#ffffff',
    fontWeight: '700',
  },
  addButton: {
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 12,
    letterSpacing: 0.5,
  },
});
