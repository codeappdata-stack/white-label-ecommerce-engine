import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity } from 'react-native';
import { Product, BillingMode, calculateItemPricing, formatCurrency } from '@hg/core';
import { LazyImage } from './LazyImage';
import { useTenantTheme } from '../theme/TenantThemeProvider';

interface ProductCardProps {
  product: Product;
  globalBillingMode: BillingMode;
  onAddToCart: (product: Product, customDiscountPct: number, billingMode: BillingMode) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  globalBillingMode,
  onAddToCart,
}) => {
  const { theme, currencySymbol } = useTenantTheme();

  // Local billing mode defaults to global, but customer can toggle per item
  const [billingMode, setBillingMode] = useState<BillingMode>(globalBillingMode);
  const [withBillDiscount, setWithBillDiscount] = useState<string>(product.discountPct.toString());
  const [withoutBillDiscount, setWithoutBillDiscount] = useState<string>(
    (product.withoutBillDiscountPct !== undefined ? product.withoutBillDiscountPct : product.discountPct).toString()
  );

  const isWithBill = billingMode === 'with_bill';
  const currentDiscountStr = isWithBill ? withBillDiscount : withoutBillDiscount;
  const currentDiscount = Math.max(0, Math.min(100, parseFloat(currentDiscountStr) || 0));

  const pricing = calculateItemPricing(
    product.listPrice,
    currentDiscount,
    product.gstRate || 18,
    billingMode
  );

  const handleDiscountChange = (val: string) => {
    const sanitized = val.replace(/[^0-9.]/g, '');
    if (isWithBill) {
      setWithBillDiscount(sanitized);
    } else {
      setWithoutBillDiscount(sanitized);
    }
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

        {/* Bill Type Switcher */}
        <View style={[styles.toggleContainer, { borderColor: theme.borderColor }]}>
          <TouchableOpacity
            style={[
              styles.toggleBtn,
              isWithBill && { backgroundColor: theme.primaryColor },
            ]}
            onPress={() => setBillingMode('with_bill')}
            activeOpacity={0.8}
          >
            <Text style={[styles.toggleText, isWithBill && styles.toggleTextActive]}>
              🧾 With Bill
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.toggleBtn,
              !isWithBill && { backgroundColor: theme.primaryColor },
            ]}
            onPress={() => setBillingMode('without_bill')}
            activeOpacity={0.8}
          >
            <Text style={[styles.toggleText, !isWithBill && styles.toggleTextActive]}>
              📄 Without Bill
            </Text>
          </TouchableOpacity>
        </View>

        {/* Dynamic Price Breakdown based on Billing Mode */}
        {isWithBill ? (
          <View style={styles.breakdown}>
            <Text style={styles.breakdownText}>
              Discounted: {formatCurrency(pricing.netPrice, currencySymbol)}
            </Text>
            <Text style={styles.taxAmountText}>
              GST ({pricing.gstRate}% Tax): {formatCurrency(pricing.gstAmount, currencySymbol)}
            </Text>
            <Text style={[styles.finalPriceText, { color: theme.primaryColor }]}>
              Incl. Tax: {formatCurrency(pricing.finalPrice, currencySymbol)}
            </Text>
          </View>
        ) : (
          <View style={[styles.breakdown, styles.breakdownWithoutBill]}>
            <Text style={styles.breakdownText}>
              Discounted ({currentDiscount}% off):
            </Text>
            <Text style={[styles.finalPriceText, { color: '#0f766e', marginTop: 2 }]}>
              Final: {formatCurrency(pricing.finalPrice, currencySymbol)}
            </Text>
            <Text style={styles.noTaxLabel}>No Tax Added</Text>
          </View>
        )}

        {/* Discount Input */}
        <View style={styles.discountRow}>
          <Text style={styles.discountLabel}>
            {isWithBill ? 'With Bill Disc %' : 'Without Bill Disc %'}
          </Text>
          <TextInput
            style={[styles.discountInput, { borderColor: theme.borderColor }]}
            keyboardType="numeric"
            value={currentDiscountStr}
            onChangeText={handleDiscountChange}
            maxLength={4}
          />
        </View>

        <TouchableOpacity
          style={[styles.addButton, { backgroundColor: theme.primaryColor }]}
          onPress={() => onAddToCart(product, currentDiscount, billingMode)}
          activeOpacity={0.8}
        >
          <Text style={styles.addButtonText}>ADD TO CART</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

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
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 6,
  },
  toggleContainer: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 7,
    overflow: 'hidden',
    marginBottom: 8,
    backgroundColor: '#f1f5f9',
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 4.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#475569',
  },
  toggleTextActive: {
    color: '#ffffff',
    fontWeight: '800',
  },
  breakdown: {
    backgroundColor: '#f8fafc',
    borderRadius: 6,
    padding: 6,
    marginBottom: 8,
  },
  breakdownWithoutBill: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  breakdownText: {
    fontSize: 10.5,
    color: '#64748b',
    lineHeight: 14,
  },
  taxAmountText: {
    fontSize: 10.5,
    color: '#0284c7',
    fontWeight: '600',
    lineHeight: 14,
    marginTop: 1,
  },
  finalPriceText: {
    fontSize: 11.5,
    fontWeight: '800',
    marginTop: 2,
  },
  noTaxLabel: {
    fontSize: 9.5,
    color: '#059669',
    fontWeight: '700',
    marginTop: 1,
  },
  discountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  discountLabel: {
    fontSize: 10.5,
    color: '#475569',
    fontWeight: '500',
  },
  discountInput: {
    width: 50,
    height: 28,
    borderWidth: 1,
    borderRadius: 6,
    textAlign: 'center',
    fontSize: 11.5,
    paddingVertical: 1,
    backgroundColor: '#ffffff',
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
