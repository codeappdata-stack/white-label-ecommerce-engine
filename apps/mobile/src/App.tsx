import React, { useState, useEffect, useMemo } from 'react';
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
import { ProductGridSkeleton, CategoryFilterSkeleton } from './components/Skeletons';
import { fetchProducts, fetchCategories } from './services/supabase';

const MainScreen: React.FC = () => {
  const { theme, brandName, tagline } = useTenantTheme();

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Global Billing Mode: With Bill (includes 18% GST tax) vs Without Bill (cash / no tax)
  const [globalBillingMode, setGlobalBillingMode] = useState<BillingMode>('with_bill');

  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  const loadData = async () => {
    try {
      const [cats, prods] = await Promise.all([fetchCategories(), fetchProducts()]);
      setCategories(cats);
      setProducts(prods);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRefresh = () => {
    setIsRefreshing(true);
    loadData();
  };

  // Filtered products based on search query and category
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
  const handleAddToCart = (product: Product, customDiscountPct: number, billingMode: BillingMode) => {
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
  };

  const handleUpdateQuantity = (productId: string, billingMode: BillingMode, quantity: number) => {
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
  };

  const totalCartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.surfaceColor }]}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />

      {/* Top Header */}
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

        {/* Live Search Bar */}
        <View style={styles.searchContainer}>
          <TextInput
            style={[styles.searchInput, { borderColor: theme.borderColor }]}
            placeholder="Search by product name or code..."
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
        {/* Hero Section with Global Billing Mode Toggle */}
        <View style={[styles.hero, { backgroundColor: theme.primaryColor }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>{brandName} Store</Text>
            <Text style={styles.heroSubtitle}>Choose your billing rate and calculate wholesale pricing:</Text>

            {/* Global Billing Switcher */}
            <View style={styles.heroToggleContainer}>
              <TouchableOpacity
                style={[
                  styles.heroToggleBtn,
                  globalBillingMode === 'with_bill' && styles.heroToggleBtnActive,
                ]}
                onPress={() => setGlobalBillingMode('with_bill')}
              >
                <Text
                  style={[
                    styles.heroToggleText,
                    globalBillingMode === 'with_bill' && styles.heroToggleTextActive,
                  ]}
                >
                  🧾 With GST Bill (Tax)
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.heroToggleBtn,
                  globalBillingMode === 'without_bill' && styles.heroToggleBtnActive,
                ]}
                onPress={() => setGlobalBillingMode('without_bill')}
              >
                <Text
                  style={[
                    styles.heroToggleText,
                    globalBillingMode === 'without_bill' && styles.heroToggleTextActive,
                  ]}
                >
                  📄 Without Bill (Estimate)
                </Text>
              </TouchableOpacity>
            </View>
          </View>
          <Text style={styles.heroIcon}>🛍️</Text>
        </View>

        {/* Category Filters */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.textColor }]}>Categories</Text>
        </View>

        {isLoading ? (
          <CategoryFilterSkeleton />
        ) : (
          <CategoryFilters
            categories={categories}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
          />
        )}

        {/* Products Grid Header */}
        <View style={styles.productsHeaderRow}>
          <View>
            <Text style={[styles.sectionTitle, { color: theme.textColor }]}>Products & Price List</Text>
            <Text style={styles.billingActiveBadge}>
              Showing: {globalBillingMode === 'with_bill' ? '🧾 With Bill (Incl. Tax)' : '📄 Without Bill (No Tax)'}
            </Text>
          </View>
          <Text style={[styles.itemCountText, { color: theme.mutedColor }]}>
            {filteredProducts.length} items
          </Text>
        </View>

        {/* Product Grid with Guaranteed Unique Keys */}
        {isLoading ? (
          <ProductGridSkeleton count={6} />
        ) : filteredProducts.length === 0 ? (
          <View style={styles.emptyProducts}>
            <Text style={styles.emptyProductsText}>No products match your criteria.</Text>
          </View>
        ) : (
          <View style={styles.gridContainer}>
            {filteredProducts.map((p, index) => (
              <View key={`${p.id}-${p.code}-${index}`} style={styles.gridItem}>
                <ProductCard
                  product={p}
                  globalBillingMode={globalBillingMode}
                  onAddToCart={handleAddToCart}
                />
              </View>
            ))}
          </View>
        )}

        {/* Billing Policy Note */}
        <View style={[styles.noteBox, { borderColor: theme.borderColor }]}>
          <Text style={styles.noteTitle}>Billing & Tax Policy:</Text>
          <Text style={styles.noteText}>
            • <Text style={{ fontWeight: '700' }}>With GST Bill:</Text> Includes full 18% GST invoice breakdown for official input tax credit. Tax amounts are shown itemized.{'\n'}
            • <Text style={{ fontWeight: '700' }}>Without Bill:</Text> Cash / estimate pricing without tax added.{'\n'}
            • Both options are clearly stated when you dispatch your order to WhatsApp.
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
    paddingBottom: 12,
  },
  searchInput: {
    height: 42,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 14,
    backgroundColor: '#ffffff',
  },
  scrollView: {
    flex: 1,
  },
  hero: {
    margin: 16,
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroTitle: {
    fontSize: 21,
    fontWeight: '900',
    color: '#ffffff',
    marginBottom: 4,
  },
  heroSubtitle: {
    fontSize: 12,
    color: '#ffffff',
    opacity: 0.9,
    lineHeight: 16,
    marginBottom: 10,
  },
  heroToggleContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.2)',
    borderRadius: 8,
    padding: 3,
    maxWidth: 320,
  },
  heroToggleBtn: {
    flex: 1,
    paddingVertical: 6,
    alignItems: 'center',
    borderRadius: 6,
  },
  heroToggleBtnActive: {
    backgroundColor: '#ffffff',
  },
  heroToggleText: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.85)',
  },
  heroToggleTextActive: {
    color: '#c91f31',
  },
  heroIcon: {
    fontSize: 34,
    marginLeft: 8,
  },
  sectionHeader: {
    paddingHorizontal: 16,
    marginTop: 8,
  },
  productsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    marginTop: 14,
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  billingActiveBadge: {
    fontSize: 11,
    color: '#0284c7',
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
