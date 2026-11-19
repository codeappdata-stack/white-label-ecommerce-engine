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
