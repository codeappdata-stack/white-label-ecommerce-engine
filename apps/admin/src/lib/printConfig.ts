/**
 * Print & Paper Centering Configuration
 * 
 * Defines standard page dimensions, centered offsets, margins, and density presets.
 * Easy to tune constants for printer calibration.
 */

export const PRINT_CONFIG = {
  // Paper Dimensions (mm)
  A4_WIDTH_MM: 210.0,
  A4_HEIGHT_MM: 297.0,

  // A6 Printable Box Dimensions (mm)
  A6_WIDTH_MM: 105.0,
  A6_HEIGHT_MM: 148.0,

  // Perfectly Centered Offsets on A4 (mm)
  // x = (210 - 105) / 2 = 52.5 mm
  // y = (297 - 148) / 2 = 74.5 mm
  BASE_OFFSET_X_MM: 52.5,
  BASE_OFFSET_Y_MM: 74.5,

  // Safe Inner Margin inside A6 box (mm)
  INNER_MARGIN_MM: 4.0,

  // Absolute Minimum Font Size (pt) - strictly >= 6.5pt as required
  MIN_FONT_SIZE_PT: 6.5,

  // Density Presets (row height and font size)
  DENSITY_PRESETS: {
    compact: {
      label: 'Compact (25+ items/page)',
      fontSizePt: 6.8,
      rowHeightMm: 3.65,
      headerHeightMm: 22.5,
      footerHeightMm: 12.5,
      tableHeaderHeightMm: 4.0,
    },
    normal: {
      label: 'Normal (22–24 items/page)',
      fontSizePt: 7.2,
      rowHeightMm: 3.85,
      headerHeightMm: 23.5,
      footerHeightMm: 13.5,
      tableHeaderHeightMm: 4.2,
    },
    large: {
      label: 'Large (18–20 items/page)',
      fontSizePt: 7.8,
      rowHeightMm: 4.2,
      headerHeightMm: 25.0,
      footerHeightMm: 14.5,
      tableHeaderHeightMm: 4.5,
    },
  },

  // Column Widths within 97 mm usable width (105 - 8)
  COLUMN_WIDTHS_MM: {
    sn: 7.0,
    desc: 52.0,
    qty: 17.0,
    amount: 21.0,
  },
} as const;

export type PrintDensity = keyof typeof PRINT_CONFIG.DENSITY_PRESETS;
export type DocumentType = 'Estimate' | 'Tax Invoice';
