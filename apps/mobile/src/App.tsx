import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  StatusBar,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Product, Category, CartItem, BillingMode } from '@hg/core';
import { TenantThemeProvider, useTenantTheme } from './theme/TenantThemeProvider';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProductCard } from './components/ProductCard';
import { CategoryFilters } from './components/CategoryFilters';
import { CartModal } from './components/CartModal';
import {
  fetchProducts,
  fetchCategories,
  fallbackProducts,
  fallbackCategories,
} from './services/supabase';

const MainScreen: React.FC = () => {
  const { theme, brandName, tagline } = useTenantTheme();

  // Instant catalog loading: initialized directly with 38 catalog products (0ms wait)
  const [products, setProducts] = useState<Product[]>(fallbackProducts);
  const [categories, setCategories] = useState<Category[]>(fallbackCategories);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Global Billing Mode: With Bill (Tax-inclusive) vs Without Bill (Estimate / No Tax)
  const [globalBillingMode, setGlobalBillingMode] = useState<BillingMode>('with_bill');

  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Background sync from Supabase if connected
  const syncData = useCallback(async () => {
    try {
      const [cats, prods] = await Promise.all([fetchCategories(), fetchProducts()]);
      if (cats && cats.length > 0) setCategories(cats);
      if (prods && prods.length > 0) setProducts(prods);
    } catch {
      // Keep fallbacks on network error
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    syncData();
  }, [syncData]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    syncData();
  };

  // Filter products by category and search term
  const filteredProducts = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return products.filter((p) => {
      const matchesCategory = selectedCategory === 'All' || p.categoryName === selectedCategory;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        (p.categoryName && p.categoryName.toLowerCase().includes(q));
      return matchesCategory && matchesQuery;
    });
  }, [products, selectedCategory, searchQuery]);

  // Cart operations
  const handleAddToCart = useCallback(
    (product: Product, customDiscountPct: number, billingMode: BillingMode) => {
      setCart((prev) => {
        const existing = prev.find(
          (item) => item.product.id === product.id && item.billingMode === billingMode
        );
        if (existing) {
          return prev.map((item) =>
            item.product.id === product.id && item.billingMode === billingMode
              ? { ...item, quantity: item.quantity + 1, customDiscountPct }
              : item
          );
        }
        return [...prev, { product, quantity: 1, customDiscountPct, billingMode }];
      });
    },
    []
  );

  const handleUpdateQuantity = useCallback(
    (productId: string, billingMode: BillingMode, quantity: number) => {
      if (quantity <= 0) {
        setCart((prev) =>
          prev.filter((item) => !(item.product.id === productId && item.billingMode === billingMode))
        );
      } else {
        setCart((prev) =>
          prev.map((item) =>
            item.product.id === productId && item.billingMode === billingMode
              ? { ...item, quantity }
              : item
          )
        );
      }
    },
    []
  );

  const totalCartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.surfaceColor }]}>
      <StatusBar barStyle="dark-content" />

      {/* App Header */}
      <View style={[styles.header, { borderBottomColor: theme.borderColor }]}>
        <View style={styles.brandRow}>
          <View style={[styles.brandLogoBox, { backgroundColor: '#fff0f1', borderColor: '#f0c3c8' }]}>
            <Text style={[styles.brandLogoText, { color: theme.primaryColor }]}>
              {brandName.substring(0, 6).toUpperCase()}
            </Text>
          </View>
          <View style={styles.brandInfo}>
            <Text style={[styles.brandTitle, { color: theme.textColor }]}>{brandName}</Text>
            <Text style={[styles.brandTagline, { color: theme.mutedColor }]}>{tagline}</Text>
          </View>
          <TouchableOpacity
            style={[styles.cartBadgeBtn, { backgroundColor: theme.primaryColor }]}
            onPress={() => setIsCartOpen(true)}
            activeOpacity={0.8}
          >
            <Text style={styles.cartBadgeBtnText}>🛒 Cart ({totalCartCount})</Text>
          </TouchableOpacity>
        </View>

        {/* Live Search */}
        <View style={styles.searchContainer}>
          <TextInput
            style={[styles.searchInput, { borderColor: theme.borderColor }]}
            placeholder="Search 38 items by name or code..."
            placeholderTextColor="#94a3b8"
            value={searchQuery}
            onChangeText={setSearchQuery}
            clearButtonMode="while-editing"
          />
        </View>
      </View>

      <ScrollView
        style={[styles.scrollView, { backgroundColor: theme.backgroundColor }]}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} colors={[theme.primaryColor]} />
        }
      >
        {/* Prominent Billing Mode Selector */}
        <View style={styles.billingSection}>
          <Text style={styles.billingSectionTitle}>SELECT BILLING TYPE</Text>
          <View style={styles.billingToggleBar}>
            <TouchableOpacity
              style={[
                styles.billingTab,
                globalBillingMode === 'with_bill' && [
                  styles.billingTabActiveWithBill,
                  { backgroundColor: theme.primaryColor },
                ],
              ]}
              onPress={() => setGlobalBillingMode('with_bill')}
              activeOpacity={0.85}
            >
              <Text
                style={[
                  styles.billingTabText,
                  globalBillingMode === 'with_bill' && styles.billingTabTextActive,
                ]}
              >
                🧾 With GST Bill
              </Text>
              <Text
                style={[
                  styles.billingTabSubtext,
                  globalBillingMode === 'with_bill' ? styles.billingTabSubtextActive : { color: '#64748b' },
                ]}
              >
                Incl. 18% GST Tax
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.billingTab,
                globalBillingMode === 'without_bill' && [
                  styles.billingTabActiveWithoutBill,
                  { backgroundColor: '#0f766e' },
                ],
              ]}
              onPress={() => setGlobalBillingMode('without_bill')}
              activeOpacity={0.85}
            >
              <Text
                style={[
                  styles.billingTabText,
                  globalBillingMode === 'without_bill' && styles.billingTabTextActive,
                ]}
              >
                📄 Without Bill
              </Text>
              <Text
                style={[
                  styles.billingTabSubtext,
                  globalBillingMode === 'without_bill' ? styles.billingTabSubtextActive : { color: '#64748b' },
                ]}
              >
                Estimate / No Tax
              </Text>
            </TouchableOpacity>
          </View>

          <View
            style={[
              styles.billingStatusCard,
              globalBillingMode === 'with_bill' ? styles.statusCardWithBill : styles.statusCardWithoutBill,
            ]}
          >
            <Text
              style={[
                styles.billingStatusText,
                { color: globalBillingMode === 'with_bill' ? theme.primaryColor : '#0f766e' },
              ]}
            >
              {globalBillingMode === 'with_bill'
                ? '✓ Tax-Inclusive GST: Base Amount + 18% GST = Final Rate (No addition on top)'
                : '✓ Direct Wholesale Rate: Commercial Estimate without tax added'}
            </Text>
          </View>
        </View>

        {/* Categories Section */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.textColor }]}>Categories</Text>
        </View>

        <CategoryFilters
          categories={categories}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
        />

        {/* Products Grid Header */}
        <View style={styles.productsHeaderRow}>
          <View>
            <Text style={[styles.sectionTitle, { color: theme.textColor }]}>Product Catalog</Text>
            <Text style={styles.showingModeBadge}>
              Pricing: {globalBillingMode === 'with_bill' ? '🧾 With Bill (18% GST Included)' : '📄 Without Bill (No Tax)'}
            </Text>
          </View>
          <Text style={[styles.itemCountText, { color: theme.mutedColor }]}>
            {filteredProducts.length} items
          </Text>
        </View>

        {/* Product Cards Grid */}
        {filteredProducts.length === 0 ? (
          <View style={styles.emptyProducts}>
            <Text style={styles.emptyProductsText}>No products match your search or filter.</Text>
          </View>
        ) : (
          <View style={styles.gridContainer}>
            {filteredProducts.map((p, index) => (
              <View key={`${p.id}-${p.code}-${index}`} style={styles.gridItem}>
                <ProductCard
                  product={p}
                  billingMode={globalBillingMode}
                  onAddToCart={handleAddToCart}
                />
              </View>
            ))}
          </View>
        )}

        {/* Wholesale Billing Note */}
        <View style={[styles.noteBox, { borderColor: theme.borderColor }]}>
          <Text style={styles.noteTitle}>Wholesale Pricing Note:</Text>
          <Text style={styles.noteText}>
            • <Text style={{ fontWeight: '700' }}>With GST Bill:</Text> Discounted amount is tax-inclusive. For example: List ₹100 − 62% disc = ₹38.00 (Base ₹32.20 + 18% GST ₹5.80 = ₹38.00).{'\n'}
            • <Text style={{ fontWeight: '700' }}>Without Bill:</Text> ₹38.00 net rate with no tax added.{'\n'}
            • Tap "SHARE PDF BILL" in cart to share directly to your customer or supplier on WhatsApp!
          </Text>
        </View>
      </ScrollView>

      {/* Cart Modal */}
      <CartModal
        visible={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        globalBillingMode={globalBillingMode}
        onUpdateBillingMode={setGlobalBillingMode}
        onUpdateQuantity={handleUpdateQuantity}
        onClearCart={() => setCart([])}
      />
    </SafeAreaView>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <TenantThemeProvider>
          <MainScreen />
        </TenantThemeProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
  },
  brandLogoBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  brandLogoText: {
    fontSize: 10,
    fontWeight: '900',
    textAlign: 'center',
  },
  brandInfo: {
    flex: 1,
  },
  brandTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  brandTagline: {
    fontSize: 11.5,
    marginTop: 2,
  },
  cartBadgeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  cartBadgeBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 12.5,
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  searchInput: {
    height: 40,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 13.5,
    backgroundColor: '#ffffff',
  },
  scrollView: {
    flex: 1,
  },
  billingSection: {
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 4,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  billingSectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 0.8,
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  billingToggleBar: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 9,
    padding: 3,
    gap: 4,
  },
  billingTab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 7,
  },
  billingTabActiveWithBill: {},
  billingTabActiveWithoutBill: {},
  billingTabText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  billingTabTextActive: {
    color: '#ffffff',
    fontWeight: '900',
  },
  billingTabSubtext: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 1,
  },
  billingTabSubtextActive: {
    color: 'rgba(255,255,255,0.9)',
  },
  billingStatusCard: {
    marginTop: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 6,
    borderWidth: 1,
  },
  statusCardWithBill: {
    backgroundColor: '#fff5f5',
    borderColor: '#fecaca',
  },
  statusCardWithoutBill: {
    backgroundColor: '#f0fdf4',
    borderColor: '#bbf7d0',
  },
  billingStatusText: {
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 15,
  },
  sectionHeader: {
    paddingHorizontal: 16,
    marginTop: 12,
  },
  productsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    marginTop: 10,
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  showingModeBadge: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
    marginTop: 2,
  },
  itemCountText: {
    fontSize: 12,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 10,
    justifyContent: 'space-between',
  },
  gridItem: {
    width: '48.5%',
  },
  emptyProducts: {
    padding: 32,
    alignItems: 'center',
  },
  emptyProductsText: {
    color: '#64748b',
    fontSize: 14,
  },
  noteBox: {
    margin: 16,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 32,
  },
  noteTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 4,
  },
  noteText: {
    fontSize: 11.5,
    color: '#64748b',
    lineHeight: 18,
  },
});
