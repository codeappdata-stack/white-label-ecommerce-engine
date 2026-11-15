'use client';

import React, { useState, useEffect } from 'react';
import { formatCurrency, OrderStatus } from '@hg/core';
import { activeTenantConfig } from '@/lib/tenant';
import { browserSupabase } from '@/lib/supabase';

interface AdminOrder {
  id: string;
  orderNumber: string;
  billingMode?: string;
  customerName: string;
  customerPhone: string;
  customerAddress?: string;
  customerGstin?: string;
  subtotal: number;
  gstTotal: number;
  grandTotal: number;
  status: OrderStatus;
  itemsSummary: string;
  createdAt: string;
}

const fallbackOrders: AdminOrder[] = [
  {
    id: 'ord-1',
    orderNumber: 'HG-849201',
    billingMode: 'with_bill',
    customerName: 'Rajesh Sharma',
    customerPhone: '919876543210',
    customerAddress: 'Shop 12, Electrical Market, Chandni Chowk, Delhi',
    subtotal: 3100.0,
    gstTotal: 558.0,
    grandTotal: 3658.0,
    status: 'pending',
    itemsSummary: 'Premium Gold 4 Way (x2), Metal Box 4MM (x10)',
    createdAt: '2026-11-15 14:30',
  },
  {
    id: 'ord-2',
    orderNumber: 'HG-849188',
    billingMode: 'without_bill',
    customerName: 'Amit Patel Electricals',
    customerPhone: '919811223344',
    customerAddress: 'Address not provided (admin will contact directly)',
    subtotal: 9500.0,
    gstTotal: 0,
    grandTotal: 9500.0,
    status: 'confirmed',
    itemsSummary: 'TPN Double Door 12 Way TPN DD (x1), Royal Gold 8 Way (x2)',
    createdAt: '2026-11-15 11:15',
  },
];

export default function OrdersManagementPage() {
  const [orders, setOrders] = useState<AdminOrder[]>(fallbackOrders);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [loading, setLoading] = useState<boolean>(true);

  // Fetch real order history from Supabase
  useEffect(() => {
    async function loadOrders() {
      try {
        const { data, error } = await browserSupabase
          .from('orders')
          .select('*')
          .order('created_at', { ascending: false });

        if (!error && data && data.length > 0) {
          const mapped: AdminOrder[] = data.map((d: any) => {
            let summary = '';
            if (Array.isArray(d.items)) {
              summary = d.items
                .map((it: any) => `${it.productName || it.productCode} (x${it.quantity})`)
                .join(', ');
            } else {
              summary = 'Wholesale catalog items';
            }

            return {
              id: d.id,
              orderNumber: d.order_number,
              billingMode: d.billing_mode || (Number(d.gst_total) > 0 ? 'with_bill' : 'without_bill'),
              customerName: d.customer_name,
              customerPhone: d.customer_phone,
              customerAddress: d.customer_address,
              customerGstin: d.customer_gstin,
              subtotal: Number(d.subtotal || 0),
              gstTotal: Number(d.gst_total || 0),
              grandTotal: Number(d.grand_total || 0),
              status: (d.status as OrderStatus) || 'pending',
              itemsSummary: summary,
              createdAt: new Date(d.created_at).toLocaleString('en-IN', {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              }),
            };
          });
          setOrders(mapped);
        }
      } catch {
        // Fallback to sample history
      } finally {
        setLoading(false);
      }
    }

    loadOrders();
  }, []);

  const handleStatusChange = async (orderId: string, newStatus: OrderStatus) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
    );

    try {
      await browserSupabase
        .from('orders')
        .update({ status: newStatus })
        .eq('id', orderId);
    } catch {
      // Local state already updated
    }
  };

  const filteredOrders = orders.filter((o) =>
    statusFilter === 'All' ? true : o.status === statusFilter
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Orders & Historical Records</h1>
          <p className="text-slate-500 text-sm mt-0.5">
            Logged orders from {activeTenantConfig.brandName} mobile shopping app for history and tracking.
          </p>
        </div>

        {/* Filter */}
        <div className="flex gap-2">
          {['All', 'pending', 'confirmed', 'shipped', 'delivered'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition ${
                statusFilter === st
                  ? 'bg-red-50 text-red-700 border border-red-200'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase font-bold text-slate-500 tracking-wider">
            <tr>
              <th className="px-6 py-3.5">Order ID & Date</th>
              <th className="px-6 py-3.5">Customer & Phone</th>
              <th className="px-6 py-3.5">Billing Type</th>
              <th className="px-6 py-3.5">Items Ordered</th>
              <th className="px-6 py-3.5">Grand Total</th>
              <th className="px-6 py-3.5">Status</th>
              <th className="px-6 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            {filteredOrders.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                  No orders found under this status.
                </td>
              </tr>
            ) : (
              filteredOrders.map((ord) => {
                const isWithBill = ord.billingMode === 'with_bill';

                return (
                  <tr key={ord.id} className="hover:bg-slate-50/70 transition">
                    <td className="px-6 py-4">
                      <span className="font-mono font-bold text-slate-900 text-xs">
                        #{ord.orderNumber}
                      </span>
                      <div className="text-xs text-slate-400 mt-0.5">{ord.createdAt}</div>
                    </td>

                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-900">{ord.customerName}</div>
                      <div className="text-xs text-emerald-700 font-semibold font-mono mt-0.5">
                        +{ord.customerPhone}
                      </div>
                      {ord.customerAddress && (
                        <div className="text-xs text-slate-500 max-w-xs mt-1 truncate">
                          {ord.customerAddress}
                        </div>
                      )}
                    </td>

                    <td className="px-6 py-4">
                      {isWithBill ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-sky-50 text-sky-700 border border-sky-200">
                          🧾 With GST Bill (18%)
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          📄 Without Bill (Estimate)
                        </span>
                      )}
                    </td>

                    <td className="px-6 py-4 text-xs text-slate-600 max-w-xs">
                      {ord.itemsSummary}
                    </td>

                    <td className="px-6 py-4">
                      <span className="font-bold text-slate-900 text-sm">
                        {formatCurrency(ord.grandTotal)}
                      </span>
                      <div className="text-xs text-slate-400">
                        {isWithBill ? `(incl. 18% GST: ${formatCurrency(ord.gstTotal)})` : '(No Tax Added)'}
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <select
                        value={ord.status}
                        onChange={(e) => handleStatusChange(ord.id, e.target.value as OrderStatus)}
                        className={`text-xs font-bold px-2.5 py-1 rounded-full border ${
                          ord.status === 'confirmed'
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : ord.status === 'delivered'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : ord.status === 'shipped'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        <option value="pending">Pending</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="shipped">Shipped</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </td>

                    <td className="px-6 py-4 text-right">
                      <a
                        href={`https://wa.me/${ord.customerPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                          `Hello ${ord.customerName}, this is regarding your order #${ord.orderNumber} from ${activeTenantConfig.brandName}.`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center text-xs font-bold text-emerald-600 hover:text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-lg transition"
                      >
                        💬 Call / Chat
                      </a>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
