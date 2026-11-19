import { jsPDF } from 'jspdf';
import { PRINT_CONFIG, PrintDensity, DocumentType } from './printConfig';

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
 * Client-Side PDF Generator for Centered A6 on A4
 */
export function generateEstimatePdf(options: GenerateEstimatePdfOptions): GeneratedPdfResult {
  const densityKey: PrintDensity = options.density || 'compact';
  const density = PRINT_CONFIG.DENSITY_PRESETS[densityKey] || PRINT_CONFIG.DENSITY_PRESETS.compact;
  const isTaxInvoice = options.documentType === 'Tax Invoice';

  const fineX = Number(options.fineOffsetXmm) || 0;
  const fineY = Number(options.fineOffsetYmm) || 0;

  // Origin of A6 box on A4 page (mm)
  const ox = PRINT_CONFIG.BASE_OFFSET_X_MM + fineX;
  const oy = PRINT_CONFIG.BASE_OFFSET_Y_MM + fineY;

  // Printable bounds inside A6 box (mm)
  const left = ox + PRINT_CONFIG.INNER_MARGIN_MM;
  const right = ox + PRINT_CONFIG.A6_WIDTH_MM - PRINT_CONFIG.INNER_MARGIN_MM;
  const top = oy + PRINT_CONFIG.INNER_MARGIN_MM;
  const bottom = oy + PRINT_CONFIG.A6_HEIGHT_MM - PRINT_CONFIG.INNER_MARGIN_MM;
  const usableWidth = right - left; // 97 mm
  const usableHeight = bottom - top; // 140 mm

  const formattedDate = formatOrderDate(options.orderDate);

  // Column X positions
  const colSnX = left; // width 7 mm
  const colDescX = left + PRINT_CONFIG.COLUMN_WIDTHS_MM.sn; // 7mm offset, width 52mm
  const colQtyX = colDescX + PRINT_CONFIG.COLUMN_WIDTHS_MM.desc; // 59mm offset, width 17mm
  const colAmtX = colQtyX + PRINT_CONFIG.COLUMN_WIDTHS_MM.qty; // 76mm offset, width 21mm (ends at right)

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

    // Optional subtle box outline (if showBoxBorder is on)
    if (options.showBoxBorder) {
      doc.setLineWidth(0.2);
      doc.rect(ox, oy, PRINT_CONFIG.A6_WIDTH_MM, PRINT_CONFIG.A6_HEIGHT_MM);
    }

    // ----------------------------------------------------
    // COMPACT HEADER (22-26 mm at most)
    // ----------------------------------------------------
    let currentY = top;

    // Line 1: Title centered, Copy indicator at right corner
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    const titleText = options.documentType;
    doc.text(titleText, ox + PRINT_CONFIG.A6_WIDTH_MM / 2, currentY + 3.2, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.text(`Copy ${pageNum} of ${totalPages}`, right, currentY + 3.2, { align: 'right' });

    currentY += 4.5;

    // Line 2: Order ID (left) | Date (right)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.0);
    const orderLabel = isTaxInvoice ? 'Invoice No. :' : 'Estimate No. :';
    doc.text(`${orderLabel} ${options.orderId}`, left, currentY + 3.0);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.0);
    doc.text(`Date : ${formattedDate}`, right, currentY + 3.0, { align: 'right' });

    currentY += 4.2;

    // Line 3: Customer Name (bold)
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.0);
    doc.text('To,', left, currentY + 2.8);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text(options.customerName.toUpperCase(), left + 5.0, currentY + 2.8);

    // If Tax Invoice, show Buyer GSTIN on right if present
    if (isTaxInvoice && options.customerGstin) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.text(`GSTIN: ${options.customerGstin}`, right, currentY + 2.8, { align: 'right' });
    }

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

    doc.text('S.N.', colSnX + PRINT_CONFIG.COLUMN_WIDTHS_MM.sn / 2, tableHeaderY + 2.6, { align: 'center' });
    doc.text('Description', colDescX, tableHeaderY + 2.6);
    doc.text('Qty', colQtyX + PRINT_CONFIG.COLUMN_WIDTHS_MM.qty, tableHeaderY + 2.6, { align: 'right' });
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
      doc.text(String(globalIndex), colSnX + PRINT_CONFIG.COLUMN_WIDTHS_MM.sn / 2, baselineY, { align: 'center' });

      // Description (single-line, truncated with ... if too long)
      let descText = item.name;
      if (isTaxInvoice && item.hsn) {
        descText = `${item.name} [HSN: ${item.hsn}]`;
      }
      const maxDescWidth = PRINT_CONFIG.COLUMN_WIDTHS_MM.desc - 1.5;
      if (doc.getTextWidth(descText) > maxDescWidth) {
        while (doc.getTextWidth(descText + '...') > maxDescWidth && descText.length > 3) {
          descText = descText.slice(0, -1);
        }
        descText += '...';
      }
      doc.text(descText, colDescX, baselineY);

      // Qty with unit (e.g. "28 Nos")
      const qtyText = `${item.quantity} ${item.unit || 'Nos'}`;
      doc.text(qtyText, colQtyX + PRINT_CONFIG.COLUMN_WIDTHS_MM.qty, baselineY, { align: 'right' });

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
      doc.text(String(totalQty), colQtyX + PRINT_CONFIG.COLUMN_WIDTHS_MM.qty, footerY, { align: 'right' });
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

  const print = () => {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = 'none';
    iframe.src = dataUri;
    document.body.appendChild(iframe);
    iframe.onload = () => {
      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => {
          document.body.removeChild(iframe);
        }, 3000);
      }, 300);
    };
  };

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
export function generateAlignmentTestPdf(fineOffsetXmm = 0, fineOffsetYmm = 0): GeneratedPdfResult {
  const ox = PRINT_CONFIG.BASE_OFFSET_X_MM + fineOffsetXmm;
  const oy = PRINT_CONFIG.BASE_OFFSET_Y_MM + fineOffsetYmm;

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
  doc.text(`Offset X: 52.5 + (${fineOffsetXmm}) = ${ox.toFixed(1)} mm`, centerX, oy + 29, { align: 'center' });
  doc.text(`Offset Y: 74.5 + (${fineOffsetYmm}) = ${oy.toFixed(1)} mm`, centerX, oy + 34, { align: 'center' });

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

  const print = () => {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = 'none';
    iframe.src = dataUri;
    document.body.appendChild(iframe);
    iframe.onload = () => {
      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => {
          document.body.removeChild(iframe);
        }, 3000);
      }, 300);
    };
  };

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
