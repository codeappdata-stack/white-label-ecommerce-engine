'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { formatCurrency, OrderStatus, buildOrderSlipHtml, SlipItem, formatItemPrintName } from '@hg/core';
import { activeTenantConfig } from '@/lib/tenant';
import { TableSkeleton } from '@/components/Skeletons';
import { PrintEstimateModal } from '@/components/PrintEstimateModal';
import { DEFAULT_A5_MARGINS, DEFAULT_A6_MARGINS, PrintMargins } from '@/lib/printConfig';
import { SAMPLE_ORDER_0121 } from '@/lib/sampleOrder';

interface AdminOrder {
  id: string;
  orderNumber: string;
  customerCode?: string;
  billingMode?: 'with_bill' | 'without_bill';
  customerName: string;
  customerPhone: string;
  customerTtNumber?: string;
  customerAddress?: string;
  customerGstin?: string;
  subtotal: number;
  gstTotal: number;
  grandTotal: number;
  status: OrderStatus;
  itemsSummary: string;
  items?: any[];
  notes?: string;
  createdAt: string;
}

function parseOrderItems(order: AdminOrder, catalogMap?: Record<string, any>): SlipItem[] {
  const isWithBill = order.billingMode === 'with_bill';
  if (Array.isArray(order.items) && order.items.length > 0) {
    return order.items.map((it: any) => {
      const quantity = Number(it.quantity || it.qty || 1);
      let amount = 0;
      if (isWithBill) {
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
        // without_bill (Estimate)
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
      const catProd = catalogMap ? (catalogMap[code] || catalogMap[code.replace(/^prod-/, '')]) : undefined;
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
      const catProd = catalogMap
        ? Object.values(catalogMap).find((prod: any) => prod.name?.toLowerCase() === rawName.toLowerCase())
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

export default function OrdersManagementPage() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [dateFilter, setDateFilter] = useState<string>('all');
  const [customFromDate, setCustomFromDate] = useState<string>('');
  const [customToDate, setCustomToDate] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedPrintOrder, setSelectedPrintOrder] = useState<AdminOrder | null>(null);
  const [printPaperSize, setPrintPaperSize] = useState<'A6' | 'A5'>('A6');
  const [slipMargins, setSlipMargins] = useState<{ A6: PrintMargins; A5: PrintMargins }>({
    A6: DEFAULT_A6_MARGINS,
    A5: DEFAULT_A5_MARGINS,
  });
  const [selectedEstimateOrder, setSelectedEstimateOrder] = useState<any | null>(null);
  const [catalogMap, setCatalogMap] = useState<Record<string, any>>({});

  useEffect(() => {
    try {
      const saved = localStorage.getItem('hg_slip_margins_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        const pick = (src: any, def: PrintMargins): PrintMargins => ({
          top: Number.isFinite(Number(src?.top)) ? Number(src.top) : def.top,
          bottom: Number.isFinite(Number(src?.bottom)) ? Number(src.bottom) : def.bottom,
          left: Number.isFinite(Number(src?.left)) ? Number(src.left) : def.left,
          right: Number.isFinite(Number(src?.right)) ? Number(src.right) : def.right,
        });
        setSlipMargins({
          A6: pick(parsed?.A6, DEFAULT_A6_MARGINS),
          A5: pick(parsed?.A5, DEFAULT_A5_MARGINS),
        });
      }
    } catch {}
  }, []);

  const updateSlipMargin = (paper: 'A6' | 'A5', side: keyof PrintMargins, val: number) => {
    const clamped = Math.max(0, Math.min(25, Number.isFinite(val) ? Number(val.toFixed(1)) : 0));
    setSlipMargins((prev) => {
      const next = {
        ...prev,
        [paper]: { ...prev[paper], [side]: clamped },
      };
      try {
        localStorage.setItem('hg_slip_margins_v1', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const resetSlipMargins = (paper: 'A6' | 'A5') => {
    const def = paper === 'A6' ? DEFAULT_A6_MARGINS : DEFAULT_A5_MARGINS;
    setSlipMargins((prev) => {
      const next = { ...prev, [paper]: def };
      try {
        localStorage.setItem('hg_slip_margins_v1', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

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
          setCatalogMap(map);
        }
      })
      .catch(() => {});
  }, []);

  const handlePrintOrder = (order: AdminOrder, paperSize: 'A6' | 'A5') => {
    const slipItems = parseOrderItems(order, catalogMap);
    const html = buildOrderSlipHtml({
      paperSize,
      margins: slipMargins[paperSize],
      orderNumber: order.orderNumber,
      orderDate: order.createdAt,
      billingMode: order.billingMode,
      customerName: order.customerName,
      customerCode: order.customerCode,
      customerPhone: order.customerPhone,
      customerGstin: order.customerGstin,
      items: slipItems,
      subtotal: order.subtotal,
      gstTotal: order.gstTotal,
      grandTotal: order.grandTotal,
      brandName: activeTenantConfig.brandName,
    });

    const printFrame = document.createElement('iframe');
    printFrame.style.position = 'fixed';
    printFrame.style.right = '0';
    printFrame.style.bottom = '0';
    printFrame.style.width = '0';
    printFrame.style.height = '0';
    printFrame.style.border = '0';
    printFrame.setAttribute('sandbox', 'allow-modals allow-same-origin');
    printFrame.srcdoc = html;
    printFrame.onload = () => {
      setTimeout(() => {
        printFrame.contentWindow?.focus();
        printFrame.contentWindow?.print();
        setTimeout(() => printFrame.remove(), 1000);
      }, 250);
    };
    document.body.appendChild(printFrame);
  };

  const fetchLiveOrders = async () => {
    try {
      const res = await fetch('/api/orders');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setOrders(data);
          setLastRefreshed(new Date());
        }
      }
    } catch {
      // Ignore network hiccup
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  // Initial fetch and continuous 3-second live polling
  useEffect(() => {
    fetchLiveOrders();
    const interval = setInterval(() => {
      fetchLiveOrders();
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const handleManualRefresh = () => {
    setIsRefreshing(true);
    fetchLiveOrders();
  };

  const handleStatusChange = async (orderId: string, newStatus: OrderStatus) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
    );

    try {
      await fetch('/api/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, status: newStatus }),
      });
    } catch {
      // Revert if error
    }
  };

  // Filter orders by status and date
  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      // 1. Status Filter
      if (statusFilter !== 'All' && o.status !== statusFilter.toLowerCase()) {
        return false;
      }

      // 2. Date Filter
      if (dateFilter === 'all') return true;

      const orderDate = new Date(o.createdAt);
      const now = new Date();
      const orderDateString = orderDate.toDateString();
      const todayString = now.toDateString();

      if (dateFilter === 'today') {
        return orderDateString === todayString;
      }

      if (dateFilter === 'yesterday') {
        const yesterday = new Date(now);
        yesterday.setDate(now.getDate() - 1);
        return orderDateString === yesterday.toDateString();
      }

      if (dateFilter === 'this_week') {
        const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        return orderDate >= oneWeekAgo;
      }

      if (dateFilter === 'this_month') {
        return (
          orderDate.getMonth() === now.getMonth() &&
          orderDate.getFullYear() === now.getFullYear()
        );
      }

      if (dateFilter === 'custom') {
        const from = customFromDate ? new Date(customFromDate + 'T00:00:00') : null;
        const to = customToDate ? new Date(customToDate + 'T23:59:59') : null;
        if (from && orderDate < from) return false;
        if (to && orderDate > to) return false;
        return true;
      }

      return true;
    });
  }, [orders, statusFilter, dateFilter, customFromDate, customToDate]);

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'pending':
        return 'bg-amber-100 text-amber-800 border-amber-300';
      case 'confirmed':
        return 'bg-blue-100 text-blue-800 border-blue-300';
      case 'shipped':
        return 'bg-purple-100 text-purple-800 border-purple-300';
      case 'delivered':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300';
      case 'cancelled':
        return 'bg-red-100 text-red-800 border-red-300';
      default:
        return 'bg-slate-100 text-slate-800 border-slate-300';
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Customer Orders</h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 animate-pulse">
              ● Live Sync Active
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Orders placed from the mobile app show up here in real-time. Last checked:{' '}
            <span className="font-mono">{lastRefreshed.toLocaleTimeString('en-IN')}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setSelectedEstimateOrder(SAMPLE_ORDER_0121)}
            className="px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 font-extrabold rounded-xl text-xs border border-amber-300 shadow-2xs transition flex items-center space-x-1.5"
            title="Preview test order 0121 with 29 items (MOLI SAB)"
          >
            <span>🧪</span>
            <span>Test Order 0121 (29 Items)</span>
          </button>

          <button
            onClick={handleManualRefresh}
            disabled={isRefreshing}
            className="px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 font-bold rounded-xl text-xs border border-slate-300 shadow-2xs transition flex items-center space-x-1.5"
          >
            <span>🔄</span>
            <span>{isRefreshing ? 'Checking...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Date & Period Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-bold text-slate-600 mr-2">📅 Period:</span>
          {[
            { id: 'all', label: 'All History' },
            { id: 'today', label: 'Today' },
            { id: 'yesterday', label: 'Yesterday' },
            { id: 'this_week', label: 'Past 7 Days' },
            { id: 'this_month', label: 'This Month' },
            { id: 'custom', label: 'Custom Range' },
          ].map((df) => (
            <button
              key={df.id}
              onClick={() => setDateFilter(df.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                dateFilter === df.id
                  ? 'bg-red-600 text-white shadow-xs'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200'
              }`}
            >
              {df.label}
            </button>
          ))}
        </div>

        {dateFilter === 'custom' && (
          <div className="flex items-center space-x-2 text-xs">
            <span className="text-slate-500 font-medium">From:</span>
            <input
              aria-label="Filter orders from date"
              type="date"
              value={customFromDate}
              onChange={(e) => setCustomFromDate(e.target.value)}
              className="px-2 py-1 border border-slate-300 rounded text-xs bg-slate-50"
            />
            <span className="text-slate-500 font-medium">To:</span>
            <input
              aria-label="Filter orders to date"
              type="date"
              value={customToDate}
              onChange={(e) => setCustomToDate(e.target.value)}
              className="px-2 py-1 border border-slate-300 rounded text-xs bg-slate-50"
            />
          </div>
        )}
      </div>

      {/* Status Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {['All', 'Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'].map((st) => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition whitespace-nowrap ${
              statusFilter === st
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            {st} ({st === 'All' ? orders.length : orders.filter((o) => o.status === st.toLowerCase()).length})
          </button>
        ))}
      </div>

      {/* Orders Table */}
      {loading ? (
        <TableSkeleton rows={6} />
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center shadow-sm">
          <div className="text-4xl mb-3">📦</div>
          <h3 className="text-base font-bold text-slate-800">No orders match filter</h3>
          <p className="text-xs text-slate-500 mt-1">
            Try switching date period to "All History" or placing a new order from the mobile app.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Order #</th>
                  <th className="px-4 py-3">Customer & Contact</th>
                  <th className="px-4 py-3">Billing Type</th>
                  <th className="px-4 py-3">Items Summary</th>
                  <th className="px-4 py-3 text-right">Taxable Base</th>
                  <th className="px-4 py-3 text-right">18% GST</th>
                  <th className="px-4 py-3 text-right font-black text-slate-900">Grand Total</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-center">Print Slip (A6 / A5)</th>
                  <th className="px-4 py-3 text-center">WhatsApp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredOrders.map((o) => {
                  const isWithBill = o.billingMode === 'with_bill';

                  return (
                    <tr key={o.id} className="hover:bg-slate-50/70 transition">
                      <td className="px-4 py-3 font-mono font-bold text-slate-900">
                        {o.orderNumber}
                        <div className="text-[10px] text-slate-400 font-normal">
                          {new Date(o.createdAt).toLocaleString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{o.customerName}</div>
                        <div className="text-slate-500 font-mono text-[11px]">📞 +{o.customerPhone}</div>
                        {o.customerTtNumber && (
                          <div className="text-amber-700 font-mono text-[11px] font-bold">
                            TT Code: <span className="bg-amber-50 px-1 py-0.5 rounded border border-amber-200">{o.customerTtNumber}</span>
                          </div>
                        )}
                        {o.customerGstin && (
                          <div className="text-blue-600 font-mono text-[10px] font-bold">GSTIN: {o.customerGstin}</div>
                        )}
                        {o.customerAddress && o.customerAddress !== 'Address not provided (admin will contact directly)' && (
                          <div className="text-slate-400 text-[10px] truncate max-w-xs">{o.customerAddress}</div>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        {isWithBill ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-extrabold bg-red-100 text-red-800 border border-red-200">
                            🧾 With GST Bill
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200">
                            📄 Without Bill
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3 max-w-xs text-slate-700">
                        <div className="line-clamp-2">{o.itemsSummary}</div>
                        {o.notes ? <div className="text-[10px] text-amber-700 font-medium">Note: {o.notes}</div> : null}
                      </td>

                      <td className="px-4 py-3 text-right font-mono text-slate-600">
                        {formatCurrency(o.subtotal, activeTenantConfig.store.currencySymbol)}
                      </td>

                      <td className="px-4 py-3 text-right font-mono text-blue-600">
                        {isWithBill ? `+${formatCurrency(o.gstTotal, activeTenantConfig.store.currencySymbol)}` : '₹0.00'}
                      </td>

                      <td className="px-4 py-3 text-right font-mono font-black text-slate-900 text-sm">
                        {formatCurrency(o.grandTotal, activeTenantConfig.store.currencySymbol)}
                      </td>

                      <td className="px-4 py-3 text-center">
                        <select
                          value={o.status}
                          onChange={(e) => handleStatusChange(o.id, e.target.value as OrderStatus)}
                          className={`text-xs font-bold px-2 py-1 rounded-lg border outline-none ${getStatusBadge(
                            o.status
                          )}`}
                        >
                          <option value="pending">Pending</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="shipped">Shipped</option>
                          <option value="delivered">Delivered</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </td>

                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center space-x-1.5">
                          <button
                            onClick={() => setSelectedEstimateOrder(o)}
                            className="px-2.5 py-1 text-[11px] font-black text-slate-900 bg-amber-400 hover:bg-amber-300 border border-amber-500 rounded shadow-xs transition flex items-center space-x-1"
                            title="Print Estimate / Tax Invoice PDF (Centered A6 on A4 with Max Items per Page)"
                          >
                            <span>🖨️</span>
                            <span>Estimate / Invoice</span>
                          </button>
                          <button
                            onClick={() => handlePrintOrder(o, 'A6')}
                            className="px-2 py-1 text-[11px] font-extrabold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded shadow-2xs transition"
                            title="1-Click Print A6 Slip"
                          >
                            📄 A6
                          </button>
                          <button
                            onClick={() => handlePrintOrder(o, 'A5')}
                            className="px-2 py-1 text-[11px] font-extrabold text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-300 rounded shadow-2xs transition"
                            title="1-Click Print A5 Sheet"
                          >
                            📑 A5
                          </button>
                        </div>
                      </td>

                      <td className="px-4 py-3 text-center">
                        <a
                          href={`https://wa.me/${o.customerPhone}?text=Hello%20${encodeURIComponent(
                            o.customerName
                          )},%20regarding%20your%20${encodeURIComponent(
                            activeTenantConfig.brandName
                          )}%20Order%20%23${o.orderNumber}...`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center px-2.5 py-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg shadow-xs transition"
                        >
                          💬 Chat
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Slip Print & Paper Size Preview Modal */}
      {selectedPrintOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[95vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
            {/* Modal Top Bar */}
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  {selectedPrintOrder.billingMode === 'with_bill' ? 'Tax Invoice' : 'Estimate'} Slip — #{selectedPrintOrder.orderNumber}
                </h3>
                <p className="text-xs text-slate-500">
                  Customer: <strong className="text-slate-800">{selectedPrintOrder.customerName}</strong>
                </p>
              </div>

              {/* Paper Size Selector (A6 vs A5) */}
              <div className="flex items-center bg-slate-200 p-1 rounded-xl">
                <button
                  onClick={() => setPrintPaperSize('A6')}
                  className={`px-3 py-1.5 text-xs font-black rounded-lg transition ${
                    printPaperSize === 'A6'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  📄 A6 Slip (105 × 148 mm)
                </button>
                <button
                  onClick={() => setPrintPaperSize('A5')}
                  className={`px-3 py-1.5 text-xs font-black rounded-lg transition ${
                    printPaperSize === 'A5'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  📑 A5 Sheet (148 × 210 mm)
                </button>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => handlePrintOrder(selectedPrintOrder, printPaperSize)}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs rounded-xl shadow-sm transition flex items-center space-x-1.5"
                >
                  <span>🖨️</span>
                  <span>Print {printPaperSize} Now</span>
                </button>
                <button
                  onClick={() => setSelectedPrintOrder(null)}
                  className="p-2 text-slate-400 hover:text-slate-600 font-bold text-sm rounded-lg hover:bg-slate-200 transition"
                  title="Close Preview"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Paper Saving Notice */}
            <div className="px-5 py-2 bg-amber-50 border-b border-amber-200 text-xs text-amber-900 flex items-center justify-between">
              <span>
                💡 <strong>Paper Saving Mode:</strong> {printPaperSize === 'A6' ? 'A6 slips fit 24–26 items per page (saves 75% paper - 4 slips per A4 sheet).' : 'A5 half-sheets fit up to 38 items per page (saves 50% paper - 2 slips per A4 sheet).'}
              </span>
              <span className="font-mono text-[11px] text-amber-700 font-bold">
                Format: {printPaperSize === 'A6' ? '105 × 148 mm' : '148 × 210 mm'}
              </span>
            </div>

            {/* Editable Print Margins for A6 / A5 */}
            <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-bold text-slate-900">📏 {printPaperSize} Print Margins (mm):</span>
                {(['top', 'bottom', 'left', 'right'] as const).map((side) => (
                  <div key={side} className="flex items-center space-x-1">
                    <label htmlFor={`slip-margin-${side}`} className="capitalize font-semibold text-slate-600">
                      {side}:
                    </label>
                    <input
                      id={`slip-margin-${side}`}
                      type="number"
                      step="0.5"
                      min="0"
                      max="25"
                      value={slipMargins[printPaperSize][side]}
                      onChange={(e) => updateSlipMargin(printPaperSize, side, parseFloat(e.target.value))}
                      className="w-14 px-1.5 py-0.5 border border-slate-300 rounded text-center font-mono font-bold text-xs bg-white"
                    />
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => resetSlipMargins(printPaperSize)}
                className="text-xs text-blue-600 hover:text-blue-800 font-bold underline cursor-pointer"
              >
                ↺ Reset {printPaperSize} Default
              </button>
            </div>

            {/* Live Slip Preview */}
            <div className="flex-1 overflow-y-auto p-4 bg-slate-100 flex justify-center">
              <div
                className="bg-white shadow-md border border-slate-300 rounded overflow-hidden"
                style={{
                  width: printPaperSize === 'A6' ? '380px' : '520px',
                  minHeight: printPaperSize === 'A6' ? '536px' : '735px',
                }}
              >
                <iframe
                  title="Slip Preview"
                  sandbox="allow-same-origin"
                  srcDoc={buildOrderSlipHtml({
                    paperSize: printPaperSize,
                    margins: slipMargins[printPaperSize],
                    orderNumber: selectedPrintOrder.orderNumber,
                    orderDate: selectedPrintOrder.createdAt,
                    billingMode: selectedPrintOrder.billingMode,
                    customerName: selectedPrintOrder.customerName,
                    customerCode: selectedPrintOrder.customerCode,
                    customerPhone: selectedPrintOrder.customerPhone,
                    customerGstin: selectedPrintOrder.customerGstin,
                    items: parseOrderItems(selectedPrintOrder, catalogMap),
                    subtotal: selectedPrintOrder.subtotal,
                    gstTotal: selectedPrintOrder.gstTotal,
                    grandTotal: selectedPrintOrder.grandTotal,
                    brandName: activeTenantConfig.brandName,
                  })}
                  className="w-full h-full min-h-[536px] border-none"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* New PDF Estimate / Tax Invoice Centered A6 on A4 Modal */}
      {selectedEstimateOrder && (
        <PrintEstimateModal
          order={selectedEstimateOrder}
          isOpen={Boolean(selectedEstimateOrder)}
          onClose={() => setSelectedEstimateOrder(null)}
        />
      )}
    </div>
  );
}
