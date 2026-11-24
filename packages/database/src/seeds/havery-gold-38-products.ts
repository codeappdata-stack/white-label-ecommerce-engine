export interface SeedCategory {
  name: string;
  slug: string;
  icon: string;
  sortOrder: number;
  imageUrl?: string;
}

export interface SeedProduct {
  code: string;
  categoryName: string;
  brand?: string;
  brandAlias?: string;
  series?: string;
  seriesAlias?: string;
  name: string;
  colour?: string;
  packing?: string;
  listPrice: number;
  discountPct: number;
  withoutBillDiscountPct?: number;
  gstRate: number;
  icon?: string;
  images?: string[];
  description?: string;
}

export const HAVERY_GOLD_CATEGORIES: SeedCategory[] = [
  {
    name: 'Premium Gold',
    slug: 'premium-gold',
    icon: '▣',
    sortOrder: 1,
    imageUrl: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=600&auto=format&fit=crop&q=80',
  },
  {
    name: 'Deluxe Gold',
    slug: 'deluxe-gold',
    icon: '▣',
    sortOrder: 2,
    imageUrl: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&auto=format&fit=crop&q=80',
  },
  {
    name: 'Royal Gold',
    slug: 'royal-gold',
    icon: '▣',
    sortOrder: 3,
    imageUrl: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=600&auto=format&fit=crop&q=80',
  },
  {
    name: 'Premium Single Door',
    slug: 'premium-single-door',
    icon: '▤',
    sortOrder: 4,
    imageUrl: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=600&auto=format&fit=crop&q=80',
  },
  {
    name: 'TPN Double Door',
    slug: 'tpn-double-door',
    icon: '▤',
    sortOrder: 5,
    imageUrl: 'https://images.unsplash.com/photo-1581092335397-9583fe92d232?w=600&auto=format&fit=crop&q=80',
  },
  {
    name: 'Metal Box',
    slug: 'metal-box',
    icon: '▧',
    sortOrder: 6,
    imageUrl: 'https://images.unsplash.com/photo-1581092335397-9583fe92d232?w=600&auto=format&fit=crop&q=80',
  },
];

export const HAVERY_GOLD_PRODUCTS: SeedProduct[] = [
  // 1. Premium Gold (7 items)
  { code: 'H4PG', categoryName: 'Premium Gold', name: '4 Way', listPrice: 755, discountPct: 0, gstRate: 18, icon: '▣', description: 'Havery Gold Premium Gold 4 Way Distribution Board' },
  { code: 'H6PG', categoryName: 'Premium Gold', name: '6 Way', listPrice: 835, discountPct: 0, gstRate: 18, icon: '▣', description: 'Havery Gold Premium Gold 6 Way Distribution Board' },
  { code: 'H8PG', categoryName: 'Premium Gold', name: '8 Way', listPrice: 915, discountPct: 0, gstRate: 18, icon: '▣', description: 'Havery Gold Premium Gold 8 Way Distribution Board' },
  { code: 'H10PG', categoryName: 'Premium Gold', name: '10 Way', listPrice: 995, discountPct: 0, gstRate: 18, icon: '▣', description: 'Havery Gold Premium Gold 10 Way Distribution Board' },
  { code: 'H12PG', categoryName: 'Premium Gold', name: '12 Way', listPrice: 1075, discountPct: 0, gstRate: 18, icon: '▣', description: 'Havery Gold Premium Gold 12 Way Distribution Board' },
  { code: 'H16PG', categoryName: 'Premium Gold', name: '16 Way', listPrice: 1380, discountPct: 0, gstRate: 18, icon: '▣', description: 'Havery Gold Premium Gold 16 Way Distribution Board' },
  { code: 'H18PG', categoryName: 'Premium Gold', name: '18 Way', listPrice: 2250, discountPct: 0, gstRate: 18, icon: '▣', description: 'Havery Gold Premium Gold 18 Way Distribution Board' },

  // 2. Deluxe Gold (6 items)
  { code: 'H4DLX', categoryName: 'Deluxe Gold', name: '4 Way', listPrice: 755, discountPct: 0, gstRate: 18, icon: '▣', description: 'Havery Gold Deluxe Gold 4 Way Distribution Board' },
  { code: 'H6DLX', categoryName: 'Deluxe Gold', name: '6 Way', listPrice: 835, discountPct: 0, gstRate: 18, icon: '▣', description: 'Havery Gold Deluxe Gold 6 Way Distribution Board' },
  { code: 'H8DLX', categoryName: 'Deluxe Gold', name: '8 Way', listPrice: 915, discountPct: 0, gstRate: 18, icon: '▣', description: 'Havery Gold Deluxe Gold 8 Way Distribution Board' },
  { code: 'H10DLX', categoryName: 'Deluxe Gold', name: '10 Way', listPrice: 995, discountPct: 0, gstRate: 18, icon: '▣', description: 'Havery Gold Deluxe Gold 10 Way Distribution Board' },
  { code: 'H12DLX', categoryName: 'Deluxe Gold', name: '12 Way', listPrice: 1075, discountPct: 0, gstRate: 18, icon: '▣', description: 'Havery Gold Deluxe Gold 12 Way Distribution Board' },
  { code: 'H16DLX', categoryName: 'Deluxe Gold', name: '16 Way', listPrice: 1380, discountPct: 0, gstRate: 18, icon: '▣', description: 'Havery Gold Deluxe Gold 16 Way Distribution Board' },

  // 3. Royal Gold (6 items)
  { code: 'H4RG', categoryName: 'Royal Gold', name: '4 Way', listPrice: 1250, discountPct: 0, gstRate: 18, icon: '▣', description: 'Havery Gold Royal Gold Heavy Duty 4 Way Board' },
  { code: 'H6RG', categoryName: 'Royal Gold', name: '6 Way', listPrice: 1350, discountPct: 0, gstRate: 18, icon: '▣', description: 'Havery Gold Royal Gold Heavy Duty 6 Way Board' },
  { code: 'H8RG', categoryName: 'Royal Gold', name: '8 Way', listPrice: 1480, discountPct: 0, gstRate: 18, icon: '▣', description: 'Havery Gold Royal Gold Heavy Duty 8 Way Board' },
  { code: 'H10RG', categoryName: 'Royal Gold', name: '10 Way', listPrice: 1610, discountPct: 0, gstRate: 18, icon: '▣', description: 'Havery Gold Royal Gold Heavy Duty 10 Way Board' },
  { code: 'H12RG', categoryName: 'Royal Gold', name: '12 Way', listPrice: 1780, discountPct: 0, gstRate: 18, icon: '▣', description: 'Havery Gold Royal Gold Heavy Duty 12 Way Board' },
  { code: 'H16RG', categoryName: 'Royal Gold', name: '16 Way', listPrice: 2500, discountPct: 0, gstRate: 18, icon: '▣', description: 'Havery Gold Royal Gold Heavy Duty 16 Way Board' },

  // 4. Premium Single Door (7 items)
  { code: 'H2PP', categoryName: 'Premium Single Door', name: '2 Pole', listPrice: 225, discountPct: 0, gstRate: 18, icon: '▤', description: 'Havery Gold Premium Single Door 2 Pole MCB Enclosure' },
  { code: 'H4PP', categoryName: 'Premium Single Door', name: '4 Pole', listPrice: 250, discountPct: 0, gstRate: 18, icon: '▤', description: 'Havery Gold Premium Single Door 4 Pole MCB Enclosure' },
  { code: 'H4-7PP', categoryName: 'Premium Single Door', name: '4 Pole (7 inch)', listPrice: 480, discountPct: 0, gstRate: 18, icon: '▤', description: 'Havery Gold Premium Single Door 4 Pole (7 inch extended)' },
  { code: 'H4-10PP', categoryName: 'Premium Single Door', name: '4 Pole (10 inch)', listPrice: 700, discountPct: 0, gstRate: 18, icon: '▤', description: 'Havery Gold Premium Single Door 4 Pole (10 inch extended)' },
  { code: 'H4-15PP', categoryName: 'Premium Single Door', name: '4 Pole (15 inch)', listPrice: 850, discountPct: 0, gstRate: 18, icon: '▤', description: 'Havery Gold Premium Single Door 4 Pole (15 inch extended)' },
  { code: 'H6PP', categoryName: 'Premium Single Door', name: '6 Pole', listPrice: 650, discountPct: 0, gstRate: 18, icon: '▤', description: 'Havery Gold Premium Single Door 6 Pole MCB Enclosure' },
  { code: 'H8PP', categoryName: 'Premium Single Door', name: '8 Pole', listPrice: 770, discountPct: 0, gstRate: 18, icon: '▤', description: 'Havery Gold Premium Single Door 8 Pole MCB Enclosure' },

  // 5. TPN Double Door (4 items)
  { code: 'H4TPNDD', categoryName: 'TPN Double Door', name: '4 Way TPN DD', listPrice: 3000, discountPct: 0, gstRate: 18, icon: '▤', description: 'Havery Gold TPN Double Door 4 Way Three Phase Enclosure' },
  { code: 'H6TPNDD', categoryName: 'TPN Double Door', name: '6 Way TPN DD', listPrice: 3325, discountPct: 0, gstRate: 18, icon: '▤', description: 'Havery Gold TPN Double Door 6 Way Three Phase Enclosure' },
  { code: 'H8TPNDD', categoryName: 'TPN Double Door', name: '8 Way TPN DD', listPrice: 3700, discountPct: 0, gstRate: 18, icon: '▤', description: 'Havery Gold TPN Double Door 8 Way Three Phase Enclosure' },
  { code: 'H12TPNDD', categoryName: 'TPN Double Door', name: '12 Way TPN DD', listPrice: 9500, discountPct: 0, gstRate: 18, icon: '▤', description: 'Havery Gold TPN Double Door 12 Way Three Phase Enclosure' },

  // 6. Metal Box (8 items)
  { code: 'H2MB', categoryName: 'Metal Box', name: '2MM S BOX', listPrice: 79, discountPct: 0, gstRate: 18, icon: '▧', description: 'Havery Gold Heavy Gauge Metal Box 2MM S BOX' },
  { code: 'H3MB', categoryName: 'Metal Box', name: '3MM S BOX', listPrice: 106, discountPct: 0, gstRate: 18, icon: '▧', description: 'Havery Gold Heavy Gauge Metal Box 3MM S BOX' },
  { code: 'H4MB', categoryName: 'Metal Box', name: '4MM S BOX', listPrice: 128, discountPct: 0, gstRate: 18, icon: '▧', description: 'Havery Gold Heavy Gauge Metal Box 4MM S BOX' },
  { code: 'H6MB', categoryName: 'Metal Box', name: '6MM S BOX', listPrice: 172, discountPct: 0, gstRate: 18, icon: '▧', description: 'Havery Gold Heavy Gauge Metal Box 6MM S BOX' },
  { code: 'H8MB', categoryName: 'Metal Box', name: '8MM S BOX', listPrice: 219, discountPct: 0, gstRate: 18, icon: '▧', description: 'Havery Gold Heavy Gauge Metal Box 8MM S BOX' },
  { code: 'H12MB', categoryName: 'Metal Box', name: '12MM S BOX', listPrice: 271, discountPct: 0, gstRate: 18, icon: '▧', description: 'Havery Gold Heavy Gauge Metal Box 12MM S BOX' },
  { code: 'H16MB', categoryName: 'Metal Box', name: '16MM S BOX', listPrice: 311, discountPct: 0, gstRate: 18, icon: '▧', description: 'Havery Gold Heavy Gauge Metal Box 16MM S BOX' },
  { code: 'H18MB', categoryName: 'Metal Box', name: '18MM S BOX', listPrice: 345, discountPct: 0, gstRate: 18, icon: '▧', description: 'Havery Gold Heavy Gauge Metal Box 18MM S BOX' },
];
