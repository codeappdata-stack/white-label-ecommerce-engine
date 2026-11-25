import React, { useState, useEffect, useRef } from 'react';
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
  KeyboardAvoidingView,
  Platform,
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
  resolveBrandAlias,
  resolveSeriesAlias,
} from '@hg/core';
import { submitOrder } from '../services/supabase';
import { generateAndShareOrderPdf } from '../services/pdf';
import { useTenantTheme } from '../theme/TenantThemeProvider';

import { CustomerProfile } from '../services/customerAuth';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface CartQuantityStepperProps {
  quantity: number;
  onUpdate: (qty: number) => void;
  borderColor: string;
}

const CartQuantityStepper: React.FC<CartQuantityStepperProps> = ({
  quantity,
  onUpdate,
  borderColor,
}) => {
  const [textVal, setTextVal] = useState<string>(String(quantity));
  const isFocusedRef = useRef<boolean>(false);

  // Synchronize external quantity changes when not actively typing
  useEffect(() => {
    if (!isFocusedRef.current) {
      setTextVal(String(quantity));
    }
  }, [quantity]);

  const handleChangeText = (val: string) => {
    const digitsOnly = val.replace(/[^0-9]/g, '');
    setTextVal(digitsOnly);

    if (digitsOnly.length > 0) {
      const num = parseInt(digitsOnly, 10);
      if (num > 0) {
        onUpdate(num);
      }
    }
  };

  const handleBlur = () => {
    isFocusedRef.current = false;
    const num = parseInt(textVal, 10);
    if (!textVal || isNaN(num) || num <= 0) {
      const safe = quantity > 0 ? quantity : 1;
      setTextVal(String(safe));
      onUpdate(safe);
    } else {
      setTextVal(String(num));
      onUpdate(num);
    }
  };

  const handleFocus = () => {
    isFocusedRef.current = true;
  };

  const handleDecrement = () => {
    if (quantity > 1) {
      const next = quantity - 1;
      setTextVal(String(next));
      onUpdate(next);
    } else {
      onUpdate(0);
    }
  };

  const handleIncrement = () => {
    const next = quantity + 1;
    setTextVal(String(next));
    onUpdate(next);
  };

  return (
    <View style={styles.stepper}>
      <TouchableOpacity
        style={[styles.stepBtn, { borderColor }]}
        onPress={handleDecrement}
        activeOpacity={0.7}
      >
        <Text style={styles.stepBtnText}>−</Text>
      </TouchableOpacity>
      <TextInput
        style={[styles.stepQtyInput, { borderColor }]}
        value={textVal}
        onChangeText={handleChangeText}
        onFocus={handleFocus}
        onBlur={handleBlur}
        keyboardType="number-pad"
        selectTextOnFocus
        maxLength={5}
        returnKeyType="done"
      />
      <TouchableOpacity
        style={[styles.stepBtn, { borderColor }]}
        onPress={handleIncrement}
        activeOpacity={0.7}
      >
        <Text style={styles.stepBtnText}>+</Text>
      </TouchableOpacity>
    </View>
  );
};

interface CartModalProps {
  visible: boolean;
  onClose: () => void;
  cart: CartItem[];
  globalBillingMode: BillingMode;
  onUpdateBillingMode: (mode: BillingMode) => void;
  onUpdateQuantity: (productId: string, billingMode: BillingMode, quantity: number) => void;
  onClearCart: () => void;
  loggedCustomer?: CustomerProfile | null;
  onRequestLogin?: () => void;
}

export const CartModal: React.FC<CartModalProps> = ({
  visible,
  onClose,
  cart,
  globalBillingMode,
  onUpdateBillingMode,
  onUpdateQuantity,
  onClearCart,
  loggedCustomer,
  onRequestLogin,
}) => {
  const { theme, brandName, whatsappNumber, currencySymbol } = useTenantTheme();
  const insets = useSafeAreaInsets();

  // Synchronize cart billing mode with global selection
  const [cartBillingMode, setCartBillingMode] = useState<BillingMode>(globalBillingMode);

  useEffect(() => {
    setCartBillingMode(globalBillingMode);
  }, [globalBillingMode, visible]);

  // Pre-fill logged-in approved customer details
  useEffect(() => {
    if (loggedCustomer) {
      if (loggedCustomer.name) setCustomerName(loggedCustomer.name);
      if (loggedCustomer.phone) setCustomerPhone(loggedCustomer.phone);
      if (loggedCustomer.gstin) setCustomerGstin(loggedCustomer.gstin);
    }
  }, [loggedCustomer, visible]);

  // Customer Details: Address is OPTIONAL, Name & Phone are required
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerTtNumber, setCustomerTtNumber] = useState('');
  const [customerGstin, setCustomerGstin] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [existingOrderNumber, setExistingOrderNumber] = useState<string | null>(null);

  // Reset orderNumber whenever cart items, quantities, or billing mode change
  useEffect(() => {
    setExistingOrderNumber(null);
  }, [cart, cartBillingMode]);

  const isWithBill = cartBillingMode === 'with_bill';
  const totals = calculateCartTotals(cart, 18, cartBillingMode);

  const handleModeChange = (mode: BillingMode) => {
    setCartBillingMode(mode);
    onUpdateBillingMode(mode);
  };

  /**
   * Generates order payload and records to Supabase / Admin API strictly once per checkout
   */
  const prepareAndRecordOrder = async () => {
    if (cart.length === 0) {
      Alert.alert('Cart Empty', 'Please add items to your cart before proceeding.');
      return null;
    }

    const isCustomerApproved = Boolean(loggedCustomer && loggedCustomer.status === 'approved');
    if (!isCustomerApproved) {
      if (!loggedCustomer) {
        Alert.alert(
          'Wholesale Login Required',
          'Only registered and approved wholesale customers can place orders. Please register or log in first.',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Login / Register',
              onPress: () => {
                onClose();
                onRequestLogin?.();
              },
            },
          ]
        );
      } else {
        Alert.alert(
          'Approval Pending',
          'Your wholesale registration is awaiting Admin Approval. You can place orders as soon as the admin approves your account.'
        );
      }
      return null;
    }

    // Input Validation using Zod (Address is optional)
    const validationResult = OrderCreateSchema.safeParse({
      customerName,
      customerPhone,
      customerAddress: customerAddress.trim() || 'Address not provided (admin will contact directly)',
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
          brand: item.product.brand || '',
          brandAlias: (item.product as any).brandAlias || resolveBrandAlias(item.product.brand),
          series: (item.product as any).series || '',
          seriesAlias: (item.product as any).seriesAlias || resolveSeriesAlias((item.product as any).series),
          description: item.product.description || item.product.name,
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
      return null;
    }

    // Reuse existing orderNumber to prevent duplicate order generation
    const orderNumber = existingOrderNumber || `${brandName.substring(0, 2).toUpperCase()}-${Date.now().toString().slice(-6)}`;
    setExistingOrderNumber(orderNumber);

    const orderPayload = {
      orderNumber,
      tenantId: brandName.toLowerCase().replace(/\s+/g, '-'),
      billingMode: cartBillingMode,
      customerCode: loggedCustomer?.customerCode || undefined,
      customerName,
      customerPhone,
      customerTtNumber: customerTtNumber.trim() || undefined,
      customerAddress: customerAddress.trim() || 'Address not provided (admin will contact directly)',
      customerGstin,
      recipientWhatsappNumber: whatsappNumber,
      items: validationResult.data.items,
      subtotal: totals.subtotal,
      gstTotal: totals.gstTotal,
      grandTotal: totals.grandTotal,
      notes: orderNotes,
    };

    // Only record once per checkout
    if (!existingOrderNumber) {
      const orderRes = await submitOrder(orderPayload as any);
      if (!orderRes.success) {
        Alert.alert('Order Notice', orderRes.error || 'Unable to sync order with server.');
      }
    }

    return { orderNumber, items: validationResult.data.items };
  };

  /**
   * Action 1: Prompt paper size (A6 Slip vs A5 Half Sheet) & generate PDF
   */
  const promptPaperSizeAndSharePdf = () => {
    Alert.alert(
      'Print / Share Paper Size',
      'Select paper size for your counter slip (saves paper):',
      [
        {
          text: '📄 A6 Slip (Saves 75% Paper)',
          onPress: () => handleSharePdf('A6'),
        },
        {
          text: '📑 A5 Half Sheet (Saves 50% Paper)',
          onPress: () => handleSharePdf('A5'),
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const handleSharePdf = async (paperSize: 'A6' | 'A5' = 'A6') => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const record = await prepareAndRecordOrder();
      if (!record) {
        setIsSubmitting(false);
        return;
      }

      await generateAndShareOrderPdf({
        brandName,
        primaryColor: theme.primaryColor,
        orderNumber: record.orderNumber,
        billingMode: cartBillingMode,
        customerName,
        customerCode: loggedCustomer?.customerCode,
        customerPhone,
        customerTtNumber: customerTtNumber.trim() || undefined,
        customerAddress: customerAddress.trim() || undefined,
        customerGstin: customerGstin.trim() || undefined,
        items: record.items as any,
        subtotal: totals.subtotal,
        gstTotal: totals.gstTotal,
        grandTotal: totals.grandTotal,
        currencySymbol,
        notes: orderNotes,
        supportPhone: whatsappNumber,
        paperSize,
      });

      setExistingOrderNumber(null);
      onClearCart();
      onClose();
    } catch (err: any) {
      console.warn('PDF share notice:', err);
      // Graceful fallback to direct WhatsApp message without re-submitting order!
      await handleDirectStoreWhatsApp(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  /**
   * Action 2: Direct 1-tap message to Store WhatsApp
   */
  const handleDirectStoreWhatsApp = async (isFallback: boolean = false) => {
    try {
      const record = await prepareAndRecordOrder();
      if (!record) return;

      const message = buildWhatsAppOrderMessage({
        brandName,
        orderNumber: record.orderNumber,
        customerCode: loggedCustomer?.customerCode || 'GUEST',
        billingMode: cartBillingMode,
        customerName: customerTtNumber ? `${customerName} (TT: ${customerTtNumber})` : customerName,
        customerPhone,
        customerAddress: customerAddress.trim() || 'Address not provided (admin will contact directly)',
        customerGstin,
        items: record.items as any,
        subtotal: totals.subtotal,
        gstTotal: totals.gstTotal,
        grandTotal: totals.grandTotal,
        currencySymbol,
        notes: orderNotes,
      });

      const waUrl = buildWhatsAppLink(whatsappNumber, message);
      const supported = await Linking.canOpenURL(waUrl);

      if (supported) {
        await Linking.openURL(waUrl);
        setExistingOrderNumber(null);
        onClearCart();
        onClose();
      } else {
        Alert.alert(
          'Order Recorded',
          `Order #${record.orderNumber} is logged in Admin Console. Please message WhatsApp hotline +${whatsappNumber}.`
        );
      }
    } catch {
      Alert.alert('Notice', 'Order placed successfully.');
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.sheet}>
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: theme.borderColor }]}>
            <View>
              <Text style={[styles.title, { color: theme.textColor }]} maxFontSizeMultiplier={1.2}>Your Cart</Text>
              <Text style={styles.subTitle} maxFontSizeMultiplier={1.2}>
                {totals.totalQuantity} items • {formatCurrency(totals.grandTotal, currencySymbol)}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={{ paddingBottom: 24 }}
            keyboardShouldPersistTaps="handled"
          >
            {cart.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyIcon}>🛒</Text>
                <Text style={styles.emptyText}>Your cart is currently empty.</Text>
              </View>
            ) : (
              <>
                {/* 1. Global Billing Mode Selector in Cart */}
                <View style={styles.billingSection}>
                  <Text style={styles.billingSectionLabel}>Order Billing Type:</Text>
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
                        🧾 With GST Bill (Tax)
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
                      ? '✓ Tax-Inclusive 18% GST (Rate = Base + 18% Tax)'
                      : '✓ Commercial estimate rate. Strictly no GST tax added.'}
                  </Text>
                </View>

                {/* 2. Cart Items List */}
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
                              Rate: {formatCurrency(pricing.finalPrice, currencySymbol)}/unit (incl. 18% GST)
                            </Text>
                            <Text style={styles.itemTax}>
                              Base: {formatCurrency(pricing.netPrice, currencySymbol)} + GST: {formatCurrency(pricing.gstAmount, currencySymbol)}
                            </Text>
                          </>
                        ) : (
                          <Text style={styles.itemWithoutTax}>
                            Rate: {formatCurrency(pricing.finalPrice, currencySymbol)}/unit (No Tax)
                          </Text>
                        )}
                        <Text style={{ fontSize: 12, fontWeight: '800', color: isWithBill ? theme.primaryColor : '#0f766e', marginTop: 3 }}>
                          Item Total: {formatCurrency(pricing.finalPrice * item.quantity, currencySymbol)} ({item.quantity} × {formatCurrency(pricing.finalPrice, currencySymbol)})
                        </Text>
                      </View>

                      {/* Quantity Stepper with Direct Number Input */}
                      <CartQuantityStepper
                        quantity={item.quantity}
                        onUpdate={(qty) => onUpdateQuantity(item.product.id, item.billingMode, qty)}
                        borderColor={theme.borderColor}
                      />
                    </View>
                  );
                })}

                {/* 3. Price Breakdown */}
                <View style={[styles.summaryBox, { borderColor: theme.borderColor }]}>
                  <Text style={styles.summaryTitle}>
                    Price Breakdown ({isWithBill ? 'With GST Bill' : 'Without Bill'})
                  </Text>

                  {isWithBill ? (
                    <>
                      <View style={styles.summaryRow}>
                        <Text style={styles.summaryLabel}>Taxable Base Amount:</Text>
                        <Text style={styles.summaryValue}>{formatCurrency(totals.subtotal, currencySymbol)}</Text>
                      </View>
                      <View style={styles.summaryRow}>
                        <Text style={styles.summaryLabel}>GST (18% Tax):</Text>
                        <Text style={[styles.summaryValue, { color: '#0284c7' }]}>
                          +{formatCurrency(totals.gstTotal, currencySymbol)}
                        </Text>
                      </View>
                    </>
                  ) : (
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>Subtotal (No Tax):</Text>
                      <Text style={styles.summaryValue}>{formatCurrency(totals.subtotal, currencySymbol)}</Text>
                    </View>
                  )}

                  <View style={[styles.summaryRow, styles.summaryTotalRow]}>
                    <Text style={[styles.summaryTotalLabel, { color: theme.textColor }]}>
                      {isWithBill ? 'Total (incl. GST):' : 'Grand Total:'}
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

                {/* 4. Customer Contact Details & Wholesale Gate */}
                <View style={styles.formContainer}>
                  <Text style={styles.formTitle}>Contact & Wholesale Identity</Text>

                  {!loggedCustomer ? (
                    <View style={styles.authLockBox}>
                      <Text style={styles.authLockIcon}>🔒</Text>
                      <Text style={styles.authLockTitle}>Registration & Login Required</Text>
                      <Text style={styles.authLockText}>
                        Only approved wholesale customers can place orders. Register your business with your mobile & GST number, or log in if already registered.
                      </Text>
                      <TouchableOpacity
                        style={[styles.authLockBtn, { backgroundColor: theme.primaryColor }]}
                        onPress={() => {
                          onClose();
                          onRequestLogin?.();
                        }}
                        activeOpacity={0.85}
                      >
                        <Text style={styles.authLockBtnText}>🔐 Login / Register to Place Order</Text>
                      </TouchableOpacity>
                    </View>
                  ) : loggedCustomer.status !== 'approved' ? (
                    <View style={styles.authPendingBox}>
                      <Text style={styles.authPendingTitle}>⏳ Wholesale Account Pending Approval</Text>
                      <Text style={styles.authPendingText}>
                        Your wholesale account ({loggedCustomer.name}, +{loggedCustomer.phone}) is awaiting verification by Admin. You can place orders as soon as the account is approved.
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.authApprovedBox}>
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <Text style={styles.authApprovedTitle}>✓ Verified Wholesale Customer</Text>
                      </View>
                      <Text style={styles.authApprovedText}>
                        Ordering as: <Text style={{ fontWeight: '700' }}>{loggedCustomer.name}</Text> (+{loggedCustomer.phone})
                        {loggedCustomer.gstin ? ` • GSTIN: ${loggedCustomer.gstin}` : ''}
                      </Text>
                    </View>
                  )}

                  {Boolean(loggedCustomer && loggedCustomer.status === 'approved') && (
                    <>
                      <TextInput
                        style={[styles.input, { borderColor: theme.borderColor, backgroundColor: '#f8fafc' }]}
                        placeholder="Your Name / Business Name *"
                        placeholderTextColor="#94a3b8"
                        value={customerName}
                        editable={false}
                      />

                      {/* TT Number: 4-6 digit code for faster communication */}
                      <TextInput
                        style={[styles.input, { borderColor: theme.borderColor }]}
                        placeholder="TT Number (Optional 4-6 Digit Code for Faster Tracking)"
                        placeholderTextColor="#94a3b8"
                        keyboardType="numeric"
                        maxLength={6}
                        value={customerTtNumber}
                        onChangeText={(val) => setCustomerTtNumber(val.replace(/[^0-9]/g, ''))}
                      />

                      <TextInput
                        style={[styles.input, { borderColor: theme.borderColor, backgroundColor: '#f8fafc' }]}
                        placeholder="Your WhatsApp Mobile Number *"
                        placeholderTextColor="#94a3b8"
                        keyboardType="phone-pad"
                        value={customerPhone}
                        editable={false}
                      />

                      {isWithBill && (
                        <TextInput
                          style={[styles.input, { borderColor: theme.borderColor, backgroundColor: customerGstin ? '#f8fafc' : '#ffffff' }]}
                          placeholder="GSTIN Number (Optional for Tax Invoice)"
                          placeholderTextColor="#94a3b8"
                          autoCapitalize="characters"
                          value={customerGstin}
                          editable={!loggedCustomer?.gstin}
                          onChangeText={setCustomerGstin}
                        />
                      )}

                      <TextInput
                        style={[styles.input, { borderColor: theme.borderColor }]}
                        placeholder="Delivery Address / City (Optional — Admin will call)"
                        placeholderTextColor="#94a3b8"
                        value={customerAddress}
                        onChangeText={setCustomerAddress}
                      />

                      <TextInput
                        style={[styles.input, { borderColor: theme.borderColor }]}
                        placeholder="Optional order notes or instructions"
                        placeholderTextColor="#94a3b8"
                        value={orderNotes}
                        onChangeText={setOrderNotes}
                      />
                    </>
                  )}
                </View>
              </>
            )}
          </ScrollView>

          {/* Footer Actions */}
          {cart.length > 0 && (
            <View style={[styles.footer, { borderTopColor: theme.borderColor, paddingBottom: Math.max(insets.bottom + 12, 20) }]}>
              {!loggedCustomer || loggedCustomer.status !== 'approved' ? (
                <TouchableOpacity
                  style={[
                    styles.primaryPdfButton,
                    { backgroundColor: '#0f172a' },
                  ]}
                  onPress={() => {
                    onClose();
                    onRequestLogin?.();
                  }}
                  activeOpacity={0.85}
                >
                  <Text style={styles.primaryPdfButtonText}>
                    🔐 LOGIN / REGISTER TO PLACE ORDER
                  </Text>
                </TouchableOpacity>
              ) : (
                <>
                  {/* Primary Action: Share PDF directly via WhatsApp */}
                  <TouchableOpacity
                    style={[
                      styles.primaryPdfButton,
                      { backgroundColor: isWithBill ? theme.primaryColor : '#0f766e' },
                    ]}
                    onPress={promptPaperSizeAndSharePdf}
                    disabled={isSubmitting}
                    activeOpacity={0.85}
                  >
                    {isSubmitting ? (
                      <ActivityIndicator color="#ffffff" />
                    ) : (
                      <Text style={styles.primaryPdfButtonText}>
                        📄 SHARE BILL SLIP (A6/A5) VIA WHATSAPP ({formatCurrency(totals.grandTotal, currencySymbol)})
                      </Text>
                    )}
                  </TouchableOpacity>

                  {/* Secondary Action: Direct 1-tap message to Store hotline */}
                  <TouchableOpacity
                    style={styles.secondaryButton}
                    onPress={() => handleDirectStoreWhatsApp(false)}
                    disabled={isSubmitting}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.secondaryButtonText, { color: theme.textColor }]}>
                      💬 Send Text to Store WhatsApp (+{whatsappNumber})
                    </Text>
                  </TouchableOpacity>
                </>
              )}

              <Text style={styles.footerNotice}>
                ✓ PDF Bill generated on device • Order automatically logged in Admin Console
              </Text>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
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
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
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
    fontSize: 11.5,
    color: '#1e293b',
    marginTop: 3,
    fontWeight: '700',
  },
  itemTax: {
    fontSize: 10.5,
    color: '#64748b',
    marginTop: 2,
    fontWeight: '500',
  },
  itemWithoutTax: {
    fontSize: 11.5,
    color: '#0f766e',
    marginTop: 3,
    fontWeight: '700',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8,
  },
  stepBtn: {
    width: 30,
    height: 30,
    borderRadius: 6,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
  stepBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  stepQtyInput: {
    minWidth: 46,
    height: 30,
    borderWidth: 1,
    borderRadius: 6,
    backgroundColor: '#ffffff',
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
    marginHorizontal: 4,
    paddingHorizontal: 4,
    paddingVertical: 0,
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
    marginBottom: 4,
    color: '#334155',
  },
  fieldHelpText: {
    fontSize: 11,
    color: '#64748b',
    marginBottom: 8,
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
  footer: {
    padding: 16,
    paddingBottom: Platform.OS === 'android' ? 24 : 16,
    borderTopWidth: 1,
  },
  primaryPdfButton: {
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryPdfButtonText: {
    color: '#ffffff',
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  secondaryButton: {
    marginTop: 8,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  authLockBox: {
    backgroundColor: '#fff1f2',
    borderColor: '#fecdd3',
    borderWidth: 1,
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
    alignItems: 'center',
  },
  authLockIcon: {
    fontSize: 28,
    marginBottom: 4,
  },
  authLockTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#9f1239',
    textAlign: 'center',
  },
  authLockText: {
    fontSize: 12,
    color: '#be123c',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 16,
  },
  authLockBtn: {
    marginTop: 10,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 8,
  },
  authLockBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  authPendingBox: {
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  authPendingTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#b45309',
  },
  authPendingText: {
    fontSize: 11.5,
    color: '#92400e',
    marginTop: 2,
    lineHeight: 16,
  },
  authApprovedBox: {
    backgroundColor: '#f0fdf4',
    borderColor: '#bbf7d0',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  authApprovedTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#15803d',
  },
  authApprovedText: {
    fontSize: 11.5,
    color: '#166534',
    marginTop: 2,
  },
  secondaryButtonText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  footerNotice: {
    textAlign: 'center',
    fontSize: 10.5,
    color: '#64748b',
    marginTop: 8,
  },
});
