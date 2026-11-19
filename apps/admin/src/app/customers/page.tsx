'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';

interface StoreCustomer {
  id: string;
  customerCode?: string;
  name: string;
  phone: string;
  gstin: string;
  password: string;
  status: 'pending' | 'approved' | 'rejected';
  registeredAt: string;
  approvedAt?: string;
}

export default function CustomersPage() {
  const [customers, setCustomers] = useState<StoreCustomer[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Bulk Selection State
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isDeletingBulk, setIsDeletingBulk] = useState<boolean>(false);
  const [isApprovingBulk, setIsApprovingBulk] = useState<boolean>(false);

  const fetchCustomers = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/customers');
      if (res.ok) {
        const data = await res.json();
        setCustomers(data);
      }
    } catch {
      console.warn('Could not fetch customers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  const toggleSelectCustomer = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const toggleSelectAllCustomers = () => {
    const filteredIds = filtered.map((c) => c.id);
    const allSelected =
      filteredIds.length > 0 && filteredIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const handleBulkDeleteCustomers = async () => {
    if (selectedIds.length === 0) return;
    const confirmed = window.confirm(
      `Are you sure you want to PERMANENTLY delete ${selectedIds.length} selected customer account(s)?`
    );
    if (!confirmed) return;

    setIsDeletingBulk(true);
    try {
      const res = await fetch('/api/customers', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: selectedIds }),
      });
      const data = await res.json();
      if (data.success && data.customers) {
        setCustomers(data.customers);
        const count = selectedIds.length;
        setSelectedIds([]);
        alert(`Successfully deleted ${count} customer(s).`);
      } else {
        alert(data.error || 'Failed to delete selected customers');
      }
    } catch {
      alert('Network error deleting customers');
    } finally {
      setIsDeletingBulk(false);
    }
  };

  const handleBulkApproveCustomers = async () => {
    if (selectedIds.length === 0) return;
    setIsApprovingBulk(true);
    try {
      for (const id of selectedIds) {
        await fetch('/api/customers', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ customerId: id, status: 'approved' }),
        });
      }
      await fetchCustomers();
      setSelectedIds([]);
      alert(`Selected customers have been approved!`);
    } catch {
      alert('Error approving customers');
    } finally {
      setIsApprovingBulk(false);
    }
  };

  const handleUpdateStatus = async (customerId: string, status: 'approved' | 'rejected' | 'pending') => {
    setUpdatingId(customerId);
    try {
      const res = await fetch('/api/customers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerId, status }),
      });
      const data = await res.json();
      if (data.success && data.customers) {
        setCustomers(data.customers);
      }
    } catch {
      alert('Failed to update customer status');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDeleteCustomer = async (customerId: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete customer "${name}"?`)) return;
    try {
      const res = await fetch(`/api/customers?id=${customerId}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success && data.customers) {
        setCustomers(data.customers);
        setSelectedIds((prev) => prev.filter((i) => i !== customerId));
      }
    } catch {
      alert('Failed to delete customer');
    }
  };

  const handleSendWhatsAppCredentials = (c: StoreCustomer) => {
    const cleanPhone = c.phone.replace(/[^0-9]/g, '');
    const msg = `Hello ${c.name},\nYour Havery Gold wholesale account has been APPROVED! 🎉\n\nLogin Details:\n• Customer Code: ${c.customerCode || 'N/A'}\n• Mobile: ${c.phone}\n• Default Password: ${c.password}\n• GSTIN: ${c.gstin || 'Not provided'}\n\nYou can now log in to the Havery Gold app to view wholesale rates and place orders.`;
    window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const filtered = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return customers.filter((c) => {
      const matchesSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        (c.customerCode && c.customerCode.toLowerCase().includes(q)) ||
        (c.gstin && c.gstin.toLowerCase().includes(q));
      const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [customers, searchTerm, statusFilter]);

  const pendingCount = customers.filter((c) => c.status === 'pending').length;
  const approvedCount = customers.filter((c) => c.status === 'approved').length;

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Customer Approvals & Logins</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage wholesale customer registrations, verify GSTIN, and approve mobile logins.
          </p>
        </div>

        <button
          onClick={fetchCustomers}
          className="inline-flex items-center px-4 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-300 rounded-lg shadow-sm hover:bg-slate-50"
        >
          🔄 Refresh List
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs font-bold uppercase text-slate-500">Pending Approvals</div>
          <div className="text-2xl font-black text-amber-600 mt-1">{pendingCount} Customers</div>
          <p className="text-xs text-slate-400 mt-1">Awaiting your approval to log in</p>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs font-bold uppercase text-slate-500">Approved Customers</div>
          <div className="text-2xl font-black text-emerald-600 mt-1">{approvedCount} Active</div>
          <p className="text-xs text-slate-400 mt-1">Able to log in & place orders</p>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs font-bold uppercase text-slate-500">Total Registered</div>
          <div className="text-2xl font-black text-slate-900 mt-1">{customers.length} Accounts</div>
          <p className="text-xs text-slate-400 mt-1">All registrations in database</p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="flex-1 w-full">
          <input
            type="text"
            aria-label="Search customers by name, mobile number, customer code, or GSTIN"
            placeholder="Search by name, mobile number, customer code, or GSTIN..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
          />
        </div>

        <div className="flex space-x-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
          {(
            [
              { key: 'all', label: `All (${customers.length})` },
              { key: 'pending', label: `⏳ Pending (${pendingCount})` },
              { key: 'approved', label: `✓ Approved (${approvedCount})` },
              { key: 'rejected', label: '✕ Rejected' },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              onClick={() => setStatusFilter(t.key)}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition whitespace-nowrap ${
                statusFilter === t.key
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Bulk Customer Selection Action Banner */}
      {selectedIds.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 shadow-sm animate-in fade-in duration-200">
          <div className="flex items-center space-x-3">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-red-600 text-white text-xs font-bold">
              {selectedIds.length}
            </span>
            <span className="text-red-900 font-extrabold text-sm">
              {selectedIds.length} customer account{selectedIds.length === 1 ? '' : 's'} selected
            </span>
            <span className="text-slate-300">|</span>
            <button
              type="button"
              onClick={toggleSelectAllCustomers}
              className="text-xs text-red-700 hover:text-red-900 font-bold underline cursor-pointer"
            >
              {filtered.length > 0 && filtered.every((c) => selectedIds.includes(c.id))
                ? 'Deselect All Filtered'
                : `Select All ${filtered.length} Filtered`}
            </button>
          </div>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-lg border border-slate-300 transition"
            >
              ✕ Clear
            </button>
            <button
              type="button"
              disabled={isApprovingBulk}
              onClick={handleBulkApproveCustomers}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-lg shadow-sm transition disabled:opacity-50 flex items-center space-x-1"
            >
              <span>✓</span>
              <span>{isApprovingBulk ? 'Approving...' : `Approve Selected (${selectedIds.length})`}</span>
            </button>
            <button
              type="button"
              disabled={isDeletingBulk}
              onClick={handleBulkDeleteCustomers}
              className="px-3.5 py-1.5 bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs rounded-lg shadow-sm transition disabled:opacity-50 flex items-center space-x-1"
            >
              <span>🗑</span>
              <span>{isDeletingBulk ? 'Deleting...' : `Delete Selected (${selectedIds.length})`}</span>
            </button>
          </div>
        </div>
      )}

      {/* Customers Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase font-extrabold text-slate-500">
              <tr>
                <th className="w-10 py-3.5 px-4 text-center">
                  <input
                    type="checkbox"
                    checked={
                      filtered.length > 0 &&
                      filtered.every((c) => selectedIds.includes(c.id))
                    }
                    onChange={toggleSelectAllCustomers}
                    className="w-4 h-4 rounded border-slate-300 text-red-600 focus:ring-red-500 cursor-pointer"
                    title="Select all filtered customers"
                  />
                </th>
                <th className="py-3.5 px-4">Customer Details</th>
                <th className="py-3.5 px-4">Mobile & Login ID</th>
                <th className="py-3.5 px-4">GST Number</th>
                <th className="py-3.5 px-4">Default Password</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Loading customer accounts...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No customers found matching this filter.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => {
                  const isSelected = selectedIds.includes(c.id);

                  return (
                    <tr
                      key={c.id}
                      className={`transition ${
                        isSelected ? 'bg-red-50/60' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="w-10 py-3.5 px-4 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectCustomer(c.id)}
                          className="w-4 h-4 rounded border-slate-300 text-red-600 focus:ring-red-500 cursor-pointer"
                        />
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center space-x-2">
                          <span className="font-bold text-slate-900">{c.name}</span>
                          {c.customerCode && (
                            <span className="font-mono bg-purple-100 text-purple-800 text-[10px] px-2 py-0.5 rounded font-extrabold border border-purple-200">
                              {c.customerCode}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400">
                          Registered:{' '}
                          {new Date(c.registeredAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </div>
                      </td>
                    <td className="py-3.5 px-4">
                      <div className="font-mono font-bold text-slate-800">+{c.phone}</div>
                      <div className="flex space-x-2 mt-1">
                        <a
                          href={`tel:${c.phone}`}
                          className="text-[11px] text-blue-600 hover:underline font-bold"
                        >
                          📞 Call
                        </a>
                        <button
                          onClick={() => handleSendWhatsAppCredentials(c)}
                          className="text-[11px] text-emerald-600 hover:underline font-bold"
                        >
                          💬 Send WhatsApp
                        </button>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs font-bold text-slate-700">
                      {c.gstin ? (
                        <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                          {c.gstin}
                        </span>
                      ) : (
                        <span className="text-slate-400 italic">Not provided</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-mono font-bold text-slate-900 bg-amber-50 text-amber-900 border border-amber-200 px-2.5 py-1 rounded inline-block text-xs">
                        {c.password}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        (1st 4 letters name + 1st 4 mobile)
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      {c.status === 'approved' && (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                          ✓ Approved
                        </span>
                      )}
                      {c.status === 'pending' && (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                          ⏳ Pending Approval
                        </span>
                      )}
                      {c.status === 'rejected' && (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-200">
                          ✕ Rejected
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                      <Link
                        href={`/ledger?customerId=${c.id}`}
                        className="inline-flex items-center px-2.5 py-1.5 text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-lg transition"
                        title="View Customer Ledger & Statement"
                      >
                        📑 Ledger
                      </Link>
                      {c.status !== 'approved' && (
                        <button
                          onClick={() => handleUpdateStatus(c.id, 'approved')}
                          disabled={updatingId === c.id}
                          className="px-3 py-1.5 text-xs font-extrabold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm transition"
                        >
                          ✓ Approve
                        </button>
                      )}
                      {c.status !== 'rejected' && (
                        <button
                          onClick={() => handleUpdateStatus(c.id, 'rejected')}
                          disabled={updatingId === c.id}
                          className="px-2.5 py-1.5 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition"
                        >
                          ✕ Reject
                        </button>
                      )}
                      <button
                        onClick={() => handleDeleteCustomer(c.id, c.name)}
                        className="px-2 py-1.5 text-xs font-bold text-slate-400 hover:text-rose-600 hover:bg-slate-100 rounded-lg transition"
                        title="Delete customer record"
                      >
                        🗑
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
