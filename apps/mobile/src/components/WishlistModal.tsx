import React from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
} from 'react-native';
import { Product, BillingMode, calculateItemPricing, formatCurrency } from '@hg/core';
import { useTenantTheme } from '../theme/TenantThemeProvider';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface WishlistModalProps {
  visible: boolean;
  onClose: () => void;
  wishlistProducts: Product[];
  billingMode: BillingMode;
  onRemoveFromWishlist: (product: Product) => void;
  onClearWishlist?: () => void;
  onAddToCart: (product: Product, discountPct: number, billingMode: BillingMode) => void;
  onAddAllToCart: () => void;
}

export const WishlistModal: React.FC<WishlistModalProps> = ({
  visible,
  onClose,
  wishlistProducts,
  billingMode,
  onRemoveFromWishlist,
  onClearWishlist,
  onAddToCart,
  onAddAllToCart,
}) => {
  const { theme, currencySymbol } = useTenantTheme();
  const insets = useSafeAreaInsets();
  const isWithBill = billingMode === 'with_bill';

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: theme.borderColor }]}>
            <View>
              <Text style={[styles.title, { color: theme.textColor }]}>❤️ My Wishlist</Text>
              <Text style={styles.subTitle}>
                {wishlistProducts.length} saved product{wishlistProducts.length === 1 ? '' : 's'}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {wishlistProducts.length > 0 && onClearWishlist && (
                <TouchableOpacity onPress={onClearWishlist} style={styles.clearBtn} activeOpacity={0.7}>
                  <Text style={styles.clearBtnText}>Clear All</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={{ paddingBottom: 20 }}
            keyboardShouldPersistTaps="handled"
          >
            {wishlistProducts.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyIcon}>🤍</Text>
                <Text style={styles.emptyText}>Your wishlist is currently empty.</Text>
                <Text style={styles.emptySub}>
                  Tap the heart icon on any product in the catalog to quickly save it for later.
                </Text>
              </View>
            ) : (
              <View style={styles.itemsList}>
                {wishlistProducts.map((p) => {
                  const pricing = calculateItemPricing(
                    p.listPrice,
                    p.discountPct || 0,
                    p.gstRate || 18,
                    billingMode
                  );

                  return (
                    <View key={p.id} style={[styles.itemCard, { borderColor: theme.borderColor }]}>
                      <View style={styles.itemHeader}>
                        <View style={styles.codeBadge}>
                          <Text style={styles.codeBadgeText}>{p.code}</Text>
                        </View>
                        {p.brand ? (
                          <View style={styles.brandBadge}>
                            <Text style={styles.brandBadgeText}>{p.brand}</Text>
                          </View>
                        ) : null}
                        <TouchableOpacity
                          style={styles.trashBtn}
                          onPress={() => onRemoveFromWishlist(p)}
                          activeOpacity={0.7}
                        >
                          <Text style={styles.trashBtnText}>🗑️</Text>
                        </TouchableOpacity>
                      </View>

                      <Text style={[styles.itemName, { color: theme.textColor }]}>
                        {p.name}
                      </Text>

                      {/* Attributes: Colour & Packing */}
                      <View style={styles.attributesRow}>
                        {p.colour ? (
                          <View style={styles.attrPill}>
                            <Text style={styles.attrPillText}>🎨 {p.colour}</Text>
                          </View>
                        ) : null}
                        {p.packing ? (
                          <View style={styles.attrPill}>
                            <Text style={styles.attrPillText}>📦 {p.packing}</Text>
                          </View>
                        ) : null}
                        {p.categoryName ? (
                          <View style={styles.attrPill}>
                            <Text style={styles.attrPillText}>🏷️ {p.categoryName}</Text>
                          </View>
                        ) : null}
                      </View>

                      {/* Pricing Row: List, Discount, Sales Price */}
                      <View style={styles.pricingRow}>
                        <View>
                          <Text style={styles.listText}>
                            List: {formatCurrency(pricing.listPrice, currencySymbol)}
                            {pricing.discountPct > 0 ? ` (${pricing.discountPct}% off)` : ''}
                          </Text>
                          <View style={styles.salesPriceRow}>
                            <Text style={styles.salesPriceLabel}>Sales Price: </Text>
                            <Text style={[styles.salesPriceValue, { color: isWithBill ? theme.primaryColor : '#0f766e' }]}>
                              {formatCurrency(pricing.finalPrice, currencySymbol)}
                            </Text>
                            <Text style={styles.taxBadgeText}>
                              {isWithBill ? ' (Incl. GST)' : ' (No Tax)'}
                            </Text>
                          </View>
                        </View>

                        <TouchableOpacity
                          style={[styles.cartBtn, { backgroundColor: isWithBill ? theme.primaryColor : '#0f766e' }]}
                          onPress={() => onAddToCart(p, p.discountPct || 0, billingMode)}
                          activeOpacity={0.8}
                        >
                          <Text style={styles.cartBtnText}>🛒 + Cart</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </ScrollView>

          {/* Footer Actions */}
          {wishlistProducts.length > 0 && (
            <View style={[styles.footer, { borderTopColor: theme.borderColor, paddingBottom: Math.max(insets.bottom + 12, 18) }]}>
              <TouchableOpacity
                style={[styles.addAllBtn, { backgroundColor: isWithBill ? theme.primaryColor : '#0f766e' }]}
                onPress={() => {
                  onAddAllToCart();
                  onClose();
                }}
                activeOpacity={0.85}
              >
                <Text style={styles.addAllBtnText}>
                  🛒 ADD ALL ({wishlistProducts.length}) TO CART
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '85%',
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
  },
  subTitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtnText: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#64748b',
  },
  clearBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#fee2e2',
  },
  clearBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#dc2626',
  },
  body: {
    padding: 16,
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 10,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1e293b',
  },
  emptySub: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  itemsList: {
    gap: 12,
  },
  itemCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  codeBadge: {
    backgroundColor: '#0f172a',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginRight: 6,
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
    marginRight: 'auto',
  },
  brandBadgeText: {
    color: '#b91c1c',
    fontSize: 10,
    fontWeight: '700',
  },
  trashBtn: {
    padding: 4,
  },
  trashBtnText: {
    fontSize: 14,
  },
  itemName: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 6,
  },
  attributesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  attrPill: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  attrPillText: {
    fontSize: 10,
    color: '#475569',
    fontWeight: '600',
  },
  pricingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  listText: {
    fontSize: 11,
    color: '#64748b',
  },
  salesPriceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 2,
  },
  salesPriceLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#334155',
  },
  salesPriceValue: {
    fontSize: 14,
    fontWeight: '800',
  },
  taxBadgeText: {
    fontSize: 10,
    color: '#64748b',
    marginLeft: 2,
  },
  cartBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 6,
  },
  cartBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  footer: {
    padding: 16,
    paddingBottom: Platform.OS === 'android' ? 24 : 16,
    borderTopWidth: 1,
  },
  addAllBtn: {
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addAllBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
});
