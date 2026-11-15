import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity } from 'react-native';
import { Product, calculateItemPricing, formatCurrency } from '@hg/core';
import { LazyImage } from './LazyImage';
import { useTenantTheme } from '../theme/TenantThemeProvider';

interface ProductCardProps {
  product: Product;
  onAddToCart: (product: Product, customDiscountPct: number) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, onAddToCart }) => {
  const { theme, currencySymbol } = useTenantTheme();
  const [discountStr, setDiscountStr] = useState<string>(product.discountPct.toString());

  const currentDiscount = Math.max(0, Math.min(100, parseFloat(discountStr) || 0));
  const pricing = calculateItemPricing(product.listPrice, currentDiscount, product.gstRate || 18);

  const handleDiscountChange = (val: string) => {
    // Only allow numbers and decimal point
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
          {formatCurrency(pricing.listPrice, currencySymbol)}
        </Text>

        <View style={styles.breakdown}>
          <Text style={styles.breakdownText}>
            Discounted: {formatCurrency(pricing.netPrice, currencySymbol)}
          </Text>
          <Text style={styles.breakdownText}>
            GST ({pricing.gstRate}%): {formatCurrency(pricing.gstAmount, currencySymbol)}
          </Text>
          <Text style={[styles.finalPriceText, { color: theme.primaryColor }]}>
            Incl. GST: {formatCurrency(pricing.finalPrice, currencySymbol)}
          </Text>
        </View>

        <View style={styles.discountRow}>
          <Text style={styles.discountLabel}>Discount %</Text>
          <TextInput
            style={[styles.discountInput, { borderColor: theme.borderColor }]}
            keyboardType="numeric"
            value={discountStr}
            onChangeText={handleDiscountChange}
            maxLength={4}
          />
        </View>

        <TouchableOpacity
          style={[styles.addButton, { backgroundColor: theme.primaryColor }]}
          onPress={() => onAddToCart(product, currentDiscount)}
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
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 4,
  },
  breakdown: {
    backgroundColor: '#f8fafc',
    borderRadius: 6,
    padding: 6,
    marginBottom: 8,
  },
  breakdownText: {
    fontSize: 10.5,
    color: '#64748b',
    lineHeight: 14,
  },
  finalPriceText: {
    fontSize: 11.5,
    fontWeight: '700',
    marginTop: 2,
  },
  discountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  discountLabel: {
    fontSize: 11.5,
    color: '#475569',
  },
  discountInput: {
    width: 60,
    height: 30,
    borderWidth: 1,
    borderRadius: 6,
    textAlign: 'center',
    fontSize: 12,
    paddingVertical: 2,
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
