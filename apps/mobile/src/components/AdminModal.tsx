import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  FlatList,
  Alert,
  Linking,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { formatCurrency } from '@hg/core';
import { generateAndShareOrderPdf } from '../services/pdf';
import { useTenantTheme } from '../theme/TenantThemeProvider';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  verifyAdminAuth,
  fetchAdminOrders,
  updateAdminOrderStatus,
  fetchAdminSettings,
  updateAdminWhatsAppNumber,
  deleteProductByCode,
  bulkDeleteAdminProducts,
  saveAdminProduct,
  fetchAdminCustomers,
  updateAdminCustomerStatus,
  deleteAdminCustomer,
  bulkDeleteAdminCustomers,
  fetchAdminBrands,
  saveAdminBrand,
  fetchAdminCategories,
  saveAdminCategory,
  deleteAdminCategory,
  bulkDeleteAdminCategories,
  fetchAdminBanners,
  saveAdminBanner,
  deleteAdminBanner,
  uploadAdminImage,
  bulkUploadAdminFile,
  bulkImportAdminProducts,
  exportAdminProducts,
  MobileStoreOrder,
  MobileStoreSettings,
  MobileAdminCustomer,
  MobileAdminCategory,
  MobileAdminBanner,
  getActiveApiUrl,
  setCustomApiUrl,
  clearAdminSession,
  resetAdminPassword,
} from '../services/admin';
import { Product } from '@hg/core';

interface AdminModalProps {
  visible: boolean;
  onClose: () => void;
  products: Product[];
  onRefreshProducts?: () => void;
}

type AdminTab = 'orders' | 'products' | 'categories' | 'customers' | 'settings';
type OrderFilter = 'all' | 'today' | 'yesterday' | 'pending' | 'shipped';
type CustomerFilter = 'all' | 'pending' | 'approved' | 'rejected';

export const AdminModal: React.FC<AdminModalProps> = ({
  visible,
  onClose,
  products,
  onRefreshProducts,
}) => {
  const { theme, brandName } = useTenantTheme();
  const insets = useSafeAreaInsets();

  // Auth State
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [passcode, setPasscode] = useState<string>('');
  const [authError, setAuthError] = useState<string>('');
  const [isAuthenticating, setIsAuthenticating] = useState<boolean>(false);

  // Forgot Passcode State
  const [isForgotModalVisible, setIsForgotModalVisible] = useState<boolean>(false);
  const [forgotRecoveryKey, setForgotRecoveryKey] = useState<string>('');
  const [forgotNewPassword, setForgotNewPassword] = useState<string>('');
  const [isResettingPass, setIsResettingPass] = useState<boolean>(false);

  // Active Tab
  const [activeTab, setActiveTab] = useState<AdminTab>('orders');

  // Orders State
  const [orders, setOrders] = useState<MobileStoreOrder[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState<boolean>(false);
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('all');
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  // Settings State
  const [storeSettings, setStoreSettings] = useState<MobileStoreSettings | null>(null);
  const [newHotline, setNewHotline] = useState<string>('');
  const [serverUrl, setServerUrl] = useState<string>(getActiveApiUrl());
  const [isSavingSettings, setIsSavingSettings] = useState<boolean>(false);

  // Product Management State
  const [productSearch, setProductSearch] = useState<string>('');
  const [isAddingProduct, setIsAddingProduct] = useState<boolean>(false);
  const [newProdCode, setNewProdCode] = useState<string>('');
  const [newProdName, setNewProdName] = useState<string>('');
  const [newProdCategory, setNewProdCategory] = useState<string>('Metal Box');
  const [newProdBrand, setNewProdBrand] = useState<string>('HG STORE');
  const [newProdSeries, setNewProdSeries] = useState<string>('');
  const [newProdColour, setNewProdColour] = useState<string>('');
  const [newProdPacking, setNewProdPacking] = useState<string>('');
  const [newProdListPrice, setNewProdListPrice] = useState<string>('');
  const [newProdWithBillDisc, setNewProdWithBillDisc] = useState<string>('0');
  const [newProdWithoutBillDisc, setNewProdWithoutBillDisc] = useState<string>('0');
  const [newProdImage, setNewProdImage] = useState<string>('');
  const [isUploadingPhoto, setIsUploadingPhoto] = useState<boolean>(false);
  const [showNewUrlInput, setShowNewUrlInput] = useState<boolean>(false);
  const [newUrlInputText, setUrlInputText] = useState<string>('');

  // Brand Management State
  const [availableBrands, setAvailableBrands] = useState<{ name: string; slug: string; icon?: string }[]>([
    { name: 'Havery Gold', slug: 'havery-gold' },
    { name: 'CONA', slug: 'cona' },
    { name: 'HI-FI', slug: 'hi-fi' },
  ]);
  const [isAddingNewBrandInline, setIsAddingNewBrandInline] = useState(false);
  const [inlineBrandName, setInlineBrandName] = useState('');
  const [isAddingNewCatInline, setIsAddingNewCatInline] = useState(false);
  const [inlineCatName, setInlineCatName] = useState('');

  // Category Management State
  const [adminCategories, setAdminCategories] = useState<MobileAdminCategory[]>([]);
  const [isLoadingCategories, setIsLoadingCategories] = useState<boolean>(false);
  const [isAddingCategory, setIsAddingCategory] = useState<boolean>(false);
  const [newCatName, setNewCatName] = useState<string>('');
  const [newCatIcon, setNewCatIcon] = useState<string>('▤');
  const [newCatImage, setNewCatImage] = useState<string>('');
  const [showNewCatUrlInput, setShowNewCatUrlInput] = useState<boolean>(false);
  const [newCatUrlText, setNewCatUrlText] = useState<string>('');
  const [editingCat, setEditingCat] = useState<MobileAdminCategory | null>(null);
  const [editCatName, setEditCatName] = useState<string>('');
  const [editCatIcon, setEditCatIcon] = useState<string>('▤');
  const [editCatImage, setEditCatImage] = useState<string>('');
  const [showEditCatUrlInput, setShowEditCatUrlInput] = useState<boolean>(false);
  const [editCatUrlText, setEditCatUrlText] = useState<string>('');
  const [isUploadingCatPhoto, setIsUploadingCatPhoto] = useState<boolean>(false);
  const [isSavingCategory, setIsSavingCategory] = useState<boolean>(false);

  const [categoriesLoaded, setCategoriesLoaded] = useState<boolean>(false);

  // Available Categories for Product forms (Dynamic from Admin)
  const availableCategories = useMemo(() => {
    if (adminCategories.length > 0) {
      return adminCategories.map((c) => c.name);
    }
    if (categoriesLoaded) {
      return [];
    }
    const list = Array.from(new Set(products.map((p) => p.categoryName).filter(Boolean))) as string[];
    return list;
  }, [adminCategories, categoriesLoaded, products]);

  // Edit Product State
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editName, setEditName] = useState<string>('');
  const [editCategory, setEditCategory] = useState<string>('');
  const [editBrand, setEditBrand] = useState<string>('');
  const [editSeries, setEditSeries] = useState<string>('');
  const [editColour, setEditColour] = useState<string>('');
  const [editPacking, setEditPacking] = useState<string>('');
  const [editListPrice, setEditListPrice] = useState<string>('');
  const [editWithBillDisc, setEditWithBillDisc] = useState<string>('0');
  const [editWithoutBillDisc, setEditWithoutBillDisc] = useState<string>('0');
  const [editProdImage, setEditProdImage] = useState<string>('');
  const [showEditUrlInput, setShowEditUrlInput] = useState<boolean>(false);
  const [editUrlInputText, setEditUrlInputText] = useState<string>('');
  const [isSavingEdit, setIsSavingEdit] = useState<boolean>(false);

  // Bulk Product State
  const [isBulkDrawerOpen, setIsBulkDrawerOpen] = useState<boolean>(false);
  const [bulkMode, setBulkMode] = useState<'file' | 'online'>('file');
  const [bulkOnlineText, setBulkOnlineText] = useState<string>('');
  const [bulkParsedProducts, setBulkParsedProducts] = useState<any[]>([]);
  const [isImportingBulk, setIsImportingBulk] = useState<boolean>(false);
  const [isDownloadingTemplate, setIsDownloadingTemplate] = useState<boolean>(false);
  const [isExportingCatalog, setIsExportingCatalog] = useState<boolean>(false);
  const [bulkImportMode, setBulkImportMode] = useState<'skip' | 'update'>('skip');

  // Banner Management State
  const [adminBanners, setAdminBanners] = useState<MobileAdminBanner[]>([]);
  const [bannerTitle, setBannerTitle] = useState<string>('Havery Gold Modular Range 2026');
  const [bannerSubtitle, setBannerSubtitle] = useState<string>('Special Wholesale Margin: Flat 62% Off on Modular Switches & Metal Boxes');
  const [bannerBadge, setBannerBadge] = useState<string>('⚡ SPECIAL WHOLESALE OFFER');
  const [bannerImageUrl, setBannerImageUrl] = useState<string>('');
  const [showBannerUrlInput, setShowBannerUrlInput] = useState<boolean>(false);
  const [bannerUrlText, setBannerUrlText] = useState<string>('');
  const [isUploadingBannerPhoto, setIsUploadingBannerPhoto] = useState<boolean>(false);
  const [bannerIsActive, setBannerIsActive] = useState<boolean>(true);
  const [isSavingBanner, setIsSavingBanner] = useState<boolean>(false);

  // Customers State
  const [customers, setCustomers] = useState<MobileAdminCustomer[]>([]);
  const [isLoadingCustomers, setIsLoadingCustomers] = useState<boolean>(false);
  const [customerFilter, setCustomerFilter] = useState<CustomerFilter>('all');
  const [updatingCustId, setUpdatingCustId] = useState<string | null>(null);

  // Bulk Selection States (Products, Categories, Customers)
  const [isProductSelectMode, setIsProductSelectMode] = useState<boolean>(false);
  const [selectedProductCodes, setSelectedProductCodes] = useState<string[]>([]);
  const [isDeletingBulkProducts, setIsDeletingBulkProducts] = useState<boolean>(false);

  const [isCategorySelectMode, setIsCategorySelectMode] = useState<boolean>(false);
  const [selectedCategoryNames, setSelectedCategoryNames] = useState<string[]>([]);
  const [isDeletingBulkCategories, setIsDeletingBulkCategories] = useState<boolean>(false);

  const [isCustomerSelectMode, setIsCustomerSelectMode] = useState<boolean>(false);
  const [selectedCustomerIds, setSelectedCustomerIds] = useState<string[]>([]);
  const [isDeletingBulkCustomers, setIsDeletingBulkCustomers] = useState<boolean>(false);

  // Load Data once Authenticated
  const loadDashboardData = useCallback(async () => {
    setIsLoadingOrders(true);
    setIsLoadingCustomers(true);
    setIsLoadingCategories(true);
    try {
      const [fetchedOrders, fetchedSettings, fetchedCustomers, fetchedBrands, fetchedCats, fetchedBanners] =
        await Promise.allSettled([
          fetchAdminOrders(),
          fetchAdminSettings(),
          fetchAdminCustomers(),
          fetchAdminBrands(),
          fetchAdminCategories(),
          fetchAdminBanners(),
        ]);

      if (fetchedOrders.status === 'fulfilled') {
        setOrders(fetchedOrders.value);
      }
      if (fetchedSettings.status === 'fulfilled') {
        setStoreSettings(fetchedSettings.value);
        setNewHotline(fetchedSettings.value.whatsappNumber);
      }
      if (fetchedCustomers.status === 'fulfilled') {
        setCustomers(fetchedCustomers.value);
      }
      if (fetchedBrands.status === 'fulfilled' && fetchedBrands.value.length > 0) {
        setAvailableBrands(fetchedBrands.value);
      }
      if (fetchedCats.status === 'fulfilled') {
        setAdminCategories(fetchedCats.value);
        setCategoriesLoaded(true);
      }
      if (fetchedBanners.status === 'fulfilled' && fetchedBanners.value.length > 0) {
        setAdminBanners(fetchedBanners.value);
        const b = fetchedBanners.value[0];
        if (b) {
          setBannerTitle(b.title || '');
          setBannerSubtitle(b.subtitle || '');
          setBannerBadge(b.badge || '⚡ SPECIAL OFFER');
          setBannerImageUrl(b.imageUrl || '');
          setBannerIsActive(b.isActive !== undefined ? b.isActive : true);
        }
      }
    } catch (err) {
      console.warn('Dashboard load error:', err);
    } finally {
      setIsLoadingOrders(false);
      setIsLoadingCustomers(false);
      setIsLoadingCategories(false);
    }
  }, []);

  const handleSaveInlineBrand = async () => {
    if (!inlineBrandName.trim()) {
      Alert.alert('Required', 'Please enter a brand name.');
      return;
    }
    const clean = inlineBrandName.trim();
    const ok = await saveAdminBrand(clean);
    if (ok) {
      setAvailableBrands((prev) => [...prev, { name: clean, slug: clean.toLowerCase() }]);
      if (editingProduct) {
        setEditBrand(clean);
      } else {
        setNewProdBrand(clean);
      }
      setInlineBrandName('');
      setIsAddingNewBrandInline(false);
      Alert.alert('Brand Added', `Brand "${clean}" has been added and selected.`);
    } else {
      Alert.alert('Error', 'Could not save brand. Check network connection.');
    }
  };

  const handleSaveInlineCategory = async () => {
    if (!inlineCatName.trim()) {
      Alert.alert('Required', 'Please enter a category name.');
      return;
    }
    const clean = inlineCatName.trim();
    const ok = await saveAdminCategory({ name: clean, icon: '▤' });
    if (ok) {
      setAdminCategories((prev) => [...prev, { name: clean, slug: clean.toLowerCase().replace(/[^a-z0-9]+/g, '-'), icon: '▤' }]);
      if (editingProduct) {
        setEditCategory(clean);
      } else {
        setNewProdCategory(clean);
      }
      setInlineCatName('');
      setIsAddingNewCatInline(false);
      Alert.alert('Category Added', `Category "${clean}" has been added and selected.`);
    } else {
      Alert.alert('Error', 'Could not save category. Check network connection.');
    }
  };

  useEffect(() => {
    if (visible && isAuthenticated) {
      loadDashboardData();
    }
  }, [visible, isAuthenticated, loadDashboardData]);

  // Handle Passcode Submission
  const handleLogin = async () => {
    if (!passcode.trim()) {
      setAuthError('Please enter the admin passcode.');
      return;
    }
    setIsAuthenticating(true);
    setAuthError('');

    try {
      const ok = await verifyAdminAuth(passcode.trim());
      if (ok) {
        setIsAuthenticated(true);
        setPasscode('');
        loadDashboardData();
      } else {
        setAuthError('Invalid passcode. Please try again.');
      }
    } catch {
      setAuthError('Connection error. Check your server address.');
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleLogout = () => {
    clearAdminSession();
    setIsAuthenticated(false);
    setPasscode('');
    setAuthError('');
  };

  const handleResetPasswordMobile = async () => {
    if (!forgotRecoveryKey.trim()) {
      Alert.alert('Recovery Key Required', 'Please enter your configured Master Recovery Key.');
      return;
    }
    if (!forgotNewPassword || forgotNewPassword.trim().length < 8) {
      Alert.alert('Password Too Short', 'New password must be at least 8 characters.');
      return;
    }

    setIsResettingPass(true);
    try {
      const res = await resetAdminPassword(forgotRecoveryKey.trim(), forgotNewPassword.trim());
      if (res.success) {
        Alert.alert('Passcode Reset Successful!', 'Your admin passcode has been updated. Please log in with your new passcode.');
        setPasscode(forgotNewPassword.trim());
        setIsForgotModalVisible(false);
        setForgotRecoveryKey('');
        setForgotNewPassword('');
      } else {
        Alert.alert('Reset Failed', res.error || 'Invalid Master Recovery Key.');
      }
    } catch {
      Alert.alert('Error', 'Unable to connect to server to reset passcode.');
    } finally {
      setIsResettingPass(false);
    }
  };

  // Status Update Handler
  const handleUpdateStatus = async (orderId: string, status: MobileStoreOrder['status']) => {
    setUpdatingOrderId(orderId);
    try {
      const success = await updateAdminOrderStatus(orderId, status);
      if (success) {
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId || o.orderNumber === orderId ? { ...o, status } : o))
        );
      } else {
        Alert.alert('Error', 'Failed to update order status.');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Network error.');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  // WhatsApp Call & Message Customer
  const handleCallCustomer = (phone: string) => {
    const cleanPhone = phone.replace(/[^0-9+]/g, '');
    if (!cleanPhone) {
      Alert.alert('No Phone', 'No customer phone number available.');
      return;
    }
    Linking.openURL(`tel:${cleanPhone}`).catch(() => {
      Alert.alert('Error', 'Unable to open phone dialer.');
    });
  };

  const handleWhatsAppCustomer = (order: MobileStoreOrder) => {
    const cleanPhone = order.customerPhone.replace(/[^0-9]/g, '');
    if (!cleanPhone) {
      Alert.alert('No Phone', 'No customer phone number available.');
      return;
    }
    const message = `Hello ${order.customerName},\nThis is regarding your ${brandName} Order #${order.orderNumber} for ${formatCurrency(order.grandTotal, '₹')}.\nStatus: ${order.status.toUpperCase()}.`;
    const url = `whatsapp://send?phone=${cleanPhone}&text=${encodeURIComponent(message)}`;
    Linking.openURL(url).catch(() => {
      Linking.openURL(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`).catch(() => {
        Alert.alert('Error', 'WhatsApp is not installed.');
      });
    });
  };

  // Print / Share Slip (A6 / A5 Paper Saver)
  const handlePrintSlip = (order: MobileStoreOrder) => {
    Alert.alert(
      'Print / Share Paper Size',
      'Select paper size for order slip (saves paper):',
      [
        {
          text: '📄 A6 Slip (Saves 75% Paper)',
          onPress: () => doShareAdminSlip(order, 'A6'),
        },
        {
          text: '📑 A5 Half Sheet (Saves 50% Paper)',
          onPress: () => doShareAdminSlip(order, 'A5'),
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const doShareAdminSlip = async (order: MobileStoreOrder, paperSize: 'A6' | 'A5') => {
    try {
      await generateAndShareOrderPdf({
        brandName,
        primaryColor: theme.primaryColor,
        orderNumber: order.orderNumber,
        orderDate: order.createdAt,
        billingMode: order.billingMode || (Number(order.gstTotal) > 0 ? 'with_bill' : 'without_bill'),
        customerName: order.customerName,
        customerCode: order.customerCode,
        customerPhone: order.customerPhone,
        customerTtNumber: order.customerTtNumber,
        customerAddress: order.customerAddress,
        customerGstin: order.customerGstin,
        items: order.items || [],
        subtotal: order.subtotal || 0,
        gstTotal: order.gstTotal || 0,
        grandTotal: order.grandTotal || 0,
        currencySymbol: '₹',
        supportPhone: storeSettings?.whatsappNumber,
        paperSize,
      });
    } catch (err: any) {
      Alert.alert('Slip Notice', err.message || 'Could not generate bill slip.');
    }
  };

  // Save Hotline Settings
  const handleSaveHotline = async () => {
    const clean = newHotline.replace(/[^0-9]/g, '');
    if (clean.length < 10) {
      Alert.alert('Invalid Number', 'Please enter a valid phone number (e.g. 919876543210).');
      return;
    }
    setIsSavingSettings(true);
    try {
      const ok = await updateAdminWhatsAppNumber(clean);
      if (ok) {
        setStoreSettings((prev) => (prev ? { ...prev, whatsappNumber: clean } : null));
        Alert.alert('Hotline Saved', `Store WhatsApp number updated to +${clean}.`);
      } else {
        Alert.alert('Error', 'Failed to save hotline number.');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Connection error.');
    } finally {
      setIsSavingSettings(false);
    }
  };

  // Save Server URL
  const handleSaveServerUrl = () => {
    if (!serverUrl.trim()) return;
    try {
      setCustomApiUrl(serverUrl.trim());
      Alert.alert('Server Configured', `API URL set to: ${getActiveApiUrl()}`);
      loadDashboardData();
    } catch (err: any) {
      Alert.alert('Invalid Server URL', err?.message || 'Enter a valid server URL.');
    }
  };

  // Delete Product
  const handleDeleteProduct = (code: string, name: string) => {
    Alert.alert('Delete Product', `Are you sure you want to delete "${name}" (${code})?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const ok = await deleteProductByCode(code);
            if (ok) {
              Alert.alert('Deleted', `Product ${code} has been deleted.`);
              onRefreshProducts?.();
            } else {
              Alert.alert('Error', 'Failed to delete product.');
            }
          } catch (err: any) {
            Alert.alert('Error', err.message || 'Network error.');
          }
        },
      },
    ]);
  };

  // Bulk Delete Products
  const handleBulkDeleteProducts = () => {
    if (selectedProductCodes.length === 0) return;
    Alert.alert(
      'Delete Selected Products',
      `Are you sure you want to PERMANENTLY delete ${selectedProductCodes.length} selected product(s)? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: `Delete (${selectedProductCodes.length})`,
          style: 'destructive',
          onPress: async () => {
            setIsDeletingBulkProducts(true);
            try {
              const ok = await bulkDeleteAdminProducts(selectedProductCodes);
              if (ok) {
                Alert.alert('Deleted', `${selectedProductCodes.length} product(s) deleted from catalog.`);
                setSelectedProductCodes([]);
                setIsProductSelectMode(false);
                onRefreshProducts?.();
              } else {
                Alert.alert('Error', 'Failed to delete selected products.');
              }
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Network error.');
            } finally {
              setIsDeletingBulkProducts(false);
            }
          },
        },
      ]
    );
  };

  // Open Edit Product
  const handleOpenEditProduct = (p: Product) => {
    setEditingProduct(p);
    setEditName(p.name);
    setEditCategory(p.categoryName || 'General');
    setEditBrand((p as any).brand || 'HG STORE');
    setEditSeries((p as any).series || '');
    setEditColour((p as any).colour || '');
    setEditPacking((p as any).packing || '');
    setEditListPrice(String(p.listPrice || ''));
    setEditWithBillDisc(String(p.discountPct || '0'));
    setEditWithoutBillDisc(String((p as any).withoutBillDiscountPct || p.discountPct || '0'));
    setEditProdImage((p.images && p.images.length > 0 ? p.images[0] : '') || '');
    setShowEditUrlInput(false);
    setEditUrlInputText('');
  };

  // Photo Picker Helpers (Camera / Gallery / URL)
  const handlePickPhoto = async (isEdit: boolean, fromCamera: boolean) => {
    try {
      if (fromCamera) {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission Denied', 'Camera permission is required to take product photos.');
          return;
        }
        const result = await ImagePicker.launchCameraAsync({
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.8,
          base64: true,
        });
        if (!result.canceled && result.assets && result.assets.length > 0) {
          const asset = result.assets[0];
          if (asset && asset.uri) {
            if (isEdit) setEditProdImage(asset.uri);
            else setNewProdImage(asset.uri);

            if (asset.base64) {
              setIsUploadingPhoto(true);
              const uploadedUrl = await uploadAdminImage(asset.base64, `product-${Date.now()}.jpg`);
              setIsUploadingPhoto(false);
              if (uploadedUrl) {
                if (isEdit) setEditProdImage(uploadedUrl);
                else setNewProdImage(uploadedUrl);
              }
            }
          }
        }
      } else {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission Denied', 'Gallery access is required to select product photos.');
          return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.8,
          base64: true,
        });
        if (!result.canceled && result.assets && result.assets.length > 0) {
          const asset = result.assets[0];
          if (asset && asset.uri) {
            if (isEdit) setEditProdImage(asset.uri);
            else setNewProdImage(asset.uri);

            if (asset.base64) {
              setIsUploadingPhoto(true);
              const uploadedUrl = await uploadAdminImage(asset.base64, asset.fileName || `product-${Date.now()}.jpg`);
              setIsUploadingPhoto(false);
              if (uploadedUrl) {
                if (isEdit) setEditProdImage(uploadedUrl);
                else setNewProdImage(uploadedUrl);
              }
            }
          }
        }
      }
    } catch (err) {
      console.warn('Photo picker error:', err);
      Alert.alert('Error', 'Could not open camera or gallery.');
    }
  };

  // Category Photo Picker (Camera / Gallery)
  const handlePickCategoryPhoto = async (isEdit: boolean, fromCamera: boolean) => {
    try {
      if (fromCamera) {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission Denied', 'Camera permission is required to take category photos.');
          return;
        }
        const result = await ImagePicker.launchCameraAsync({
          allowsEditing: true,
          aspect: [4, 3],
          quality: 0.8,
          base64: true,
        });
        if (!result.canceled && result.assets && result.assets.length > 0) {
          const asset = result.assets[0];
          if (asset && asset.uri) {
            if (isEdit) setEditCatImage(asset.uri);
            else setNewCatImage(asset.uri);

            if (asset.base64) {
              setIsUploadingCatPhoto(true);
              const uploadedUrl = await uploadAdminImage(asset.base64, `category-${Date.now()}.jpg`);
              setIsUploadingCatPhoto(false);
              if (uploadedUrl) {
                if (isEdit) setEditCatImage(uploadedUrl);
                else setNewCatImage(uploadedUrl);
              }
            }
          }
        }
      } else {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission Denied', 'Gallery access is required to select category photos.');
          return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect: [4, 3],
          quality: 0.8,
          base64: true,
        });
        if (!result.canceled && result.assets && result.assets.length > 0) {
          const asset = result.assets[0];
          if (asset && asset.uri) {
            if (isEdit) setEditCatImage(asset.uri);
            else setNewCatImage(asset.uri);

            if (asset.base64) {
              setIsUploadingCatPhoto(true);
              const uploadedUrl = await uploadAdminImage(asset.base64, asset.fileName || `category-${Date.now()}.jpg`);
              setIsUploadingCatPhoto(false);
              if (uploadedUrl) {
                if (isEdit) setEditCatImage(uploadedUrl);
                else setNewCatImage(uploadedUrl);
              }
            }
          }
        }
      }
    } catch (err) {
      console.warn('Category photo picker error:', err);
      Alert.alert('Error', 'Could not open camera or gallery.');
    }
  };

  // Banner Photo Picker (Camera / Gallery)
  const handlePickBannerPhoto = async (fromCamera: boolean) => {
    try {
      if (fromCamera) {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission Denied', 'Camera permission is required to take banner photos.');
          return;
        }
        const result = await ImagePicker.launchCameraAsync({
          allowsEditing: true,
          aspect: [16, 9],
          quality: 0.85,
          base64: true,
        });
        if (!result.canceled && result.assets && result.assets.length > 0) {
          const asset = result.assets[0];
          if (asset && asset.uri) {
            setBannerImageUrl(asset.uri);
            if (asset.base64) {
              setIsUploadingBannerPhoto(true);
              const uploadedUrl = await uploadAdminImage(asset.base64, `banner-${Date.now()}.jpg`);
              setIsUploadingBannerPhoto(false);
              if (uploadedUrl) setBannerImageUrl(uploadedUrl);
            }
          }
        }
      } else {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission Denied', 'Gallery access is required to select banner photos.');
          return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect: [16, 9],
          quality: 0.85,
          base64: true,
        });
        if (!result.canceled && result.assets && result.assets.length > 0) {
          const asset = result.assets[0];
          if (asset && asset.uri) {
            setBannerImageUrl(asset.uri);
            if (asset.base64) {
              setIsUploadingBannerPhoto(true);
              const uploadedUrl = await uploadAdminImage(asset.base64, asset.fileName || `banner-${Date.now()}.jpg`);
              setIsUploadingBannerPhoto(false);
              if (uploadedUrl) setBannerImageUrl(uploadedUrl);
            }
          }
        }
      }
    } catch (err) {
      console.warn('Banner photo picker error:', err);
      Alert.alert('Error', 'Could not open camera or gallery.');
    }
  };

  // Category Management Handlers
  const handleSaveNewCategory = async () => {
    if (!newCatName.trim()) {
      Alert.alert('Category Name Required', 'Please enter a category name.');
      return;
    }
    setIsSavingCategory(true);
    try {
      const cleanName = newCatName.trim();
      const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const ok = await saveAdminCategory({
        name: cleanName,
        slug,
        icon: newCatIcon || '▤',
        imageUrl: newCatImage.trim() || undefined,
        sortOrder: adminCategories.length + 1,
      });
      if (ok) {
        Alert.alert('Category Created', `Category "${cleanName}" has been created.`);
        setNewCatName('');
        setNewCatIcon('▤');
        setNewCatImage('');
        setShowNewCatUrlInput(false);
        setNewCatUrlText('');
        setIsAddingCategory(false);
        const refreshed = await fetchAdminCategories();
        setAdminCategories(refreshed);
        setCategoriesLoaded(true);
        onRefreshProducts?.();
      } else {
        Alert.alert('Error', 'Failed to create category. Please check connection.');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Network error.');
    } finally {
      setIsSavingCategory(false);
    }
  };

  const handleOpenEditCategory = (cat: MobileAdminCategory) => {
    setEditingCat(cat);
    setEditCatName(cat.name);
    setEditCatIcon(cat.icon || '▤');
    setEditCatImage(cat.imageUrl || '');
    setShowEditCatUrlInput(false);
    setEditCatUrlText('');
  };

  const handleSaveEditCategory = async () => {
    if (!editingCat || !editCatName.trim()) {
      Alert.alert('Missing Field', 'Category name cannot be empty.');
      return;
    }
    setIsSavingCategory(true);
    try {
      const cleanName = editCatName.trim();
      const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const ok = await saveAdminCategory(
        {
          name: cleanName,
          slug,
          icon: editCatIcon || '▤',
          imageUrl: editCatImage.trim() || undefined,
          sortOrder: editingCat.sortOrder || 1,
        },
        editingCat.name
      );
      if (ok) {
        Alert.alert('Category Updated', `Category "${cleanName}" has been updated.`);
        setEditingCat(null);
        setEditCatImage('');
        const refreshed = await fetchAdminCategories();
        setAdminCategories(refreshed);
        setCategoriesLoaded(true);
        onRefreshProducts?.();
      } else {
        Alert.alert('Error', 'Failed to update category.');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Network error.');
    } finally {
      setIsSavingCategory(false);
    }
  };

  const handleDeleteCategory = (catName: string) => {
    const prodsCount = products.filter((p) => p.categoryName === catName).length;
    Alert.alert(
      'Delete Category',
      `Are you sure you want to delete category "${catName}"?${
        prodsCount > 0 ? `\n\n⚠️ Note: ${prodsCount} products are in this category.` : ''
      }`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const ok = await deleteAdminCategory(catName);
              if (ok) {
                setAdminCategories((prev) =>
                  prev.filter((c) => c.name.toLowerCase() !== catName.toLowerCase())
                );
                Alert.alert('Deleted', `Category "${catName}" has been removed.`);
                onRefreshProducts?.();
              } else {
                Alert.alert('Error', 'Could not delete category.');
              }
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Network error.');
            }
          },
        },
      ]
    );
  };

  // Bulk Delete Categories
  const handleBulkDeleteCategories = () => {
    if (selectedCategoryNames.length === 0) return;
    Alert.alert(
      'Delete Selected Categories',
      `Are you sure you want to delete ${selectedCategoryNames.length} selected category(ies)?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: `Delete (${selectedCategoryNames.length})`,
          style: 'destructive',
          onPress: async () => {
            setIsDeletingBulkCategories(true);
            try {
              const ok = await bulkDeleteAdminCategories(selectedCategoryNames);
              if (ok) {
                setAdminCategories((prev) =>
                  prev.filter(
                    (c) =>
                      !selectedCategoryNames.some(
                        (n) => n.toLowerCase() === c.name.toLowerCase()
                      )
                  )
                );
                Alert.alert(
                  'Deleted',
                  `${selectedCategoryNames.length} category(ies) removed.`
                );
                setSelectedCategoryNames([]);
                setIsCategorySelectMode(false);
                onRefreshProducts?.();
              } else {
                Alert.alert('Error', 'Failed to delete selected categories.');
              }
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Network error.');
            } finally {
              setIsDeletingBulkCategories(false);
            }
          },
        },
      ]
    );
  };

  // Banner Management Handler
  const handleSaveBanner = async () => {
    if (!bannerTitle.trim()) {
      Alert.alert('Title Required', 'Please enter a banner title.');
      return;
    }
    setIsSavingBanner(true);
    try {
      const ok = await saveAdminBanner({
        id: adminBanners[0]?.id || 'banner-1',
        title: bannerTitle.trim(),
        subtitle: bannerSubtitle.trim(),
        badge: bannerBadge.trim(),
        imageUrl: bannerImageUrl.trim(),
        isActive: bannerIsActive,
      });
      if (ok) {
        Alert.alert('Banner Saved', 'Promotional announcement banner updated successfully.');
        const refreshed = await fetchAdminBanners();
        if (refreshed.length > 0) setAdminBanners(refreshed);
      } else {
        Alert.alert('Error', 'Could not save banner.');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Network error.');
    } finally {
      setIsSavingBanner(false);
    }
  };

  // Bulk Upload Handlers
  const handleDownloadExcelTemplate = async () => {
    setIsDownloadingTemplate(true);
    try {
      const downloadUrl = `${getActiveApiUrl()}/api/products/bulk?format=xlsx`;
      const localUri = `${FileSystem.cacheDirectory || FileSystem.documentDirectory}havery_gold_products_template.xlsx`;

      const downloadRes = await FileSystem.downloadAsync(downloadUrl, localUri);
      if (downloadRes.status === 200) {
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(downloadRes.uri, {
            mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            dialogTitle: 'Download / Share Havery Gold Excel Template',
            UTI: 'com.microsoft.excel.xlsx',
          });
        } else {
          Alert.alert('Saved', 'Template downloaded to device cache.');
        }
      } else {
        Alert.alert('Download Failed', 'Could not fetch template from server.');
      }
    } catch (err: any) {
      console.warn('Template download error:', err);
      Linking.openURL(`${getActiveApiUrl()}/api/products/bulk?format=xlsx`).catch(() => {
        Alert.alert('Error', 'Could not open download link.');
      });
    } finally {
      setIsDownloadingTemplate(false);
    }
  };

  const handleExportCatalog = async (format: 'xlsx' | 'csv' = 'xlsx') => {
    setIsExportingCatalog(true);
    try {
      const result = await exportAdminProducts(format);
      if (!result.success) {
        Alert.alert('Export Failed', result.error || 'Could not export products catalog.');
      }
    } catch (err: any) {
      Alert.alert('Export Error', err.message || 'Could not export products catalog.');
    } finally {
      setIsExportingCatalog(false);
    }
  };

  const handlePickExcelFile = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: [
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'application/vnd.ms-excel',
          'text/csv',
          'text/comma-separated-values',
          '*/*',
        ],
        copyToCacheDirectory: true,
      });

      if (!res.canceled && res.assets && res.assets.length > 0) {
        const asset = res.assets[0];
        if (asset && asset.uri) {
          setIsImportingBulk(true);
          const result = await bulkUploadAdminFile(
            asset.uri,
            asset.name || 'products.xlsx',
            asset.mimeType,
            bulkImportMode
          );
          setIsImportingBulk(false);

          if (result.success) {
            Alert.alert(
              'Import Result',
              result.message || `Successfully processed ${result.count} products!`
            );
            setIsBulkDrawerOpen(false);
            onRefreshProducts?.();
          } else {
            Alert.alert('Import Failed', result.error || 'Could not parse Excel file.');
          }
        }
      }
    } catch (err: any) {
      setIsImportingBulk(false);
      console.warn('Document picker error:', err);
      Alert.alert('Error', 'Could not pick document: ' + (err.message || 'Unknown error'));
    }
  };

  const handleParseMobileOnlineText = () => {
    if (!bulkOnlineText.trim()) {
      Alert.alert('Empty Input', 'Please paste rows copied from Excel.');
      return;
    }
    const lines = bulkOnlineText.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const parsed: any[] = [];

    const firstLine = lines[0] || '';
    const firstCols = firstLine.toLowerCase();
    const hasHeader = firstCols.includes('code') || firstCols.includes('name') || firstCols.includes('category');
    const startIdx = hasHeader ? 1 : 0;

    for (let i = startIdx; i < lines.length; i++) {
      const line = lines[i];
      if (!line) continue;
      const cols = line.includes('\t')
        ? line.split('\t').map((c) => c.trim().replace(/^"|"$/g, ''))
        : line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));

      if (cols.length >= 3) {
        let categoryName = 'Metal Box';
        let brand = 'Havery Gold';
        let series = '';
        let code = '';
        let name = '';
        let colour = '';
        let packing = '';
        let listPrice = 100;
        let discountPct = 0;
        let withoutBillDiscountPct: number | undefined = undefined;
        let gstRate = 18;
        let photoUrl = '';
        let description = '';

        if (cols.length >= 8) {
          // Check if format includes Series (13 cols): Category, Brand, Series, Code, Name, Colour, Packing, ListPrice...
          const hasSeriesCol = cols.length >= 9 && !isNaN(parseFloat(cols[7] || '')) && isNaN(parseFloat(cols[4] || ''));
          if (hasSeriesCol) {
            categoryName = cols[0] || 'Metal Box';
            brand = cols[1] || 'Havery Gold';
            series = cols[2] || '';
            code = cols[3] || '';
            name = cols[4] || '';
            colour = cols[5] || '';
            packing = cols[6] || '';
            listPrice = parseFloat(cols[7] || '0') || 0;
            discountPct = parseFloat(cols[8] || '0') || 0;
            if (cols[9]) withoutBillDiscountPct = parseFloat(cols[9]);
            if (cols[10]) gstRate = parseFloat(cols[10]) || 18;
            if (cols[11]) photoUrl = cols[11];
            if (cols[12]) description = cols[12];
          } else {
            // Standard 12 cols: Category, Brand, Code, Name, Colour, Packing, ListPrice...
            categoryName = cols[0] || 'Metal Box';
            brand = cols[1] || 'Havery Gold';
            code = cols[2] || '';
            name = cols[3] || '';
            colour = cols[4] || '';
            packing = cols[5] || '';
            listPrice = parseFloat(cols[6] || '0') || 0;
            discountPct = parseFloat(cols[7] || '0') || 0;
            if (cols[8]) withoutBillDiscountPct = parseFloat(cols[8]);
            if (cols[9]) gstRate = parseFloat(cols[9]) || 18;
            if (cols[10]) photoUrl = cols[10];
            if (cols[11]) description = cols[11];
          }
        } else {
          // Fallback legacy shorthand: Code, Category, Name, ListPrice, DiscountPct, GstRate
          code = cols[0] || '';
          categoryName = cols[1] || 'Metal Box';
          name = cols[2] || '';
          listPrice = parseFloat(cols[3] || '0') || 0;
          discountPct = parseFloat(cols[4] || '0') || 0;
          gstRate = parseFloat(cols[5] || '18') || 18;
        }

        if (code && name && listPrice > 0) {
          parsed.push({
            code: code.toUpperCase(),
            categoryName,
            brand,
            series: series || undefined,
            name,
            colour,
            packing,
            listPrice,
            discountPct,
            withoutBillDiscountPct,
            gstRate,
            icon: '▣',
            images: photoUrl ? [photoUrl] : [],
            description,
          });
        }
      }
    }

    if (parsed.length === 0) {
      Alert.alert('Parse Failed', 'Could not parse valid product rows. Please check format.');
      return;
    }

    setBulkParsedProducts(parsed);
  };

  const handleExecuteMobileOnlineBulkImport = async () => {
    if (bulkParsedProducts.length === 0) {
      Alert.alert('No Products', 'Please paste and parse products first.');
      return;
    }

    setIsImportingBulk(true);
    try {
      const result = await bulkImportAdminProducts(bulkParsedProducts, bulkImportMode);
      if (result.success) {
        Alert.alert(
          'Import Result',
          result.message || `Successfully processed ${result.count || bulkParsedProducts.length} products!`
        );
        setIsBulkDrawerOpen(false);
        setBulkParsedProducts([]);
        setBulkOnlineText('');
        onRefreshProducts?.();
      } else {
        Alert.alert('Import Failed', result.error || 'Server error importing products.');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Network error.');
    } finally {
      setIsImportingBulk(false);
    }
  };

  // Save Product Edit
  const handleSaveEditProduct = async () => {
    if (!editingProduct) return;
    if (!editName.trim() || !editListPrice.trim()) {
      Alert.alert('Missing Fields', 'Product Name and List Price are required.');
      return;
    }

    setIsSavingEdit(true);
    try {
      const payload = {
        code: editingProduct.code,
        name: editName.trim(),
        categoryName: editCategory.trim() || 'General',
        brand: editBrand.trim() || 'HG STORE',
        series: editSeries.trim() || undefined,
        colour: editColour.trim(),
        packing: editPacking.trim(),
        listPrice: Number(editListPrice) || 0,
        discountPct: Number(editWithBillDisc) || 0,
        withoutBillDiscountPct: Number(editWithoutBillDisc) || 0,
        gstRate: 18,
        images: editProdImage ? [editProdImage] : editingProduct.images || [],
      };

      const ok = await saveAdminProduct(payload);
      if (ok) {
        Alert.alert('Product Updated', `Product ${editingProduct.code} was successfully updated.`);
        setEditingProduct(null);
        setEditProdImage('');
        onRefreshProducts?.();
      } else {
        Alert.alert('Error', 'Failed to update product.');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Connection error.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Add Product
  const handleAddProduct = async () => {
    if (!newProdCode.trim() || !newProdName.trim() || !newProdListPrice.trim()) {
      Alert.alert('Missing Fields', 'Please enter Code, Name, and List Price.');
      return;
    }
    try {
      const productPayload = {
        code: newProdCode.trim().toUpperCase(),
        name: newProdName.trim(),
        categoryName: newProdCategory.trim(),
        brand: newProdBrand.trim() || 'HG STORE',
        series: newProdSeries.trim() || undefined,
        colour: newProdColour.trim(),
        packing: newProdPacking.trim(),
        listPrice: Number(newProdListPrice) || 0,
        discountPct: Number(newProdWithBillDisc) || 0,
        withoutBillDiscountPct: Number(newProdWithoutBillDisc) || 0,
        gstRate: 18,
        images: newProdImage ? [newProdImage] : [],
      };

      const ok = await saveAdminProduct(productPayload);
      if (ok) {
        Alert.alert('Product Added', `Product ${productPayload.code} created successfully.`);
        setIsAddingProduct(false);
        setNewProdCode('');
        setNewProdName('');
        setNewProdBrand('HG STORE');
        setNewProdSeries('');
        setNewProdColour('');
        setNewProdPacking('');
        setNewProdListPrice('');
        setNewProdImage('');
        onRefreshProducts?.();
      } else {
        Alert.alert('Error', 'Failed to add product.');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Connection error.');
    }
  };

  // Customer Management Handlers
  const handleUpdateCustomer = async (customerId: string, status: 'approved' | 'rejected') => {
    setUpdatingCustId(customerId);
    try {
      const ok = await updateAdminCustomerStatus(customerId, status);
      if (ok) {
        setCustomers((prev) =>
          prev.map((c) => (c.id === customerId ? { ...c, status } : c))
        );
        Alert.alert('Status Updated', `Customer registration marked as ${status.toUpperCase()}.`);
      } else {
        Alert.alert('Error', 'Failed to update customer status.');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Connection error.');
    } finally {
      setUpdatingCustId(null);
    }
  };

  const handleSendCustomerWhatsApp = (c: MobileAdminCustomer) => {
    const cleanPhone = c.phone.replace(/[^0-9]/g, '');
    const message = `Hello ${c.name},\nYour ${brandName} wholesale account has been APPROVED! 🎉\n\nAccount Details:\n• Customer Code: ${c.customerCode || 'N/A'}\n• Mobile: ${c.phone}\n• GSTIN: ${c.gstin || 'N/A'}\n\nYou can now log in to the ${brandName} app using your registered mobile number and password.`;
    Linking.openURL(`whatsapp://send?phone=${cleanPhone}&text=${encodeURIComponent(message)}`).catch(() => {
      Linking.openURL(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`);
    });
  };

  const handleDeleteCustomer = (customerId: string, name: string) => {
    Alert.alert('Delete Customer', `Are you sure you want to delete "${name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const ok = await deleteAdminCustomer(customerId);
            if (ok) {
              setCustomers((prev) => prev.filter((c) => c.id !== customerId));
            }
          } catch {
            Alert.alert('Error', 'Unable to delete customer.');
          }
        },
      },
    ]);
  };

  // Bulk Delete Customers
  const handleBulkDeleteCustomers = () => {
    if (selectedCustomerIds.length === 0) return;
    Alert.alert(
      'Delete Selected Customers',
      `Are you sure you want to PERMANENTLY delete ${selectedCustomerIds.length} customer account(s)?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: `Delete (${selectedCustomerIds.length})`,
          style: 'destructive',
          onPress: async () => {
            setIsDeletingBulkCustomers(true);
            try {
              const ok = await bulkDeleteAdminCustomers(selectedCustomerIds);
              if (ok) {
                setCustomers((prev) =>
                  prev.filter((c) => !selectedCustomerIds.includes(c.id))
                );
                Alert.alert(
                  'Deleted',
                  `${selectedCustomerIds.length} customer account(s) deleted.`
                );
                setSelectedCustomerIds([]);
                setIsCustomerSelectMode(false);
              } else {
                Alert.alert('Error', 'Failed to delete selected customers.');
              }
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Network error.');
            } finally {
              setIsDeletingBulkCustomers(false);
            }
          },
        },
      ]
    );
  };

  // Filter Orders
  const filteredOrders = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const yesterdayStr = yesterday.toISOString().slice(0, 10);

    return orders.filter((o) => {
      const orderDate = (o.createdAt || '').slice(0, 10);
      if (orderFilter === 'today') return orderDate === todayStr;
      if (orderFilter === 'yesterday') return orderDate === yesterdayStr;
      if (orderFilter === 'pending') return o.status === 'pending';
      if (orderFilter === 'shipped') return o.status === 'shipped' || o.status === 'delivered';
      return true;
    });
  }, [orders, orderFilter]);

  // Today's Orders Sum
  const todayStats = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const todayOrders = orders.filter((o) => (o.createdAt || '').slice(0, 10) === todayStr);
    const totalVal = todayOrders.reduce((sum, o) => sum + (Number(o.grandTotal) || 0), 0);
    return { count: todayOrders.length, value: totalVal };
  }, [orders]);

  // Filtered Products for Catalog tab
  const filteredCatalog = useMemo(() => {
    const q = productSearch.toLowerCase().trim();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        (p.categoryName && p.categoryName.toLowerCase().includes(q))
    );
  }, [products, productSearch]);

  // Filtered Customers
  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      if (customerFilter === 'pending') return c.status === 'pending';
      if (customerFilter === 'approved') return c.status === 'approved';
      if (customerFilter === 'rejected') return c.status === 'rejected';
      return true;
    });
  }, [customers, customerFilter]);

  const pendingCustomersCount = customers.filter((c) => c.status === 'pending').length;

  if (!visible) return null;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Passcode Unlock Barrier */}
        {!isAuthenticated ? (
          <ScrollView
            style={styles.authScrollView}
            contentContainerStyle={[
              styles.authContainer,
              {
                paddingTop: Math.max(insets.top + 20, 36),
                paddingBottom: Math.max(insets.bottom + 24, 36),
              },
            ]}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.authCard}>
              <View style={[styles.authIconCircle, { backgroundColor: theme.primaryColor }]}>
                <Text style={styles.authIconText}>👑</Text>
              </View>
              <Text style={styles.authTitle}>{brandName} Admin</Text>
              <Text style={styles.authSubtitle}>Mobile Store Management Portal</Text>

              <View style={styles.authInputContainer}>
                <Text style={styles.authInputLabel}>Enter Admin Passcode:</Text>
                <TextInput
                  style={styles.authInput}
                  placeholder="Enter Admin Passcode"
                  placeholderTextColor="#94a3b8"
                  secureTextEntry
                  value={passcode}
                  onChangeText={setPasscode}
                  autoCapitalize="none"
                  onSubmitEditing={handleLogin}
                />
              </View>

              {authError ? <Text style={styles.authErrorText}>{authError}</Text> : null}

              <TouchableOpacity
                style={[styles.authLoginBtn, { backgroundColor: theme.primaryColor }]}
                onPress={handleLogin}
                activeOpacity={0.8}
                disabled={isAuthenticating}
              >
                {isAuthenticating ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.authLoginBtnText}>Unlock Admin Mode 🔓</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={{ paddingVertical: 8, marginBottom: 8 }}
                onPress={() => setIsForgotModalVisible(!isForgotModalVisible)}
              >
                <Text style={{ fontSize: 12, color: '#38bdf8', fontWeight: '700', textAlign: 'center' }}>
                  {isForgotModalVisible ? '✕ Cancel Passcode Reset' : '🔑 Forgot Passcode / Reset Key?'}
                </Text>
              </TouchableOpacity>

              {isForgotModalVisible && (
                <View style={{ width: '100%', backgroundColor: '#1e293b', borderRadius: 12, padding: 14, marginBottom: 16, borderWidth: 1, borderColor: '#334155' }}>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: '#f8fafc', marginBottom: 6 }}>
                    Master Key Passcode Reset
                  </Text>
                  <Text style={{ fontSize: 11, color: '#94a3b8', marginBottom: 10, lineHeight: 16 }}>
                    Enter Master Recovery Key to set a new admin passcode:
                  </Text>

                  <TextInput
                    style={[styles.authInput, { marginBottom: 10, backgroundColor: '#0f172a', color: '#ffffff', borderColor: '#475569' }]}
                    placeholder="Master Recovery Key"
                    placeholderTextColor="#64748b"
                    secureTextEntry
                    value={forgotRecoveryKey}
                    onChangeText={setForgotRecoveryKey}
                  />

                  <TextInput
                    style={[styles.authInput, { marginBottom: 12, backgroundColor: '#0f172a', color: '#ffffff', borderColor: '#475569' }]}
                    placeholder="Enter New Passcode"
                    placeholderTextColor="#64748b"
                    value={forgotNewPassword}
                    onChangeText={setForgotNewPassword}
                  />

                  <TouchableOpacity
                    style={{ backgroundColor: '#0284c7', paddingVertical: 10, borderRadius: 8, alignItems: 'center' }}
                    onPress={handleResetPasswordMobile}
                    disabled={isResettingPass}
                  >
                    {isResettingPass ? (
                      <ActivityIndicator color="#ffffff" />
                    ) : (
                      <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 13 }}>Set New Passcode Now</Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}

              <TouchableOpacity style={styles.authCloseBtn} onPress={onClose}>
                <Text style={styles.authCloseBtnText}>← Return to Customer App</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        ) : (
          /* Main Admin Control Center */
          <View style={styles.adminMain}>
            {/* Top Bar */}
            <View style={[styles.topBar, { borderBottomColor: theme.borderColor, paddingTop: Math.max(insets.top + 8, 16) }]}>
              <View style={styles.topBarTitleRow}>
                <View style={[styles.adminBadge, { backgroundColor: theme.primaryColor }]}>
                  <Text style={styles.adminBadgeText}>ADMIN</Text>
                </View>
                <Text style={styles.topBarTitle}>{brandName} Portal</Text>
              </View>
              <View style={styles.topBarActions}>
                <TouchableOpacity
                  style={styles.refreshBtn}
                  onPress={loadDashboardData}
                  disabled={isLoadingOrders}
                >
                  <Text style={styles.refreshBtnText}>{isLoadingOrders ? '⏳' : '🔄 Refresh'}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
                  <Text style={styles.logoutBtnText}>🔒</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
                  <Text style={styles.closeBtnText}>✕</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Quick Metrics Header */}
            <View style={styles.metricsBar}>
              <View style={styles.metricCard}>
                <Text style={styles.metricLabel}>TODAY'S ORDERS</Text>
                <Text style={styles.metricValue}>
                  {formatCurrency(todayStats.value, '₹')}{' '}
                  <Text style={styles.metricSub}>({todayStats.count} orders)</Text>
                </Text>
              </View>
              <View style={[styles.metricCard, { borderLeftWidth: 1, borderLeftColor: '#e2e8f0' }]}>
                <Text style={styles.metricLabel}>LIVE WHATSAPP</Text>
                <Text style={styles.metricValue}>
                  +{storeSettings?.whatsappNumber || '919876543210'}
                </Text>
              </View>
            </View>

            {/* Tab Navigation */}
            <View style={styles.tabsBarWrapper}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.tabsBar}
              >
                <TouchableOpacity
                  style={[styles.tabItem, activeTab === 'orders' && styles.tabItemActive]}
                  onPress={() => setActiveTab('orders')}
                >
                  <Text
                    style={[
                      styles.tabItemText,
                      activeTab === 'orders' && { color: theme.primaryColor, fontWeight: '700' },
                    ]}
                  >
                    📦 Orders ({orders.length})
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.tabItem, activeTab === 'products' && styles.tabItemActive]}
                  onPress={() => setActiveTab('products')}
                >
                  <Text
                    style={[
                      styles.tabItemText,
                      activeTab === 'products' && { color: theme.primaryColor, fontWeight: '700' },
                    ]}
                  >
                    🏷 Products ({products.length})
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.tabItem, activeTab === 'categories' && styles.tabItemActive]}
                  onPress={() => setActiveTab('categories')}
                >
                  <Text
                    style={[
                      styles.tabItemText,
                      activeTab === 'categories' && { color: theme.primaryColor, fontWeight: '700' },
                    ]}
                  >
                    📁 Categories ({adminCategories.length})
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.tabItem, activeTab === 'customers' && styles.tabItemActive]}
                  onPress={() => setActiveTab('customers')}
                >
                  <Text
                    style={[
                      styles.tabItemText,
                      activeTab === 'customers' && { color: theme.primaryColor, fontWeight: '700' },
                    ]}
                  >
                    👥 Users {pendingCustomersCount > 0 ? `(${pendingCustomersCount} ⏳)` : `(${customers.length})`}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.tabItem, activeTab === 'settings' && styles.tabItemActive]}
                  onPress={() => setActiveTab('settings')}
                >
                  <Text
                    style={[
                      styles.tabItemText,
                      activeTab === 'settings' && { color: theme.primaryColor, fontWeight: '700' },
                    ]}
                  >
                    ⚙️ Setup
                  </Text>
                </TouchableOpacity>
              </ScrollView>
            </View>

            {/* TAB CONTENT: ORDERS */}
            {activeTab === 'orders' && (
              <View style={styles.tabContent}>
                {/* Filter Chips */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.filterScrollView}
                  contentContainerStyle={styles.filterContainer}
                >
                  {(
                    [
                      { key: 'all', label: 'All Orders' },
                      { key: 'today', label: "Today's Orders" },
                      { key: 'yesterday', label: 'Yesterday' },
                      { key: 'pending', label: '⏳ Pending' },
                      { key: 'shipped', label: '🚚 Shipped' },
                    ] as const
                  ).map((f) => (
                    <TouchableOpacity
                      key={f.key}
                      style={[
                        styles.filterChip,
                        orderFilter === f.key && [
                          styles.filterChipActive,
                          { backgroundColor: theme.primaryColor },
                        ],
                      ]}
                      onPress={() => setOrderFilter(f.key)}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          orderFilter === f.key && styles.filterChipTextActive,
                        ]}
                      >
                        {f.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                {/* Orders List */}
                {isLoadingOrders && orders.length === 0 ? (
                  <View style={styles.centerLoading}>
                    <ActivityIndicator size="large" color={theme.primaryColor} />
                    <Text style={styles.loadingText}>Fetching live orders...</Text>
                  </View>
                ) : filteredOrders.length === 0 ? (
                  <View style={styles.emptyContainer}>
                    <Text style={styles.emptyTitle}>No Orders Found</Text>
                    <Text style={styles.emptySubtitle}>No customer orders match this filter.</Text>
                  </View>
                ) : (
                  <FlatList
                    data={filteredOrders}
                    keyExtractor={(item) => item.id || item.orderNumber}
                    contentContainerStyle={styles.ordersList}
                    renderItem={({ item }) => (
                      <View style={styles.orderCard}>
                        {/* Order Header */}
                        <View style={styles.orderCardHeader}>
                          <View>
                            <Text style={styles.orderNumberText}>#{item.orderNumber}</Text>
                            <Text style={styles.orderDateText}>
                              {item.createdAt
                                ? new Date(item.createdAt).toLocaleString('en-IN', {
                                    day: '2-digit',
                                    month: 'short',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })
                                : 'Recent'}
                            </Text>
                          </View>
                          <View
                            style={[
                              styles.billingTypeBadge,
                              {
                                backgroundColor:
                                  item.billingMode === 'with_bill' ? '#eff6ff' : '#f0fdf4',
                                borderColor:
                                  item.billingMode === 'with_bill' ? '#93c5fd' : '#86efac',
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.billingTypeBadgeText,
                                {
                                  color:
                                    item.billingMode === 'with_bill' ? '#1d4ed8' : '#15803d',
                                },
                              ]}
                            >
                              {item.billingMode === 'with_bill'
                                ? '🧾 With Bill'
                                : '📄 Without Bill'}
                            </Text>
                          </View>
                        </View>

                        {/* Customer Info */}
                        <View style={styles.customerBox}>
                          <View style={styles.customerRow}>
                            <Text style={styles.customerName}>{item.customerName}</Text>
                            {item.customerTtNumber ? (
                              <View style={styles.ttBadge}>
                                <Text style={styles.ttBadgeText}>
                                  TT: #{item.customerTtNumber}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                          <Text style={styles.customerPhone}>📞 +{item.customerPhone}</Text>
                          {item.customerAddress ? (
                            <Text style={styles.customerAddress} numberOfLines={2}>
                              📍 {item.customerAddress}
                            </Text>
                          ) : null}
                        </View>

                        {/* Items & Grand Total */}
                        <View style={styles.itemsSummaryBox}>
                          <Text style={styles.itemsSummaryText} numberOfLines={2}>
                            🛒 {item.itemsSummary}
                          </Text>
                          <Text style={styles.orderTotalText}>
                            Total:{' '}
                            <Text style={{ color: theme.primaryColor, fontWeight: '900' }}>
                              {formatCurrency(item.grandTotal, '₹')}
                            </Text>
                          </Text>
                        </View>

                        {/* Direct Action Buttons: Call & WhatsApp */}
                        <View style={styles.actionButtonsRow}>
                          <TouchableOpacity
                            style={styles.callBtn}
                            onPress={() => handleCallCustomer(item.customerPhone)}
                          >
                            <Text style={styles.callBtnText}>📞 Call Customer</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.whatsappBtn}
                            onPress={() => handleWhatsAppCustomer(item)}
                          >
                            <Text style={styles.whatsappBtnText}>💬 WhatsApp</Text>
                          </TouchableOpacity>
                        </View>

                        {/* Print / Share Slip (A6 / A5 Paper Saver) */}
                        <TouchableOpacity
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: '#f8fafc',
                            borderWidth: 1,
                            borderColor: '#cbd5e1',
                            borderRadius: 8,
                            paddingVertical: 7,
                            marginHorizontal: 12,
                            marginTop: 6,
                          }}
                          onPress={() => handlePrintSlip(item)}
                          activeOpacity={0.8}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '800', color: '#1e293b' }}>
                            🖨️ Print / Share Slip (A6 / A5 Paper Saver)
                          </Text>
                        </TouchableOpacity>

                        {/* Status Change Chips */}
                        <View style={styles.statusSection}>
                          <Text style={styles.statusLabel}>Order Status:</Text>
                          <View style={styles.statusChipsRow}>
                            {(
                              [
                                { key: 'pending', label: 'Pending', color: '#f59e0b' },
                                { key: 'confirmed', label: 'Confirmed', color: '#3b82f6' },
                                { key: 'shipped', label: 'Shipped', color: '#8b5cf6' },
                                { key: 'delivered', label: 'Delivered', color: '#10b981' },
                                { key: 'cancelled', label: 'Cancelled', color: '#ef4444' },
                              ] as const
                            ).map((st) => (
                              <TouchableOpacity
                                key={st.key}
                                style={[
                                  styles.statusChip,
                                  item.status === st.key && {
                                    backgroundColor: st.color,
                                    borderColor: st.color,
                                  },
                                ]}
                                onPress={() => handleUpdateStatus(item.id || item.orderNumber, st.key)}
                                disabled={updatingOrderId === (item.id || item.orderNumber)}
                              >
                                <Text
                                  style={[
                                    styles.statusChipText,
                                    item.status === st.key && styles.statusChipTextActive,
                                  ]}
                                >
                                  {st.label}
                                </Text>
                              </TouchableOpacity>
                            ))}
                          </View>
                        </View>
                      </View>
                    )}
                  />
                )}
              </View>
            )}

            {/* TAB CONTENT: PRODUCTS */}
            {activeTab === 'products' && (
              <View style={styles.tabContent}>
                {/* Search & Actions Bar */}
                <View style={styles.productsTopBar}>
                  <View style={styles.productSearchRow}>
                    <Text style={styles.productSearchIcon}>🔍</Text>
                    <TextInput
                      style={styles.productSearchInput}
                      placeholder="Search by code or name..."
                      placeholderTextColor="#94a3b8"
                      value={productSearch}
                      onChangeText={setProductSearch}
                    />
                    {productSearch.trim().length > 0 && (
                      <TouchableOpacity
                        onPress={() => setProductSearch('')}
                        style={styles.productSearchClearBtn}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Text style={styles.productSearchClearText}>✕</Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  <View style={styles.productsActionsRow}>
                    <TouchableOpacity
                      style={[styles.productTopActionBtn, { backgroundColor: '#0284c7' }]}
                      onPress={() => {
                        setIsBulkDrawerOpen(!isBulkDrawerOpen);
                        setIsAddingProduct(false);
                        setEditingProduct(null);
                      }}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.productTopActionBtnText} numberOfLines={1}>
                        {isBulkDrawerOpen ? '✕ Bulk' : '📊 Bulk'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.productTopActionBtn,
                        { backgroundColor: isProductSelectMode ? '#dc2626' : '#475569' },
                      ]}
                      onPress={() => {
                        setIsProductSelectMode(!isProductSelectMode);
                        if (isProductSelectMode) {
                          setSelectedProductCodes([]);
                        }
                      }}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.productTopActionBtnText} numberOfLines={1}>
                        {isProductSelectMode ? '✕ Exit' : '☑️ Select'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.productTopActionBtn, { backgroundColor: '#16a34a' }]}
                      onPress={() => {
                        setActiveTab('categories');
                        setIsAddingCategory(true);
                        setEditingCat(null);
                      }}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.productTopActionBtnText} numberOfLines={1}>
                        ➕ Category
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.productTopActionBtn, { backgroundColor: theme.primaryColor }]}
                      onPress={() => {
                        setIsAddingProduct(!isAddingProduct);
                        setIsBulkDrawerOpen(false);
                        setEditingProduct(null);
                      }}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.productTopActionBtnText} numberOfLines={1}>
                        {isAddingProduct ? '✕ Close' : '➕ Product'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Bulk Product Selection Bar */}
                {isProductSelectMode && (
                  <View style={styles.bulkActionBar}>
                    <TouchableOpacity
                      style={styles.bulkSelectAllBtn}
                      onPress={() => {
                        const allCodes = filteredCatalog.map((p) => p.code);
                        const allSelected =
                          allCodes.length > 0 &&
                          allCodes.every((c) => selectedProductCodes.includes(c));
                        if (allSelected) {
                          setSelectedProductCodes([]);
                        } else {
                          setSelectedProductCodes(allCodes);
                        }
                      }}
                    >
                      <Text style={styles.bulkSelectAllBtnText}>
                        {filteredCatalog.length > 0 &&
                        filteredCatalog.every((p) => selectedProductCodes.includes(p.code))
                          ? 'Deselect All'
                          : `Select All (${filteredCatalog.length})`}
                      </Text>
                    </TouchableOpacity>

                    <Text style={styles.bulkSelectedCountText}>
                      {selectedProductCodes.length} selected
                    </Text>

                    <TouchableOpacity
                      disabled={selectedProductCodes.length === 0 || isDeletingBulkProducts}
                      style={[
                        styles.bulkDeleteBtn,
                        (selectedProductCodes.length === 0 || isDeletingBulkProducts) && {
                          opacity: 0.4,
                        },
                      ]}
                      onPress={handleBulkDeleteProducts}
                    >
                      <Text style={styles.bulkDeleteBtnText}>
                        {isDeletingBulkProducts
                          ? 'Deleting...'
                          : `🗑 Delete (${selectedProductCodes.length})`}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* BULK PRODUCT DRAWER */}
                {isBulkDrawerOpen && (
                  <View style={styles.bulkDrawer}>
                    <View style={styles.formTitleRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.formTitle}>📊 Bulk Product Listing</Text>
                        <Text style={styles.bulkSubtitle}>
                          Upload products using Excel (.xlsx/.csv) or copy-paste rows
                        </Text>
                      </View>
                      <TouchableOpacity onPress={() => setIsBulkDrawerOpen(false)}>
                        <Text style={{ fontSize: 13, color: '#ef4444', fontWeight: 'bold' }}>✕ Close</Text>
                      </TouchableOpacity>
                    </View>

                    {/* Mode Selector */}
                    <View style={styles.bulkModeRow}>
                      <TouchableOpacity
                        style={[styles.bulkModeTab, bulkMode === 'file' && styles.bulkModeTabActive]}
                        onPress={() => setBulkMode('file')}
                      >
                        <Text style={[styles.bulkModeTabText, bulkMode === 'file' && styles.bulkModeTabTextActive]}>
                          📁 Excel File (.xlsx)
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.bulkModeTab, bulkMode === 'online' && styles.bulkModeTabActive]}
                        onPress={() => setBulkMode('online')}
                      >
                        <Text style={[styles.bulkModeTabText, bulkMode === 'online' && styles.bulkModeTabTextActive]}>
                          📝 Paste Rows
                        </Text>
                      </TouchableOpacity>
                    </View>

                    {bulkMode === 'file' ? (
                      <View style={styles.bulkSectionContent}>
                        {/* Export Catalog Card */}
                        <View style={[styles.templateCard, { backgroundColor: '#eff6ff', borderColor: '#bfdbfe' }]}>
                          <View style={{ flex: 1, marginRight: 8 }}>
                            <Text style={[styles.templateCardTitle, { color: '#1e3a8a' }]}>📤 Export Current Catalog</Text>
                            <Text style={[styles.templateCardDesc, { color: '#3b82f6' }]}>
                              Export all {products.length} products to Excel (.xlsx) to update prices and upload back.
                            </Text>
                          </View>
                          <TouchableOpacity
                            style={[styles.downloadTemplateBtn, { backgroundColor: '#2563eb', borderColor: '#1d4ed8' }]}
                            onPress={() => handleExportCatalog('xlsx')}
                            disabled={isExportingCatalog}
                          >
                            {isExportingCatalog ? (
                              <ActivityIndicator size="small" color="#ffffff" />
                            ) : (
                              <Text style={[styles.downloadTemplateBtnText, { color: '#ffffff' }]}>📤 Export .xlsx</Text>
                            )}
                          </TouchableOpacity>
                        </View>

                        {/* Download Template Card */}
                        <View style={styles.templateCard}>
                          <View style={{ flex: 1, marginRight: 8 }}>
                            <Text style={styles.templateCardTitle}>Blank Excel Template</Text>
                            <Text style={styles.templateCardDesc}>
                              Columns: Category, Brand, Code, Name, Colour, Packing, List Price, With Bill %, Without Bill %, GST %, Photo URL, Description
                            </Text>
                          </View>
                          <TouchableOpacity
                            style={styles.downloadTemplateBtn}
                            onPress={handleDownloadExcelTemplate}
                            disabled={isDownloadingTemplate}
                          >
                            {isDownloadingTemplate ? (
                              <ActivityIndicator size="small" color="#0369a1" />
                            ) : (
                              <Text style={styles.downloadTemplateBtnText}>⬇ Download .xlsx</Text>
                            )}
                          </TouchableOpacity>
                        </View>

                        {/* Duplicate Product Handling */}
                        <View style={styles.duplicateModeBox}>
                          <Text style={styles.duplicateModeTitle}>
                            Duplicate Product Handling (If Product Code already in catalog):
                          </Text>
                          <View style={styles.duplicateModeRow}>
                            <TouchableOpacity
                              style={[
                                styles.duplicateModeBtn,
                                bulkImportMode === 'skip' && styles.duplicateModeBtnActive,
                              ]}
                              onPress={() => setBulkImportMode('skip')}
                              activeOpacity={0.8}
                            >
                              <Text
                                style={[
                                  styles.duplicateModeBtnText,
                                  bulkImportMode === 'skip' && styles.duplicateModeBtnTextActive,
                                ]}
                              >
                                🛡️ Ignore Existing (Safe)
                              </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={[
                                styles.duplicateModeBtn,
                                bulkImportMode === 'update' && styles.duplicateModeBtnActive,
                              ]}
                              onPress={() => setBulkImportMode('update')}
                              activeOpacity={0.8}
                            >
                              <Text
                                style={[
                                  styles.duplicateModeBtnText,
                                  bulkImportMode === 'update' && styles.duplicateModeBtnTextActive,
                                ]}
                              >
                                🔄 Update Prices
                              </Text>
                            </TouchableOpacity>
                          </View>
                          <Text style={styles.duplicateModeHint}>
                            {bulkImportMode === 'skip'
                              ? 'Existing products will not be rewritten. Ignored items will be reported.'
                              : 'Existing product codes will have their prices & details updated from file.'}
                          </Text>
                        </View>

                        {/* Pick File Button */}
                        <TouchableOpacity
                          style={styles.pickFileBtn}
                          onPress={handlePickExcelFile}
                          disabled={isImportingBulk}
                        >
                          {isImportingBulk ? (
                            <ActivityIndicator size="small" color="#0284c7" />
                          ) : (
                            <>
                              <Text style={{ fontSize: 24, marginBottom: 4 }}>📊</Text>
                              <Text style={styles.pickFileBtnText}>Choose Excel (.xlsx / .csv) File</Text>
                              <Text style={styles.pickFileBtnSub}>
                                Pick from your device files, Downloads, or Drive
                              </Text>
                            </>
                          )}
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View style={styles.bulkSectionContent}>
                        <Text style={styles.inputMiniLabel}>
                          Paste rows copied from Excel or comma-separated:
                        </Text>
                        <Text style={styles.formatHintText}>
                          Order: Category, Brand, Code, Name, Colour, Packing, List Price, With Bill %, Without Bill %, GST %
                        </Text>
                        <TextInput
                          style={styles.bulkTextArea}
                          multiline
                          numberOfLines={5}
                          placeholder="Example:&#10;Metal Box, Havery Gold, H2MB12MM, 12 Module (12MM), Silver GI, 10 Pcs/Box, 240, 0, 0, 18&#10;Premium Gold, Havery Gold, H4PG, 4 Way DB, White / Gold, 1 Pc, 755, 10, 15, 18"
                          placeholderTextColor="#94a3b8"
                          value={bulkOnlineText}
                          onChangeText={setBulkOnlineText}
                        />

                        <TouchableOpacity
                          style={styles.parseOnlineBtn}
                          onPress={handleParseMobileOnlineText}
                        >
                          <Text style={styles.parseOnlineBtnText}>⚡ Parse Pasted Rows</Text>
                        </TouchableOpacity>

                        {/* Preview of Parsed Products */}
                        {bulkParsedProducts.length > 0 && (
                          <View style={styles.bulkPreviewContainer}>
                            <Text style={styles.bulkPreviewTitle}>
                              Ready to Import: {bulkParsedProducts.length} Products
                            </Text>
                            <ScrollView style={{ maxHeight: 150 }} nestedScrollEnabled>
                              {bulkParsedProducts.map((p, idx) => (
                                <View key={idx} style={styles.bulkPreviewRow}>
                                  <Text style={styles.bulkPreviewCode}>{p.code}</Text>
                                  <Text style={styles.bulkPreviewName} numberOfLines={1}>{p.name} ({p.categoryName})</Text>
                                  <Text style={styles.bulkPreviewPrice}>₹{p.listPrice}</Text>
                                </View>
                              ))}
                            </ScrollView>

                            {/* Duplicate Product Handling for Online */}
                            <View style={[styles.duplicateModeBox, { marginTop: 8 }]}>
                              <Text style={styles.duplicateModeTitle}>Duplicate Handling:</Text>
                              <View style={styles.duplicateModeRow}>
                                <TouchableOpacity
                                  style={[
                                    styles.duplicateModeBtn,
                                    bulkImportMode === 'skip' && styles.duplicateModeBtnActive,
                                  ]}
                                  onPress={() => setBulkImportMode('skip')}
                                  activeOpacity={0.8}
                                >
                                  <Text
                                    style={[
                                      styles.duplicateModeBtnText,
                                      bulkImportMode === 'skip' && styles.duplicateModeBtnTextActive,
                                    ]}
                                  >
                                    🛡️ Ignore Existing
                                  </Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                  style={[
                                    styles.duplicateModeBtn,
                                    bulkImportMode === 'update' && styles.duplicateModeBtnActive,
                                  ]}
                                  onPress={() => setBulkImportMode('update')}
                                  activeOpacity={0.8}
                                >
                                  <Text
                                    style={[
                                      styles.duplicateModeBtnText,
                                      bulkImportMode === 'update' && styles.duplicateModeBtnTextActive,
                                    ]}
                                  >
                                    🔄 Update Prices
                                  </Text>
                                </TouchableOpacity>
                              </View>
                            </View>

                            <TouchableOpacity
                              style={[styles.saveProductBtn, { backgroundColor: '#10b981', marginTop: 10 }]}
                              onPress={handleExecuteMobileOnlineBulkImport}
                              disabled={isImportingBulk}
                            >
                              {isImportingBulk ? (
                                <ActivityIndicator color="#ffffff" />
                              ) : (
                                <Text style={styles.saveProductBtnText}>
                                  ✓ Confirm & Import {bulkParsedProducts.length} Products
                                </Text>
                              )}
                            </TouchableOpacity>
                          </View>
                        )}
                      </View>
                    )}
                  </View>
                )}

                {/* EDIT PRODUCT DRAWER - Fully Scrollable */}
                {editingProduct && (
                  <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 100 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={true}>
                    <View style={styles.editProductForm}>
                      <View style={styles.formTitleRow}>
                        <Text style={styles.formTitle}>
                          ✏️ Edit Product: <Text style={{ color: theme.primaryColor }}>{editingProduct.code}</Text>
                        </Text>
                        <TouchableOpacity onPress={() => setEditingProduct(null)}>
                          <Text style={{ fontSize: 13, color: '#ef4444', fontWeight: 'bold' }}>✕ Cancel</Text>
                        </TouchableOpacity>
                      </View>

                      <Text style={styles.inputMiniLabel}>Product Name / Variant *</Text>
                      <TextInput
                        style={styles.formInput}
                        placeholder="Product Name"
                        placeholderTextColor="#94a3b8"
                        value={editName}
                        onChangeText={setEditName}
                      />

                      <Text style={styles.inputMiniLabel}>Category * (Tap chip to select)</Text>
                      {availableCategories.length === 0 && (
                        <TouchableOpacity
                          onPress={() => setIsAddingNewCatInline(true)}
                          style={{
                            backgroundColor: '#fef3c7',
                            borderColor: '#f59e0b',
                            borderWidth: 1,
                            borderRadius: 8,
                            padding: 10,
                            marginBottom: 8,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                          }}
                        >
                          <View style={{ flex: 1, marginRight: 8 }}>
                            <Text style={{ fontSize: 12, fontWeight: '800', color: '#92400e' }}>
                              ⚠️ No Categories in Catalog
                            </Text>
                            <Text style={{ fontSize: 11, color: '#b45309' }}>
                              Tap here to create a new category
                            </Text>
                          </View>
                          <View style={{ backgroundColor: '#16a34a', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <Text style={{ color: '#fff', fontSize: 12, fontWeight: '900' }}>➕</Text>
                            <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>Add Category</Text>
                          </View>
                        </TouchableOpacity>
                      )}
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 6 }}>
                        {availableCategories.map((c) => (
                          <TouchableOpacity
                            key={c}
                            onPress={() => setEditCategory(c)}
                            style={[styles.miniChip, editCategory === c && styles.miniChipActive]}
                          >
                            <Text style={[styles.miniChipText, editCategory === c && styles.miniChipTextActive]}>
                              {c}
                            </Text>
                          </TouchableOpacity>
                        ))}
                        <TouchableOpacity
                          onPress={() => setIsAddingNewCatInline(!isAddingNewCatInline)}
                          style={[
                            styles.miniChip,
                            {
                              backgroundColor: '#f0fdf4',
                              borderColor: '#16a34a',
                              borderWidth: 1.5,
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 3,
                            },
                          ]}
                        >
                          <Text style={{ fontSize: 12, color: '#16a34a', fontWeight: '900' }}>➕</Text>
                          <Text style={[styles.miniChipText, { color: '#16a34a', fontWeight: '800' }]}>Add New Category</Text>
                        </TouchableOpacity>
                      </ScrollView>

                      {isAddingNewCatInline && (
                        <View style={styles.inlineBrandBox}>
                          <TextInput
                            style={styles.inlineBrandInput}
                            placeholder="New category name (e.g. Surface Box)..."
                            placeholderTextColor="#94a3b8"
                            value={inlineCatName}
                            onChangeText={setInlineCatName}
                          />
                          <TouchableOpacity onPress={handleSaveInlineCategory} style={styles.inlineBrandBtn}>
                            <Text style={styles.inlineBrandBtnText}>Save Category</Text>
                          </TouchableOpacity>
                        </View>
                      )}

                      <TextInput
                        style={styles.formInput}
                        placeholder="Category"
                        placeholderTextColor="#94a3b8"
                        value={editCategory}
                        onChangeText={setEditCategory}
                      />

                    <Text style={styles.inputMiniLabel}>Brand * (Tap chip to avoid typos)</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 6 }}>
                      {availableBrands.map((b) => (
                        <TouchableOpacity
                          key={b.name}
                          onPress={() => setEditBrand(b.name)}
                          style={[styles.miniChip, editBrand === b.name && styles.miniChipBrandActive]}
                        >
                          <Text style={[styles.miniChipText, editBrand === b.name && styles.miniChipTextActive]}>
                            🏷️ {b.name}
                          </Text>
                        </TouchableOpacity>
                      ))}
                      <TouchableOpacity
                        onPress={() => setIsAddingNewBrandInline(!isAddingNewBrandInline)}
                        style={[styles.miniChip, { backgroundColor: '#f0fdf4', borderColor: '#86efac' }]}
                      >
                        <Text style={[styles.miniChipText, { color: '#16a34a' }]}>+ New Brand</Text>
                      </TouchableOpacity>
                    </ScrollView>

                    {isAddingNewBrandInline && (
                      <View style={styles.inlineBrandBox}>
                        <TextInput
                          style={styles.inlineBrandInput}
                          placeholder="New brand name (e.g. Anchor, Havells)..."
                          placeholderTextColor="#94a3b8"
                          value={inlineBrandName}
                          onChangeText={setInlineBrandName}
                        />
                        <TouchableOpacity onPress={handleSaveInlineBrand} style={styles.inlineBrandBtn}>
                          <Text style={styles.inlineBrandBtnText}>Save Brand</Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    <TextInput
                      style={styles.formInput}
                      placeholder="Brand (e.g. HG STORE)"
                      placeholderTextColor="#94a3b8"
                      value={editBrand}
                      onChangeText={setEditBrand}
                    />

                    <TextInput
                      style={styles.formInput}
                      placeholder="Series (e.g. Premium Gold, 1.0 MM)"
                      placeholderTextColor="#94a3b8"
                      value={editSeries}
                      onChangeText={setEditSeries}
                    />

                    <View style={styles.formRow}>
                      <View style={{ flex: 1, marginRight: 6 }}>
                        <Text style={styles.inputMiniLabel}>Colour</Text>
                        <TextInput
                          style={styles.formInput}
                          placeholder="Colour (e.g. White)"
                          placeholderTextColor="#94a3b8"
                          value={editColour}
                          onChangeText={setEditColour}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.inputMiniLabel}>Packing</Text>
                        <TextInput
                          style={styles.formInput}
                          placeholder="e.g. 10 Pcs/Box"
                          placeholderTextColor="#94a3b8"
                          value={editPacking}
                          onChangeText={setEditPacking}
                        />
                      </View>
                    </View>

                    <View style={styles.formRow}>
                      <View style={{ flex: 1, marginRight: 8 }}>
                        <Text style={styles.inputMiniLabel}>List Price ₹ *</Text>
                        <TextInput
                          style={styles.formInput}
                          placeholder="Price ₹"
                          placeholderTextColor="#94a3b8"
                          keyboardType="numeric"
                          value={editListPrice}
                          onChangeText={setEditListPrice}
                        />
                      </View>

                      <View style={{ flex: 1, marginRight: 8 }}>
                        <Text style={styles.inputMiniLabel}>Bill Disc %</Text>
                        <TextInput
                          style={styles.formInput}
                          placeholder="With Bill %"
                          placeholderTextColor="#94a3b8"
                          keyboardType="numeric"
                          value={editWithBillDisc}
                          onChangeText={setEditWithBillDisc}
                        />
                      </View>

                      <View style={{ flex: 1 }}>
                        <Text style={styles.inputMiniLabel}>No-Bill Disc %</Text>
                        <TextInput
                          style={styles.formInput}
                          placeholder="Without %"
                          placeholderTextColor="#94a3b8"
                          keyboardType="numeric"
                          value={editWithoutBillDisc}
                          onChangeText={setEditWithoutBillDisc}
                        />
                      </View>
                    </View>

                    {/* Product Photo Selector */}
                    <Text style={styles.inputMiniLabel}>Product Photo (Recommended: 800 × 800 px, 1:1 Square)</Text>
                    <View style={styles.photoPickerContainer}>
                      {editProdImage ? (
                        <View style={styles.photoPreviewWrapper}>
                          <ExpoImage source={{ uri: editProdImage }} style={styles.photoPreviewImage} contentFit="contain" />
                          <TouchableOpacity style={styles.removePhotoBtn} onPress={() => setEditProdImage('')}>
                            <Text style={styles.removePhotoText}>✕ Remove Photo</Text>
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <View style={styles.photoPlaceholder}>
                          <Text style={styles.photoPlaceholderIcon}>📷</Text>
                          <Text style={styles.photoPlaceholderText}>No photo selected</Text>
                        </View>
                      )}

                      <View style={styles.photoActionsRow}>
                        <TouchableOpacity
                          style={styles.photoActionBtn}
                          onPress={() => handlePickPhoto(true, true)}
                          disabled={isUploadingPhoto}
                        >
                          <Text style={styles.photoActionBtnText}>📸 Take Photo</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.photoActionBtn}
                          onPress={() => handlePickPhoto(true, false)}
                          disabled={isUploadingPhoto}
                        >
                          <Text style={styles.photoActionBtnText}>🖼️ Choose Gallery</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.photoActionBtn, styles.photoActionBtnOutline]}
                          onPress={() => setShowEditUrlInput(!showEditUrlInput)}
                        >
                          <Text style={styles.photoActionBtnTextOutline}>🔗 URL</Text>
                        </TouchableOpacity>
                      </View>

                      {isUploadingPhoto && (
                        <View style={styles.photoUploadingRow}>
                          <ActivityIndicator size="small" color={theme.primaryColor} />
                          <Text style={styles.photoUploadingText}>Uploading photo to server...</Text>
                        </View>
                      )}

                      {showEditUrlInput && (
                        <View style={styles.photoUrlBox}>
                          <TextInput
                            style={styles.photoUrlInput}
                            placeholder="Enter image URL (https://...)"
                            placeholderTextColor="#94a3b8"
                            value={editUrlInputText}
                            onChangeText={setEditUrlInputText}
                            autoCapitalize="none"
                          />
                          <TouchableOpacity
                            style={styles.photoUrlApplyBtn}
                            onPress={() => {
                              if (editUrlInputText.trim()) {
                                setEditProdImage(editUrlInputText.trim());
                                setShowEditUrlInput(false);
                              }
                            }}
                          >
                            <Text style={styles.photoUrlApplyBtnText}>Set</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>

                    <TouchableOpacity
                      style={[styles.saveProductBtn, { backgroundColor: '#10b981' }]}
                      onPress={handleSaveEditProduct}
                      disabled={isSavingEdit}
                    >
                      {isSavingEdit ? (
                        <ActivityIndicator color="#ffffff" />
                      ) : (
                        <Text style={styles.saveProductBtnText}>✓ Save & Update Product</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                  </ScrollView>
                )}

                {/* Add Product Form with Titles & Quick Chips - Fully Scrollable */}
                {isAddingProduct && !editingProduct && (
                  <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 100 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={true}>
                  <View style={styles.addProductForm}>
                    <Text style={styles.formTitle}>Add New Product to Catalog</Text>

                    <Text style={styles.inputMiniLabel}>Product Code * (e.g. H2MB14MM)</Text>
                    <TextInput
                      style={styles.formInput}
                      placeholder="Product Code (e.g. H2MB14MM)"
                      placeholderTextColor="#94a3b8"
                      value={newProdCode}
                      onChangeText={setNewProdCode}
                      autoCapitalize="characters"
                    />

                    <Text style={styles.inputMiniLabel}>Product Name / Variant * (e.g. 14 Module Metal Box)</Text>
                    <TextInput
                      style={styles.formInput}
                      placeholder="Product Name / Variant"
                      placeholderTextColor="#94a3b8"
                      value={newProdName}
                      onChangeText={setNewProdName}
                    />

                    <Text style={styles.inputMiniLabel}>Category * (Tap chip to select without typing)</Text>
                    {availableCategories.length === 0 && (
                      <TouchableOpacity
                        onPress={() => setIsAddingNewCatInline(true)}
                        style={{
                          backgroundColor: '#fef3c7',
                          borderColor: '#f59e0b',
                          borderWidth: 1,
                          borderRadius: 8,
                          padding: 10,
                          marginBottom: 8,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                        }}
                      >
                        <View style={{ flex: 1, marginRight: 8 }}>
                          <Text style={{ fontSize: 12, fontWeight: '800', color: '#92400e' }}>
                            ⚠️ No Categories in Catalog
                          </Text>
                          <Text style={{ fontSize: 11, color: '#b45309' }}>
                            Tap here to create a new category
                          </Text>
                        </View>
                        <View style={{ backgroundColor: '#16a34a', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <Text style={{ color: '#fff', fontSize: 12, fontWeight: '900' }}>➕</Text>
                          <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>Add Category</Text>
                        </View>
                      </TouchableOpacity>
                    )}
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 6 }}>
                      {availableCategories.map((c) => (
                        <TouchableOpacity
                          key={c}
                          onPress={() => setNewProdCategory(c)}
                          style={[styles.miniChip, newProdCategory === c && styles.miniChipActive]}
                        >
                          <Text style={[styles.miniChipText, newProdCategory === c && styles.miniChipTextActive]}>
                            {c}
                          </Text>
                        </TouchableOpacity>
                      ))}
                      <TouchableOpacity
                        onPress={() => setIsAddingNewCatInline(!isAddingNewCatInline)}
                        style={[
                          styles.miniChip,
                          {
                            backgroundColor: '#f0fdf4',
                            borderColor: '#16a34a',
                            borderWidth: 1.5,
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 3,
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 12, color: '#16a34a', fontWeight: '900' }}>➕</Text>
                        <Text style={[styles.miniChipText, { color: '#16a34a', fontWeight: '800' }]}>Add New Category</Text>
                      </TouchableOpacity>
                    </ScrollView>

                    {isAddingNewCatInline && (
                      <View style={styles.inlineBrandBox}>
                        <TextInput
                          style={styles.inlineBrandInput}
                          placeholder="New category name (e.g. Surface Box)..."
                          placeholderTextColor="#94a3b8"
                          value={inlineCatName}
                          onChangeText={setInlineCatName}
                        />
                        <TouchableOpacity onPress={handleSaveInlineCategory} style={styles.inlineBrandBtn}>
                          <Text style={styles.inlineBrandBtnText}>Save Category</Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    <TextInput
                      style={styles.formInput}
                      placeholder="Category (e.g. Metal Box)"
                      placeholderTextColor="#94a3b8"
                      value={newProdCategory}
                      onChangeText={setNewProdCategory}
                    />

                    <Text style={styles.inputMiniLabel}>Brand * (Tap chip to avoid typos)</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 6 }}>
                      {availableBrands.map((b) => (
                        <TouchableOpacity
                          key={b.name}
                          onPress={() => setNewProdBrand(b.name)}
                          style={[styles.miniChip, newProdBrand === b.name && styles.miniChipBrandActive]}
                        >
                          <Text style={[styles.miniChipText, newProdBrand === b.name && styles.miniChipTextActive]}>
                            🏷️ {b.name}
                          </Text>
                        </TouchableOpacity>
                      ))}
                      <TouchableOpacity
                        onPress={() => setIsAddingNewBrandInline(!isAddingNewBrandInline)}
                        style={[styles.miniChip, { backgroundColor: '#f0fdf4', borderColor: '#86efac' }]}
                      >
                        <Text style={[styles.miniChipText, { color: '#16a34a' }]}>+ New Brand</Text>
                      </TouchableOpacity>
                    </ScrollView>

                    {isAddingNewBrandInline && (
                      <View style={styles.inlineBrandBox}>
                        <TextInput
                          style={styles.inlineBrandInput}
                          placeholder="New brand name (e.g. Anchor, Havells)..."
                          placeholderTextColor="#94a3b8"
                          value={inlineBrandName}
                          onChangeText={setInlineBrandName}
                        />
                        <TouchableOpacity onPress={handleSaveInlineBrand} style={styles.inlineBrandBtn}>
                          <Text style={styles.inlineBrandBtnText}>Save Brand</Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    <TextInput
                      style={styles.formInput}
                      placeholder="Brand (e.g. HG STORE)"
                      placeholderTextColor="#94a3b8"
                      value={newProdBrand}
                      onChangeText={setNewProdBrand}
                    />

                    <TextInput
                      style={styles.formInput}
                      placeholder="Series (e.g. Premium Gold, 1.0 MM)"
                      placeholderTextColor="#94a3b8"
                      value={newProdSeries}
                      onChangeText={setNewProdSeries}
                    />

                    <View style={styles.formRow}>
                      <View style={{ flex: 1, marginRight: 6 }}>
                        <Text style={styles.inputMiniLabel}>Colour (e.g. White, Silver GI)</Text>
                        <TextInput
                          style={styles.formInput}
                          placeholder="Colour"
                          placeholderTextColor="#94a3b8"
                          value={newProdColour}
                          onChangeText={setNewProdColour}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.inputMiniLabel}>Packing (e.g. 10 Pcs/Box)</Text>
                        <TextInput
                          style={styles.formInput}
                          placeholder="Packing"
                          placeholderTextColor="#94a3b8"
                          value={newProdPacking}
                          onChangeText={setNewProdPacking}
                        />
                      </View>
                    </View>

                    <View style={styles.formRow}>
                      <View style={{ flex: 1, marginRight: 8 }}>
                        <Text style={styles.inputMiniLabel}>List Price (₹ MRP) *</Text>
                        <TextInput
                          style={styles.formInput}
                          placeholder="List Price ₹"
                          placeholderTextColor="#94a3b8"
                          keyboardType="numeric"
                          value={newProdListPrice}
                          onChangeText={setNewProdListPrice}
                        />
                      </View>
                      <View style={{ flex: 1, marginRight: 8 }}>
                        <Text style={styles.inputMiniLabel}>With Bill Disc %</Text>
                        <TextInput
                          style={styles.formInput}
                          placeholder="Bill %"
                          placeholderTextColor="#94a3b8"
                          keyboardType="numeric"
                          value={newProdWithBillDisc}
                          onChangeText={setNewProdWithBillDisc}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.inputMiniLabel}>No-Bill Disc %</Text>
                        <TextInput
                          style={styles.formInput}
                          placeholder="Without %"
                          placeholderTextColor="#94a3b8"
                          keyboardType="numeric"
                          value={newProdWithoutBillDisc}
                          onChangeText={setNewProdWithoutBillDisc}
                        />
                      </View>
                    </View>

                    {/* Product Photo Selector */}
                    <Text style={styles.inputMiniLabel}>Product Photo (Recommended: 800 × 800 px, 1:1 Square)</Text>
                    <View style={styles.photoPickerContainer}>
                      {newProdImage ? (
                        <View style={styles.photoPreviewWrapper}>
                          <ExpoImage source={{ uri: newProdImage }} style={styles.photoPreviewImage} contentFit="contain" />
                          <TouchableOpacity style={styles.removePhotoBtn} onPress={() => setNewProdImage('')}>
                            <Text style={styles.removePhotoText}>✕ Remove Photo</Text>
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <View style={styles.photoPlaceholder}>
                          <Text style={styles.photoPlaceholderIcon}>📷</Text>
                          <Text style={styles.photoPlaceholderText}>No photo selected</Text>
                        </View>
                      )}

                      <View style={styles.photoActionsRow}>
                        <TouchableOpacity
                          style={styles.photoActionBtn}
                          onPress={() => handlePickPhoto(false, true)}
                          disabled={isUploadingPhoto}
                        >
                          <Text style={styles.photoActionBtnText}>📸 Take Photo</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.photoActionBtn}
                          onPress={() => handlePickPhoto(false, false)}
                          disabled={isUploadingPhoto}
                        >
                          <Text style={styles.photoActionBtnText}>🖼️ Choose Gallery</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.photoActionBtn, styles.photoActionBtnOutline]}
                          onPress={() => setShowNewUrlInput(!showNewUrlInput)}
                        >
                          <Text style={styles.photoActionBtnTextOutline}>🔗 URL</Text>
                        </TouchableOpacity>
                      </View>

                      {isUploadingPhoto && (
                        <View style={styles.photoUploadingRow}>
                          <ActivityIndicator size="small" color={theme.primaryColor} />
                          <Text style={styles.photoUploadingText}>Uploading photo to server...</Text>
                        </View>
                      )}

                      {showNewUrlInput && (
                        <View style={styles.photoUrlBox}>
                          <TextInput
                            style={styles.photoUrlInput}
                            placeholder="Enter image URL (https://...)"
                            placeholderTextColor="#94a3b8"
                            value={newUrlInputText}
                            onChangeText={setUrlInputText}
                            autoCapitalize="none"
                          />
                          <TouchableOpacity
                            style={styles.photoUrlApplyBtn}
                            onPress={() => {
                              if (newUrlInputText.trim()) {
                                setNewProdImage(newUrlInputText.trim());
                                setShowNewUrlInput(false);
                              }
                            }}
                          >
                            <Text style={styles.photoUrlApplyBtnText}>Set</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>

                    <TouchableOpacity
                      style={[styles.saveProductBtn, { backgroundColor: theme.primaryColor }]}
                      onPress={handleAddProduct}
                    >
                      <Text style={styles.saveProductBtnText}>✓ Save to Catalog</Text>
                    </TouchableOpacity>
                  </View>
                  </ScrollView>
                )}

                {/* Products List - Hidden while adding or editing to allow full form scrolling */}
                {!editingProduct && !isAddingProduct && (
                <FlatList
                  data={filteredCatalog}
                  keyExtractor={(item) => item.code}
                  contentContainerStyle={styles.catalogList}
                  renderItem={({ item }) => {
                    const isSelected = selectedProductCodes.includes(item.code);
                    return (
                      <TouchableOpacity
                        activeOpacity={isProductSelectMode ? 0.7 : 1}
                        onPress={() => {
                          if (isProductSelectMode) {
                            setSelectedProductCodes((prev) =>
                              prev.includes(item.code)
                                ? prev.filter((c) => c !== item.code)
                                : [...prev, item.code]
                            );
                          }
                        }}
                        style={[
                          styles.productRow,
                          isSelected && { backgroundColor: '#fef2f2', borderColor: '#fca5a5' },
                        ]}
                      >
                        {isProductSelectMode && (
                          <View style={styles.checkboxContainer}>
                            <View
                              style={[
                                styles.checkboxBox,
                                isSelected && styles.checkboxBoxChecked,
                              ]}
                            >
                              {isSelected && <Text style={styles.checkboxCheckmark}>✓</Text>}
                            </View>
                          </View>
                        )}
                        <View style={styles.productRowThumb}>
                          {item.images && item.images.length > 0 ? (
                            <ExpoImage source={{ uri: item.images[0] }} style={styles.productRowThumbImg} contentFit="contain" />
                          ) : (
                            <Text style={styles.productRowThumbIcon}>{item.icon || '▣'}</Text>
                          )}
                        </View>
                        <View style={{ flex: 1, minWidth: 0, marginRight: 8 }}>
                          <Text style={styles.productRowName} numberOfLines={1} ellipsizeMode="tail">
                            {item.name}
                          </Text>
                          <View style={styles.productMetaRow}>
                            <Text style={styles.productRowCode}>{item.code}</Text>
                            <Text style={styles.productRowCategory} numberOfLines={1}>• {item.categoryName}</Text>
                          </View>
                          <Text style={styles.productRowPrice} numberOfLines={1}>
                            List: {formatCurrency(item.listPrice, '₹')} | Disc: {item.discountPct}%
                          </Text>
                        </View>

                        {/* EDIT AND DELETE BUTTONS */}
                        {!isProductSelectMode && (
                          <View style={{ flexDirection: 'row', gap: 6, flexShrink: 0, alignItems: 'center' }}>
                            <TouchableOpacity
                              style={styles.editProductBtn}
                              onPress={() => handleOpenEditProduct(item)}
                              activeOpacity={0.7}
                            >
                              <Text style={styles.editProductBtnText} numberOfLines={1}>✏️ Edit</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={styles.deleteProductBtn}
                              onPress={() => handleDeleteProduct(item.code, item.name)}
                              activeOpacity={0.7}
                            >
                              <Text style={styles.deleteProductBtnText} numberOfLines={1}>🗑 Delete</Text>
                            </TouchableOpacity>
                          </View>
                        )}
                      </TouchableOpacity>
                    );
                  }}
                />
                )}
              </View>
            )}

            {/* TAB CONTENT: CATEGORIES */}
            {activeTab === 'categories' && (
              <View style={styles.tabContent}>
                <View style={styles.catalogHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.catalogTitle}>Categories ({adminCategories.length})</Text>
                    <Text style={styles.catalogSubtitle}>Create, rename or delete categories in app</Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <TouchableOpacity
                      style={[
                        styles.addProductBtn,
                        { backgroundColor: isCategorySelectMode ? '#dc2626' : '#475569' },
                      ]}
                      onPress={() => {
                        setIsCategorySelectMode(!isCategorySelectMode);
                        if (isCategorySelectMode) {
                          setSelectedCategoryNames([]);
                        }
                      }}
                    >
                      <Text style={styles.addProductBtnText}>
                        {isCategorySelectMode ? '✕ Exit' : '☑️ Select'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.addProductBtn,
                        {
                          backgroundColor: isAddingCategory ? '#ef4444' : '#16a34a',
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 5,
                          paddingHorizontal: 12,
                        },
                      ]}
                      onPress={() => {
                        setIsAddingCategory(!isAddingCategory);
                        setEditingCat(null);
                      }}
                      activeOpacity={0.8}
                    >
                      <Text style={{ fontSize: 13, color: '#ffffff', fontWeight: '900' }}>
                        {isAddingCategory ? '✕' : '➕'}
                      </Text>
                      <Text style={styles.addProductBtnText}>
                        {isAddingCategory ? 'Close' : 'Add Category'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Bulk Category Selection Bar */}
                {isCategorySelectMode && (
                  <View style={styles.bulkActionBar}>
                    <TouchableOpacity
                      style={styles.bulkSelectAllBtn}
                      onPress={() => {
                        const allCats = adminCategories.map((c) => c.name);
                        const allSelected =
                          allCats.length > 0 &&
                          allCats.every((c) => selectedCategoryNames.includes(c));
                        if (allSelected) {
                          setSelectedCategoryNames([]);
                        } else {
                          setSelectedCategoryNames(allCats);
                        }
                      }}
                    >
                      <Text style={styles.bulkSelectAllBtnText}>
                        {selectedCategoryNames.length === adminCategories.length
                          ? 'Deselect All'
                          : `Select All (${adminCategories.length})`}
                      </Text>
                    </TouchableOpacity>

                    <Text style={styles.bulkSelectedCountText}>
                      {selectedCategoryNames.length} selected
                    </Text>

                    <TouchableOpacity
                      disabled={selectedCategoryNames.length === 0 || isDeletingBulkCategories}
                      style={[
                        styles.bulkDeleteBtn,
                        (selectedCategoryNames.length === 0 || isDeletingBulkCategories) && {
                          opacity: 0.4,
                        },
                      ]}
                      onPress={handleBulkDeleteCategories}
                    >
                      <Text style={styles.bulkDeleteBtnText}>
                        {isDeletingBulkCategories
                          ? 'Deleting...'
                          : `🗑 Delete (${selectedCategoryNames.length})`}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* EDIT CATEGORY DRAWER - Fully Scrollable */}
                {editingCat && (
                  <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 100 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={true}>
                  <View style={styles.editProductForm}>
                    <View style={styles.formTitleRow}>
                      <Text style={styles.formTitle}>
                        ✏️ Edit Category: <Text style={{ color: theme.primaryColor }}>{editingCat.name}</Text>
                      </Text>
                      <TouchableOpacity onPress={() => setEditingCat(null)}>
                        <Text style={{ fontSize: 13, color: '#ef4444', fontWeight: 'bold' }}>✕ Cancel</Text>
                      </TouchableOpacity>
                    </View>

                    <Text style={styles.inputMiniLabel}>Category Name *</Text>
                    <TextInput
                      style={styles.formInput}
                      placeholder="Category Name"
                      placeholderTextColor="#94a3b8"
                      value={editCatName}
                      onChangeText={setEditCatName}
                    />

                    {/* Category Photo Section */}
                    <Text style={styles.inputMiniLabel}>Category Photo (Recommended: 600 × 450 px, 4:3 Ratio)</Text>
                    <View style={styles.photoSection}>
                      {editCatImage ? (
                        <View style={styles.photoPreviewWrapper}>
                          <ExpoImage source={{ uri: editCatImage }} style={styles.photoPreviewImage} contentFit="cover" />
                          <TouchableOpacity style={styles.removePhotoBtn} onPress={() => setEditCatImage('')}>
                            <Text style={styles.removePhotoText}>✕ Remove Photo</Text>
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <View style={styles.photoPlaceholder}>
                          <Text style={styles.photoPlaceholderIcon}>🖼️</Text>
                          <Text style={styles.photoPlaceholderText}>No category photo (using default icon)</Text>
                        </View>
                      )}

                      <View style={styles.photoActionsRow}>
                        <TouchableOpacity
                          style={styles.photoActionBtn}
                          onPress={() => handlePickCategoryPhoto(true, true)}
                          disabled={isUploadingCatPhoto}
                        >
                          <Text style={styles.photoActionBtnText}>📸 Take Photo</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.photoActionBtn}
                          onPress={() => handlePickCategoryPhoto(true, false)}
                          disabled={isUploadingCatPhoto}
                        >
                          <Text style={styles.photoActionBtnText}>🖼️ Choose Gallery</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.photoActionBtn, styles.photoActionBtnOutline]}
                          onPress={() => setShowEditCatUrlInput(!showEditCatUrlInput)}
                        >
                          <Text style={styles.photoActionBtnTextOutline}>🔗 URL</Text>
                        </TouchableOpacity>
                      </View>

                      {isUploadingCatPhoto && (
                        <View style={styles.photoUploadingRow}>
                          <ActivityIndicator size="small" color={theme.primaryColor} />
                          <Text style={styles.photoUploadingText}>Uploading category photo...</Text>
                        </View>
                      )}

                      {showEditCatUrlInput && (
                        <View style={styles.photoUrlBox}>
                          <TextInput
                            style={styles.photoUrlInput}
                            placeholder="Enter image URL (https://...)"
                            placeholderTextColor="#94a3b8"
                            autoCapitalize="none"
                            value={editCatUrlText}
                            onChangeText={setEditCatUrlText}
                          />
                          <TouchableOpacity
                            style={styles.photoUrlApplyBtn}
                            onPress={() => {
                              if (editCatUrlText.trim()) {
                                setEditCatImage(editCatUrlText.trim());
                                setEditCatUrlText('');
                                setShowEditCatUrlInput(false);
                              }
                            }}
                          >
                            <Text style={styles.photoUrlApplyBtnText}>Apply</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>

                    <Text style={styles.inputMiniLabel}>Category Icon (Tap glyph)</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                      {['▤', '▣', '▧', '⚡', '🔌', '💡', '📦', '🏷️', '✨', '🔘'].map((ico) => (
                        <TouchableOpacity
                          key={ico}
                          onPress={() => setEditCatIcon(ico)}
                          style={[styles.miniChip, editCatIcon === ico && styles.miniChipActive]}
                        >
                          <Text style={{ fontSize: 16 }}>{ico}</Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>

                    <TouchableOpacity
                      style={[styles.saveProductBtn, { backgroundColor: '#10b981' }]}
                      onPress={handleSaveEditCategory}
                      disabled={isSavingCategory}
                    >
                      {isSavingCategory ? (
                        <ActivityIndicator color="#ffffff" />
                      ) : (
                        <Text style={styles.saveProductBtnText}>✓ Update Category & Products</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                  </ScrollView>
                )}

                {/* ADD CATEGORY DRAWER - Fully Scrollable */}
                {isAddingCategory && !editingCat && (
                  <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 100 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={true}>
                  <View style={styles.addProductForm}>
                    <Text style={styles.formTitle}>Create New Category</Text>

                    <Text style={styles.inputMiniLabel}>Category Name * (e.g. Surface Box, LED Batten)</Text>
                    <TextInput
                      style={styles.formInput}
                      placeholder="Category Name"
                      placeholderTextColor="#94a3b8"
                      value={newCatName}
                      onChangeText={setNewCatName}
                    />

                    {/* Category Photo Section */}
                    <Text style={styles.inputMiniLabel}>Category Photo (Recommended: 600 × 450 px, 4:3 Ratio)</Text>
                    <View style={styles.photoSection}>
                      {newCatImage ? (
                        <View style={styles.photoPreviewWrapper}>
                          <ExpoImage source={{ uri: newCatImage }} style={styles.photoPreviewImage} contentFit="cover" />
                          <TouchableOpacity style={styles.removePhotoBtn} onPress={() => setNewCatImage('')}>
                            <Text style={styles.removePhotoText}>✕ Remove Photo</Text>
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <View style={styles.photoPlaceholder}>
                          <Text style={styles.photoPlaceholderIcon}>🖼️</Text>
                          <Text style={styles.photoPlaceholderText}>No category photo (using default icon)</Text>
                        </View>
                      )}

                      <View style={styles.photoActionsRow}>
                        <TouchableOpacity
                          style={styles.photoActionBtn}
                          onPress={() => handlePickCategoryPhoto(false, true)}
                          disabled={isUploadingCatPhoto}
                        >
                          <Text style={styles.photoActionBtnText}>📸 Take Photo</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.photoActionBtn}
                          onPress={() => handlePickCategoryPhoto(false, false)}
                          disabled={isUploadingCatPhoto}
                        >
                          <Text style={styles.photoActionBtnText}>🖼️ Choose Gallery</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.photoActionBtn, styles.photoActionBtnOutline]}
                          onPress={() => setShowNewCatUrlInput(!showNewCatUrlInput)}
                        >
                          <Text style={styles.photoActionBtnTextOutline}>🔗 URL</Text>
                        </TouchableOpacity>
                      </View>

                      {isUploadingCatPhoto && (
                        <View style={styles.photoUploadingRow}>
                          <ActivityIndicator size="small" color={theme.primaryColor} />
                          <Text style={styles.photoUploadingText}>Uploading category photo...</Text>
                        </View>
                      )}

                      {showNewCatUrlInput && (
                        <View style={styles.photoUrlBox}>
                          <TextInput
                            style={styles.photoUrlInput}
                            placeholder="Enter image URL (https://...)"
                            placeholderTextColor="#94a3b8"
                            autoCapitalize="none"
                            value={newCatUrlText}
                            onChangeText={setNewCatUrlText}
                          />
                          <TouchableOpacity
                            style={styles.photoUrlApplyBtn}
                            onPress={() => {
                              if (newCatUrlText.trim()) {
                                setNewCatImage(newCatUrlText.trim());
                                setNewCatUrlText('');
                                setShowNewCatUrlInput(false);
                              }
                            }}
                          >
                            <Text style={styles.photoUrlApplyBtnText}>Apply</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>

                    <Text style={styles.inputMiniLabel}>Category Icon (Tap to select)</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                      {['▤', '▣', '▧', '⚡', '🔌', '💡', '📦', '🏷️', '✨', '🔘'].map((ico) => (
                        <TouchableOpacity
                          key={ico}
                          onPress={() => setNewCatIcon(ico)}
                          style={[styles.miniChip, newCatIcon === ico && styles.miniChipActive]}
                        >
                          <Text style={{ fontSize: 16 }}>{ico}</Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>

                    <TouchableOpacity
                      style={[styles.saveProductBtn, { backgroundColor: theme.primaryColor }]}
                      onPress={handleSaveNewCategory}
                      disabled={isSavingCategory}
                    >
                      {isSavingCategory ? (
                        <ActivityIndicator color="#ffffff" />
                      ) : (
                        <Text style={styles.saveProductBtnText}>✓ Save Category</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                  </ScrollView>
                )}

                {/* Categories List - Visible when not adding or editing */}
                {!editingCat && !isAddingCategory && (
                <FlatList
                  data={adminCategories}
                  keyExtractor={(item) => item.name}
                  contentContainerStyle={styles.catalogList}
                  ListEmptyComponent={
                    <View style={{ padding: 40, alignItems: 'center' }}>
                      <Text style={{ fontSize: 40, marginBottom: 8 }}>📁</Text>
                      <Text style={{ fontSize: 17, fontWeight: '800', color: '#1e293b', marginBottom: 4 }}>
                        No Categories Found
                      </Text>
                      <Text style={{ fontSize: 13, color: '#64748b', textAlign: 'center', marginBottom: 18 }}>
                        You currently have no categories in your store. Tap the green button below to create your first category.
                      </Text>
                      <TouchableOpacity
                        style={[
                          styles.addProductBtn,
                          {
                            backgroundColor: '#16a34a',
                            alignSelf: 'center',
                            paddingHorizontal: 22,
                            paddingVertical: 12,
                            borderRadius: 12,
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 8,
                            shadowColor: '#16a34a',
                            shadowOffset: { width: 0, height: 4 },
                            shadowOpacity: 0.3,
                            shadowRadius: 6,
                            elevation: 4,
                          },
                        ]}
                        onPress={() => {
                          setIsAddingCategory(true);
                          setEditingCat(null);
                        }}
                        activeOpacity={0.85}
                      >
                        <Text style={{ fontSize: 18, color: '#ffffff', fontWeight: '900' }}>➕</Text>
                        <Text style={[styles.addProductBtnText, { fontSize: 14, fontWeight: '800' }]}>
                          Create First Category
                        </Text>
                      </TouchableOpacity>
                    </View>
                  }
                  renderItem={({ item }) => {
                    const count = products.filter((p) => p.categoryName === item.name).length;
                    const isSelected = selectedCategoryNames.includes(item.name);
                    return (
                      <TouchableOpacity
                        activeOpacity={isCategorySelectMode ? 0.7 : 1}
                        onPress={() => {
                          if (isCategorySelectMode) {
                            setSelectedCategoryNames((prev) =>
                              prev.includes(item.name)
                                ? prev.filter((n) => n !== item.name)
                                : [...prev, item.name]
                            );
                          }
                        }}
                        style={[
                          styles.categoryCardItem,
                          isSelected && { backgroundColor: '#fef2f2', borderColor: '#fca5a5' },
                        ]}
                      >
                        {isCategorySelectMode && (
                          <View style={styles.checkboxContainer}>
                            <View
                              style={[
                                styles.checkboxBox,
                                isSelected && styles.checkboxBoxChecked,
                              ]}
                            >
                              {isSelected && <Text style={styles.checkboxCheckmark}>✓</Text>}
                            </View>
                          </View>
                        )}
                        {item.imageUrl ? (
                          <ExpoImage
                            source={{ uri: item.imageUrl }}
                            style={styles.categoryThumbImage}
                            contentFit="cover"
                          />
                        ) : (
                          <View style={styles.categoryIconBox}>
                            <Text style={styles.categoryIconText}>{item.icon || '▤'}</Text>
                          </View>
                        )}
                        <View style={styles.categoryInfoBox}>
                          <Text style={styles.categoryNameText} numberOfLines={1} ellipsizeMode="tail">
                            {item.name}
                          </Text>
                          <Text style={styles.categoryProductCount} numberOfLines={1}>
                            {count} product{count === 1 ? '' : 's'} assigned
                          </Text>
                        </View>
                        {!isCategorySelectMode && (
                          <View style={styles.categoryActionsRow}>
                            <TouchableOpacity
                              style={styles.categoryEditBtn}
                              onPress={() => handleOpenEditCategory(item)}
                              activeOpacity={0.7}
                            >
                              <Text style={styles.categoryEditBtnText} numberOfLines={1}>✏️ Edit</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={styles.categoryDeleteBtn}
                              onPress={() => handleDeleteCategory(item.name)}
                              activeOpacity={0.7}
                            >
                              <Text style={styles.categoryDeleteBtnText} numberOfLines={1}>🗑 Delete</Text>
                            </TouchableOpacity>
                          </View>
                        )}
                      </TouchableOpacity>
                    );
                  }}
                />
                )}

                {/* Floating Plus Action Button to Create Category */}
                {!isAddingCategory && !editingCat && (
                  <TouchableOpacity
                    style={[styles.categoryFab, { bottom: Math.max(insets.bottom + 20, 24) }]}
                    onPress={() => {
                      setIsAddingCategory(true);
                      setEditingCat(null);
                    }}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.categoryFabIcon}>➕</Text>
                    <Text style={styles.categoryFabText}>New Category</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* TAB CONTENT: CUSTOMERS */}
            {activeTab === 'customers' && (
              <View style={styles.tabContent}>
                {/* Header row with Title and Selection Mode Toggle */}
                <View style={styles.customerSelectBar}>
                  <Text style={styles.customerSelectTitle}>
                    Customer Accounts ({customers.length})
                  </Text>
                  <TouchableOpacity
                    style={[
                      styles.customerSelectToggleBtn,
                      { backgroundColor: isCustomerSelectMode ? '#dc2626' : '#475569' },
                    ]}
                    onPress={() => {
                      setIsCustomerSelectMode(!isCustomerSelectMode);
                      if (isCustomerSelectMode) {
                        setSelectedCustomerIds([]);
                      }
                    }}
                  >
                    <Text style={{ color: '#ffffff', fontSize: 11, fontWeight: '700' }}>
                      {isCustomerSelectMode ? '✕ Exit' : '☑️ Select'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Bulk Customer Selection Bar */}
                {isCustomerSelectMode && (
                  <View style={styles.bulkActionBar}>
                    <TouchableOpacity
                      style={styles.bulkSelectAllBtn}
                      onPress={() => {
                        const allIds = filteredCustomers.map((c) => c.id);
                        const allSelected =
                          allIds.length > 0 &&
                          allIds.every((id) => selectedCustomerIds.includes(id));
                        if (allSelected) {
                          setSelectedCustomerIds([]);
                        } else {
                          setSelectedCustomerIds(allIds);
                        }
                      }}
                    >
                      <Text style={styles.bulkSelectAllBtnText}>
                        {filteredCustomers.length > 0 &&
                        filteredCustomers.every((c) => selectedCustomerIds.includes(c.id))
                          ? 'Deselect All'
                          : `Select All (${filteredCustomers.length})`}
                      </Text>
                    </TouchableOpacity>

                    <Text style={styles.bulkSelectedCountText}>
                      {selectedCustomerIds.length} selected
                    </Text>

                    <TouchableOpacity
                      disabled={selectedCustomerIds.length === 0 || isDeletingBulkCustomers}
                      style={[
                        styles.bulkDeleteBtn,
                        (selectedCustomerIds.length === 0 || isDeletingBulkCustomers) && {
                          opacity: 0.4,
                        },
                      ]}
                      onPress={handleBulkDeleteCustomers}
                    >
                      <Text style={styles.bulkDeleteBtnText}>
                        {isDeletingBulkCustomers
                          ? 'Deleting...'
                          : `🗑 Delete (${selectedCustomerIds.length})`}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* Filter Chips */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.filterScrollView}
                  contentContainerStyle={styles.filterContainer}
                >
                  {(
                    [
                      { key: 'all', label: `All (${customers.length})` },
                      { key: 'pending', label: `⏳ Pending Approval (${pendingCustomersCount})` },
                      { key: 'approved', label: '✓ Approved' },
                      { key: 'rejected', label: '✕ Rejected' },
                    ] as const
                  ).map((f) => (
                    <TouchableOpacity
                      key={f.key}
                      style={[
                        styles.filterChip,
                        customerFilter === f.key && [
                          styles.filterChipActive,
                          { backgroundColor: theme.primaryColor },
                        ],
                      ]}
                      onPress={() => setCustomerFilter(f.key)}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          customerFilter === f.key && styles.filterChipTextActive,
                        ]}
                      >
                        {f.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                {/* Customers List */}
                {isLoadingCustomers && customers.length === 0 ? (
                  <View style={styles.centerLoading}>
                    <ActivityIndicator size="large" color={theme.primaryColor} />
                    <Text style={styles.loadingText}>Loading registered customers...</Text>
                  </View>
                ) : filteredCustomers.length === 0 ? (
                  <View style={styles.emptyContainer}>
                    <Text style={styles.emptyTitle}>No Customers Found</Text>
                    <Text style={styles.emptySubtitle}>No customer accounts match this filter.</Text>
                  </View>
                ) : (
                  <FlatList
                    data={filteredCustomers}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={styles.ordersList}
                    renderItem={({ item }) => {
                      const isSelected = selectedCustomerIds.includes(item.id);
                      return (
                        <TouchableOpacity
                          activeOpacity={isCustomerSelectMode ? 0.7 : 1}
                          onPress={() => {
                            if (isCustomerSelectMode) {
                              setSelectedCustomerIds((prev) =>
                                prev.includes(item.id)
                                  ? prev.filter((i) => i !== item.id)
                                  : [...prev, item.id]
                              );
                            }
                          }}
                          style={[
                            styles.orderCard,
                            isSelected && { backgroundColor: '#fef2f2', borderColor: '#fca5a5' },
                          ]}
                        >
                          {/* Header */}
                          <View style={styles.orderCardHeader}>
                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                              {isCustomerSelectMode && (
                                <View style={styles.checkboxContainer}>
                                  <View
                                    style={[
                                      styles.checkboxBox,
                                      isSelected && styles.checkboxBoxChecked,
                                    ]}
                                  >
                                    {isSelected && <Text style={styles.checkboxCheckmark}>✓</Text>}
                                  </View>
                                </View>
                              )}
                              <View>
                                <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }}>
                                  <Text style={styles.orderNumberText}>{item.name}</Text>
                                  {item.customerCode ? (
                                    <View style={{ backgroundColor: '#f3e8ff', borderWidth: 1, borderColor: '#d8b4fe', borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1, marginLeft: 6 }}>
                                      <Text style={{ fontSize: 10, fontWeight: '800', color: '#6b21a8', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' }}>
                                        {item.customerCode}
                                      </Text>
                                    </View>
                                  ) : null}
                                </View>
                                <Text style={styles.orderDateText}>
                                  Reg: {new Date(item.registeredAt).toLocaleDateString('en-IN')}
                                </Text>
                              </View>
                            </View>
                            <View
                              style={[
                                styles.billingTypeBadge,
                                {
                                  backgroundColor:
                                    item.status === 'approved'
                                      ? '#ecfdf5'
                                      : item.status === 'pending'
                                      ? '#fffbeb'
                                      : '#fef2f2',
                                  borderColor:
                                    item.status === 'approved'
                                      ? '#a7f3d0'
                                      : item.status === 'pending'
                                      ? '#fde68a'
                                      : '#fecaca',
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.billingTypeBadgeText,
                                  {
                                    color:
                                      item.status === 'approved'
                                        ? '#059669'
                                        : item.status === 'pending'
                                        ? '#b45309'
                                        : '#dc2626',
                                  },
                                ]}
                              >
                                {item.status === 'approved'
                                  ? '✓ Approved'
                                  : item.status === 'pending'
                                  ? '⏳ Pending Approval'
                                  : '✕ Rejected'}
                              </Text>
                            </View>
                          </View>

                          {/* Customer Details Box */}
                          <View style={styles.customerBox}>
                            <Text style={styles.customerPhone}>📞 +{item.phone}</Text>
                            <Text style={styles.customerAddress}>
                              GSTIN: <Text style={{ fontWeight: 'bold' }}>{item.gstin || 'N/A'}</Text>
                            </Text>
                            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                              <Text style={{ fontSize: 11, color: '#64748b', marginRight: 4 }}>
                                Credentials:
                              </Text>
                              <Text
                                style={{
                                  fontSize: 11,
                                  fontWeight: '700',
                                  color: '#065f46',
                                  backgroundColor: '#d1fae5',
                                  paddingHorizontal: 6,
                                  paddingVertical: 1,
                                  borderRadius: 4,
                                  fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
                                }}
                              >
                                Protected (Hashed)
                              </Text>
                            </View>
                          </View>

                          {/* Action Buttons: Call & WhatsApp */}
                          {!isCustomerSelectMode && (
                            <View style={styles.actionButtonsRow}>
                              <TouchableOpacity
                                style={styles.callBtn}
                                onPress={() => handleCallCustomer(item.phone)}
                              >
                                <Text style={styles.callBtnText}>📞 Call</Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                style={styles.whatsappBtn}
                                onPress={() => handleSendCustomerWhatsApp(item)}
                              >
                                <Text style={styles.whatsappBtnText}>💬 Send WhatsApp Approval</Text>
                              </TouchableOpacity>
                            </View>
                          )}

                          {/* Approval Actions */}
                          {!isCustomerSelectMode && (
                            <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                              {item.status !== 'approved' && (
                                <TouchableOpacity
                                  style={[styles.primaryBtn, { flex: 1, backgroundColor: '#059669', paddingVertical: 9 }]}
                                  onPress={() => handleUpdateCustomer(item.id, 'approved')}
                                  disabled={updatingCustId === item.id}
                                >
                                  <Text style={styles.primaryBtnText}>✓ Approve Account</Text>
                                </TouchableOpacity>
                              )}
                              {item.status !== 'rejected' && (
                                <TouchableOpacity
                                  style={[
                                    styles.primaryBtn,
                                    {
                                      flex: item.status === 'approved' ? 1 : 0.6,
                                      backgroundColor: '#fee2e2',
                                      paddingVertical: 9,
                                    },
                                  ]}
                                  onPress={() => handleUpdateCustomer(item.id, 'rejected')}
                                  disabled={updatingCustId === item.id}
                                >
                                  <Text style={[styles.primaryBtnText, { color: '#b91c1c' }]}>
                                    ✕ Reject
                                  </Text>
                                </TouchableOpacity>
                              )}
                              <TouchableOpacity
                                style={{
                                  paddingHorizontal: 10,
                                  justifyContent: 'center',
                                  alignItems: 'center',
                                  backgroundColor: '#f1f5f9',
                                  borderRadius: 8,
                                }}
                                onPress={() => handleDeleteCustomer(item.id, item.name)}
                              >
                                <Text style={{ fontSize: 13 }}>🗑</Text>
                              </TouchableOpacity>
                            </View>
                          )}
                        </TouchableOpacity>
                      );
                    }}
                  />
                )}
              </View>
            )}

            {/* TAB CONTENT: SETTINGS */}
            {activeTab === 'settings' && (
              <ScrollView style={styles.tabContent} contentContainerStyle={{ padding: 16 }}>
                {/* Store WhatsApp Hotline */}
                <View style={styles.settingsCard}>
                  <Text style={styles.settingsCardTitle}>Store WhatsApp Hotline</Text>
                  <Text style={styles.settingsCardDesc}>
                    When customers tap "Direct Store WhatsApp" or contact you, this number receives
                    the orders.
                  </Text>
                  <TextInput
                    style={styles.settingsInput}
                    placeholder="e.g. 919066332212"
                    placeholderTextColor="#94a3b8"
                    keyboardType="phone-pad"
                    value={newHotline}
                    onChangeText={setNewHotline}
                  />
                  <TouchableOpacity
                    style={[styles.saveSettingsBtn, { backgroundColor: theme.primaryColor }]}
                    onPress={handleSaveHotline}
                    disabled={isSavingSettings}
                  >
                    {isSavingSettings ? (
                      <ActivityIndicator color="#ffffff" />
                    ) : (
                      <Text style={styles.saveSettingsBtnText}>✓ Update Hotline Number</Text>
                    )}
                  </TouchableOpacity>
                </View>

                {/* Promotional Announcement Banner */}
                <View style={styles.settingsCard}>
                  <Text style={styles.settingsCardTitle}>Customer App Promotional Banner</Text>
                  <Text style={styles.settingsCardDesc}>
                    This banner is displayed on the customer app home screen right below the search bar.
                  </Text>

                  <Text style={styles.inputMiniLabel}>Banner Badge</Text>
                  <TextInput
                    style={styles.settingsInput}
                    placeholder="e.g. ⚡ SPECIAL WHOLESALE OFFER"
                    placeholderTextColor="#94a3b8"
                    value={bannerBadge}
                    onChangeText={setBannerBadge}
                  />

                  <Text style={styles.inputMiniLabel}>Banner Title *</Text>
                  <TextInput
                    style={styles.settingsInput}
                    placeholder="e.g. Havery Gold Modular Range 2026"
                    placeholderTextColor="#94a3b8"
                    value={bannerTitle}
                    onChangeText={setBannerTitle}
                  />

                  <Text style={styles.inputMiniLabel}>Banner Subtitle / Discount Highlight</Text>
                  <TextInput
                    style={styles.settingsInput}
                    placeholder="e.g. Special Wholesale Margin: Flat 62% Off on Modular Switches"
                    placeholderTextColor="#94a3b8"
                    value={bannerSubtitle}
                    onChangeText={setBannerSubtitle}
                  />

                  {/* Banner Photo Section */}
                  <Text style={styles.inputMiniLabel}>Banner Photo / Cover (Recommended: 1200 × 675 px, 16:9 Ratio)</Text>
                  <View style={styles.photoSection}>
                    {bannerImageUrl ? (
                      <View style={styles.photoPreviewWrapper}>
                        <ExpoImage source={{ uri: bannerImageUrl }} style={styles.bannerPreviewImage} contentFit="cover" />
                        <TouchableOpacity style={styles.removePhotoBtn} onPress={() => setBannerImageUrl('')}>
                          <Text style={styles.removePhotoText}>✕ Remove Banner Photo</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View style={styles.photoPlaceholder}>
                        <Text style={styles.photoPlaceholderIcon}>📢</Text>
                        <Text style={styles.photoPlaceholderText}>No banner photo (gradient background will be used)</Text>
                      </View>
                    )}

                    <View style={styles.photoActionsRow}>
                      <TouchableOpacity
                        style={styles.photoActionBtn}
                        onPress={() => handlePickBannerPhoto(true)}
                        disabled={isUploadingBannerPhoto}
                      >
                        <Text style={styles.photoActionBtnText}>📸 Take Photo</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.photoActionBtn}
                        onPress={() => handlePickBannerPhoto(false)}
                        disabled={isUploadingBannerPhoto}
                      >
                        <Text style={styles.photoActionBtnText}>🖼️ Choose Gallery</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.photoActionBtn, styles.photoActionBtnOutline]}
                        onPress={() => setShowBannerUrlInput(!showBannerUrlInput)}
                      >
                        <Text style={styles.photoActionBtnTextOutline}>🔗 URL</Text>
                      </TouchableOpacity>
                    </View>

                    {isUploadingBannerPhoto && (
                      <View style={styles.photoUploadingRow}>
                        <ActivityIndicator size="small" color={theme.primaryColor} />
                        <Text style={styles.photoUploadingText}>Uploading banner photo...</Text>
                      </View>
                    )}

                    {showBannerUrlInput && (
                      <View style={styles.photoUrlBox}>
                        <TextInput
                          style={styles.photoUrlInput}
                          placeholder="Enter image URL (https://...)"
                          placeholderTextColor="#94a3b8"
                          autoCapitalize="none"
                          value={bannerUrlText}
                          onChangeText={setBannerUrlText}
                        />
                        <TouchableOpacity
                          style={styles.photoUrlApplyBtn}
                          onPress={() => {
                            if (bannerUrlText.trim()) {
                              setBannerImageUrl(bannerUrlText.trim());
                              setBannerUrlText('');
                              setShowBannerUrlInput(false);
                            }
                          }}
                        >
                          <Text style={styles.photoUrlApplyBtnText}>Apply</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                    <TouchableOpacity
                      onPress={() => setBannerIsActive(!bannerIsActive)}
                      style={[
                        styles.miniChip,
                        bannerIsActive
                          ? { backgroundColor: '#dcfce7', borderColor: '#86efac' }
                          : { backgroundColor: '#fee2e2', borderColor: '#fca5a5' },
                      ]}
                    >
                      <Text style={{ fontWeight: 'bold', color: bannerIsActive ? '#15803d' : '#b91c1c' }}>
                        {bannerIsActive ? '✓ Banner is Active (Visible in App)' : '✕ Banner is Hidden'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity
                    style={[styles.saveSettingsBtn, { backgroundColor: theme.primaryColor }]}
                    onPress={handleSaveBanner}
                    disabled={isSavingBanner}
                  >
                    {isSavingBanner ? (
                      <ActivityIndicator color="#ffffff" />
                    ) : (
                      <Text style={styles.saveSettingsBtnText}>✓ Save Announcement Banner</Text>
                    )}
                  </TouchableOpacity>
                </View>

                {/* Server Base URL */}
                <View style={styles.settingsCard}>
                  <Text style={styles.settingsCardTitle}>Admin Server Connection</Text>
                  <Text style={styles.settingsCardDesc}>
                    Point your mobile app to your laptop IP or deployed cloud URL.
                  </Text>
                  <TextInput
                    style={styles.settingsInput}
                    placeholder="http://192.168.1.7:3000"
                    placeholderTextColor="#94a3b8"
                    autoCapitalize="none"
                    value={serverUrl}
                    onChangeText={setServerUrl}
                  />
                  <TouchableOpacity
                    style={[styles.saveSettingsBtn, { backgroundColor: '#0f766e' }]}
                    onPress={handleSaveServerUrl}
                  >
                    <Text style={styles.saveSettingsBtnText}>✓ Test & Connect Server</Text>
                  </TouchableOpacity>
                </View>

                {/* Admin Access Info */}
                <View style={[styles.settingsCard, { backgroundColor: '#f8fafc' }]}>
                  <Text style={styles.settingsCardTitle}>Security & Access</Text>
                  <Text style={styles.settingsCardDesc}>
                    • Passcode is secured by the central Admin Key.{'\n'}• You can change this
                    key anytime on the web admin panel under Store Settings.{'\n'}• To exit admin
                    mode, tap the lock icon (🔒) in the top bar.
                  </Text>
                </View>
              </ScrollView>
            )}
          </View>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
    maxWidth: 900,
    width: '100%',
    alignSelf: 'center',
  },
  // Auth Screen
  authScrollView: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  authContainer: {
    flexGrow: 1,
    backgroundColor: '#0f172a',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  authCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  authIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  authIconText: {
    fontSize: 26,
  },
  authTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0f172a',
    marginBottom: 4,
  },
  authSubtitle: {
    fontSize: 13,
    color: '#64748b',
    marginBottom: 20,
    textAlign: 'center',
  },
  authInputContainer: {
    width: '100%',
    marginBottom: 14,
  },
  authInputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  authInput: {
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
  },
  authErrorText: {
    color: '#ef4444',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 12,
    textAlign: 'center',
  },
  authLoginBtn: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 14,
  },
  authLoginBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  authCloseBtn: {
    paddingVertical: 8,
  },
  authCloseBtnText: {
    color: '#64748b',
    fontSize: 13,
    fontWeight: '600',
  },

  // Admin Main Screen
  adminMain: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ? StatusBar.currentHeight + 10 : 24) : 16,
    paddingBottom: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
  },
  topBarTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  adminBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginRight: 8,
  },
  adminBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '900',
  },
  topBarTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
  },
  topBarActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  refreshBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#f1f5f9',
    borderRadius: 6,
    marginRight: 8,
  },
  refreshBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  logoutBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: '#f1f5f9',
    borderRadius: 6,
    marginRight: 8,
  },
  logoutBtnText: {
    fontSize: 14,
  },
  closeBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  closeBtnText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#64748b',
  },

  // Metrics Bar
  metricsBar: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  metricCard: {
    flex: 1,
    paddingHorizontal: 8,
  },
  metricLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748b',
    marginBottom: 2,
  },
  metricValue: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0f172a',
  },
  metricSub: {
    fontSize: 12,
    fontWeight: 'normal',
    color: '#64748b',
  },

  // Tabs Bar
  tabsBarWrapper: {
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  tabsBar: {
    flexDirection: 'row',
    paddingHorizontal: 4,
  },
  tabItem: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    minWidth: 70,
  },
  tabItemActive: {
    borderBottomColor: '#0f172a',
  },
  tabItemText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
  },

  tabContent: {
    flex: 1,
  },

  // Filters
  filterScrollView: {
    maxHeight: 46,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  filterContainer: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignItems: 'center',
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#f1f5f9',
    marginRight: 8,
  },
  filterChipActive: {
    backgroundColor: '#0f172a',
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  filterChipTextActive: {
    color: '#ffffff',
  },

  // Orders List
  ordersList: {
    padding: 12,
  },
  orderCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  orderCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  orderNumberText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  orderDateText: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  billingTypeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  billingTypeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  customerBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
  },
  customerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  customerName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  ttBadge: {
    backgroundColor: '#fef3c7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  ttBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#b45309',
  },
  customerPhone: {
    fontSize: 13,
    color: '#334155',
    fontWeight: '600',
    marginTop: 2,
  },
  customerAddress: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 4,
  },
  itemsSummaryBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#f1f5f9',
    marginBottom: 10,
  },
  itemsSummaryText: {
    flex: 1,
    fontSize: 12,
    color: '#475569',
    marginRight: 10,
  },
  orderTotalText: {
    fontSize: 13,
    color: '#0f172a',
  },

  // Action Buttons
  actionButtonsRow: {
    flexDirection: 'row',
    marginBottom: 12,
    gap: 8,
  },
  callBtn: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  callBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0f172a',
  },
  whatsappBtn: {
    flex: 1,
    backgroundColor: '#25D366',
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  whatsappBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },

  // Status Section
  statusSection: {
    paddingTop: 4,
  },
  statusLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  statusChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  statusChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  statusChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  statusChipTextActive: {
    color: '#ffffff',
    fontWeight: '800',
  },

  // Center / Empty Loading
  centerLoading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 13,
    color: '#64748b',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#334155',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 4,
  },

  // Product Tab
  productsTopBar: {
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 8,
  },
  productSearchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 40,
  },
  productSearchIcon: {
    fontSize: 14,
    marginRight: 6,
    color: '#64748b',
  },
  productSearchInput: {
    flex: 1,
    height: '100%',
    fontSize: 13,
    color: '#0f172a',
    paddingVertical: 0,
  },
  productSearchClearBtn: {
    padding: 4,
  },
  productSearchClearText: {
    fontSize: 12,
    color: '#94a3b8',
    fontWeight: '700',
  },
  productsActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  productTopActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 8,
    minHeight: 36,
  },
  productTopActionBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 12,
  },
  addProductBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addProductBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 12,
  },
  bulkBtn: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bulkBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 12,
  },
  bulkDrawer: {
    backgroundColor: '#f0f9ff',
    padding: 14,
    borderBottomWidth: 2,
    borderBottomColor: '#bae6fd',
    marginBottom: 8,
  },
  bulkSubtitle: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  bulkModeRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#cbd5e1',
    marginVertical: 10,
  },
  bulkModeTab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
  },
  bulkModeTabActive: {
    borderBottomWidth: 2,
    borderBottomColor: '#0284c7',
  },
  bulkModeTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
  },
  bulkModeTabTextActive: {
    color: '#0284c7',
    fontWeight: '800',
  },
  bulkSectionContent: {
    gap: 10,
  },
  templateCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    padding: 10,
  },
  templateCardTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0f172a',
  },
  templateCardDesc: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 2,
  },
  downloadTemplateBtn: {
    backgroundColor: '#e0f2fe',
    borderWidth: 1,
    borderColor: '#7dd3fc',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  downloadTemplateBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0369a1',
  },
  pickFileBtn: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#7dd3fc',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickFileBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0284c7',
  },
  pickFileBtnSub: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  duplicateModeBox: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#fed7aa',
    borderRadius: 10,
    padding: 10,
  },
  duplicateModeTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#7c2d12',
    marginBottom: 6,
  },
  duplicateModeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  duplicateModeBtn: {
    flex: 1,
    paddingVertical: 7,
    paddingHorizontal: 6,
    borderRadius: 7,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  duplicateModeBtnActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
  },
  duplicateModeBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  duplicateModeBtnTextActive: {
    color: '#ffffff',
    fontWeight: '800',
  },
  duplicateModeHint: {
    fontSize: 10,
    color: '#9a3412',
    marginTop: 5,
    fontStyle: 'italic',
  },
  formatHintText: {
    fontSize: 10,
    color: '#64748b',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    marginBottom: 4,
  },
  bulkTextArea: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    padding: 10,
    fontSize: 11,
    color: '#0f172a',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    minHeight: 90,
    textAlignVertical: 'top',
  },
  parseOnlineBtn: {
    backgroundColor: '#0f172a',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  parseOnlineBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  bulkPreviewContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    padding: 10,
    marginTop: 8,
  },
  bulkPreviewTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#15803d',
    marginBottom: 6,
  },
  bulkPreviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  bulkPreviewCode: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0f172a',
    width: 80,
  },
  bulkPreviewName: {
    fontSize: 11,
    color: '#334155',
    flex: 1,
  },
  bulkPreviewPrice: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0f172a',
    width: 60,
    textAlign: 'right',
  },

  addProductForm: {
    backgroundColor: '#ffffff',
    padding: 14,
    borderBottomWidth: 2,
    borderBottomColor: '#e2e8f0',
  },
  editProductForm: {
    backgroundColor: '#f0fdf4',
    padding: 14,
    borderBottomWidth: 2,
    borderBottomColor: '#86efac',
    marginBottom: 8,
  },
  formTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  formTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
  },
  inputMiniLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 2,
    textTransform: 'uppercase',
  },
  miniChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    marginRight: 6,
    marginBottom: 4,
  },
  miniChipActive: {
    backgroundColor: '#c91f31',
    borderColor: '#b91c1c',
  },
  miniChipBrandActive: {
    backgroundColor: '#0f766e',
    borderColor: '#0f766e',
  },
  miniChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  miniChipTextActive: {
    color: '#ffffff',
  },
  inlineBrandBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 8,
    padding: 6,
    marginBottom: 8,
    gap: 6,
  },
  inlineBrandInput: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 5,
    fontSize: 12,
  },
  inlineBrandBtn: {
    backgroundColor: '#16a34a',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 6,
  },
  inlineBrandBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  formRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  formInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 12,
    backgroundColor: '#ffffff',
    marginBottom: 8,
  },
  saveProductBtn: {
    paddingVertical: 10,
    borderRadius: 6,
    alignItems: 'center',
    marginTop: 4,
  },
  saveProductBtnText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 13,
  },

  catalogList: {
    padding: 12,
  },
  productRow: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
  },
  productRowName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  productMetaRow: {
    flexDirection: 'row',
    marginTop: 2,
  },
  productRowCode: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#64748b',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  productRowCategory: {
    fontSize: 11,
    color: '#94a3b8',
    marginLeft: 6,
  },
  productRowPrice: {
    fontSize: 12,
    color: '#0f766e',
    fontWeight: '600',
    marginTop: 3,
  },
  editProductBtn: {
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  editProductBtnText: {
    color: '#0369a1',
    fontSize: 11,
    fontWeight: '700',
  },
  deleteProductBtn: {
    backgroundColor: '#fee2e2',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteProductBtnText: {
    color: '#b91c1c',
    fontSize: 11,
    fontWeight: '700',
  },

  // Settings Tab
  settingsCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  settingsCardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 4,
  },
  settingsCardDesc: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 18,
    marginBottom: 12,
  },
  settingsInput: {
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
    marginBottom: 12,
  },
  saveSettingsBtn: {
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  saveSettingsBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  primaryBtn: {
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  // Photo Picker Styles
  photoPickerContainer: {
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  photoSection: {
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  photoPreviewWrapper: {
    alignItems: 'center',
    marginBottom: 10,
  },
  photoPreviewImage: {
    width: '100%',
    height: 140,
    borderRadius: 8,
    backgroundColor: '#ffffff',
  },
  removePhotoBtn: {
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: '#fee2e2',
    borderRadius: 6,
  },
  removePhotoText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ef4444',
  },
  photoPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 80,
    backgroundColor: '#f1f5f9',
    borderRadius: 8,
    marginBottom: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#cbd5e1',
  },
  photoPlaceholderIcon: {
    fontSize: 24,
    marginBottom: 2,
  },
  photoPlaceholderText: {
    fontSize: 12,
    color: '#94a3b8',
    fontWeight: '500',
  },
  photoActionsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  photoActionBtn: {
    flex: 1,
    backgroundColor: '#3b82f6',
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoActionBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  photoActionBtnOutline: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#3b82f6',
  },
  photoActionBtnTextOutline: {
    color: '#3b82f6',
    fontSize: 11,
    fontWeight: '700',
  },
  photoUploadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    justifyContent: 'center',
    gap: 6,
  },
  photoUploadingText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
  },
  photoUrlBox: {
    flexDirection: 'row',
    marginTop: 8,
    gap: 6,
  },
  photoUrlInput: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12,
    color: '#0f172a',
  },
  photoUrlApplyBtn: {
    backgroundColor: '#10b981',
    paddingHorizontal: 14,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoUrlApplyBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 12,
  },
  // Product Row Thumbnail
  productRowThumb: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    overflow: 'hidden',
  },
  productRowThumbImg: {
    width: '100%',
    height: '100%',
  },
  productRowThumbIcon: {
    fontSize: 20,
    color: '#64748b',
  },
  // Category Card Styles
  categoryCardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    padding: 12,
    borderRadius: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  categoryThumbImage: {
    width: 44,
    height: 44,
    borderRadius: 10,
    marginRight: 12,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  bannerPreviewImage: {
    width: '100%',
    height: 120,
    borderRadius: 8,
    backgroundColor: '#f8fafc',
  },
  categoryIconBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#fff0f1',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  categoryIconText: {
    fontSize: 20,
    color: '#c91f31',
  },
  categoryInfoBox: {
    flex: 1,
    minWidth: 0,
    marginRight: 8,
  },
  categoryNameText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  categoryProductCount: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  categoryActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  categoryEditBtn: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryEditBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0f172a',
  },
  categoryDeleteBtn: {
    backgroundColor: '#fff1f2',
    borderWidth: 1,
    borderColor: '#fecdd3',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryDeleteBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#e11d48',
  },
  catalogHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  catalogTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  catalogSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  // Bulk Action Bar & Selection Styles
  bulkActionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fef2f2',
    borderBottomWidth: 1,
    borderBottomColor: '#fecaca',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  bulkSelectAllBtn: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  bulkSelectAllBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  bulkSelectedCountText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#b91c1c',
  },
  bulkDeleteBtn: {
    backgroundColor: '#dc2626',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  bulkDeleteBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff',
  },
  checkboxContainer: {
    marginRight: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#94a3b8',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#ffffff',
  },
  checkboxBoxChecked: {
    borderColor: '#dc2626',
    backgroundColor: '#dc2626',
  },
  checkboxCheckmark: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '900',
    lineHeight: 15,
  },
  customerSelectBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 6,
  },
  customerSelectTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  customerSelectToggleBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#475569',
  },
  categoryFab: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    backgroundColor: '#16a34a',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 28,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 8,
    zIndex: 99,
  },
  categoryFabIcon: {
    fontSize: 16,
    color: '#ffffff',
    fontWeight: '900',
    marginRight: 6,
  },
  categoryFabText: {
    fontSize: 13,
    color: '#ffffff',
    fontWeight: '800',
  },
});
