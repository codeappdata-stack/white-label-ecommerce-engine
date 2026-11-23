import React, { useState, memo } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity } from 'react-native';
import { Product, BillingMode, calculateItemPricing, formatCurrency } from '@hg/core';
import { LazyImage } from './LazyImage';
import { useTenantTheme } from '../theme/TenantThemeProvider';

interface ProductCardProps {
  product: Product;
  billingMode: BillingMode;
  onAddToCart: (product: Product, customDiscountPct: number, billingMode: BillingMode) => void;
  isWishlisted?: boolean;
  onToggleWishlist?: (product: Product) => void;
}

export const ProductCard = memo<ProductCardProps>(({
  product,
  billingMode,
  onAddToCart,
  isWishlisted = false,
  onToggleWishlist,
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
      {/* Product Image & Wishlist Button */}
      <View style={styles.imageWrapper}>
        <LazyImage
          uri={product.images && product.images.length > 0 ? product.images[0] : undefined}
          fallbackIcon={product.icon}
          height={116}
          alt={product.name}
        />
        {onToggleWishlist && (
          <TouchableOpacity
            style={[styles.wishlistBtn, isWishlisted ? styles.wishlistBtnActive : {}]}
            onPress={() => onToggleWishlist(product)}
            activeOpacity={0.75}
          >
            <Text style={styles.wishlistIconText}>{isWishlisted ? '❤️' : '🤍'}</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.content}>
        {/* Top Badges Row: Product Code, Brand & Series */}
        <View style={styles.badgesRow}>
          <View style={styles.codeBadge}>
            <Text style={styles.codeBadgeText} maxFontSizeMultiplier={1.15}>{product.code}</Text>
          </View>
          {product.brand ? (
            <View style={styles.brandBadge}>
              <Text style={styles.brandBadgeText} numberOfLines={1} maxFontSizeMultiplier={1.15}>{product.brand}</Text>
            </View>
          ) : null}
          {product.series ? (
            <View style={styles.seriesBadge}>
              <Text style={styles.seriesBadgeText} numberOfLines={1} maxFontSizeMultiplier={1.15}>{product.series}</Text>
            </View>
          ) : null}
        </View>

        {/* Product Name */}
        <Text style={[styles.name, { color: theme.textColor }]} numberOfLines={2} maxFontSizeMultiplier={1.15}>
          {product.name}
        </Text>

        {/* Product Attributes: Colour & Packing */}
        <View style={styles.attributesRow}>
          {product.colour ? (
            <View style={styles.attrPill}>
              <Text style={styles.attrPillText} numberOfLines={1} maxFontSizeMultiplier={1.15}>🎨 {product.colour}</Text>
            </View>
          ) : null}
          {product.packing ? (
            <View style={styles.attrPill}>
              <Text style={styles.attrPillText} numberOfLines={1} maxFontSizeMultiplier={1.15}>📦 {product.packing}</Text>
            </View>
          ) : null}
        </View>

        {/* List Price */}
        <View style={styles.listPriceRow}>
          <Text style={styles.listPriceLabel} maxFontSizeMultiplier={1.15}>List Price:</Text>
          <Text style={[styles.listPriceValue, { color: theme.mutedColor }]} maxFontSizeMultiplier={1.15}>
            {formatCurrency(pricing.listPrice, currencySymbol)}
          </Text>
        </View>

        {/* Discount % Input */}
        <View style={styles.discountRow}>
          <Text style={styles.discountLabel} maxFontSizeMultiplier={1.15}>Discount %:</Text>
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

        {/* Sales Price Breakdown */}
        {isWithBill ? (
          <View style={styles.breakdown}>
            <View style={styles.priceRow}>
              <View>
                <Text style={styles.salesPriceLabel} maxFontSizeMultiplier={1.15}>Sales Price:</Text>
                <Text style={[styles.finalPriceText, { color: theme.primaryColor }]} maxFontSizeMultiplier={1.15}>
                  {formatCurrency(pricing.finalPrice, currencySymbol)}
                </Text>
              </View>
              <View style={[styles.badge, { backgroundColor: '#fee2e2' }]}>
                <Text style={[styles.badgeText, { color: theme.primaryColor }]} maxFontSizeMultiplier={1.15}>Incl. 18% GST</Text>
              </View>
            </View>
            <Text style={styles.taxSplitText} maxFontSizeMultiplier={1.15}>
              Base: {formatCurrency(pricing.netPrice, currencySymbol)} + GST: {formatCurrency(pricing.gstAmount, currencySymbol)}
            </Text>
          </View>
        ) : (
          <View style={[styles.breakdown, styles.breakdownWithoutBill]}>
            <View style={styles.priceRow}>
              <View>
                <Text style={styles.salesPriceLabel} maxFontSizeMultiplier={1.15}>Sales Price:</Text>
                <Text style={[styles.finalPriceText, { color: '#0f766e' }]} maxFontSizeMultiplier={1.15}>
                  {formatCurrency(pricing.finalPrice, currencySymbol)}
                </Text>
              </View>
              <View style={[styles.badge, { backgroundColor: '#dcfce7' }]}>
                <Text style={[styles.badgeText, { color: '#166534' }]} maxFontSizeMultiplier={1.15}>No Tax</Text>
              </View>
            </View>
            <Text style={styles.noTaxSubtext} maxFontSizeMultiplier={1.15}>
              Estimate Rate {currentDiscount > 0 ? `(${currentDiscount}% off)` : ''}
            </Text>
          </View>
        )}

        <TouchableOpacity
          style={[
            styles.addButton,
            { backgroundColor: isWithBill ? theme.primaryColor : '#0f766e' },
          ]}
          onPress={() => onAddToCart(product, currentDiscount, billingMode)}
          activeOpacity={0.8}
        >
          <Text style={styles.addButtonText} maxFontSizeMultiplier={1.15}>ADD TO CART</Text>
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
  imageWrapper: {
    position: 'relative',
  },
  wishlistBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  wishlistBtnActive: {
    backgroundColor: '#ffffff',
  },
  wishlistIconText: {
    fontSize: 14,
  },
  content: {
    padding: 10,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
    marginBottom: 4,
  },
  codeBadge: {
    backgroundColor: '#0f172a',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  codeBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
  },
  brandBadge: {
    backgroundColor: '#fee2e2',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    flexShrink: 1,
  },
  brandBadgeText: {
    color: '#b91c1c',
    fontSize: 9.5,
    fontWeight: '700',
  },
  seriesBadge: {
    backgroundColor: '#fef3c7',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    flexShrink: 1,
  },
  seriesBadgeText: {
    color: '#92400e',
    fontSize: 9.5,
    fontWeight: '700',
  },
  name: {
    fontSize: 13,
    fontWeight: '700',
    minHeight: 28,
    lineHeight: 16,
    marginBottom: 4,
  },
  attributesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginBottom: 6,
  },
  attrPill: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
  },
  attrPillText: {
    fontSize: 9.5,
    color: '#475569',
    fontWeight: '600',
  },
  listPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  listPriceLabel: {
    fontSize: 11,
    color: '#64748b',
  },
  listPriceValue: {
    fontSize: 11,
    fontWeight: '600',
    textDecorationLine: 'line-through',
  },
  discountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  discountLabel: {
    fontSize: 11,
    color: '#475569',
    fontWeight: '600',
  },
  discountInput: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    fontSize: 11,
    width: 58,
    textAlign: 'center',
    backgroundColor: '#f8fafc',
    color: '#0f172a',
    fontWeight: '700',
  },
  breakdown: {
    backgroundColor: '#fef2f2',
    borderRadius: 8,
    padding: 8,
    marginBottom: 8,
  },
  breakdownWithoutBill: {
    backgroundColor: '#f0fdf4',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 4,
  },
  salesPriceLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#475569',
    textTransform: 'uppercase',
  },
  finalPriceText: {
    fontSize: 15,
    fontWeight: '800',
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeText: {
    fontSize: 9.5,
    fontWeight: '700',
  },
  taxSplitText: {
    fontSize: 9,
    color: '#dc2626',
    marginTop: 3,
  },
  noTaxSubtext: {
    fontSize: 9,
    color: '#15803d',
    marginTop: 3,
  },
  addButton: {
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  addButtonText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
