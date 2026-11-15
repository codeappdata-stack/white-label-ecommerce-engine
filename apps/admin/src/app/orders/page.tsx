'use client';

import React, { useState, useEffect } from 'react';
import { formatCurrency, OrderStatus } from '@hg/core';
import { activeTenantConfig } from '@/lib/tenant';
import { TableSkeleton } from '@/components/Skeletons';

interface AdminOrder {
  id: string;
  orderNumber: string;
  billingMode?: 'with_bill' | 'without_bill';
  customerName: string;
  customerPhone: string;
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

export default function OrdersManagementPage() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [loading, setLoading] = useState<boolean>(true);
  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date());
  const [isRefreshing, setIsRefreshing] = useState(false);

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

  const filteredOrders = orders.filter((o) => {
    if (statusFilter === 'All') return true;
    return o.status === statusFilter.toLowerCase();
  });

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
              ● Live Sync
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Orders placed from the mobile app show up here in real-time. Last checked:{' '}
            <span className="font-mono">{lastRefreshed.toLocaleTimeString('en-IN')}</span>
          </p>
        </div>

        <button
          onClick={handleManualRefresh}
          disabled={isRefreshing}
          className="self-start sm:self-auto px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 font-bold rounded-xl text-xs border border-slate-300 shadow-sm transition flex items-center space-x-1.5"
        >
          <span>🔄</span>
          <span>{isRefreshing ? 'Checking...' : 'Refresh Orders'}</span>
        </button>
      </div>

      {/* Filter Tabs */}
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
          <h3 className="text-base font-bold text-slate-800">No orders found</h3>
          <p className="text-xs text-slate-500 mt-1">
            When a customer clicks "SHARE PDF BILL" in the mobile app, the order logs here automatically.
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
    </div>
  );
}
