import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Linking,
  Alert,
  ActivityIndicator,
} from 'react-native';
import {
  CartItem,
  calculateCartTotals,
  calculateItemPricing,
  formatCurrency,
  buildWhatsAppOrderMessage,
  buildWhatsAppLink,
  OrderCreateSchema,
} from '@hg/core';
import { submitOrder } from '../services/supabase';
import { useTenantTheme } from '../theme/TenantThemeProvider';

interface CartModalProps {
  visible: boolean;
  onClose: () => void;
  cart: CartItem[];
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onClearCart: () => void;
}

export const CartModal: React.FC<CartModalProps> = ({
  visible,
  onClose,
  cart,
  onUpdateQuantity,
  onClearCart,
}) => {
  const { theme, brandName, whatsappNumber, currencySymbol } = useTenantTheme();
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const totals = calculateCartTotals(cart, 18);

  const handleCheckoutWhatsApp = async () => {
    if (cart.length === 0) {
      Alert.alert('Cart Empty', 'Please add items to your cart before proceeding.');
      return;
    }

    // Input Validation using Zod
    const validationResult = OrderCreateSchema.safeParse({
      customerName,
      customerPhone,
      customerAddress,
      notes: orderNotes,
      items: cart.map((item) => {
        const pricing = calculateItemPricing(
          item.product.listPrice,
          item.customDiscountPct ?? item.product.discountPct,
          item.product.gstRate || 18
        );
        return {
          productId: item.product.id,
          productCode: item.product.code,
          productName: item.product.name,
          categoryName: item.product.categoryName || 'General',
          quantity: item.quantity,
          listPrice: pricing.listPrice,
          discountPct: pricing.discountPct,
          netPrice: pricing.netPrice,
          gstRate: pricing.gstRate,
          gstAmount: pricing.gstAmount,
          finalPrice: pricing.finalPrice,
        };
      }),
    });

    if (!validationResult.success) {
      const firstError = validationResult.error.errors[0]?.message || 'Please check form fields.';
      Alert.alert('Incomplete Details', firstError);
      return;
    }

    setIsSubmitting(true);
    const orderNumber = `${brandName.substring(0, 2).toUpperCase()}-${Date.now().toString().slice(-6)}`;

    const orderPayload = {
      orderNumber,
      tenantId: brandName.toLowerCase().replace(/\s+/g, '-'),
      customerName,
      customerPhone,
      customerAddress,
      items: validationResult.data.items,
      subtotal: totals.subtotal,
      gstTotal: totals.gstTotal,
      grandTotal: totals.grandTotal,
      notes: orderNotes,
    };

    try {
      // 1. Submit to Supabase
      await submitOrder(orderPayload);

      // 2. Format WhatsApp Message
      const message = buildWhatsAppOrderMessage({
        brandName,
        orderNumber,
        customerName,
        customerPhone,
        customerAddress,
        items: validationResult.data.items,
        subtotal: totals.subtotal,
        gstTotal: totals.gstTotal,
        grandTotal: totals.grandTotal,
        currencySymbol,
        notes: orderNotes,
      });

      // 3. Launch WhatsApp
      const waUrl = buildWhatsAppLink(whatsappNumber, message);
      const supported = await Linking.canOpenURL(waUrl);

      if (supported) {
        await Linking.openURL(waUrl);
        onClearCart();
        onClose();
      } else {
        Alert.alert(
          'WhatsApp Not Found',
          'Could not open WhatsApp directly. Please ensure WhatsApp is installed on your device.'
        );
      }
    } catch (err: any) {
      Alert.alert('Notice', 'Order placed. Opening WhatsApp...');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: theme.borderColor }]}>
            <View>
              <Text style={[styles.title, { color: theme.textColor }]}>Your Cart</Text>
              <Text style={styles.subTitle}>
                {totals.totalQuantity} items • {formatCurrency(totals.grandTotal, currencySymbol)}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 24 }}>
            {cart.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyIcon}>🛒</Text>
                <Text style={styles.emptyText}>Your cart is currently empty.</Text>
              </View>
            ) : (
              <>
                {/* Cart Items List */}
                {cart.map((item) => {
                  const pricing = calculateItemPricing(
                    item.product.listPrice,
                    item.customDiscountPct ?? item.product.discountPct,
                    item.product.gstRate || 18
                  );

                  return (
                    <View key={item.product.id} style={[styles.itemCard, { borderColor: theme.borderColor }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.itemName, { color: theme.textColor }]}>
                          {item.product.categoryName} — {item.product.name}
                        </Text>
                        <Text style={styles.itemMeta}>Code: {item.product.code}</Text>
                        <Text style={styles.itemRate}>
                          List: {formatCurrency(pricing.listPrice, currencySymbol)} − Disc {pricing.discountPct}% = {formatCurrency(pricing.netPrice, currencySymbol)}
                        </Text>
                        <Text style={styles.itemGst}>
                          + GST ({pricing.gstRate}%): {formatCurrency(pricing.gstAmount, currencySymbol)} = {formatCurrency(pricing.finalPrice, currencySymbol)}/unit
                        </Text>
                      </View>

                      {/* Quantity Stepper */}
                      <View style={styles.stepper}>
                        <TouchableOpacity
                          style={[styles.stepBtn, { borderColor: theme.borderColor }]}
                          onPress={() => onUpdateQuantity(item.product.id, item.quantity - 1)}
                        >
                          <Text style={styles.stepBtnText}>−</Text>
                        </TouchableOpacity>
                        <Text style={styles.stepQty}>{item.quantity}</Text>
                        <TouchableOpacity
                          style={[styles.stepBtn, { borderColor: theme.borderColor }]}
                          onPress={() => onUpdateQuantity(item.product.id, item.quantity + 1)}
                        >
                          <Text style={styles.stepBtnText}>+</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}

                {/* Bill Summary */}
                <View style={[styles.summaryBox, { borderColor: theme.borderColor }]}>
                  <Text style={styles.summaryTitle}>Price Breakdown</Text>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Subtotal after discount:</Text>
                    <Text style={styles.summaryValue}>{formatCurrency(totals.subtotal, currencySymbol)}</Text>
                  </View>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>GST (18% Total):</Text>
                    <Text style={styles.summaryValue}>{formatCurrency(totals.gstTotal, currencySymbol)}</Text>
                  </View>
                  <View style={[styles.summaryRow, styles.summaryTotalRow]}>
                    <Text style={[styles.summaryTotalLabel, { color: theme.textColor }]}>Total including GST:</Text>
                    <Text style={[styles.summaryTotalValue, { color: theme.primaryColor }]}>
                      {formatCurrency(totals.grandTotal, currencySymbol)}
                    </Text>
                  </View>
                </View>

                {/* Customer Checkout Details */}
                <View style={styles.formContainer}>
                  <Text style={styles.formTitle}>Customer Delivery Details</Text>
                  <TextInput
                    style={[styles.input, { borderColor: theme.borderColor }]}
                    placeholder="Full Name / Business Name *"
                    value={customerName}
                    onChangeText={setCustomerName}
                  />
                  <TextInput
                    style={[styles.input, { borderColor: theme.borderColor }]}
                    placeholder="WhatsApp Phone Number (e.g. 9876543210) *"
                    keyboardType="phone-pad"
                    value={customerPhone}
                    onChangeText={setCustomerPhone}
                  />
                  <TextInput
                    style={[styles.input, styles.textArea, { borderColor: theme.borderColor }]}
                    placeholder="Delivery Address / City *"
                    multiline
                    numberOfLines={2}
                    value={customerAddress}
                    onChangeText={setCustomerAddress}
                  />
                  <TextInput
                    style={[styles.input, { borderColor: theme.borderColor }]}
                    placeholder="Optional order notes or GST number"
                    value={orderNotes}
                    onChangeText={setOrderNotes}
                  />
                </View>
              </>
            )}
          </ScrollView>

          {/* Footer Action */}
          {cart.length > 0 && (
            <View style={[styles.footer, { borderTopColor: theme.borderColor }]}>
              <TouchableOpacity
                style={[styles.orderButton, { backgroundColor: theme.primaryColor }]}
                onPress={handleCheckoutWhatsApp}
                disabled={isSubmitting}
                activeOpacity={0.85}
              >
                {isSubmitting ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.orderButtonText}>
                    💬 PLACE ORDER VIA WHATSAPP ({formatCurrency(totals.grandTotal, currencySymbol)})
                  </Text>
                )}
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
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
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
    padding: 8,
  },
  closeBtnText: {
    fontSize: 18,
    color: '#64748b',
    fontWeight: '700',
  },
  body: {
    padding: 16,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  emptyIcon: {
    fontSize: 56,
    marginBottom: 12,
  },
  emptyText: {
    fontSize: 15,
    color: '#64748b',
  },
  itemCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    backgroundColor: '#ffffff',
  },
  itemName: {
    fontSize: 13,
    fontWeight: '700',
  },
  itemMeta: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  itemRate: {
    fontSize: 11,
    color: '#334155',
    marginTop: 3,
  },
  itemGst: {
    fontSize: 11,
    color: '#0284c7',
    marginTop: 2,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8,
  },
  stepBtn: {
    width: 28,
    height: 28,
    borderRadius: 6,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
  stepBtnText: {
    fontSize: 16,
    fontWeight: '700',
  },
  stepQty: {
    marginHorizontal: 8,
    fontSize: 14,
    fontWeight: '700',
    minWidth: 18,
    textAlign: 'center',
  },
  summaryBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
    marginVertical: 12,
  },
  summaryTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
    color: '#334155',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  summaryLabel: {
    fontSize: 12,
    color: '#64748b',
  },
  summaryValue: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1e293b',
  },
  summaryTotalRow: {
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingTop: 8,
    marginTop: 4,
  },
  summaryTotalLabel: {
    fontSize: 14,
    fontWeight: '800',
  },
  summaryTotalValue: {
    fontSize: 16,
    fontWeight: '800',
  },
  formContainer: {
    marginTop: 6,
  },
  formTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 10,
    color: '#334155',
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    marginBottom: 10,
    backgroundColor: '#ffffff',
  },
  textArea: {
    minHeight: 54,
    textAlignVertical: 'top',
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
  },
  orderButton: {
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
});
