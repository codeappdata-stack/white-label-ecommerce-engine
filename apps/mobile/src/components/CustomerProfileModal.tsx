import React, { useState, useEffect, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  Linking,
  RefreshControl,
  Platform,
  StatusBar,
} from 'react-native';
import { CustomerProfile, clearCustomerSession, fetchCustomerOrders } from '../services/customerAuth';
import { generateAndShareOrderPdf } from '../services/pdf';
import { useTenantTheme } from '../theme/TenantThemeProvider';
import { formatCurrency } from '@hg/core';

interface CustomerProfileModalProps {
  visible: boolean;
  onClose: () => void;
  customer: CustomerProfile | null;
  onLogout: () => void;
}

export const CustomerProfileModal: React.FC<CustomerProfileModalProps> = ({
  visible,
  onClose,
  customer,
  onLogout,
}) => {
  const { theme, brandName, currencySymbol, whatsappNumber } = useTenantTheme();
  const [orders, setOrders] = useState<any[]>([]);
  const [loadingOrders, setLoadingOrders] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [generatingPdfId, setGeneratingPdfId] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    if (!customer?.phone) return;
    setLoadingOrders(true);
    try {
      const data = await fetchCustomerOrders(customer.phone);
      setOrders(data);
    } catch {
      // Ignore
    } finally {
      setLoadingOrders(false);
      setRefreshing(false);
    }
  }, [customer?.phone]);

  useEffect(() => {
    if (visible && customer) {
      loadOrders();
    }
  }, [visible, customer, loadOrders]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadOrders();
  };

  const handleLogoutPress = () => {
    Alert.alert(
      'Log Out',
      'Are you sure you want to log out of your wholesale account?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log Out',
          style: 'destructive',
          onPress: async () => {
            await clearCustomerSession();
            onLogout();
            onClose();
          },
        },
      ]
    );
  };

  const handleSharePastOrderPdf = (order: any) => {
    Alert.alert(
      'Print / Share Paper Size',
      'Select paper size for order slip (saves paper):',
      [
        {
          text: '📄 A6 Slip (Saves 75% Paper)',
          onPress: () => doGeneratePastOrderPdf(order, 'A6'),
        },
        {
          text: '📑 A5 Half Sheet (Saves 50% Paper)',
          onPress: () => doGeneratePastOrderPdf(order, 'A5'),
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const doGeneratePastOrderPdf = async (order: any, paperSize: 'A6' | 'A5' = 'A6') => {
    setGeneratingPdfId(order.id || order.orderNumber);
    try {
      await generateAndShareOrderPdf({
        brandName,
        primaryColor: theme.primaryColor,
        orderNumber: order.orderNumber,
        orderDate: order.createdAt,
        billingMode: order.billingMode || (Number(order.gstTotal) > 0 ? 'with_bill' : 'without_bill'),
        customerName: order.customerName,
        customerCode: order.customerCode || customer?.customerCode,
        customerPhone: order.customerPhone,
        customerTtNumber: order.customerTtNumber,
        customerAddress: order.customerAddress,
        customerGstin: order.customerGstin || customer?.gstin,
        items: order.items || [],
        subtotal: order.subtotal || 0,
        gstTotal: order.gstTotal || 0,
        grandTotal: order.grandTotal || 0,
        currencySymbol,
        supportPhone: whatsappNumber,
        paperSize,
      });
    } catch (err: any) {
      Alert.alert('PDF Notice', err.message || 'Could not generate PDF bill.');
    } finally {
      setGeneratingPdfId(null);
    }
  };

  const handleWhatsAppOrder = (order: any) => {
    Alert.alert(
      'Track Order on WhatsApp',
      `Message ${brandName} support (+${whatsappNumber}) to check dispatch and delivery status for Order #${order.orderNumber}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Open WhatsApp',
          onPress: () => {
            const text = encodeURIComponent(
              `Hello ${brandName}, regarding my Order #${order.orderNumber} (TT: ${order.customerTtNumber || 'N/A'}, Total: ₹${order.grandTotal}): Can you please provide an update on dispatch and shipping status?`
            );
            Linking.openURL(`https://wa.me/${whatsappNumber}?text=${text}`);
          },
        },
      ]
    );
  };

  if (!customer) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      <View style={[styles.container, { backgroundColor: '#f8fafc' }]}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: theme.borderColor }]}>
          <View>
            <Text style={[styles.headerTitle, { color: theme.textColor }]}>Customer Account</Text>
            <Text style={styles.headerSub}>Wholesale Portal & Order History</Text>
          </View>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.7}>
            <Text style={styles.closeBtnText}>✕</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[theme.primaryColor]} />
          }
        >
          {/* Customer Profile Card */}
          <View style={styles.profileCard}>
            <View style={styles.profileTopRow}>
              <View style={[styles.avatarBox, { backgroundColor: '#fee2e2' }]}>
                <Text style={[styles.avatarText, { color: theme.primaryColor }]}>
                  {customer.name.substring(0, 2).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.customerName}>{customer.name}</Text>
                {customer.customerCode ? (
                  <View style={{ alignSelf: 'flex-start', backgroundColor: '#f3e8ff', borderWidth: 1, borderColor: '#d8b4fe', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2, marginVertical: 3 }}>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: '#6b21a8', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' }}>
                      CODE: {customer.customerCode}
                    </Text>
                  </View>
                ) : null}
                <Text style={styles.customerPhone}>📞 +{customer.phone}</Text>
                {customer.gstin ? (
                  <View style={styles.gstBadge}>
                    <Text style={styles.gstBadgeText}>GSTIN: {customer.gstin}</Text>
                  </View>
                ) : null}
              </View>
              <View style={styles.approvedBadge}>
                <Text style={styles.approvedBadgeText}>✓ Approved</Text>
              </View>
            </View>

            <View style={styles.passwordHintBox}>
              <Text style={styles.passwordHintTitle}>🔑 Default Password Hint:</Text>
              <Text style={styles.passwordHintText}>
                First 4 letters of your Name + First 4 digits of your Phone
                {customer.password ? ` (Current: ${customer.password})` : ''}
              </Text>
            </View>

            <TouchableOpacity style={styles.logoutBtn} onPress={handleLogoutPress} activeOpacity={0.8}>
              <Text style={styles.logoutBtnText}>🚪 Log Out of Account</Text>
            </TouchableOpacity>
          </View>

          {/* Order History Section */}
          <View style={styles.sectionHeaderRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={styles.sectionTitle}>📦 My Order History</Text>
              <View style={styles.orderCountPill}>
                <Text style={styles.orderCountPillText}>{orders.length}</Text>
              </View>
            </View>
            <TouchableOpacity onPress={loadOrders} style={styles.refreshPill}>
              <Text style={styles.refreshPillText}>🔄 Refresh</Text>
            </TouchableOpacity>
          </View>

          {loadingOrders && !refreshing ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="small" color={theme.primaryColor} />
              <Text style={styles.loadingText}>Loading your past orders...</Text>
            </View>
          ) : orders.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyIcon}>📋</Text>
              <Text style={styles.emptyTitle}>No Orders Placed Yet</Text>
              <Text style={styles.emptySub}>
                Orders you place via WhatsApp or PDF will automatically appear here with their live dispatch status.
              </Text>
              <TouchableOpacity
                style={[styles.startShoppingBtn, { backgroundColor: theme.primaryColor }]}
                onPress={onClose}
              >
                <Text style={styles.startShoppingBtnText}>Browse Catalog & Order</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.ordersList}>
              {orders.map((order, idx) => {
                const isWithBill = order.billingMode === 'with_bill' || Number(order.gstTotal) > 0;
                const isGenerating = generatingPdfId === (order.id || order.orderNumber);

                return (
                  <View key={order.id || `ord-${idx}`} style={styles.orderCard}>
                    {/* Top Row: Order # & Status */}
                    <View style={styles.orderCardHeader}>
                      <View>
                        <Text style={styles.orderNumber}>#{order.orderNumber}</Text>
                        <Text style={styles.orderDate}>
                          {order.createdAt ? new Date(order.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          }) : 'Recent Order'}
                        </Text>
                      </View>
                      <View style={styles.statusRow}>
                        <View
                          style={[
                            styles.statusBadge,
                            order.status === 'confirmed'
                              ? styles.statusConfirmed
                              : order.status === 'shipped'
                              ? styles.statusShipped
                              : order.status === 'delivered'
                              ? styles.statusDelivered
                              : styles.statusPending,
                          ]}
                        >
                          <Text style={styles.statusBadgeText}>
                            {order.status ? order.status.toUpperCase() : 'PENDING'}
                          </Text>
                        </View>
                      </View>
                    </View>

                    {/* Billing & TT Number Row */}
                    <View style={styles.metaRow}>
                      <View
                        style={[
                          styles.billingTypeBadge,
                          isWithBill ? styles.badgeWithBill : styles.badgeWithoutBill,
                        ]}
                      >
                        <Text
                          style={[
                            styles.billingTypeBadgeText,
                            isWithBill ? { color: '#b91c1c' } : { color: '#0f766e' },
                          ]}
                        >
                          {isWithBill ? '🧾 With GST Bill (18%)' : '📄 Without Bill (Estimate)'}
                        </Text>
                      </View>
                      {order.customerTtNumber ? (
                        <View style={styles.ttBadge}>
                          <Text style={styles.ttBadgeText}>TT: {order.customerTtNumber}</Text>
                        </View>
                      ) : null}
                    </View>

                    {/* Summary of Items */}
                    <View style={styles.itemsSummaryBox}>
                      <Text style={styles.itemsSummaryText} numberOfLines={2}>
                        {order.itemsSummary || (order.items && order.items.map((i: any) => `${i.productName} (x${i.quantity})`).join(', ')) || 'Items list recorded'}
                      </Text>
                    </View>

                    {/* Total Amount & Actions */}
                    <View style={styles.orderFooter}>
                      <View>
                        <Text style={styles.totalLabel}>Total Order Value:</Text>
                        <Text style={[styles.totalAmount, { color: theme.primaryColor }]}>
                          {formatCurrency(order.grandTotal, currencySymbol)}
                        </Text>
                      </View>

                      <View style={styles.actionButtonsRow}>
                        <TouchableOpacity
                          style={[styles.pdfBtn, isGenerating && { opacity: 0.6 }]}
                          onPress={() => handleSharePastOrderPdf(order)}
                          disabled={isGenerating}
                        >
                          {isGenerating ? (
                            <ActivityIndicator size="small" color="#ffffff" />
                          ) : (
                            <Text style={styles.pdfBtnText}>📄 PDF Bill</Text>
                          )}
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.chatBtn}
                          onPress={() => handleWhatsAppOrder(order)}
                          activeOpacity={0.8}
                        >
                          <Text style={styles.chatBtnText}>💬 WhatsApp Support</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ? StatusBar.currentHeight + 12 : 28) : 50,
    paddingBottom: 14,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  headerSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtnText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#475569',
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: Platform.OS === 'android' ? 50 : 40,
  },
  profileCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 20,
  },
  profileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarBox: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  customerName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  customerPhone: {
    fontSize: 13,
    color: '#475569',
    marginTop: 2,
  },
  gstBadge: {
    backgroundColor: '#f1f5f9',
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 4,
  },
  gstBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#334155',
  },
  approvedBadge: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  approvedBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#15803d',
  },
  passwordHintBox: {
    backgroundColor: '#fffbeb',
    borderColor: '#fef3c7',
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginTop: 12,
  },
  passwordHintTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#b45309',
  },
  passwordHintText: {
    fontSize: 11,
    color: '#92400e',
    marginTop: 2,
  },
  logoutBtn: {
    backgroundColor: '#fee2e2',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 12,
  },
  logoutBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#b91c1c',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  orderCountPill: {
    backgroundColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 1,
    marginLeft: 6,
  },
  orderCountPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  refreshPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#f1f5f9',
  },
  refreshPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  loadingBox: {
    padding: 30,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 8,
  },
  emptyBox: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  emptyIcon: {
    fontSize: 40,
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  emptySub: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
  startShoppingBtn: {
    marginTop: 16,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 8,
  },
  startShoppingBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 13,
  },
  ordersList: {
    gap: 12,
  },
  orderCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
    marginBottom: 10,
  },
  orderCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  orderNumber: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  orderDate: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  statusRow: {
    alignItems: 'flex-end',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  statusPending: {
    backgroundColor: '#fef3c7',
  },
  statusConfirmed: {
    backgroundColor: '#dbeafe',
  },
  statusShipped: {
    backgroundColor: '#e0e7ff',
  },
  statusDelivered: {
    backgroundColor: '#dcfce7',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  billingTypeBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeWithBill: {
    backgroundColor: '#fee2e2',
  },
  badgeWithoutBill: {
    backgroundColor: '#ccfbf1',
  },
  billingTypeBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  ttBadge: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  ttBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
  },
  itemsSummaryBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 6,
    padding: 8,
    marginTop: 8,
  },
  itemsSummaryText: {
    fontSize: 12,
    color: '#334155',
    lineHeight: 16,
  },
  orderFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  totalLabel: {
    fontSize: 10,
    color: '#64748b',
    textTransform: 'uppercase',
    fontWeight: '600',
  },
  totalAmount: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 1,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  pdfBtn: {
    backgroundColor: '#c91f31',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 6,
    minWidth: 78,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pdfBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  chatBtn: {
    backgroundColor: '#25D366',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
});
