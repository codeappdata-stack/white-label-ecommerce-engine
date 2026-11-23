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
  useWindowDimensions,
  BackHandler,
  Platform,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Product, Category, CartItem, BillingMode } from '@hg/core';
import { TenantThemeProvider, useTenantTheme } from './theme/TenantThemeProvider';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProductCard } from './components/ProductCard';
import { CategoryFilters } from './components/CategoryFilters';
import { BrandFilters } from './components/BrandFilters';
import { SeriesFilters } from './components/SeriesFilters';
import { CartModal } from './components/CartModal';
import { AdminModal } from './components/AdminModal';
import { CustomerAuthModal } from './components/CustomerAuthModal';
import { CustomerProfileModal } from './components/CustomerProfileModal';
import { WishlistModal } from './components/WishlistModal';
import { Image as ExpoImage } from 'expo-image';
import {
  loadCustomerSession,
  clearCustomerSession,
  syncCustomerStatus,
  CustomerProfile,
} from './services/customerAuth';
import { loadWishlist, saveWishlist } from './services/wishlist';
import {
  fetchProducts,
  fetchCategories,
  fetchBanners,
  fallbackProducts,
  fallbackCategories,
  fallbackBanner,
  CustomerBanner,
} from './services/supabase';

const MainScreen: React.FC = () => {
  const { theme, brandName, tagline } = useTenantTheme();

  // Instant catalog loading: initialized directly with catalog products
  const [products, setProducts] = useState<Product[]>(fallbackProducts);
  const [categories, setCategories] = useState<Category[]>(fallbackCategories);
  const [banners, setBanners] = useState<CustomerBanner[]>([fallbackBanner]);
  const [currentView, setCurrentView] = useState<'categories' | 'products'>('categories');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedBrand, setSelectedBrand] = useState<string>('All');
  const [selectedSeries, setSelectedSeries] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Customer Login & Profile State (Persistent session)
  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [isCustomerProfileOpen, setIsCustomerProfileOpen] = useState<boolean>(false);

  // Wishlist State (Persistent)
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [isWishlistOpen, setIsWishlistOpen] = useState<boolean>(false);

  // Global Billing Mode: With Bill (Tax-inclusive) vs Without Bill (Estimate / No Tax)
  const [globalBillingMode, setGlobalBillingMode] = useState<BillingMode>('with_bill');

  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isAdminOpen, setIsAdminOpen] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Load saved customer session & wishlist on launch
  useEffect(() => {
    loadCustomerSession().then((c) => {
      if (c) {
        setCustomer(c);
        // Silently sync server approval status in background
        if (c.phone) {
          syncCustomerStatus(c.phone).then((updated) => {
            if (updated) setCustomer(updated);
          });
        }
      }
    });

    loadWishlist().then((ids) => {
      if (Array.isArray(ids)) setWishlistIds(ids);
    });
  }, []);

  // Handle Android Hardware Back Button navigation gracefully across screens
  useEffect(() => {
    const onBackPress = () => {
      // If customer is browsing products within a category, back button returns to category catalog
      if (currentView === 'products') {
        setCurrentView('categories');
        setSelectedCategory('All');
        setSelectedBrand('All');
        setSelectedSeries('All');
        setSearchQuery('');
        return true; // Handled, prevent exiting app
      }
      // If active search query exists, clear search on back button
      if (searchQuery.trim().length > 0) {
        setSearchQuery('');
        return true;
      }
      return false; // Exit app or default behavior
    };

    const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => subscription.remove();
  }, [currentView, searchQuery]);

  // Background sync from API
  const syncData = useCallback(async () => {
    try {
      const [cats, prods, bans] = await Promise.all([
        fetchCategories(),
        fetchProducts(),
        fetchBanners(),
      ]);
      if (Array.isArray(cats)) setCategories(cats);
      if (Array.isArray(prods)) setProducts(prods);
      if (Array.isArray(bans) && bans.length > 0) setBanners(bans);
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

  // 1st Category -> 2nd Brand Hierarchy: Available brands for selected category
  const availableBrands = useMemo(() => {
    const pool =
      selectedCategory === 'All'
        ? products
        : products.filter((p) => p.categoryName === selectedCategory);

    const brandSet = new Set<string>();
    pool.forEach((p) => {
      if (p.brand && p.brand.trim()) {
        brandSet.add(p.brand.trim());
      }
    });

    return ['All', ...Array.from(brandSet)];
  }, [products, selectedCategory]);

  // Reset selectedBrand if it's no longer present in available brands
  useEffect(() => {
    if (selectedBrand !== 'All' && !availableBrands.includes(selectedBrand)) {
      setSelectedBrand('All');
    }
  }, [availableBrands, selectedBrand]);

  // 1st Category -> 2nd Brand -> 3rd Series Hierarchy: Available series for selected category & brand
  const availableSeries = useMemo(() => {
    const pool = products.filter((p) => {
      const matchCat = selectedCategory === 'All' || p.categoryName === selectedCategory;
      const matchBrand = selectedBrand === 'All' || p.brand === selectedBrand;
      return matchCat && matchBrand;
    });

    const seriesSet = new Set<string>();
    pool.forEach((p) => {
      if (p.series && p.series.trim()) {
        seriesSet.add(p.series.trim());
      }
    });

    return ['All', ...Array.from(seriesSet)];
  }, [products, selectedCategory, selectedBrand]);

  // Reset selectedSeries if it's no longer present in available series
  useEffect(() => {
    if (selectedSeries !== 'All' && !availableSeries.includes(selectedSeries)) {
      setSelectedSeries('All');
    }
  }, [availableSeries, selectedSeries]);

  // Active Banner & View Mode
  const activeBanner = banners.find((b) => b.isActive) || banners[0];
  const activeCategoryObj = categories.find((c) => c.name === selectedCategory);
  const isViewingProducts = currentView === 'products' || searchQuery.trim().length > 0;

  // Filter products by Category, Brand, Series, and Search Query (1st Cat -> 2nd Brand -> 3rd Series -> Product)
  const filteredProducts = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return products.filter((p) => {
      const matchesCategory = selectedCategory === 'All' || p.categoryName === selectedCategory;
      const matchesBrand = selectedBrand === 'All' || p.brand === selectedBrand;
      const matchesSeries = selectedSeries === 'All' || p.series === selectedSeries;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        (p.categoryName && p.categoryName.toLowerCase().includes(q)) ||
        (p.brand && p.brand.toLowerCase().includes(q)) ||
        (p.series && p.series.toLowerCase().includes(q)) ||
        (p.colour && p.colour.toLowerCase().includes(q));
      return matchesCategory && matchesBrand && matchesSeries && matchesQuery;
    });
  }, [products, selectedCategory, selectedBrand, selectedSeries, searchQuery]);

  // Wishlist toggle & items list
  const handleToggleWishlist = useCallback((product: Product) => {
    setWishlistIds((prev) => {
      const isAlreadyWishlisted = prev.includes(product.id) || prev.includes(product.code);
      const updated = isAlreadyWishlisted
        ? prev.filter((id) => id !== product.id && id !== product.code)
        : [...prev, product.code];
      saveWishlist(updated);
      return updated;
    });
  }, []);

  const wishlistProducts = useMemo(() => {
    return products.filter(
      (p) => wishlistIds.includes(p.id) || wishlistIds.includes(p.code)
    );
  }, [products, wishlistIds]);

  // Automatically prune orphaned wishlist IDs (e.g. when products are deleted by admin)
  useEffect(() => {
    if (wishlistIds.length === 0) return;
    const validIds = wishlistIds.filter((id) =>
      products.some((p) => p.id === id || p.code === id)
    );
    if (validIds.length !== wishlistIds.length) {
      setWishlistIds(validIds);
      saveWishlist(validIds);
    }
  }, [products, wishlistIds]);

  // Also prune orphaned items from Cart if products were deleted from catalog
  useEffect(() => {
    if (cart.length === 0) return;
    const validCart = cart.filter((item) =>
      products.some((p) => p.id === item.product.id || p.code === item.product.code)
    );
    if (validCart.length !== cart.length) {
      setCart(validCart);
    }
  }, [products, cart]);

  const handleClearWishlist = useCallback(() => {
    setWishlistIds([]);
    saveWishlist([]);
  }, []);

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
          prev.filter((item) => item.product.id !== productId)
        );
      } else {
        setCart((prev) =>
          prev.map((item) =>
            item.product.id === productId
              ? { ...item, quantity }
              : item
          )
        );
      }
    },
    []
  );

  const handleBillingModeChange = useCallback((mode: BillingMode) => {
    setGlobalBillingMode(mode);
    setCart((prev) => prev.map((item) => ({ ...item, billingMode: mode })));
  }, []);

  const handleAddAllWishlistToCart = () => {
    wishlistProducts.forEach((p) => {
      handleAddToCart(p, p.discountPct || 0, globalBillingMode);
    });
  };

  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isNarrowScreen = windowWidth < 360;
  const isTablet = windowWidth >= 768;

  const numGridColumns = windowWidth >= 900 ? 4 : windowWidth >= 600 ? 3 : 2;
  const gridItemWidth = `${100 / numGridColumns}%` as any;

  const numCategoryColumns = windowWidth >= 900 ? 4 : windowWidth >= 600 ? 3 : 2;
  const categoryItemWidth = `${100 / numCategoryColumns}%` as any;

  const totalCartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.surfaceColor }]}>
      <StatusBar barStyle="dark-content" />

      {/* App Header */}
      <View style={[styles.header, { borderBottomColor: theme.borderColor }]}>
        <View style={styles.brandRow}>
          <View
            style={[
              styles.brandLogoBox,
              { backgroundColor: '#fff0f1', borderColor: '#f0c3c8' },
              isNarrowScreen && { width: 36, height: 36, marginRight: 6 },
            ]}
          >
            <Text
              style={[styles.brandLogoText, { color: theme.primaryColor }, isNarrowScreen && { fontSize: 8.5 }]}
              maxFontSizeMultiplier={1.1}
            >
              {brandName.substring(0, 6).toUpperCase()}
            </Text>
          </View>
          <View style={styles.brandInfo}>
            <Text
              style={[styles.brandTitle, { color: theme.textColor }, isNarrowScreen && { fontSize: 14 }]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.15}
            >
              {brandName}
            </Text>
            <Text
              style={[styles.brandTagline, { color: theme.mutedColor }, isNarrowScreen && { fontSize: 9.5 }]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.1}
            >
              {tagline}
            </Text>
          </View>

          {/* Quick Responsive Action Buttons Group */}
          <View style={[styles.headerActionsGroup, isNarrowScreen && { gap: 3 }]}>
            {/* Customer Wholesale Login / Account Button */}
            <TouchableOpacity
              style={[
                styles.customerHeaderBtn,
                customer ? styles.customerHeaderBtnActive : {},
                isNarrowScreen && { paddingHorizontal: 5, maxWidth: customer ? 68 : 34 },
              ]}
              onPress={() => {
                if (customer) {
                  setIsCustomerProfileOpen(true);
                } else {
                  setIsAuthModalOpen(true);
                }
              }}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.customerHeaderBtnText,
                  customer ? { color: '#047857' } : { color: '#334155' },
                  isNarrowScreen && { fontSize: 9.5 },
                ]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.1}
              >
                {customer ? `👤 ${customer.name.split(' ')[0]}` : isNarrowScreen ? '👤' : '👤 Login'}
              </Text>
            </TouchableOpacity>

            {/* Admin Lock Button */}
            <TouchableOpacity
              style={[styles.adminHeaderBtn, isNarrowScreen && { width: 28, height: 28 }]}
              onPress={() => setIsAdminOpen(true)}
              activeOpacity={0.8}
              accessibilityLabel="Open Admin Portal"
            >
              <Text style={styles.adminHeaderBtnText} maxFontSizeMultiplier={1.1}>🔒</Text>
            </TouchableOpacity>

            {/* Wishlist Button */}
            <TouchableOpacity
              style={[
                styles.iconActionBtn,
                wishlistProducts.length > 0 ? styles.wishlistHeaderBtnActive : {},
                isNarrowScreen && { width: 28, height: 28 },
              ]}
              onPress={() => setIsWishlistOpen(true)}
              activeOpacity={0.8}
              accessibilityLabel="View Wishlist"
            >
              <Text style={styles.iconActionEmoji} maxFontSizeMultiplier={1.1}>❤️</Text>
              {wishlistProducts.length > 0 && (
                <View style={styles.iconBadgePill}>
                  <Text style={styles.iconBadgeText} maxFontSizeMultiplier={1.0}>{wishlistProducts.length}</Text>
                </View>
              )}
            </TouchableOpacity>

            {/* Cart Button */}
            <TouchableOpacity
              style={[
                styles.cartBadgeBtn,
                { backgroundColor: theme.primaryColor },
                isNarrowScreen && { height: 28, paddingHorizontal: 6 },
              ]}
              onPress={() => setIsCartOpen(true)}
              activeOpacity={0.8}
              accessibilityLabel="View Cart"
            >
              <Text style={styles.iconActionEmoji} maxFontSizeMultiplier={1.1}>🛒</Text>
              {totalCartCount > 0 && (
                <View style={styles.cartCountBadge}>
                  <Text style={styles.cartBadgeBtnText} maxFontSizeMultiplier={1.0}>{totalCartCount}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Live Search Bar */}
        <View style={styles.searchContainer}>
          <View style={styles.searchInputWrapper}>
            <Text style={styles.searchIconText}>🔍</Text>
            <TextInput
              style={[styles.searchInput, { borderColor: theme.borderColor }]}
              placeholder={`Search all ${products.length} products by name, code, brand...`}
              placeholderTextColor="#94a3b8"
              value={searchQuery}
              onChangeText={setSearchQuery}
              clearButtonMode="while-editing"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity
                style={styles.clearSearchBtn}
                onPress={() => setSearchQuery('')}
              >
                <Text style={styles.clearSearchBtnText}>✕</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Live Search / Filter Results Status Indicator */}
          <View style={styles.searchCountBar}>
            <Text style={styles.searchCountText}>
              {searchQuery.trim().length > 0
                ? `Found ${filteredProducts.length} matching products for "${searchQuery}"`
                : selectedCategory !== 'All' || selectedBrand !== 'All'
                ? `Showing ${filteredProducts.length} products in ${selectedCategory}${selectedBrand !== 'All' ? ` › ${selectedBrand}` : ''}`
                : `Showing all ${filteredProducts.length} catalog products`}
            </Text>
            {(searchQuery.length > 0 || selectedCategory !== 'All' || selectedBrand !== 'All') && (
              <TouchableOpacity
                onPress={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                  setSelectedBrand('All');
                }}
              >
                <Text style={styles.resetFiltersText}>Reset Filters</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>

      <ScrollView
        style={[styles.scrollView, { backgroundColor: theme.backgroundColor }]}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom + 28, 44) }}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} colors={[theme.primaryColor]} />
        }
      >
        {/* Promotional Announcement Banner (Controlled by Admin Panel) */}
        {activeBanner && activeBanner.isActive && (
          <View style={styles.bannerContainer}>
            {activeBanner.imageUrl ? (
              <View style={styles.bannerImageCard}>
                <ExpoImage
                  source={{ uri: activeBanner.imageUrl }}
                  style={styles.bannerImage}
                  contentFit="cover"
                />
                <View style={styles.bannerOverlay}>
                  {activeBanner.badge ? (
                    <View style={styles.bannerBadgePill}>
                      <Text style={styles.bannerBadgeText}>{activeBanner.badge}</Text>
                    </View>
                  ) : null}
                  <Text style={styles.bannerTitleText}>{activeBanner.title}</Text>
                  {activeBanner.subtitle ? (
                    <Text style={styles.bannerSubText}>{activeBanner.subtitle}</Text>
                  ) : null}
                </View>
              </View>
            ) : (
              <View
                style={[
                  styles.bannerCard,
                  { backgroundColor: activeBanner.backgroundColor || theme.primaryColor },
                ]}
              >
                {activeBanner.badge ? (
                  <View style={styles.bannerBadgePill}>
                    <Text style={styles.bannerBadgeText}>{activeBanner.badge}</Text>
                  </View>
                ) : null}
                <Text style={[styles.bannerTitleText, { color: activeBanner.textColor || '#ffffff' }]}>
                  {activeBanner.title}
                </Text>
                {activeBanner.subtitle ? (
                  <Text style={[styles.bannerSubText, { color: activeBanner.textColor || '#ffffff' }]}>
                    {activeBanner.subtitle}
                  </Text>
                ) : null}
              </View>
            )}
          </View>
        )}

        {/* Wholesale Customer Login / Account Banner */}
        {!customer ? (
          <TouchableOpacity
            style={styles.wholesaleNoticeBanner}
            onPress={() => setIsAuthModalOpen(true)}
            activeOpacity={0.85}
          >
            <Text style={styles.wholesaleNoticeEmoji}>🔐</Text>
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={styles.wholesaleNoticeTitle}>Wholesale Customer Access</Text>
              <Text style={styles.wholesaleNoticeSub}>
                Tap here to Register with GST or Log In. Orders require verified account.
              </Text>
            </View>
            <Text style={styles.wholesaleNoticeArrow}>→</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.customerWelcomeBar}
            onPress={() => setIsCustomerProfileOpen(true)}
            activeOpacity={0.85}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.customerWelcomeText}>
                👋 Welcome, <Text style={{ fontWeight: 'bold' }}>{customer.name}</Text>
                {customer.status === 'approved' ? ' (Approved ✓)' : ' (Pending Approval ⏳)'}
              </Text>
              <Text style={styles.customerWelcomeSub}>
                Tap here to view your account details & order history
              </Text>
            </View>
            <Text style={styles.customerWelcomeArrow}>📦 History →</Text>
          </TouchableOpacity>
        )}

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
              onPress={() => handleBillingModeChange('with_bill')}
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
              onPress={() => handleBillingModeChange('without_bill')}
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

        {!isViewingProducts ? (
          /* SCREEN 1: CATEGORIES ONLY */
          <View style={styles.categoriesMainSection}>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={[styles.sectionTitle, { color: theme.textColor }]}>
                  Browse by Category
                </Text>
                <Text style={styles.sectionSubtitle}>
                  Select a category to view products & brands
                </Text>
              </View>
              <View style={styles.countBadgePill}>
                <Text style={styles.countBadgePillText}>{categories.length} Categories</Text>
              </View>
            </View>

            {categories.length === 0 ? (
              <View style={styles.emptyProducts}>
                <Text style={styles.emptyProductsIcon}>📂</Text>
                <Text style={styles.emptyProductsText}>No categories found in store catalog.</Text>
              </View>
            ) : (
              <View style={styles.categoryGrid}>
                {categories.map((cat) => {
                  const count = products.filter((p) => p.categoryName === cat.name).length;
                  const catImg =
                    cat.imageUrl ||
                    products.find((p) => p.categoryName === cat.name && p.images && p.images.length > 0)?.images?.[0];

                  return (
                    <View key={cat.id || cat.name} style={[styles.categoryCard, { width: categoryItemWidth }]}>
                      <TouchableOpacity
                        style={styles.categoryCardInner}
                        onPress={() => {
                          setSelectedCategory(cat.name);
                          setSelectedBrand('All');
                          setSelectedSeries('All');
                          setCurrentView('products');
                        }}
                        activeOpacity={0.8}
                      >
                        <View
                          style={[
                            styles.categoryCardImageBox,
                            isNarrowScreen ? { height: 92 } : windowWidth >= 600 ? { height: 130 } : null,
                          ]}
                        >
                          {catImg ? (
                            <ExpoImage
                              source={{ uri: catImg }}
                              style={styles.categoryCardImage}
                              contentFit="cover"
                            />
                          ) : (
                            <View style={styles.categoryCardFallbackBox}>
                              <Text style={styles.categoryCardIcon}>{cat.icon || '▤'}</Text>
                            </View>
                          )}
                          <View style={styles.categoryBadgePill}>
                            <Text style={styles.categoryBadgeText}>{count} items</Text>
                          </View>
                        </View>

                        <View style={styles.categoryCardContent}>
                          <Text style={[styles.categoryCardTitle, { color: theme.textColor }]} numberOfLines={2}>
                            {cat.name}
                          </Text>
                          <View style={styles.categoryCardFooter}>
                            <Text style={styles.categoryCardCount}>{count} Product{count === 1 ? '' : 's'}</Text>
                            <Text style={[styles.categoryCardArrow, { color: theme.primaryColor }]}>Explore →</Text>
                          </View>
                        </View>
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        ) : (
          /* SCREEN 2: PRODUCT SELECTION UNDER BRAND */
          <View style={styles.productsMainSection}>
            {/* Top Navigation: Back to Categories & Active Category Title */}
            <View style={styles.categoryNavHeader}>
              <TouchableOpacity
                style={styles.backToCategoriesBtn}
                onPress={() => {
                  setCurrentView('categories');
                  setSelectedCategory('All');
                  setSelectedBrand('All');
                  setSelectedSeries('All');
                  setSearchQuery('');
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.backToCategoriesBtnText}>← All Categories</Text>
              </TouchableOpacity>
              <View style={styles.categoryNavTitleRow}>
                {activeCategoryObj?.imageUrl ? (
                  <ExpoImage
                    source={{ uri: activeCategoryObj.imageUrl }}
                    style={styles.categoryNavThumb}
                    contentFit="cover"
                  />
                ) : null}
                <Text style={styles.categoryNavTitle} numberOfLines={1}>
                  {searchQuery.trim().length > 0 ? `Search: "${searchQuery}"` : selectedCategory}
                </Text>
              </View>
            </View>

            {/* BRAND SELECTOR (2nd Hierarchy) */}
            {availableBrands.length > 1 && (
              <View style={{ marginBottom: 8 }}>
                <BrandFilters
                  brands={availableBrands}
                  selectedBrand={selectedBrand}
                  onSelectBrand={(brand) => {
                    setSelectedBrand(brand);
                    setSelectedSeries('All');
                  }}
                />
              </View>
            )}

            {/* SERIES SELECTOR (3rd Hierarchy) */}
            {availableSeries.length > 1 && (
              <View style={{ marginBottom: 8 }}>
                <SeriesFilters
                  seriesList={availableSeries}
                  selectedSeries={selectedSeries}
                  onSelectSeries={setSelectedSeries}
                />
              </View>
            )}

            {/* Products Header Row */}
            <View style={styles.productsHeaderRow}>
              <View>
                <Text style={[styles.sectionTitle, { color: theme.textColor }]}>
                  {selectedCategory !== 'All' ? `${selectedCategory} Products` : 'All Products'}
                </Text>
                <Text style={styles.showingModeBadge}>
                  Pricing: {globalBillingMode === 'with_bill' ? '🧾 With Bill (18% GST Included)' : '📄 Without Bill (No Tax)'}
                </Text>
              </View>
              <View style={styles.countBadgePill}>
                <Text style={styles.countBadgePillText}>
                  {filteredProducts.length} item{filteredProducts.length === 1 ? '' : 's'}
                </Text>
              </View>
            </View>

            {/* Product Cards Grid */}
            {filteredProducts.length === 0 ? (
              <View style={styles.emptyProducts}>
                <Text style={styles.emptyProductsIcon}>🔍</Text>
                <Text style={styles.emptyProductsText}>No products match your search or filters.</Text>
                <TouchableOpacity
                  style={styles.emptyResetBtn}
                  onPress={() => {
                    setSearchQuery('');
                    setSelectedBrand('All');
                    setSelectedSeries('All');
                  }}
                >
                  <Text style={styles.emptyResetBtnText}>Show All in Category</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.gridContainer}>
                {filteredProducts.map((p, index) => (
                  <View key={`${p.id}-${p.code}-${index}`} style={[styles.gridItem, { width: gridItemWidth }]}>
                    <ProductCard
                      product={p}
                      billingMode={globalBillingMode}
                      onAddToCart={handleAddToCart}
                      isWishlisted={wishlistIds.includes(p.id) || wishlistIds.includes(p.code)}
                      onToggleWishlist={handleToggleWishlist}
                    />
                  </View>
                ))}
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* Customer Login & Registration Modal */}
      <CustomerAuthModal
        visible={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onLoginSuccess={(c) => {
          setCustomer(c);
          setIsAuthModalOpen(false);
        }}
      />

      {/* Customer Wholesale Profile & Order History Modal */}
      <CustomerProfileModal
        visible={isCustomerProfileOpen}
        onClose={() => setIsCustomerProfileOpen(false)}
        customer={customer}
        onLogout={() => setCustomer(null)}
      />

      {/* Wishlist Modal */}
      <WishlistModal
        visible={isWishlistOpen}
        onClose={() => setIsWishlistOpen(false)}
        wishlistProducts={wishlistProducts}
        billingMode={globalBillingMode}
        onRemoveFromWishlist={handleToggleWishlist}
        onClearWishlist={handleClearWishlist}
        onAddToCart={handleAddToCart}
        onAddAllToCart={handleAddAllWishlistToCart}
      />

      {/* Cart Modal with Wholesale Gate */}
      <CartModal
        visible={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        globalBillingMode={globalBillingMode}
        onUpdateBillingMode={handleBillingModeChange}
        onUpdateQuantity={handleUpdateQuantity}
        onClearCart={() => setCart([])}
        loggedCustomer={customer}
        onRequestLogin={() => setIsAuthModalOpen(true)}
      />

      {/* Mobile Admin Portal Modal */}
      <AdminModal
        visible={isAdminOpen}
        onClose={() => setIsAdminOpen(false)}
        products={products}
        onRefreshProducts={handleRefresh}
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
    letterSpacing: 0.5,
  },
  brandInfo: {
    flex: 1,
  },
  brandTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  brandTagline: {
    fontSize: 11,
    marginTop: 1,
  },
  headerActionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  customerHeaderBtn: {
    paddingHorizontal: 7,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    maxWidth: 80,
  },
  customerHeaderBtnActive: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
  },
  customerHeaderBtnText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  adminHeaderBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  adminHeaderBtnText: {
    fontSize: 13,
  },
  iconActionBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  wishlistHeaderBtnActive: {
    backgroundColor: '#fff1f2',
    borderColor: '#fecdd3',
  },
  iconActionEmoji: {
    fontSize: 13,
  },
  iconBadgePill: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#ef4444',
    borderRadius: 7,
    minWidth: 14,
    height: 14,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 2,
  },
  iconBadgeText: {
    color: '#ffffff',
    fontSize: 8.5,
    fontWeight: '900',
  },
  cartBadgeBtn: {
    height: 32,
    paddingHorizontal: 8,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  cartCountBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#0f172a',
    borderRadius: 7,
    minWidth: 15,
    height: 15,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 2,
    borderWidth: 1,
    borderColor: '#ffffff',
  },
  cartBadgeBtnText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '900',
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  searchInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  searchIconText: {
    position: 'absolute',
    left: 10,
    zIndex: 1,
    fontSize: 13,
  },
  searchInput: {
    flex: 1,
    height: 38,
    borderWidth: 1,
    borderRadius: 8,
    paddingLeft: 34,
    paddingRight: 32,
    fontSize: 12.5,
    backgroundColor: '#f8fafc',
    color: '#0f172a',
  },
  clearSearchBtn: {
    position: 'absolute',
    right: 8,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#e2e8f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  clearSearchBtnText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#475569',
  },
  searchCountBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 5,
    paddingHorizontal: 2,
  },
  searchCountText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b',
  },
  resetFiltersText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#c91f31',
  },
  scrollView: {
    flex: 1,
  },
  wholesaleNoticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff7ed',
    borderWidth: 1,
    borderColor: '#ffedd5',
    marginHorizontal: 16,
    marginTop: 12,
    padding: 12,
    borderRadius: 10,
  },
  wholesaleNoticeEmoji: {
    fontSize: 22,
  },
  wholesaleNoticeTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#c2410c',
  },
  wholesaleNoticeSub: {
    fontSize: 11,
    color: '#9a3412',
    marginTop: 2,
  },
  wholesaleNoticeArrow: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#c2410c',
    marginLeft: 6,
  },
  customerWelcomeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    marginHorizontal: 16,
    marginTop: 12,
    padding: 12,
    borderRadius: 10,
  },
  customerWelcomeText: {
    fontSize: 12.5,
    color: '#065f46',
  },
  customerWelcomeSub: {
    fontSize: 10.5,
    color: '#047857',
    marginTop: 2,
  },
  customerWelcomeArrow: {
    fontSize: 11,
    fontWeight: '700',
    color: '#047857',
    backgroundColor: '#d1fae5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  billingSection: {
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 6,
  },
  billingSectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  billingToggleBar: {
    flexDirection: 'row',
    gap: 10,
  },
  billingTab: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  billingTabActiveWithBill: {
    borderColor: '#c91f31',
  },
  billingTabActiveWithoutBill: {
    borderColor: '#0f766e',
  },
  billingTabText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  billingTabTextActive: {
    color: '#ffffff',
    fontWeight: '800',
  },
  billingTabSubtext: {
    fontSize: 10,
    marginTop: 2,
  },
  billingTabSubtextActive: {
    color: 'rgba(255, 255, 255, 0.9)',
  },
  billingStatusCard: {
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  statusCardWithBill: {
    backgroundColor: '#fee2e2',
  },
  statusCardWithoutBill: {
    backgroundColor: '#ccfbf1',
  },
  billingStatusText: {
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  sectionHeader: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  productsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  showingModeBadge: {
    fontSize: 10.5,
    color: '#64748b',
    marginTop: 1,
  },
  countBadgePill: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  countBadgePillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  emptyProducts: {
    padding: 36,
    alignItems: 'center',
    marginHorizontal: 16,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginTop: 10,
  },
  emptyProductsIcon: {
    fontSize: 36,
    marginBottom: 8,
  },
  emptyProductsText: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
  },
  emptyResetBtn: {
    marginTop: 12,
    backgroundColor: '#c91f31',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 6,
  },
  emptyResetBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  gridContainer: {
    paddingHorizontal: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  gridItem: {
    width: '50%',
    paddingHorizontal: 4,
  },
  noteBox: {
    margin: 16,
    padding: 14,
    backgroundColor: '#ffffff',
    borderRadius: 10,
    borderWidth: 1,
  },
  noteTitle: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
    color: '#1e293b',
  },
  noteText: {
    fontSize: 11,
    lineHeight: 18,
    color: '#475569',
  },
  // Promotional Announcement Banner Styles
  bannerContainer: {
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
  },
  bannerImageCard: {
    height: 140,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#0f172a',
  },
  bannerImage: {
    width: '100%',
    height: '100%',
  },
  bannerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    padding: 16,
    justifyContent: 'flex-end',
  },
  bannerCard: {
    borderRadius: 14,
    padding: 16,
    shadowColor: '#c91f31',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  bannerBadgePill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 6,
  },
  bannerBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  bannerTitleText: {
    fontSize: 17,
    fontWeight: '900',
    color: '#ffffff',
    lineHeight: 22,
    marginBottom: 4,
  },
  bannerSubText: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.9)',
    lineHeight: 16,
    fontWeight: '500',
  },
  // Categories Main Section Styles
  categoriesMainSection: {
    marginTop: 6,
    marginBottom: 20,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  categoryGrid: {
    paddingHorizontal: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  categoryCard: {
    width: '50%',
    padding: 4,
  },
  categoryCardInner: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  categoryCardImageBox: {
    width: '100%',
    height: 110,
    backgroundColor: '#f8fafc',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryCardImage: {
    width: '100%',
    height: '100%',
  },
  categoryCardFallbackBox: {
    width: '100%',
    height: '100%',
    backgroundColor: '#fff0f1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryBadgePill: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  categoryBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '700',
  },
  categoryCardContent: {
    padding: 12,
  },
  categoryCardIconBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#fff0f1',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#fecdd3',
  },
  categoryCardIcon: {
    fontSize: 28,
    color: '#c91f31',
  },
  categoryCardTitle: {
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 18,
    marginBottom: 6,
    minHeight: 36,
  },
  categoryCardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 8,
    marginTop: 2,
  },
  categoryCardCount: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
  },
  categoryCardArrow: {
    fontSize: 12,
    fontWeight: '800',
  },
  categoryNavTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 8,
  },
  categoryNavThumb: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: '#f1f5f9',
  },
  // Products Main Section Navigation
  productsMainSection: {
    marginTop: 6,
  },
  categoryNavHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 12,
    gap: 12,
  },
  backToCategoriesBtn: {
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  backToCategoriesBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0f172a',
  },
  categoryNavTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  brandSectionHeading: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748b',
    paddingHorizontal: 16,
    marginBottom: 4,
    letterSpacing: 0.5,
  },
});
