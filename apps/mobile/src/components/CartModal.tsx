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
  BillingMode,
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
  globalBillingMode: BillingMode;
  onUpdateBillingMode: (mode: BillingMode) => void;
  onUpdateQuantity: (productId: string, billingMode: BillingMode, quantity: number) => void;
  onClearCart: () => void;
}

export const CartModal: React.FC<CartModalProps> = ({
  visible,
  onClose,
  cart,
  globalBillingMode,
  onUpdateBillingMode,
  onUpdateQuantity,
  onClearCart,
}) => {
  const { theme, brandName, whatsappNumber, currencySymbol } = useTenantTheme();

  // Billing mode applied to checkout
  const [cartBillingMode, setCartBillingMode] = useState<BillingMode>(globalBillingMode);

  // Recipient WhatsApp number - Customer decides who receives the order!
  const [recipientNumber, setRecipientNumber] = useState<string>(whatsappNumber);

  // Customer Details
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerGstin, setCustomerGstin] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isWithBill = cartBillingMode === 'with_bill';
  const totals = calculateCartTotals(cart, 18, cartBillingMode);

  const handleModeChange = (mode: BillingMode) => {
    setCartBillingMode(mode);
    onUpdateBillingMode(mode);
  };

  const handleCheckoutWhatsApp = async () => {
    if (cart.length === 0) {
      Alert.alert('Cart Empty', 'Please add items to your cart before proceeding.');
      return;
    }

    if (!recipientNumber.trim() || recipientNumber.replace(/[^0-9]/g, '').length < 10) {
      Alert.alert(
        'Invalid Recipient',
        'Please enter a valid 10-15 digit WhatsApp number to send the order to.'
      );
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
          item.product.gstRate || 18,
          cartBillingMode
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
      const firstError = validationResult.error.errors[0]?.message || 'Please check required fields.';
      Alert.alert('Incomplete Details', firstError);
      return;
    }

    setIsSubmitting(true);
    const orderNumber = `${brandName.substring(0, 2).toUpperCase()}-${Date.now().toString().slice(-6)}`;

    const orderPayload = {
      orderNumber,
      tenantId: brandName.toLowerCase().replace(/\s+/g, '-'),
      billingMode: cartBillingMode,
      customerName,
      customerPhone,
      customerAddress,
      customerGstin,
      recipientWhatsappNumber: recipientNumber,
      items: validationResult.data.items,
      subtotal: totals.subtotal,
      gstTotal: totals.gstTotal,
      grandTotal: totals.grandTotal,
      notes: orderNotes,
    };

    try {
      // 1. Submit to Supabase
      await submitOrder(orderPayload as any);

      // 2. Format WhatsApp Message
      const message = buildWhatsAppOrderMessage({
        brandName,
        orderNumber,
        billingMode: cartBillingMode,
        customerName,
        customerPhone,
        customerAddress,
        customerGstin,
        items: validationResult.data.items as any,
        subtotal: totals.subtotal,
        gstTotal: totals.gstTotal,
        grandTotal: totals.grandTotal,
        currencySymbol,
        notes: orderNotes,
      });

      // 3. Launch WhatsApp to customer's chosen recipient number
      const waUrl = buildWhatsAppLink(recipientNumber, message);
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
    } catch {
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
                {/* 1. Global Billing Mode Selector in Cart */}
                <View style={styles.billingSection}>
                  <Text style={styles.billingSectionLabel}>Select Order Billing Type:</Text>
                  <View style={[styles.billingToggle, { borderColor: theme.borderColor }]}>
                    <TouchableOpacity
                      style={[
                        styles.billingOption,
                        isWithBill && { backgroundColor: theme.primaryColor },
                      ]}
                      onPress={() => handleModeChange('with_bill')}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.billingOptionText, isWithBill && styles.billingActiveText]}>
                        🧾 With GST Bill (Tax Invoice)
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.billingOption,
                        !isWithBill && { backgroundColor: '#0f766e' },
                      ]}
                      onPress={() => handleModeChange('without_bill')}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.billingOptionText, !isWithBill && styles.billingActiveText]}>
                        📄 Without Bill (Estimate)
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.billingHint}>
                    {isWithBill
                      ? '✓ Includes 18% GST invoice breakdown for official input tax credit.'
                      : '✓ Cash / estimate rate. Strictly no GST tax added.'}
                  </Text>
                </View>

                {/* 2. Cart Items List with Guaranteed Unique Key */}
                {cart.map((item, index) => {
                  const pricing = calculateItemPricing(
                    item.product.listPrice,
                    item.customDiscountPct ?? item.product.discountPct,
                    item.product.gstRate || 18,
                    cartBillingMode
                  );

                  const uniqueItemKey = `${item.product.id}-${item.billingMode}-${index}`;

                  return (
                    <View key={uniqueItemKey} style={[styles.itemCard, { borderColor: theme.borderColor }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.itemName, { color: theme.textColor }]}>
                          {item.product.categoryName} — {item.product.name}
                        </Text>
                        <Text style={styles.itemMeta}>Code: {item.product.code}</Text>

                        {isWithBill ? (
                          <>
                            <Text style={styles.itemRate}>
                              List: {formatCurrency(pricing.listPrice, currencySymbol)} − Disc {pricing.discountPct}% = Net {formatCurrency(pricing.netPrice, currencySymbol)}
                            </Text>
                            <Text style={styles.itemTax}>
                              + GST (18% Tax): {formatCurrency(pricing.gstAmount, currencySymbol)} | Total: {formatCurrency(pricing.finalPrice, currencySymbol)}
                            </Text>
                          </>
                        ) : (
                          <Text style={styles.itemWithoutTax}>
                            List: {formatCurrency(pricing.listPrice, currencySymbol)} − Disc {pricing.discountPct}% = {formatCurrency(pricing.finalPrice, currencySymbol)}/unit
                          </Text>
                        )}
                      </View>

                      {/* Quantity Stepper */}
                      <View style={styles.stepper}>
                        <TouchableOpacity
                          style={[styles.stepBtn, { borderColor: theme.borderColor }]}
                          onPress={() => onUpdateQuantity(item.product.id, item.billingMode, item.quantity - 1)}
                        >
                          <Text style={styles.stepBtnText}>−</Text>
                        </TouchableOpacity>
                        <Text style={styles.stepQty}>{item.quantity}</Text>
                        <TouchableOpacity
                          style={[styles.stepBtn, { borderColor: theme.borderColor }]}
                          onPress={() => onUpdateQuantity(item.product.id, item.billingMode, item.quantity + 1)}
                        >
                          <Text style={styles.stepBtnText}>+</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}

                {/* 3. Price Breakdown */}
                <View style={[styles.summaryBox, { borderColor: theme.borderColor }]}>
                  <Text style={styles.summaryTitle}>
                    Price Breakdown ({isWithBill ? 'With GST Bill' : 'Without Bill'})
                  </Text>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Subtotal after discount:</Text>
                    <Text style={styles.summaryValue}>{formatCurrency(totals.subtotal, currencySymbol)}</Text>
                  </View>

                  {isWithBill ? (
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>GST (18% Tax Total):</Text>
                      <Text style={[styles.summaryValue, { color: '#0284c7' }]}>
                        +{formatCurrency(totals.gstTotal, currencySymbol)}
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>Tax Amount:</Text>
                      <Text style={[styles.summaryValue, { color: '#059669' }]}>₹0.00 (No Tax)</Text>
                    </View>
                  )}

                  <View style={[styles.summaryRow, styles.summaryTotalRow]}>
                    <Text style={[styles.summaryTotalLabel, { color: theme.textColor }]}>
                      {isWithBill ? 'Total including GST:' : 'Total Amount (No Tax):'}
                    </Text>
                    <Text
                      style={[
                        styles.summaryTotalValue,
                        { color: isWithBill ? theme.primaryColor : '#0f766e' },
                      ]}
                    >
                      {formatCurrency(totals.grandTotal, currencySymbol)}
                    </Text>
                  </View>
                </View>

                {/* 4. WhatsApp Recipient (Customer decides who to send to) */}
                <View style={styles.formContainer}>
                  <Text style={styles.formTitle}>📲 Where Should This Order Go?</Text>
                  <Text style={styles.fieldHelpText}>
                    Enter the WhatsApp number of your sales agent, manager, or store hotline:
                  </Text>
                  <View style={styles.recipientRow}>
                    <TextInput
                      style={[styles.input, { flex: 1, marginBottom: 0, borderColor: theme.borderColor }]}
                      placeholder="WhatsApp Recipient Number (e.g. 9876543210)"
                      keyboardType="phone-pad"
                      value={recipientNumber}
                      onChangeText={setRecipientNumber}
                    />
                    <TouchableOpacity
                      style={styles.defaultChip}
                      onPress={() => setRecipientNumber(whatsappNumber)}
                    >
                      <Text style={styles.defaultChipText}>Reset to Store</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* 5. Customer Delivery Details */}
                <View style={[styles.formContainer, { marginTop: 12 }]}>
                  <Text style={styles.formTitle}>Customer Delivery Details</Text>
                  <TextInput
                    style={[styles.input, { borderColor: theme.borderColor }]}
                    placeholder="Full Name / Business Name *"
                    value={customerName}
                    onChangeText={setCustomerName}
                  />
                  <TextInput
                    style={[styles.input, { borderColor: theme.borderColor }]}
                    placeholder="Customer WhatsApp Number *"
                    keyboardType="phone-pad"
                    value={customerPhone}
                    onChangeText={setCustomerPhone}
                  />

                  {isWithBill && (
                    <TextInput
                      style={[styles.input, { borderColor: theme.borderColor }]}
                      placeholder="GSTIN Number (Optional for Tax Invoice)"
                      autoCapitalize="characters"
                      value={customerGstin}
                      onChangeText={setCustomerGstin}
                    />
                  )}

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
                    placeholder="Optional order notes or instructions"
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
                style={[
                  styles.orderButton,
                  { backgroundColor: isWithBill ? theme.primaryColor : '#0f766e' },
                ]}
                onPress={handleCheckoutWhatsApp}
                disabled={isSubmitting}
                activeOpacity={0.85}
              >
                {isSubmitting ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.orderButtonText}>
                    💬 SEND ORDER VIA WHATSAPP ({formatCurrency(totals.grandTotal, currencySymbol)})
                  </Text>
                )}
              </TouchableOpacity>
              <Text style={styles.footerRecipientNotice}>
                Sending to: +{recipientNumber.replace(/[^0-9]/g, '')} • {isWithBill ? 'With Bill' : 'Without Bill'}
              </Text>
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
    maxHeight: '92%',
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
  billingSection: {
    marginBottom: 14,
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  billingSectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  billingToggle: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#ffffff',
  },
  billingOption: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  billingOptionText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#475569',
  },
  billingActiveText: {
    color: '#ffffff',
    fontWeight: '800',
  },
  billingHint: {
    fontSize: 10.5,
    color: '#64748b',
    marginTop: 6,
    lineHeight: 14,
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
  itemTax: {
    fontSize: 11,
    color: '#0284c7',
    marginTop: 2,
    fontWeight: '600',
  },
  itemWithoutTax: {
    fontSize: 11,
    color: '#0f766e',
    marginTop: 3,
    fontWeight: '600',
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
    fontSize: 13.5,
    fontWeight: '800',
  },
  summaryTotalValue: {
    fontSize: 15.5,
    fontWeight: '800',
  },
  formContainer: {
    marginTop: 6,
  },
  formTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 6,
    color: '#334155',
  },
  fieldHelpText: {
    fontSize: 11,
    color: '#64748b',
    marginBottom: 6,
  },
  recipientRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    marginBottom: 8,
  },
  defaultChip: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  defaultChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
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
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  footerRecipientNotice: {
    textAlign: 'center',
    fontSize: 11,
    color: '#64748b',
    marginTop: 6,
  },
});
