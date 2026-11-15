'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { activeTenantConfig } from '@/lib/tenant';

export const Navbar: React.FC = () => {
  const [whatsappNumber, setWhatsappNumber] = useState(activeTenantConfig.contact.whatsappNumber);
  const [isEditingWhatsApp, setIsEditingWhatsApp] = useState(false);
  const [newNumber, setNewNumber] = useState(activeTenantConfig.contact.whatsappNumber);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/settings')
      .then((res) => res.json())
      .then((data) => {
        if (data && data.whatsappNumber) {
          setWhatsappNumber(data.whatsappNumber);
          setNewNumber(data.whatsappNumber);
        }
      })
      .catch(() => {});
  }, []);

  const handleSaveWhatsApp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNumber = newNumber.replace(/[^0-9]/g, '');
    if (cleanNumber.length < 10) {
      alert('Please enter a valid 10-15 digit mobile number (e.g. 919876543210)');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ whatsappNumber: cleanNumber }),
      });
      const data = await res.json();
      if (data.success) {
        setWhatsappNumber(cleanNumber);
        setIsEditingWhatsApp(false);
        alert(`WhatsApp Hotline updated to +${cleanNumber}! Both Admin Panel and Mobile App will use this number.`);
      } else {
        alert(data.error || 'Failed to update WhatsApp number');
      }
    } catch {
      alert('Error connecting to server to update WhatsApp number');
    } finally {
      setSaving(false);
    }
  };

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex items-center space-x-8">
            <Link href="/" className="flex items-center space-x-3">
              <div
                className="w-9 h-9 rounded-lg flex items-center justify-center text-white font-black text-sm shadow-sm"
                style={{ backgroundColor: activeTenantConfig.theme.primaryColor }}
              >
                {activeTenantConfig.brandName.substring(0, 2).toUpperCase()}
              </div>
              <div>
                <span className="font-extrabold text-lg text-slate-900 tracking-tight">
                  {activeTenantConfig.brandName}
                </span>
                <span className="ml-2 px-2 py-0.5 text-xs font-semibold rounded bg-slate-100 text-slate-600 border border-slate-200">
                  Admin Console
                </span>
              </div>
            </Link>

            <nav className="hidden md:flex space-x-6 text-sm font-semibold text-slate-600">
              <Link href="/" className="hover:text-slate-900 transition-colors py-2">
                Dashboard
              </Link>
              <Link href="/products" className="hover:text-slate-900 transition-colors py-2">
                Products & Catalog
              </Link>
              <Link href="/orders" className="hover:text-slate-900 transition-colors py-2">
                Orders & Invoices
              </Link>
            </nav>
          </div>

          <div className="flex items-center space-x-3">
            {/* WhatsApp Hotline Pill with 1-click Edit */}
            <div className="flex items-center bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs">
              <span className="text-slate-500 mr-1.5 font-medium">WhatsApp:</span>
              <strong className="text-slate-800 font-mono">+{whatsappNumber}</strong>
              <button
                onClick={() => setIsEditingWhatsApp(true)}
                className="ml-2 text-blue-600 hover:text-blue-800 font-bold transition-colors"
                title="Change WhatsApp Number"
              >
                ✎ Change
              </button>
            </div>

            <a
              href={`https://wa.me/${whatsappNumber}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition shadow-sm"
            >
              Test WhatsApp
            </a>
          </div>
        </div>
      </div>

      {/* Change WhatsApp Number Modal */}
      {isEditingWhatsApp && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-extrabold text-slate-900 mb-2">Change WhatsApp Hotline Number</h3>
            <p className="text-xs text-slate-500 mb-4">
              Orders placed from the mobile app will be addressed to this WhatsApp number. Customers can also reach your support hotline directly.
            </p>
            <form onSubmit={handleSaveWhatsApp} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  WhatsApp Mobile Number (Country code + 10 digits):
                </label>
                <div className="flex items-center border border-slate-300 rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-red-500">
                  <span className="bg-slate-100 px-3 py-2 text-slate-500 text-sm font-bold border-r border-slate-300">
                    +
                  </span>
                  <input
                    type="text"
                    required
                    value={newNumber}
                    onChange={(e) => setNewNumber(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="919876543210"
                    className="flex-1 px-3 py-2 text-sm font-mono outline-none"
                    autoFocus
                  />
                </div>
                <span className="text-[11px] text-slate-400 mt-1 block">
                  Example: <strong>919876543210</strong> (India: 91 followed by 10-digit mobile)
                </span>
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditingWhatsApp(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-lg shadow-sm disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save New Number'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </header>
  );
};
