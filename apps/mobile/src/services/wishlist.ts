import * as FileSystem from 'expo-file-system/legacy';

const getWishlistFile = () => {
  const dir = FileSystem.documentDirectory || FileSystem.cacheDirectory || '';
  return `${dir}havery_wishlist.json`;
};

const WEB_STORAGE_KEY = 'hg_wishlist_ids';

/**
 * Loads saved wishlisted product codes/IDs from device
 */
export async function loadWishlist(): Promise<string[]> {
  try {
    // Web fallback
    if (typeof window !== 'undefined' && window.localStorage) {
      const stored = window.localStorage.getItem(WEB_STORAGE_KEY);
      if (stored) return JSON.parse(stored);
    }

    const filePath = getWishlistFile();
    if (filePath) {
      const info = await FileSystem.getInfoAsync(filePath);
      if (info.exists) {
        const raw = await FileSystem.readAsStringAsync(filePath);
        return JSON.parse(raw);
      }
    }
  } catch (err) {
    console.warn('Could not load wishlist:', err);
  }
  return [];
}

/**
 * Saves wishlisted product codes/IDs to device
 */
export async function saveWishlist(ids: string[]): Promise<void> {
  try {
    // Web fallback
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(WEB_STORAGE_KEY, JSON.stringify(ids));
    }

    const filePath = getWishlistFile();
    if (filePath) {
      await FileSystem.writeAsStringAsync(filePath, JSON.stringify(ids));
    }
  } catch (err) {
    console.warn('Could not save wishlist:', err);
  }
}

/**
 * Clears wishlisted items completely from device storage
 */
export async function clearWishlist(): Promise<void> {
  await saveWishlist([]);
}
