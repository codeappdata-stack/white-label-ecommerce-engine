'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { activeTenantConfig } from '@/lib/tenant';
import { useAdminAuth } from './AdminAuthGate';

export const Navbar: React.FC = () => {
  const pathname = usePathname();
  const { logout } = useAdminAuth();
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

  const navItems = [
    { href: '/', label: 'Dashboard', icon: '📊' },
    { href: '/categories', label: 'Categories', icon: '📁' },
    { href: '/brands', label: 'Brands', icon: '🏢' },
    { href: '/products', label: 'Products', icon: '⚡' },
    { href: '/orders', label: 'Orders', icon: '📦' },
    { href: '/customers', label: 'Customers', icon: '👥' },
    { href: '/ledger', label: 'Ledger Reports', icon: '📑' },
  ];

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Left: Brand & Navigation */}
          <div className="flex items-center space-x-6 lg:space-x-8">
            <Link href="/" className="flex items-center space-x-2.5 shrink-0">
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-black text-xs shadow-xs"
                style={{ backgroundColor: activeTenantConfig.theme.primaryColor }}
              >
                {activeTenantConfig.brandName.substring(0, 2).toUpperCase()}
              </div>
              <div className="flex items-center space-x-1.5">
                <span className="font-extrabold text-base text-slate-900 tracking-tight">
                  {activeTenantConfig.brandName}
                </span>
                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-slate-100 text-slate-600 border border-slate-200">
                  Admin
                </span>
              </div>
            </Link>

            {/* Desktop Navigation Links */}
            <nav className="hidden md:flex items-center space-x-1">
              {navItems.map((item) => {
                const isActive = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 ${
                      isActive
                        ? 'bg-red-50 text-red-600'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    <span>{item.icon}</span>
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right: WhatsApp Hotline Pill & Logout */}
          <div className="flex items-center space-x-2">
            {/* WhatsApp Hotline Pill */}
            <button
              onClick={() => setIsEditingWhatsApp(true)}
              className="inline-flex items-center space-x-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs transition"
              title="Click to change WhatsApp hotline number"
            >
              <span className="text-emerald-600 font-bold">💬</span>
              <span className="font-mono text-slate-800 font-bold hidden sm:inline">+{whatsappNumber}</span>
              <span className="text-[11px] text-blue-600 font-semibold underline">✎ Edit</span>
            </button>

            {/* Direct WhatsApp Test Link */}
            <a
              href={`https://wa.me/${whatsappNumber}`}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden lg:inline-flex items-center px-2.5 py-1.5 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition shadow-xs"
              title="Test WhatsApp Hotline in new tab"
            >
              Test
            </a>

            {/* Logout Button */}
            <button
              onClick={logout}
              title="Lock Admin Console"
              className="px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-lg border border-transparent hover:border-red-100 transition"
            >
              🔒 <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Bottom Navigation Bar (Clean 4 Primary Tabs) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] px-3 py-2 flex justify-around items-center">
        {navItems.map((item) => {
          const isActive = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center py-1 px-3 rounded-lg text-[11px] font-bold transition ${
                isActive ? 'text-red-600 bg-red-50' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="text-base">{item.icon}</span>
              <span className="mt-0.5">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Change WhatsApp Number Modal */}
      {isEditingWhatsApp && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-extrabold text-slate-900 mb-1">WhatsApp Dispatch Hotline</h3>
            <p className="text-xs text-slate-500 mb-4">
              Orders placed from the mobile app will be addressed to this WhatsApp number. Customers can also reach your support hotline directly.
            </p>
            <form onSubmit={handleSaveWhatsApp} className="space-y-4">
              <div>
                <label htmlFor="whatsapp-number" className="block text-xs font-bold text-slate-700 mb-1">
                  WhatsApp Mobile Number (Country code + 10 digits):
                </label>
                <div className="flex items-center border border-slate-300 rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-red-500">
                  <span className="bg-slate-100 px-3 py-2 text-slate-500 text-sm font-bold border-r border-slate-300">
                    +
                  </span>
                  <input
                    id="whatsapp-number"
                    name="whatsappNumber"
                    aria-label="WhatsApp Mobile Number"
                    type="text"
                    required
                    value={newNumber}
                    onChange={(e) => setNewNumber(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="919876543210"
                    className="flex-1 px-3 py-2 text-sm font-mono outline-none"
                    autoFocus
                  />
                </div>
                <span className="text-xs text-slate-600 mt-1 block font-medium">
                  Example: <strong className="text-slate-900 font-bold">919449127324</strong> (India: 91 followed by 10-digit mobile)
                </span>
              </div>

              <div className="flex justify-between items-center pt-2">
                <a
                  href={`https://wa.me/${newNumber}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-emerald-600 font-bold hover:underline"
                >
                  Test Link on WhatsApp ↗
                </a>

                <div className="flex space-x-2">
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
                    {saving ? 'Saving...' : 'Save Hotline'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </header>
  );
};
