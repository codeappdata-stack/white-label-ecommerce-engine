'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { formatItemPrintName } from '@hg/core';
import {
  generateEstimatePdf,
  generateAlignmentTestPdf,
  GeneratedPdfResult,
  EstimateItem,
} from '@/lib/pdfEstimateGenerator';
import { PrintDensity, DocumentType, PRINT_CONFIG, PrintMargins, DEFAULT_A6_MARGINS } from '@/lib/printConfig';
import { activeTenantConfig } from '@/lib/tenant';

export interface PrintOrderData {
  id: string;
  orderNumber: string;
  customerCode?: string;
  billingMode?: 'with_bill' | 'without_bill';
  customerName: string;
  customerPhone?: string;
  customerAddress?: string;
  customerGstin?: string;
  createdAt: string;
  subtotal?: number;
  gstTotal?: number;
  grandTotal?: number;
  itemsSummary?: string;
  items?: any[];
}

interface PrintEstimateModalProps {
  order: PrintOrderData;
  isOpen: boolean;
  onClose: () => void;
}

export function parseEstimateItems(
  order: PrintOrderData,
  docType?: DocumentType,
  catalogLookup?: Record<string, any>
): EstimateItem[] {
  const isTax = docType !== undefined ? docType === 'Tax Invoice' : order.billingMode === 'with_bill';
  if (Array.isArray(order.items) && order.items.length > 0) {
    return order.items.map((it: any) => {
      const quantity = Number(it.quantity || it.qty || 1);
      let amount = 0;
      if (isTax) {
        if (it.netPrice !== undefined && it.netPrice > 0) {
          amount = Number((it.netPrice * quantity).toFixed(2));
        } else if (it.finalPrice !== undefined && it.finalPrice > 0) {
          const net = it.finalPrice / (1 + (it.gstRate || 18) / 100);
          amount = Number((net * quantity).toFixed(2));
        } else if (it.amount !== undefined) {
          amount = Number(it.amount);
        } else {
          const list = Number(it.price || it.listPrice || 0);
          const disc = Number(it.discountPct || 0);
          const gross = list * (1 - disc / 100);
          const net = gross / 1.18;
          amount = Number((net * quantity).toFixed(2));
        }
      } else {
        // Estimate (No Tax)
        if (it.finalPrice !== undefined && it.finalPrice > 0) {
          amount = Number((it.finalPrice * quantity).toFixed(2));
        } else if (it.listPrice !== undefined && it.listPrice > 0) {
          const disc = Number(it.discountPct || 0);
          const rate = it.listPrice * (1 - disc / 100);
          amount = Number((rate * quantity).toFixed(2));
        } else if (it.amount !== undefined) {
          amount = Number(it.amount);
        } else {
          amount = Number((Number(it.price || 0) * quantity).toFixed(2));
        }
      }

      const code = it.productCode || it.code || it.productId || '';
      const catProd = catalogLookup ? (catalogLookup[code] || catalogLookup[code.replace(/^prod-/, '')]) : undefined;
      const formattedName = formatItemPrintName(it, catProd);

      return {
        name: formattedName,
        quantity,
        unit: it.unit || 'Nos',
        amount,
      };
    });
  }

  if (order.itemsSummary) {
    const parts = order.itemsSummary.split(',');
    return parts.map((p: string) => {
      const match = p.trim().match(/^(.*?)(?:\s*\((?:x)?(\d+)\))?$/);
      const rawName = match && match[1] ? match[1].trim() : p.trim();
      const quantity = match && match[2] ? parseInt(match[2], 10) : 1;
      const catProd = catalogLookup
        ? Object.values(catalogLookup).find((prod: any) => prod.name?.toLowerCase() === rawName.toLowerCase())
        : undefined;
      const formattedName = formatItemPrintName({ name: rawName }, catProd as any);
      return {
        name: formattedName,
        quantity,
        unit: 'Nos',
        amount: 0,
      };
    });
  }

  return [];
}

export function PrintEstimateModal({ order, isOpen, onClose }: PrintEstimateModalProps) {
  // Document Type: 'Estimate' or 'Tax Invoice'
  const [docType, setDocType] = useState<DocumentType>(() => {
    return order.billingMode === 'with_bill' ? 'Tax Invoice' : 'Estimate';
  });

  // Density setting: 'compact' | 'normal' | 'large'
  const [density, setDensity] = useState<PrintDensity>('compact');

  // Fine-tuning offsets & margins (mm)
  const [fineX, setFineX] = useState<number>(0);
  const [fineY, setFineY] = useState<number>(0);
  const [margins, setMargins] = useState<PrintMargins>(DEFAULT_A6_MARGINS);
  const [showBorder, setShowBorder] = useState<boolean>(false);
  const [allowWrapping, setAllowWrapping] = useState<boolean>(false);

  // Active view tab: 'order' or 'alignment'
  const [activeTab, setActiveTab] = useState<'order' | 'alignment'>('order');

  // Load saved preferences from localStorage on mount
  useEffect(() => {
    try {
      const savedDensity = localStorage.getItem('hg_print_density') as PrintDensity;
      if (savedDensity && PRINT_CONFIG.DENSITY_PRESETS[savedDensity]) {
        setDensity(savedDensity);
      }
      const savedFineX = localStorage.getItem('hg_print_fine_x');
      if (savedFineX !== null) {
        setFineX(Number(savedFineX) || 0);
      }
      const savedFineY = localStorage.getItem('hg_print_fine_y');
      if (savedFineY !== null) {
        setFineY(Number(savedFineY) || 0);
      }
      const savedMargins = localStorage.getItem('hg_print_a6_margins_v1');
      if (savedMargins) {
        const parsed = JSON.parse(savedMargins);
        setMargins({
          top: Number.isFinite(Number(parsed.top)) ? Number(parsed.top) : DEFAULT_A6_MARGINS.top,
          bottom: Number.isFinite(Number(parsed.bottom)) ? Number(parsed.bottom) : DEFAULT_A6_MARGINS.bottom,
          left: Number.isFinite(Number(parsed.left)) ? Number(parsed.left) : DEFAULT_A6_MARGINS.left,
          right: Number.isFinite(Number(parsed.right)) ? Number(parsed.right) : DEFAULT_A6_MARGINS.right,
        });
      }
      const savedBorder = localStorage.getItem('hg_print_show_border');
      if (savedBorder !== null) {
        setShowBorder(savedBorder === 'true');
      }
    } catch {
      // Ignore localStorage errors
    }
  }, []);

  // Update localStorage when settings change
  const updateDensity = (d: PrintDensity) => {
    setDensity(d);
    try {
      localStorage.setItem('hg_print_density', d);
    } catch {}
  };

  const updateFineX = (val: number) => {
    setFineX(val);
    try {
      localStorage.setItem('hg_print_fine_x', String(val));
    } catch {}
  };

  const updateFineY = (val: number) => {
    setFineY(val);
    try {
      localStorage.setItem('hg_print_fine_y', String(val));
    } catch {}
  };

  const updateMargin = (side: keyof PrintMargins, val: number) => {
    const clamped = Math.max(0, Math.min(20, Number.isFinite(val) ? Number(val.toFixed(1)) : 0));
    setMargins((prev) => {
      const next = { ...prev, [side]: clamped };
      try {
        localStorage.setItem('hg_print_a6_margins_v1', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const resetMargins = () => {
    setMargins(DEFAULT_A6_MARGINS);
    try {
      localStorage.setItem('hg_print_a6_margins_v1', JSON.stringify(DEFAULT_A6_MARGINS));
    } catch {}
  };

  const updateShowBorder = (val: boolean) => {
    setShowBorder(val);
    try {
      localStorage.setItem('hg_print_show_border', String(val));
    } catch {}
  };

  const resetOffsets = () => {
    updateFineX(0);
    updateFineY(0);
  };

  // Catalog lookup for resolving brand, series, and description
  const [catalogLookup, setCatalogLookup] = useState<Record<string, any>>({});

  useEffect(() => {
    fetch('/api/products')
      .then((r) => r.json())
      .then((prods) => {
        if (Array.isArray(prods)) {
          const map: Record<string, any> = {};
          prods.forEach((p) => {
            if (p.code) map[p.code] = p;
            if (p.id) map[p.id] = p;
          });
          setCatalogLookup(map);
        }
      })
      .catch(() => {});
  }, []);

  // Parse items dynamically based on selected documentType (Tax Invoice vs Estimate)
  const items = useMemo(() => parseEstimateItems(order, docType, catalogLookup), [order, docType, catalogLookup]);

  // Generate PDF result
  const pdfResult = useMemo<GeneratedPdfResult | null>(() => {
    if (!isOpen) return null;

    if (activeTab === 'alignment') {
      return generateAlignmentTestPdf(fineX, fineY, margins);
    }

    const isTax = docType === 'Tax Invoice';
    const calculatedSubtotal = Number(items.reduce((sum, it) => sum + (Number(it.amount) || 0), 0).toFixed(2));
    const originalMatchesMode = (isTax && order.billingMode === 'with_bill') || (!isTax && order.billingMode === 'without_bill');
    const subtotal = originalMatchesMode && order.subtotal !== undefined ? order.subtotal : calculatedSubtotal;
    const gstAmount = isTax ? (originalMatchesMode && order.gstTotal !== undefined ? order.gstTotal : Number((subtotal * 0.18).toFixed(2))) : 0;
    const grandTotal = originalMatchesMode && order.grandTotal !== undefined ? order.grandTotal : Math.round(subtotal + gstAmount);

    return generateEstimatePdf({
      documentType: docType,
      orderId: order.orderNumber,
      orderDate: order.createdAt,
      customerName: order.customerName,
      customerAddress: order.customerAddress || 'Customer Address, Counter Delivery',
      customerGstin: order.customerGstin,
      sellerGstin: '29AAACH7409R1ZZ',
      items,
      subtotal,
      gstAmount,
      grandTotal,
      density,
      fineOffsetXmm: fineX,
      fineOffsetYmm: fineY,
      margins,
      allowWrapping,
      showBoxBorder: showBorder,
    });
  }, [
    isOpen,
    activeTab,
    docType,
    order,
    items,
    density,
    fineX,
    fineY,
    margins,
    allowWrapping,
    showBorder,
  ]);

  const isOpenRef = isOpen;
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpenRef || !pdfResult?.blob) {
      setPreviewBlobUrl(null);
      return;
    }
    const url = URL.createObjectURL(pdfResult.blob);
    setPreviewBlobUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [isOpenRef, pdfResult]);

  if (!isOpen) return null;

  const currentOriginX = (PRINT_CONFIG.BASE_OFFSET_X_MM + fineX).toFixed(1);
  const currentOriginY = (PRINT_CONFIG.BASE_OFFSET_Y_MM + fineY).toFixed(1);

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[96dvh] flex flex-col shadow-2xl border border-slate-200 overflow-y-auto sm:overflow-hidden">
        {/* Top Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50">
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-lg">🖨️</span>
              <h3 className="text-base font-black text-slate-900 tracking-tight">
                Print {docType} — Centered A6 on A4
              </h3>
              <span className="px-2 py-0.5 text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300 rounded-md">
                Order #{order.orderNumber}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Customer: <strong className="text-slate-800">{order.customerName}</strong>
              {order.customerPhone ? ` • +${order.customerPhone}` : ''}
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => pdfResult?.download(`${docType}_${order.orderNumber}.pdf`)}
              className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-xs rounded-xl border border-slate-300 shadow-2xs transition flex items-center space-x-1"
              title="Download PDF file to computer"
            >
              <span>⬇️</span>
              <span>Download PDF</span>
            </button>

            <button
              onClick={() => pdfResult?.print()}
              className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs rounded-xl shadow-sm transition flex items-center space-x-1.5"
              title="Open System Print Dialog"
            >
              <span>🖨️</span>
              <span>Print {docType} Now</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 font-black text-sm rounded-lg hover:bg-slate-200 transition"
              title="Close modal"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Toolbar & Configuration Controls */}
        <div className="px-5 py-3 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3 text-xs">
          {/* Document Type Selector */}
          <div className="flex items-center space-x-2">
            <span className="font-bold text-slate-700">Document Type:</span>
            <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
              <button
                onClick={() => {
                  setDocType('Estimate');
                  setActiveTab('order');
                }}
                className={`px-3 py-1 text-xs font-black rounded-md transition ${
                  docType === 'Estimate' && activeTab === 'order'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Estimate
              </button>
              <button
                onClick={() => {
                  setDocType('Tax Invoice');
                  setActiveTab('order');
                }}
                className={`px-3 py-1 text-xs font-black rounded-md transition ${
                  docType === 'Tax Invoice' && activeTab === 'order'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tax Invoice
              </button>
            </div>
          </div>

          {/* Density Selector */}
          <div className="flex items-center space-x-2">
            <span className="font-bold text-slate-700">Density:</span>
            <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
              {(['compact', 'normal', 'large'] as PrintDensity[]).map((d) => (
                <button
                  key={d}
                  onClick={() => updateDensity(d)}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded-md capitalize transition ${
                    density === d
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          {/* Alignment Test Tab */}
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setActiveTab(activeTab === 'alignment' ? 'order' : 'alignment')}
              className={`px-3 py-1 text-xs font-bold rounded-lg border transition flex items-center space-x-1.5 ${
                activeTab === 'alignment'
                  ? 'bg-amber-100 border-amber-300 text-amber-900 font-black'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span>🎯</span>
              <span>{activeTab === 'alignment' ? 'Viewing Alignment Sheet' : 'Test Tray Alignment'}</span>
            </button>
          </div>
        </div>

        {/* Fine-Tuning Calibration Drawer */}
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-700">
          <div className="flex flex-wrap items-center gap-4">
            <span className="font-bold text-slate-900 flex items-center space-x-1">
              <span>📐</span>
              <span>Fine-Tune Tray Position:</span>
            </span>

            {/* X Offset */}
            <div className="flex items-center space-x-1.5">
              <label htmlFor="fine-offset-x" className="font-mono text-slate-600 font-bold">X:</label>
              <input
                id="fine-offset-x"
                type="number"
                step="0.5"
                min="-25"
                max="25"
                value={fineX}
                onChange={(e) => updateFineX(parseFloat(e.target.value) || 0)}
                className="w-16 px-1.5 py-0.5 border border-slate-300 rounded text-center font-mono font-bold text-xs bg-white"
              />
              <span className="text-[11px] text-slate-500">mm ({currentOriginX}mm)</span>
            </div>

            {/* Y Offset */}
            <div className="flex items-center space-x-1.5">
              <label htmlFor="fine-offset-y" className="font-mono text-slate-600 font-bold">Y:</label>
              <input
                id="fine-offset-y"
                type="number"
                step="0.5"
                min="-25"
                max="25"
                value={fineY}
                onChange={(e) => updateFineY(parseFloat(e.target.value) || 0)}
                className="w-16 px-1.5 py-0.5 border border-slate-300 rounded text-center font-mono font-bold text-xs bg-white"
              />
              <span className="text-[11px] text-slate-500">mm ({currentOriginY}mm)</span>
            </div>

            {(fineX !== 0 || fineY !== 0) && (
              <button
                onClick={resetOffsets}
                className="text-xs text-blue-600 hover:text-blue-800 font-bold underline cursor-pointer"
              >
                ↺ Reset to Defaults
              </button>
            )}

            {/* Show Box Border Checkbox */}
            <label className="flex items-center space-x-1.5 cursor-pointer ml-2">
              <input
                type="checkbox"
                checked={showBorder}
                onChange={(e) => updateShowBorder(e.target.checked)}
                className="rounded text-slate-900 focus:ring-0"
              />
              <span className="text-slate-600 font-medium">Draw cut border</span>
            </label>
          </div>

          {/* Inner Print Margins (mm) */}
          <div className="w-full pt-2 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-bold text-slate-900 flex items-center space-x-1">
                <span>📏</span>
                <span>A6 Page Margins (mm):</span>
              </span>
              {(['top', 'bottom', 'left', 'right'] as const).map((side) => (
                <div key={side} className="flex items-center space-x-1">
                  <label htmlFor={`a6-margin-${side}`} className="capitalize font-semibold text-slate-600">
                    {side}:
                  </label>
                  <input
                    id={`a6-margin-${side}`}
                    type="number"
                    step="0.5"
                    min="0"
                    max="20"
                    value={margins[side]}
                    onChange={(e) => updateMargin(side, parseFloat(e.target.value))}
                    className="w-14 px-1.5 py-0.5 border border-slate-300 rounded text-center font-mono font-bold text-xs bg-white"
                  />
                </div>
              ))}
              {(margins.top !== DEFAULT_A6_MARGINS.top ||
                margins.bottom !== DEFAULT_A6_MARGINS.bottom ||
                margins.left !== DEFAULT_A6_MARGINS.left ||
                margins.right !== DEFAULT_A6_MARGINS.right) && (
                <button
                  onClick={resetMargins}
                  className="text-xs text-blue-600 hover:text-blue-800 font-bold underline cursor-pointer"
                >
                  ↺ Reset Margins
                </button>
              )}
            </div>

            {/* Actual size hint badge */}
            <div className="bg-amber-100/80 border border-amber-300 text-amber-900 px-2.5 py-0.5 rounded text-[11px] font-bold">
              💡 Print at "100% / Actual Size" (no fit-to-page)
            </div>
          </div>
        </div>

        {/* Live PDF Preview Pane */}
        <div className="flex-1 min-h-[350px] sm:min-h-[460px] overflow-hidden bg-slate-100 flex flex-col items-center justify-center p-2 sm:p-3">
          {previewBlobUrl || pdfResult?.dataUri ? (
            <div className="w-full h-full min-h-[340px] sm:max-h-[64vh] bg-white shadow-lg border border-slate-300 rounded-xl overflow-hidden flex flex-col">
              <iframe
                title="A4 Centered PDF Preview"
                src={previewBlobUrl || pdfResult?.dataUri}
                className="w-full h-full min-h-[340px] border-none"
              />
            </div>
          ) : (
            <div className="py-20 text-center text-slate-400">Generating PDF preview...</div>
          )}
        </div>

        {/* Bottom Information Footer */}
        <div className="px-5 py-2.5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4 text-slate-600">
            <span>
              📄 Pages: <strong className="text-slate-900">{pdfResult?.totalPages || 1}</strong>
            </span>
            <span>
              📦 Total Qty: <strong className="text-slate-900">{pdfResult?.totalQty || 0} Nos</strong>
            </span>
            <span>
              💰 Grand Total:{' '}
              <strong className="text-slate-900">
                ₹{(pdfResult?.grandTotal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </strong>
            </span>
            <span>
              📐 Box Area: <strong className="text-slate-900">105 × 148 mm</strong> (Centered on A4 • Margins: T:{margins.top} B:{margins.bottom} L:{margins.left} R:{margins.right}mm)
            </span>
          </div>

          <div className="text-[11px] text-slate-500 font-medium">
            Feed physical A6 paper centered in the printer tray.
          </div>
        </div>
      </div>
    </div>
  );
}
