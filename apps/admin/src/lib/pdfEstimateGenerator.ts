import { jsPDF } from 'jspdf';
import { PRINT_CONFIG, PrintDensity, DocumentType, PrintMargins, DEFAULT_A6_MARGINS } from './printConfig';

function clampMarginMm(val: unknown, fallback: number): number {
  const num = Number(val);
  return Number.isFinite(num) && num >= 0 && num <= 20 ? Number(num.toFixed(1)) : fallback;
}

function resolveA6Margins(margins?: Partial<PrintMargins>): PrintMargins {
  return {
    top: clampMarginMm(margins?.top, DEFAULT_A6_MARGINS.top),
    bottom: clampMarginMm(margins?.bottom, DEFAULT_A6_MARGINS.bottom),
    left: clampMarginMm(margins?.left, DEFAULT_A6_MARGINS.left),
    right: clampMarginMm(margins?.right, DEFAULT_A6_MARGINS.right),
  };
}

export interface EstimateItem {
  name: string;
  quantity: number;
  unit?: string;
  amount: number;
  hsn?: string;
}

export interface GenerateEstimatePdfOptions {
  documentType: DocumentType;
  orderId: string;
  orderDate: string;
  customerName: string;
  customerAddress?: string;
  customerGstin?: string;
  sellerGstin?: string;
  items: EstimateItem[];
  subtotal?: number;
  gstAmount?: number;
  roundOff?: number;
  grandTotal?: number;
  density?: PrintDensity;
  fineOffsetXmm?: number;
  fineOffsetYmm?: number;
  margins?: Partial<PrintMargins>;
  allowWrapping?: boolean;
  showBoxBorder?: boolean;
}

export interface GeneratedPdfResult {
  doc: jsPDF;
  blob: Blob;
  dataUri: string;
  totalPages: number;
  totalQty: number;
  totalAmount: number;
  roundOff: number;
  grandTotal: number;
  download: (filename?: string) => void;
  print: () => void;
}

/**
 * Format date to DD-Mon-YYYY (e.g. 09-Feb-2026)
 */
export function formatOrderDate(dateInput: string): string {
  if (!dateInput) return '09-Feb-2026';
  try {
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) {
      // If already in DD-Mon-YYYY format
      return dateInput;
    }
    const day = String(d.getDate()).padStart(2, '0');
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const month = months[d.getMonth()];
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  } catch {
    return dateInput;
  }
}

/**
 * Formats amount with 2 decimal places
 */
export function formatAmount(amt: number): string {
  return Number(amt || 0).toFixed(2);
}

/**
 * Truncates text with ellipsis so it never overflows horizontal printable bounds.
 */
function fitTextToWidth(doc: jsPDF, text: string, maxWidth: number): string {
  if (!text || doc.getTextWidth(text) <= maxWidth) return text;
  let trimmed = text;
  while (doc.getTextWidth(trimmed + '...') > maxWidth && trimmed.length > 3) {
    trimmed = trimmed.slice(0, -1);
  }
  return trimmed + '...';
}

/**
 * Client-Side PDF Generator for Centered A6 on A4
 */
export function generateEstimatePdf(options: GenerateEstimatePdfOptions): GeneratedPdfResult {
  const densityKey: PrintDensity = options.density || 'compact';
  const density = PRINT_CONFIG.DENSITY_PRESETS[densityKey] || PRINT_CONFIG.DENSITY_PRESETS.compact;
  const isTaxInvoice = options.documentType === 'Tax Invoice';

  const fineX = Number(options.fineOffsetXmm) || 0;
  const fineY = Number(options.fineOffsetYmm) || 0;
  const margins = resolveA6Margins(options.margins);

  // Origin of A6 box on A4 page (mm)
  const ox = PRINT_CONFIG.BASE_OFFSET_X_MM + fineX;
  const oy = PRINT_CONFIG.BASE_OFFSET_Y_MM + fineY;

  // Box bounds inside configured margins (mm)
  const boxLeft = ox + margins.left;
  const boxTop = oy + margins.top;
  const boxWidth = Math.max(40, PRINT_CONFIG.A6_WIDTH_MM - margins.left - margins.right);
  const boxHeight = Math.max(40, PRINT_CONFIG.A6_HEIGHT_MM - margins.top - margins.bottom);

  // Add subtle inner padding when cut border is drawn so text never touches the box lines
  const innerPadX = options.showBoxBorder ? 1.2 : 0;
  const innerPadY = options.showBoxBorder ? 1.0 : 0;
  const left = boxLeft + innerPadX;
  const right = boxLeft + boxWidth - innerPadX;
  const top = boxTop + innerPadY;
  const bottom = boxTop + boxHeight - innerPadY;
  const usableWidth = Math.max(35, right - left);
  const usableHeight = Math.max(35, bottom - top);

  const formattedDate = formatOrderDate(options.orderDate);

  // Dynamic column X positions adapting to left/right margins
  const snWidth = PRINT_CONFIG.COLUMN_WIDTHS_MM.sn;
  const qtyWidth = PRINT_CONFIG.COLUMN_WIDTHS_MM.qty;
  const amtWidth = PRINT_CONFIG.COLUMN_WIDTHS_MM.amount;
  const descWidth = Math.max(15, usableWidth - snWidth - qtyWidth - amtWidth);
  const colSnX = left;
  const colDescX = colSnX + snWidth;
  const colQtyX = colDescX + descWidth;

  // Calculate totals
  const totalQty = options.items.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);
  const calculatedSubtotal = options.items.reduce((sum, it) => sum + (Number(it.amount) || 0), 0);
  const subtotal = options.subtotal !== undefined ? options.subtotal : calculatedSubtotal;
  const gstAmount = options.gstAmount || (isTaxInvoice ? Number((subtotal * 0.18).toFixed(2)) : 0);
  const rawSum = subtotal + (isTaxInvoice ? gstAmount : 0);
  const roundedGrandTotal = Math.round(rawSum);
  const roundOff = options.roundOff !== undefined ? options.roundOff : Number((roundedGrandTotal - rawSum).toFixed(2));
  const grandTotal = options.grandTotal !== undefined ? options.grandTotal : roundedGrandTotal;

  // Header & Footer Height budgeting
  const headerHeight = density.headerHeightMm;
  const tableHeaderHeight = density.tableHeaderHeightMm;
  const footerHeight = density.footerHeightMm + (isTaxInvoice ? 3.5 : 0);

  // Available height for table rows
  const availableWithoutFooter = usableHeight - headerHeight - tableHeaderHeight;
  const availableWithFooter = usableHeight - headerHeight - tableHeaderHeight - footerHeight;

  const rowHeight = density.rowHeightMm;
  const maxRowsWithoutFooter = Math.max(1, Math.floor(availableWithoutFooter / rowHeight));
  const maxRowsWithFooter = Math.max(1, Math.floor(availableWithFooter / rowHeight));

  // Chunk items across pages
  const pages: EstimateItem[][] = [];
  let remaining = [...options.items];

  if (remaining.length <= maxRowsWithFooter) {
    pages.push(remaining);
  } else {
    while (remaining.length > 0) {
      // If the remaining items fit on the final page with footer:
      if (remaining.length <= maxRowsWithFooter) {
        pages.push(remaining);
        break;
      }

      // Non-final page: take up to maxRowsWithoutFooter, but leave at least 1 item for the final page
      const maxToTake = Math.min(remaining.length - 1, maxRowsWithoutFooter);
      pages.push(remaining.slice(0, maxToTake));
      remaining = remaining.slice(maxToTake);
    }
  }

  const totalPages = pages.length;

  // Initialize jsPDF A4 portrait
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4', // [210, 297]
    compress: true,
  });

  // Black & white only - set draw and text colors
  doc.setTextColor(0, 0, 0);
  doc.setDrawColor(0, 0, 0);

  let globalIndex = 0;

  pages.forEach((pageItems, pageIdx) => {
    if (pageIdx > 0) {
      doc.addPage('a4', 'portrait');
    }

    const pageNum = pageIdx + 1;
    const isLastPage = pageNum === totalPages;

    // Optional box outline drawn strictly inside the configured page margins
    if (options.showBoxBorder) {
      doc.setLineWidth(0.2);
      doc.rect(boxLeft, boxTop, boxWidth, boxHeight);
    }

    // ----------------------------------------------------
    // COMPACT HEADER (22-26 mm at most)
    // ----------------------------------------------------
    let currentY = top;

    // Line 1: Title centered within printable width, Copy indicator at right corner
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    const titleText = options.documentType;
    doc.text(titleText, (left + right) / 2, currentY + 3.2, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.text(`Copy ${pageNum} of ${totalPages}`, right, currentY + 3.2, { align: 'right' });

    currentY += 4.5;

    // Line 2: Order ID (left) | Date (right)
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.0);
    const dateText = `Date : ${formattedDate}`;
    const dateWidth = doc.getTextWidth(dateText) + 3.0;
    doc.text(dateText, right, currentY + 3.0, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.0);
    const orderLabel = isTaxInvoice ? 'Invoice No. :' : 'Estimate No. :';
    const orderLine = fitTextToWidth(doc, `${orderLabel} ${options.orderId}`, Math.max(25, usableWidth - dateWidth));
    doc.text(orderLine, left, currentY + 3.0);

    currentY += 4.2;

    // Line 3: Customer Name (bold, bounded within left..right)
    let gstinWidth = 0;
    if (isTaxInvoice && options.customerGstin) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      const gstinText = `GSTIN: ${options.customerGstin}`;
      gstinWidth = doc.getTextWidth(gstinText) + 3.0;
      doc.text(gstinText, right, currentY + 2.8, { align: 'right' });
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.0);
    doc.text('To,', left, currentY + 2.8);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    const maxNameWidth = Math.max(20, usableWidth - 5.0 - gstinWidth);
    const displayCustomerName = fitTextToWidth(doc, options.customerName.toUpperCase(), maxNameWidth);
    doc.text(displayCustomerName, left + 5.0, currentY + 2.8);

    currentY += 3.8;

    // Line 4-5: Customer Address (max 2 lines, small font, truncate with ...)
    if (options.customerAddress) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.2);
      const addressLines = doc.splitTextToSize(options.customerAddress, usableWidth - 5.0);
      const maxAddressLines = addressLines.slice(0, 2);
      if (addressLines.length > 2 && maxAddressLines[1]) {
        maxAddressLines[1] = maxAddressLines[1].replace(/[,.\s]+$/, '') + '...';
      }
      maxAddressLines.forEach((line: string) => {
        doc.text(line, left + 5.0, currentY + 2.2);
        currentY += 2.8;
      });
    }

    // Thin horizontal line under header
    currentY = Math.max(currentY + 1.0, top + headerHeight - 1.0);
    doc.setLineWidth(0.18);
    doc.line(left, currentY, right, currentY);

    // ----------------------------------------------------
    // TABLE HEADER (S.N. | Description | Qty | Amount)
    // ----------------------------------------------------
    currentY += 0.8;
    const tableHeaderY = currentY;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);

    doc.text('S.N.', colSnX + snWidth / 2, tableHeaderY + 2.6, { align: 'center' });
    doc.text('Description', colDescX, tableHeaderY + 2.6);
    doc.text('Qty', colQtyX + qtyWidth, tableHeaderY + 2.6, { align: 'right' });
    doc.text('Amount', right, tableHeaderY + 2.6, { align: 'right' });

    currentY += tableHeaderHeight;
    doc.setLineWidth(0.18);
    doc.line(left, currentY, right, currentY);

    // ----------------------------------------------------
    // ITEMS ROWS (Thin horizontal lines only, no vertical lines)
    // ----------------------------------------------------
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(density.fontSizePt);

    pageItems.forEach((item) => {
      globalIndex += 1;
      const itemRowY = currentY;
      const baselineY = itemRowY + rowHeight * 0.72;

      // S.N.
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(density.fontSizePt);
      doc.text(String(globalIndex), colSnX + snWidth / 2, baselineY, { align: 'center' });

      // Description (single-line, truncated with ... if too long: brand + series + description)
      const maxDescWidth = descWidth - 1.5;
      const descText = fitTextToWidth(doc, item.name, maxDescWidth);
      doc.text(descText, colDescX, baselineY);

      // Qty with unit (e.g. "28 Nos")
      const qtyText = `${item.quantity} ${item.unit || 'Nos'}`;
      doc.text(qtyText, colQtyX + qtyWidth, baselineY, { align: 'right' });

      // Amount with 2 decimals
      const amtText = formatAmount(item.amount);
      doc.text(amtText, right, baselineY, { align: 'right' });

      currentY += rowHeight;

      // Thin horizontal row line
      doc.setLineWidth(0.12);
      doc.line(left, currentY, right, currentY);
    });

    // ----------------------------------------------------
    // FOOTER (Last Page Only - Total, Round Off, Grand Total)
    // ----------------------------------------------------
    if (isLastPage) {
      // Position footer at bottom of usable area
      let footerY = bottom - footerHeight;
      if (currentY > footerY) {
        footerY = currentY;
      }

      // Divider above footer
      doc.setLineWidth(0.2);
      doc.line(left, footerY, right, footerY);

      // Line 1: Total
      footerY += 3.2;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.8);
      doc.text('Total', colQtyX, footerY, { align: 'right' });
      doc.text(formatAmount(subtotal), right, footerY, { align: 'right' });

      // If Tax Invoice: show CGST/SGST breakdown
      if (isTaxInvoice && gstAmount > 0) {
        footerY += 3.2;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        doc.text('GST 18% (CGST 9% + SGST 9%)', colQtyX, footerY, { align: 'right' });
        doc.text(formatAmount(gstAmount), right, footerY, { align: 'right' });
      }

      // Line 2: Round Off
      if (roundOff !== 0) {
        footerY += 3.0;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        const roundOffText = roundOff < 0 ? `(-) ${Math.abs(roundOff).toFixed(2)}` : `(+) ${roundOff.toFixed(2)}`;
        doc.text('Round Off', colQtyX, footerY, { align: 'right' });
        doc.text(roundOffText, right, footerY, { align: 'right' });
      }

      // Line 3: Grand Total (Double/bold border)
      footerY += 1.2;
      doc.setLineWidth(0.25);
      doc.line(left, footerY, right, footerY);

      footerY += 3.4;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.text('Grand Total', colDescX + 10, footerY);
      doc.text(String(totalQty), colQtyX + qtyWidth, footerY, { align: 'right' });
      doc.text(formatAmount(grandTotal), right, footerY, { align: 'right' });

      footerY += 1.2;
      doc.setLineWidth(0.25);
      doc.line(left, footerY, right, footerY);
    }
  });

  const blob = doc.output('blob');
  const dataUri = doc.output('datauristring');

  const download = (filename = `${options.documentType}_${options.orderId}.pdf`) => {
    doc.save(filename);
  };

  const print = createPdfPrintHandler(blob, dataUri);

  return {
    doc,
    blob,
    dataUri,
    totalPages,
    totalQty,
    totalAmount: subtotal,
    roundOff,
    grandTotal,
    download,
    print,
  };
}

/**
 * Generate Alignment / Calibration Test Sheet on A4
 * Draws ONLY the A6 box border (105 x 148 mm) at the configured offsets.
 * Everything outside the box remains completely blank.
 */
export function generateAlignmentTestPdf(
  fineOffsetXmm = 0,
  fineOffsetYmm = 0,
  customMargins?: Partial<PrintMargins>
): GeneratedPdfResult {
  const ox = PRINT_CONFIG.BASE_OFFSET_X_MM + fineOffsetXmm;
  const oy = PRINT_CONFIG.BASE_OFFSET_Y_MM + fineOffsetYmm;
  const margins = resolveA6Margins(customMargins);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  doc.setTextColor(0, 0, 0);
  doc.setDrawColor(0, 0, 0);

  // Exact A6 outer border line (0.3 mm)
  doc.setLineWidth(0.3);
  doc.rect(ox, oy, PRINT_CONFIG.A6_WIDTH_MM, PRINT_CONFIG.A6_HEIGHT_MM);

  // Dashed inner safe printable margin box using configured T/B/L/R margins
  const safeW = Math.max(20, PRINT_CONFIG.A6_WIDTH_MM - margins.left - margins.right);
  const safeH = Math.max(20, PRINT_CONFIG.A6_HEIGHT_MM - margins.top - margins.bottom);
  doc.setLineWidth(0.12);
  doc.setLineDashPattern([1.5, 1.5], 0);
  doc.rect(ox + margins.left, oy + margins.top, safeW, safeH);
  doc.setLineDashPattern([], 0);

  // Center crosshairs
  const centerX = ox + PRINT_CONFIG.A6_WIDTH_MM / 2;
  const centerY = oy + PRINT_CONFIG.A6_HEIGHT_MM / 2;
  doc.setLineWidth(0.15);
  doc.line(centerX - 8, centerY, centerX + 8, centerY);
  doc.line(centerX, centerY - 8, centerX, centerY + 8);

  // Corner tick marks
  const tickLen = 4;
  doc.line(ox, oy + tickLen, ox + tickLen, oy);
  doc.line(ox + PRINT_CONFIG.A6_WIDTH_MM - tickLen, oy, ox + PRINT_CONFIG.A6_WIDTH_MM, oy + tickLen);
  doc.line(ox, oy + PRINT_CONFIG.A6_HEIGHT_MM - tickLen, ox + tickLen, oy + PRINT_CONFIG.A6_HEIGHT_MM);
  doc.line(ox + PRINT_CONFIG.A6_WIDTH_MM - tickLen, oy + PRINT_CONFIG.A6_HEIGHT_MM, ox + PRINT_CONFIG.A6_WIDTH_MM, oy + PRINT_CONFIG.A6_HEIGHT_MM - tickLen);

  // Text inside box
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('PRINTER TRAY ALIGNMENT TEST', centerX, oy + 18, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`A6 Box Size: 105 x 148 mm (Centered on A4)`, centerX, oy + 24, { align: 'center' });
  doc.text(
    `Margins: T:${margins.top} B:${margins.bottom} L:${margins.left} R:${margins.right} mm (${safeW.toFixed(1)} x ${safeH.toFixed(1)} mm)`,
    centerX,
    oy + 29,
    { align: 'center' }
  );
  doc.text(`Offset X: 52.5 + (${fineOffsetXmm}) = ${ox.toFixed(1)} mm`, centerX, oy + 34, { align: 'center' });
  doc.text(`Offset Y: 74.5 + (${fineOffsetYmm}) = ${oy.toFixed(1)} mm`, centerX, oy + 39, { align: 'center' });

  doc.setFontSize(7.2);
  const instructions = [
    'How to test alignment:',
    '1. Place physical A6 paper in the center of your printer tray.',
    '2. In print dialog, select "Actual size / 100%" (no fit-to-page).',
    '3. Print this test sheet.',
    '4. The black border must land exactly on the edge of the A6 paper.',
    '5. If off-center, adjust X/Y fine-tuning offsets in settings.',
  ];

  let textY = oy + 98;
  instructions.forEach((line) => {
    doc.text(line, centerX, textY, { align: 'center' });
    textY += 4.5;
  });

  const blob = doc.output('blob');
  const dataUri = doc.output('datauristring');

  const download = (filename = 'A6_Printer_Alignment_Test.pdf') => {
    doc.save(filename);
  };

  const print = createPdfPrintHandler(blob, dataUri);

  return {
    doc,
    blob,
    dataUri,
    totalPages: 1,
    totalQty: 0,
    totalAmount: 0,
    roundOff: 0,
    grandTotal: 0,
    download,
    print,
  };
}

function createPdfPrintHandler(blob: Blob, fallbackDataUri: string): () => void {
  return () => {
    const blobUrl = typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(blob) : null;
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = 'none';
    iframe.src = blobUrl || fallbackDataUri;
    document.body.appendChild(iframe);
    iframe.onload = () => {
      setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch {
          if (blobUrl) window.open(blobUrl, '_blank', 'noopener,noreferrer');
        }
        setTimeout(() => {
          iframe.remove();
          if (blobUrl) URL.revokeObjectURL(blobUrl);
        }, 3000);
      }, 300);
    };
  };
}
