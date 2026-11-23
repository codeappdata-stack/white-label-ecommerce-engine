'use client';

import React, { useState, useEffect, createContext, useContext } from 'react';

interface AuthContextType {
  isAuthenticated: boolean;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType>({
  isAuthenticated: false,
  logout: () => {},
});

export const useAdminAuth = () => useContext(AuthContext);

export const AdminAuthGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Forgot password state
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [recoveryKey, setRecoveryKey] = useState('');
  const [newResetPassword, setNewResetPassword] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');
  const [isResetting, setIsResetting] = useState(false);

  useEffect(() => {
    const authStatus = localStorage.getItem('hg_admin_auth');
    if (authStatus === 'true') {
      setIsAuthenticated(true);
    } else {
      setIsAuthenticated(false);
    }
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      setError('Please enter your admin access key');
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });

      const data = await res.json();
      if (data.success) {
        localStorage.setItem('hg_admin_auth', 'true');
        setIsAuthenticated(true);
      } else {
        setError(data.error || 'Incorrect Admin Access Key');
      }
    } catch {
      setError('Error connecting to authentication service');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveryKey.trim()) {
      setResetError('Please enter the Master Recovery Key');
      return;
    }
    if (!newResetPassword || newResetPassword.length < 4) {
      setResetError('New password must be at least 4 characters');
      return;
    }

    setIsResetting(true);
    setResetError('');
    setResetSuccess('');

    try {
      const res = await fetch('/api/auth/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recoveryKey: recoveryKey.trim(),
          newPassword: newResetPassword.trim(),
        }),
      });

      const data = await res.json();
      if (data.success) {
        setResetSuccess(data.message || 'Password reset successfully!');
        setPassword(newResetPassword.trim());
        setTimeout(() => {
          setShowForgotModal(false);
          setResetSuccess('');
          setRecoveryKey('');
          setNewResetPassword('');
        }, 1500);
      } else {
        setResetError(data.error || 'Failed to reset password');
      }
    } catch {
      setResetError('Network error connecting to reset service');
    } finally {
      setIsResetting(false);
    }
  };

  const logout = () => {
    localStorage.removeItem('hg_admin_auth');
    setIsAuthenticated(false);
    setPassword('');
  };

  // Initial loading state
  if (isAuthenticated === null) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-red-500"></div>
      </div>
    );
  }

  // If not authenticated, show modern security lock screen
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-red-950 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl max-w-md w-full p-8 shadow-2xl border border-slate-200">
          <div className="text-center mb-6">
            <div className="w-16 h-16 bg-red-100 text-red-600 rounded-2xl flex items-center justify-center text-3xl mx-auto mb-3 shadow-inner">
              🔒
            </div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Admin Console Security</h1>
            <p className="text-xs text-slate-700 mt-1 font-medium">
              This administrative dashboard is password-protected. Please enter your secret admin access key to continue.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="admin-passcode" className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">
                Admin Access Key
              </label>
              <input
                id="admin-passcode"
                name="adminPasscode"
                aria-label="Admin Access Key"
                type="password"
                placeholder="Enter admin password (Default: admin123)"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-sm outline-none focus:bg-white focus:ring-2 focus:ring-red-500 focus:border-red-500 transition font-mono text-slate-900"
                autoFocus
              />
            </div>

            {error ? (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs font-bold text-red-700">
                {error}
              </div>
            ) : null}

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowForgotModal(true);
                  setResetError('');
                  setResetSuccess('');
                }}
                className="text-xs text-blue-600 hover:text-blue-800 font-bold hover:underline transition"
              >
                Forgot Passcode / Need to Reset?
              </button>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 bg-red-600 hover:bg-red-700 text-white font-extrabold rounded-xl text-sm transition shadow-md disabled:opacity-50"
            >
              {isSubmitting ? 'Verifying...' : 'Unlock Console →'}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-slate-200 text-center">
            <span className="text-xs text-slate-700 font-medium">
              Default password: <strong className="text-slate-900 font-bold font-mono">admin123</strong> (Changeable anytime in Settings)
            </span>
          </div>

          {/* Forgot Passcode / Master Recovery Modal */}
          {showForgotModal && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                  <div className="flex items-center space-x-2">
                    <span className="text-xl">🔑</span>
                    <h3 className="text-base font-black text-slate-900">Admin Passcode Recovery</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowForgotModal(false)}
                    className="text-slate-400 hover:text-slate-700 font-bold text-sm"
                  >
                    ✕
                  </button>
                </div>

                <div className="mt-4 space-y-4">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Forgot your admin passcode? You can reset it instantly using the Master Recovery Key or via the server command line.
                  </p>

                  <form onSubmit={handleResetPassword} className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <div className="text-xs font-black text-slate-900 uppercase tracking-wide">
                      Method 1: Reset with Master Recovery Key
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Master Recovery Key
                      </label>
                      <input
                        type="password"
                        placeholder="Default: HG-RESET-2026"
                        value={recoveryKey}
                        onChange={(e) => setRecoveryKey(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono outline-none focus:ring-2 focus:ring-red-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        New Admin Password (min 4 chars)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. admin123 or new password"
                        value={newResetPassword}
                        onChange={(e) => setNewResetPassword(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono outline-none focus:ring-2 focus:ring-red-500"
                      />
                    </div>

                    {resetError && (
                      <div className="p-2 bg-red-100 border border-red-300 rounded-lg text-xs text-red-700 font-bold">
                        {resetError}
                      </div>
                    )}

                    {resetSuccess && (
                      <div className="p-2 bg-emerald-100 border border-emerald-300 rounded-lg text-xs text-emerald-800 font-bold">
                        ✓ {resetSuccess}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isResetting}
                      className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg text-xs transition"
                    >
                      {isResetting ? 'Resetting Password...' : 'Reset Passcode Now'}
                    </button>
                  </form>

                  {/* Terminal Method */}
                  <div className="bg-slate-900 text-slate-100 p-3.5 rounded-xl text-xs font-mono">
                    <div className="text-[11px] text-amber-400 font-bold uppercase mb-1">
                      Method 2: Server Terminal Reset
                    </div>
                    <p className="text-[11px] text-slate-300 mb-2">
                      Run this command in the project directory to reset password to admin123:
                    </p>
                    <div className="bg-black/50 px-2.5 py-1.5 rounded text-emerald-400 text-xs">
                      npm run reset:password
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <AuthContext.Provider value={{ isAuthenticated: true, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
