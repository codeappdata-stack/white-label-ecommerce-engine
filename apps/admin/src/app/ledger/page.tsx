'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import { formatCurrency, sanitizeSpreadsheetCell } from '@hg/core';
import { activeTenantConfig } from '@/lib/tenant';
import { TableSkeleton } from '@/components/Skeletons';

interface Customer {
  id: string;
  customerCode?: string;
  name: string;
  phone: string;
  gstin: string;
  password?: string;
  status: 'pending' | 'approved' | 'rejected';
  registeredAt: string;
}

interface OrderItem {
  id?: string;
  productId?: string;
  name?: string;
  productName?: string;
  code?: string;
  quantity?: number;
  qty?: number;
  price?: number;
  unitPrice?: number;
  subtotal?: number;
  total?: number;
}

interface Order {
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
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
  itemsSummary: string;
  items?: OrderItem[];
  notes?: string;
  createdAt: string;
}

function LedgerContent() {
  const searchParams = useSearchParams();
  const initialCustomerId = searchParams.get('customerId') || 'all';

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(initialCustomerId);
  const [billingModeFilter, setBillingModeFilter] = useState<'all' | 'with_bill' | 'without_bill'>('all');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'this_month' | 'last_30_days' | 'custom'>('all');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [customerSearchQuery, setCustomerSearchQuery] = useState('');

  // Fetch data
  const fetchData = async () => {
    try {
      setLoading(true);
      const [custRes, ordRes] = await Promise.all([
        fetch('/api/customers'),
        fetch('/api/orders'),
      ]);
      if (custRes.ok) {
        const custList: Customer[] = await custRes.json();
        setCustomers(custList);
      }
      if (ordRes.ok) {
        const ordList: Order[] = await ordRes.json();
        setOrders(ordList);
      }
    } catch {
      console.warn('Failed to load ledger data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Update selected customer if query param changes
  useEffect(() => {
    const qCustId = searchParams.get('customerId');
    if (qCustId) {
      setSelectedCustomerId(qCustId);
    }
  }, [searchParams]);

  // Selected Customer details
  const selectedCustomer = useMemo(() => {
    if (selectedCustomerId === 'all') return null;
    return customers.find((c) => c.id === selectedCustomerId) || null;
  }, [customers, selectedCustomerId]);

  // Filtered customer list for the customer search/picker
  const searchableCustomers = useMemo(() => {
    const q = customerSearchQuery.toLowerCase().trim();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        (c.customerCode && c.customerCode.toLowerCase().includes(q)) ||
        (c.gstin && c.gstin.toLowerCase().includes(q))
    );
  }, [customers, customerSearchQuery]);

  // Normalize order matching to customer
  const isOrderMatchingCustomer = (o: Order, cust: Customer) => {
    if (o.customerCode && cust.customerCode && o.customerCode === cust.customerCode) {
      return true;
    }
    const cleanOrderPhone = (o.customerPhone || '').replace(/[^0-9]/g, '').slice(-10);
    const cleanCustPhone = (cust.phone || '').replace(/[^0-9]/g, '').slice(-10);
    return cleanOrderPhone && cleanCustPhone && cleanOrderPhone === cleanCustPhone;
  };

  // Filtered orders for ledger
  const filteredOrders = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    return orders.filter((o) => {
      // 1. Customer Filter
      if (selectedCustomer) {
        if (!isOrderMatchingCustomer(o, selectedCustomer)) return false;
      }

      // 2. Billing Mode Filter
      if (billingModeFilter !== 'all') {
        const orderMode = o.billingMode || (o.gstTotal > 0 ? 'with_bill' : 'without_bill');
        if (orderMode !== billingModeFilter) return false;
      }

      // 3. Status Filter
      if (statusFilter !== 'all' && o.status !== statusFilter) {
        return false;
      }

      // 4. Date Filter
      if (dateFilter === 'today') {
        if (!o.createdAt || o.createdAt.slice(0, 10) !== todayStr) return false;
      } else if (dateFilter === 'this_month') {
        if (!o.createdAt) return false;
        const d = new Date(o.createdAt);
        if (d.getFullYear() !== currentYear || d.getMonth() !== currentMonth) return false;
      } else if (dateFilter === 'last_30_days') {
        if (!o.createdAt) return false;
        const d = new Date(o.createdAt);
        if (d < thirtyDaysAgo) return false;
      } else if (dateFilter === 'custom') {
        if (!o.createdAt) return false;
        const orderDateStr = o.createdAt.slice(0, 10);
        if (customStartDate && orderDateStr < customStartDate) return false;
        if (customEndDate && orderDateStr > customEndDate) return false;
      }

      return true;
    });
  }, [orders, selectedCustomer, billingModeFilter, statusFilter, dateFilter, customStartDate, customEndDate]);

  // Chronological ledger with running totals
  const ledgerEntries = useMemo(() => {
    // Sort oldest first for running balance calculation
    const sorted = [...filteredOrders].sort((a, b) => {
      const timeA = new Date(a.createdAt || 0).getTime();
      const timeB = new Date(b.createdAt || 0).getTime();
      return timeA - timeB;
    });

    let runningBalance = 0;
    return sorted.map((o, idx) => {
      const amt = Number(o.grandTotal) || 0;
      runningBalance += amt;
      return {
        ...o,
        serialNo: idx + 1,
        runningBalance,
      };
    });
  }, [filteredOrders]);

  // Aggregated KPIs
  const kpis = useMemo(() => {
    let totalWithBill = 0;
    let countWithBill = 0;
    let totalEstimate = 0;
    let countEstimate = 0;
    let grandTotal = 0;
    let totalTax = 0;

    for (const o of filteredOrders) {
      const isWithBill = o.billingMode === 'with_bill' || (!o.billingMode && o.gstTotal > 0);
      const amt = Number(o.grandTotal) || 0;
      const tax = Number(o.gstTotal) || 0;

      if (isWithBill) {
        totalWithBill += amt;
        countWithBill += 1;
      } else {
        totalEstimate += amt;
        countEstimate += 1;
      }
      grandTotal += amt;
      totalTax += tax;
    }

    return {
      orderCount: filteredOrders.length,
      totalWithBill,
      countWithBill,
      totalEstimate,
      countEstimate,
      grandTotal,
      totalTax,
      avgOrder: filteredOrders.length > 0 ? grandTotal / filteredOrders.length : 0,
    };
  }, [filteredOrders]);

  // Party-wise Summary List (when All Customers is selected)
  const partySummaries = useMemo(() => {
    if (selectedCustomerId !== 'all') return [];

    return customers.map((c) => {
      const custOrders = orders.filter((o) => isOrderMatchingCustomer(o, c));
      let billedTotal = 0;
      let estimateTotal = 0;
      let total = 0;
      let lastDate = '';

      for (const o of custOrders) {
        const isWithBill = o.billingMode === 'with_bill' || (!o.billingMode && o.gstTotal > 0);
        const amt = Number(o.grandTotal) || 0;
        if (isWithBill) billedTotal += amt;
        else estimateTotal += amt;
        total += amt;
        if (!lastDate || o.createdAt > lastDate) {
          lastDate = o.createdAt;
        }
      }

      return {
        customer: c,
        orderCount: custOrders.length,
        billedTotal,
        estimateTotal,
        totalVolume: total,
        lastDate,
      };
    }).sort((a, b) => b.totalVolume - a.totalVolume);
  }, [customers, orders, selectedCustomerId]);

  // Export to Excel
  const handleExportExcel = () => {
    const sanitizeRows = (list: Record<string, unknown>[]) =>
      list.map((r) => {
        const clean: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(r)) {
          clean[k] = typeof v === 'string' ? sanitizeSpreadsheetCell(v) : v;
        }
        return clean;
      });

    if (selectedCustomer) {
      // Single Customer Statement
      const rows = ledgerEntries.map((e) => {
        const isWithBill = e.billingMode === 'with_bill' || (!e.billingMode && e.gstTotal > 0);
        const cleanDate = e.createdAt
          ? new Date(e.createdAt).toLocaleString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })
          : 'N/A';

        return {
          'Sr #': e.serialNo,
          'Date & Time': cleanDate,
          'Order Number': e.orderNumber,
          'Billing Type': isWithBill ? 'WITH BILL (TAX INVOICE)' : 'ESTIMATE (UNBILLED)',
          'Customer Code': e.customerCode || selectedCustomer.customerCode || 'N/A',
          'Items Particulars': e.itemsSummary || '',
          'Subtotal (INR)': e.subtotal || 0,
          'GST Tax (INR)': e.gstTotal || 0,
          'Voucher Amount (INR)': e.grandTotal || 0,
          'Running Balance (INR)': e.runningBalance,
          'Order Status': e.status.toUpperCase(),
        };
      });

      const ws = XLSX.utils.json_to_sheet(sanitizeRows(rows));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Customer Ledger');
      const filename = `Ledger_${selectedCustomer.customerCode || selectedCustomer.name.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.xlsx`;
      XLSX.writeFile(wb, filename);
    } else {
      // Party-wise Consolidated Summary
      const rows = partySummaries.map((p) => ({
        'Customer Code': p.customer.customerCode || 'N/A',
        'Customer Name': p.customer.name,
        'Mobile': p.customer.phone,
        'GSTIN': p.customer.gstin || 'Unregistered',
        'Status': p.customer.status.toUpperCase(),
        'Total Orders': p.orderCount,
        'With Bill Invoiced (INR)': p.billedTotal,
        'Estimate Total (INR)': p.estimateTotal,
        'Total Ledger Business (INR)': p.totalVolume,
        'Last Order Date': p.lastDate ? new Date(p.lastDate).toLocaleDateString('en-IN') : 'No Orders',
      }));

      const ws = XLSX.utils.json_to_sheet(sanitizeRows(rows));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Party Wise Summary');
      const filename = `Ledger_Consolidated_Parties_${new Date().toISOString().slice(0, 10)}.xlsx`;
      XLSX.writeFile(wb, filename);
    }
  };

  // Print Statement Trigger
  const handlePrint = () => {
    window.print();
  };

  // WhatsApp Statement Sharing
  const handleWhatsAppStatement = () => {
    if (!selectedCustomer) return;
    const cleanPhone = selectedCustomer.phone.replace(/[^0-9]/g, '');
    const message = [
      `*LEDGER STATEMENT - ${activeTenantConfig.brandName.toUpperCase()}*`,
      `Customer: ${selectedCustomer.name}`,
      `Code: ${selectedCustomer.customerCode || 'N/A'}`,
      `GSTIN: ${selectedCustomer.gstin || 'Unregistered'}`,
      `---------------------------------`,
      `Total Orders: ${kpis.orderCount}`,
      `• With Bill (GST Invoice): ${formatCurrency(kpis.totalWithBill)} (${kpis.countWithBill} orders)`,
      `• Estimate (Cash): ${formatCurrency(kpis.totalEstimate)} (${kpis.countEstimate} orders)`,
      `*TOTAL BUSINESS VOLUME: ${formatCurrency(kpis.grandTotal)}*`,
      `---------------------------------`,
      `Statement generated on ${new Date().toLocaleDateString('en-IN')}`,
      `Thank you for your valued wholesale partnership!`,
    ].join('\n');

    window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-6">
      {/* Print View Styles */}
      <style jsx global>{`
        @media print {
          body {
            background: #ffffff !important;
            color: #000000 !important;
            font-size: 11pt !important;
          }
          header, nav, .print-hide {
            display: none !important;
          }
          .print-only {
            display: block !important;
          }
          .print-card {
            border: 1px solid #e2e8f0 !important;
            box-shadow: none !important;
            page-break-inside: avoid;
          }
          table {
            width: 100% !important;
            border-collapse: collapse !important;
          }
          th, td {
            border: 1px solid #cbd5e1 !important;
            padding: 6px 8px !important;
          }
        }
        @media screen {
          .print-only {
            display: none !important;
          }
        }
      `}</style>

      {/* Top Header Row (Hidden on print) */}
      <div className="print-hide flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-2xl">📑</span>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Ledger Reports & Statements</h1>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Party-wise customer account ledger, tax invoice vs estimate segregation, running balance, and statements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={fetchData}
            disabled={loading}
            className="inline-flex items-center px-3.5 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-300 rounded-lg shadow-sm hover:bg-slate-50 transition"
            title="Refresh Ledger Transactions"
          >
            <span>🔄</span>
            <span className="ml-1.5">{loading ? 'Loading...' : 'Refresh'}</span>
          </button>

          <button
            onClick={handleExportExcel}
            className="inline-flex items-center px-3.5 py-2 text-xs font-extrabold text-emerald-800 bg-emerald-50 border border-emerald-300 rounded-lg shadow-sm hover:bg-emerald-100 transition"
            title="Download formatted Excel (.xlsx) file"
          >
            <span>📥</span>
            <span className="ml-1.5">Export Excel (.xlsx)</span>
          </button>

          <button
            onClick={handlePrint}
            className="inline-flex items-center px-3.5 py-2 text-xs font-extrabold text-slate-800 bg-white border border-slate-300 rounded-lg shadow-sm hover:bg-slate-50 transition"
            title="Print Official Ledger Statement"
          >
            <span>🖨️</span>
            <span className="ml-1.5">Print Statement</span>
          </button>
        </div>
      </div>

      {/* Printable Statement Header (Visible only on print) */}
      <div className="print-only mb-6 pb-4 border-b-2 border-slate-900">
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight">{activeTenantConfig.brandName}</h1>
            <p className="text-xs text-slate-600 mt-0.5">Wholesale Electrical & Lighting Distribution</p>
            <p className="text-xs text-slate-600">WhatsApp / Phone: +{activeTenantConfig.contact.whatsappNumber}</p>
          </div>
          <div className="text-right">
            <h2 className="text-lg font-black uppercase text-slate-900">Statement of Account</h2>
            <p className="text-xs text-slate-600">Date: {new Date().toLocaleDateString('en-IN')}</p>
          </div>
        </div>

        {selectedCustomer && (
          <div className="mt-4 pt-3 border-t border-slate-200 grid grid-cols-2 text-xs">
            <div>
              <p className="font-bold text-slate-900 text-sm">{selectedCustomer.name}</p>
              <p className="text-slate-700">Code: <strong>{selectedCustomer.customerCode || 'N/A'}</strong></p>
              <p className="text-slate-700">Mobile: +{selectedCustomer.phone}</p>
            </div>
            <div className="text-right">
              <p className="text-slate-700">GSTIN: <strong>{selectedCustomer.gstin || 'Unregistered'}</strong></p>
              <p className="text-slate-700">Period: {dateFilter === 'all' ? 'All Transactions to Date' : dateFilter.toUpperCase()}</p>
            </div>
          </div>
        )}
      </div>

      {/* Customer Selection & Filter Toolbar (Hidden on print) */}
      <div className="print-hide bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          {/* Customer Dropdown / Selector */}
          <div className="flex-1 min-w-[280px]">
            <label htmlFor="party-select" className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Select Customer / Party Account:
            </label>
            <div className="relative">
              <select
                id="party-select"
                aria-label="Select Customer / Party Account"
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                className="w-full bg-slate-50 hover:bg-slate-100/80 border border-slate-300 text-slate-900 text-xs font-bold rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-red-500"
              >
                <option value="all">👥 All Parties (Consolidated Overview & Summary)</option>
                {searchableCustomers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.customerCode ? `[${c.customerCode}] ` : ''}{c.name} — +{c.phone} {c.gstin ? `(${c.gstin})` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quick Party Search Filter Input */}
          <div className="w-full lg:w-72">
            <label htmlFor="party-search" className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Filter Parties by Code/Name/Phone:
            </label>
            <input
              id="party-search"
              aria-label="Filter Parties by Code, Name, or Phone"
              type="text"
              placeholder="e.g. HG-CUST-1001 or Rajesh..."
              value={customerSearchQuery}
              onChange={(e) => setCustomerSearchQuery(e.target.value)}
              className="w-full text-xs px-3 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>
        </div>

        {/* Secondary Filter Controls: Billing Mode, Date, Status */}
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-3">
          {/* Billing Type Filter */}
          <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-lg">
            <span className="text-[11px] font-bold text-slate-500 px-2">Billing:</span>
            {[
              { id: 'all', label: 'All Modes' },
              { id: 'with_bill', label: '🧾 With Bill (GST)' },
              { id: 'without_bill', label: '📑 Estimate (Cash)' },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => setBillingModeFilter(m.id as any)}
                className={`px-2.5 py-1 text-xs font-bold rounded-md transition ${
                  billingModeFilter === m.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Date Filter */}
          <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-lg">
            <span className="text-[11px] font-bold text-slate-500 px-2">Period:</span>
            {[
              { id: 'all', label: 'All Time' },
              { id: 'today', label: 'Today' },
              { id: 'this_month', label: 'This Month' },
              { id: 'last_30_days', label: 'Last 30 Days' },
              { id: 'custom', label: 'Custom Range' },
            ].map((d) => (
              <button
                key={d.id}
                onClick={() => setDateFilter(d.id as any)}
                className={`px-2.5 py-1 text-xs font-bold rounded-md transition ${
                  dateFilter === d.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>

          {/* Status Filter */}
          <div className="flex items-center space-x-1">
            <span className="text-[11px] font-bold text-slate-500">Status:</span>
            <select
              aria-label="Filter by Order Status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs bg-slate-100 border border-slate-300 font-bold text-slate-700 px-2.5 py-1 rounded-lg focus:outline-none focus:ring-1 focus:ring-red-500"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="confirmed">Confirmed</option>
              <option value="shipped">Shipped</option>
              <option value="delivered">Delivered</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          {/* Custom Date Range Inputs */}
          {dateFilter === 'custom' && (
            <div className="flex items-center space-x-2">
              <input
                aria-label="Custom Start Date"
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="text-xs border border-slate-300 rounded-lg px-2.5 py-1 focus:outline-none"
              />
              <span className="text-xs text-slate-600 font-bold">to</span>
              <input
                aria-label="Custom End Date"
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="text-xs border border-slate-300 rounded-lg px-2.5 py-1 focus:outline-none"
              />
            </div>
          )}
        </div>
      </div>

      {/* Customer Header Card (when specific customer selected) */}
      {selectedCustomer && (
        <div className="bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 text-white p-5 rounded-2xl shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xl font-black tracking-tight">{selectedCustomer.name}</span>
                {selectedCustomer.customerCode && (
                  <span className="bg-purple-400/20 text-purple-200 border border-purple-400/40 font-mono text-xs font-black px-2.5 py-0.5 rounded-full">
                    CODE: {selectedCustomer.customerCode}
                  </span>
                )}
                <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold px-2 py-0.5 rounded-full">
                  {selectedCustomer.status.toUpperCase()}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-purple-200">
                <span>📞 +{selectedCustomer.phone}</span>
                <span>•</span>
                <span>GSTIN: <strong className="text-white">{selectedCustomer.gstin || 'Unregistered Party'}</strong></span>
                <span>•</span>
                <span>Customer since {new Date(selectedCustomer.registeredAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}</span>
              </div>
            </div>

            <div className="print-hide flex flex-wrap items-center gap-2">
              <button
                onClick={handleWhatsAppStatement}
                className="inline-flex items-center px-3 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg shadow-sm transition"
              >
                <span>💬</span>
                <span className="ml-1.5">Send on WhatsApp</span>
              </button>
              <button
                onClick={() => setSelectedCustomerId('all')}
                className="inline-flex items-center px-3 py-1.5 text-xs font-bold text-purple-200 bg-white/10 hover:bg-white/20 rounded-lg transition"
              >
                ✕ All Parties
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Total Orders */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="text-[11px] font-bold uppercase text-slate-500">Total Transactions</div>
          <div className="text-2xl font-black text-slate-900 mt-1">{kpis.orderCount} Orders</div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Avg Order: {formatCurrency(kpis.avgOrder)}
          </p>
        </div>

        {/* With Bill (Tax Invoices) */}
        <div className="bg-white p-4 rounded-xl border border-blue-200 shadow-xs bg-blue-50/20">
          <div className="text-[11px] font-bold uppercase text-blue-700">🧾 With Bill (GST Invoices)</div>
          <div className="text-2xl font-black text-blue-900 mt-1">{formatCurrency(kpis.totalWithBill)}</div>
          <p className="text-[11px] text-blue-600 mt-0.5">
            {kpis.countWithBill} Tax Invoiced orders (GST: {formatCurrency(kpis.totalTax)})
          </p>
        </div>

        {/* Estimates (Unbilled/Cash) */}
        <div className="bg-white p-4 rounded-xl border border-amber-200 shadow-xs bg-amber-50/20">
          <div className="text-[11px] font-bold uppercase text-amber-700">📑 Estimate (Unbilled)</div>
          <div className="text-2xl font-black text-amber-900 mt-1">{formatCurrency(kpis.totalEstimate)}</div>
          <p className="text-[11px] text-amber-600 mt-0.5">
            {kpis.countEstimate} orders without GST bill
          </p>
        </div>

        {/* Total Business Volume */}
        <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-xs bg-emerald-50/20">
          <div className="text-[11px] font-bold uppercase text-emerald-700">💰 Total Business Volume</div>
          <div className="text-2xl font-black text-emerald-900 mt-1">{formatCurrency(kpis.grandTotal)}</div>
          <p className="text-[11px] text-emerald-600 mt-0.5">
            Combined ledger purchase volume
          </p>
        </div>
      </div>

      {/* Main Table: Either Customer Ledger Statement OR Consolidated Parties Overview */}
      {loading ? (
        <TableSkeleton rows={8} />
      ) : selectedCustomer ? (
        /* Detailed Customer Ledger Table */
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-extrabold text-sm text-slate-800">
              Transaction Ledger — {selectedCustomer.name} ({ledgerEntries.length} entries)
            </h3>
            <span className="text-xs text-slate-500 font-bold">
              Balance: <span className="text-emerald-700 font-black">{formatCurrency(kpis.grandTotal)}</span>
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 uppercase font-extrabold text-slate-500 text-[10px]">
                <tr>
                  <th className="py-3 px-3 text-center w-12">#</th>
                  <th className="py-3 px-3 whitespace-nowrap">Date & Time</th>
                  <th className="py-3 px-3 whitespace-nowrap">Order / Voucher #</th>
                  <th className="py-3 px-3 whitespace-nowrap">Billing Type</th>
                  <th className="py-3 px-3">Particulars / Items</th>
                  <th className="py-3 px-3 text-right">Subtotal</th>
                  <th className="py-3 px-3 text-right">GST Tax</th>
                  <th className="py-3 px-3 text-right">Voucher Amt</th>
                  <th className="py-3 px-3 text-right bg-slate-100/60 font-black">Running Total</th>
                  <th className="py-3 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ledgerEntries.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-400">
                      No transactions found for this customer matching the active filters.
                    </td>
                  </tr>
                ) : (
                  ledgerEntries.map((e) => {
                    const isWithBill = e.billingMode === 'with_bill' || (!e.billingMode && e.gstTotal > 0);
                    return (
                      <tr key={e.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3 px-3 text-center font-bold text-slate-400">{e.serialNo}</td>
                        <td className="py-3 px-3 whitespace-nowrap text-slate-700">
                          <div className="font-bold">
                            {new Date(e.createdAt).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {new Date(e.createdAt).toLocaleTimeString('en-IN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap font-mono font-bold text-slate-900">
                          <Link href="/orders" className="hover:underline text-blue-600">
                            #{e.orderNumber}
                          </Link>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          {isWithBill ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-extrabold bg-blue-100 text-blue-800 border border-blue-200">
                              🧾 WITH BILL
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-100 text-amber-800 border border-amber-200">
                              📑 ESTIMATE
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 max-w-xs truncate text-slate-700 font-medium" title={e.itemsSummary}>
                          {e.itemsSummary || 'Wholesale Order'}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-600">
                          {formatCurrency(e.subtotal)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-600">
                          {e.gstTotal > 0 ? formatCurrency(e.gstTotal) : '—'}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-black text-slate-900">
                          {formatCurrency(e.grandTotal)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-black text-emerald-800 bg-slate-50/60">
                          {formatCurrency(e.runningBalance)}
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              e.status === 'delivered'
                                ? 'bg-emerald-100 text-emerald-800'
                                : e.status === 'shipped'
                                ? 'bg-blue-100 text-blue-800'
                                : e.status === 'cancelled'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {e.status.toUpperCase()}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot className="bg-slate-100 font-black text-slate-900 border-t-2 border-slate-300">
                <tr>
                  <td colSpan={5} className="py-3 px-3 text-right uppercase text-[11px]">
                    Total Statement Summary:
                  </td>
                  <td className="py-3 px-3 text-right font-mono">
                    {formatCurrency(filteredOrders.reduce((sum, o) => sum + (Number(o.subtotal) || 0), 0))}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-blue-800">
                    {formatCurrency(kpis.totalTax)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-emerald-800 text-sm">
                    {formatCurrency(kpis.grandTotal)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-emerald-900 text-sm bg-slate-200/60">
                    {formatCurrency(kpis.grandTotal)}
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      ) : (
        /* Party-wise Consolidated Summary Table */
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-extrabold text-sm text-slate-800">
              Party-wise Ledger Overview ({partySummaries.length} customers)
            </h3>
            <span className="text-xs text-slate-500">
              Click &quot;View Statement&quot; to drill down into any customer&apos;s chronological ledger.
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 uppercase font-extrabold text-slate-500 text-[10px]">
                <tr>
                  <th className="py-3 px-4">Customer Code</th>
                  <th className="py-3 px-4">Customer / Party Name</th>
                  <th className="py-3 px-4">Mobile</th>
                  <th className="py-3 px-4">GST Number</th>
                  <th className="py-3 px-4 text-center">Orders</th>
                  <th className="py-3 px-4 text-right">With Bill (GST)</th>
                  <th className="py-3 px-4 text-right">Estimate (Cash)</th>
                  <th className="py-3 px-4 text-right">Total Business Volume</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {partySummaries.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-slate-400">
                      No customer accounts found.
                    </td>
                  </tr>
                ) : (
                  partySummaries.map((p) => (
                    <tr key={p.customer.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3 px-4 font-mono font-black text-purple-700 whitespace-nowrap">
                        {p.customer.customerCode ? (
                          <span className="bg-purple-100 text-purple-800 border border-purple-200 px-2 py-0.5 rounded text-[11px]">
                            {p.customer.customerCode}
                          </span>
                        ) : (
                          <span className="text-slate-400">N/A</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{p.customer.name}</div>
                        <div className="text-[10px] text-slate-400">
                          {p.lastDate ? `Last order: ${new Date(p.lastDate).toLocaleDateString('en-IN')}` : 'No orders yet'}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-700">
                        +{p.customer.phone}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">
                        {p.customer.gstin || <span className="text-slate-400 italic">Unregistered</span>}
                      </td>
                      <td className="py-3 px-4 text-center font-bold text-slate-800">
                        {p.orderCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-blue-700 font-bold">
                        {p.billedTotal > 0 ? formatCurrency(p.billedTotal) : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-amber-700 font-bold">
                        {p.estimateTotal > 0 ? formatCurrency(p.estimateTotal) : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-black text-emerald-800 text-sm">
                        {formatCurrency(p.totalVolume)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          onClick={() => setSelectedCustomerId(p.customer.id)}
                          className="px-3 py-1.5 text-xs font-extrabold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-lg shadow-2xs transition"
                        >
                          📑 View Ledger Statement
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default function LedgerPage() {
  return (
    <Suspense fallback={<TableSkeleton rows={8} />}>
      <LedgerContent />
    </Suspense>
  );
}
