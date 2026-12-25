import { useState } from 'react';
import { KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import type { AdminAuthStatus } from '../lib/adminApi';

interface AdminAuthModalProps {
  authStatus: AdminAuthStatus;
  onSetup: (password: string) => Promise<void>;
  onLoginPassword: (password: string) => Promise<void>;
  onLoginToken: (token: string) => Promise<void>;
  onClose: () => void;
}

export function AdminAuthModal({
  authStatus,
  onSetup,
  onLoginPassword,
  onLoginToken,
  onClose,
}: AdminAuthModalProps) {
  const [mode, setMode] = useState<'password' | 'token'>('password');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [tokenInput, setTokenInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (authStatus.setupRequired) {
        if (password.length < 8) {
          setError('Choose a password of at least 8 characters.');
          setBusy(false);
          return;
        }
        if (password !== confirmPassword) {
          setError('Passwords do not match.');
          setBusy(false);
          return;
        }
        await onSetup(password);
      } else if (mode === 'password') {
        if (!password) {
          setError('Enter your admin password.');
          setBusy(false);
          return;
        }
        await onLoginPassword(password);
      } else {
        if (!tokenInput.trim()) {
          setError('Paste a valid admin token.');
          setBusy(false);
          return;
        }
        await onLoginToken(tokenInput.trim());
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Admin Authentication"
    >
      <button
        type="button"
        aria-label="Close admin login dialog"
        onClick={onClose}
        className="fixed inset-0 bg-black/75"
      />
      <div className="relative z-10 w-full max-w-md bg-[#13171E] border border-[#2A313E] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#232833] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {authStatus.setupRequired ? (
              <ShieldCheck className="w-5 h-5 text-amber-400" />
            ) : (
              <Lock className="w-5 h-5 text-amber-400" />
            )}
            <h2 className="font-display text-2xl font-bold text-[#F4F4F1]">
              {authStatus.setupRequired ? 'Set Admin Password' : 'Admin Sign-In'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-2 text-[#9AA3B2] hover:text-[#F4F4F1] rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {authStatus.setupRequired ? (
            <div className="space-y-4">
              <p className="text-xs text-[#A5AEBD] leading-relaxed">
                No admin password has been configured yet. Claim your launcher password now to lock file editing, mod deployment, and link changes. You can also override it anytime via <code className="font-mono text-amber-300">ADMIN_PASSCODE</code> in server secrets.
              </p>
              <div>
                <label htmlFor="admin-setup-pass" className="block text-xs font-medium text-[#A2AAB7] mb-1.5">
                  New Admin Password (min 8 chars)
                </label>
                <input
                  id="admin-setup-pass"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#0D1015] border border-[#282F3C] rounded-md text-[#F4F4F1] focus:border-amber-500 focus:outline-none"
                  placeholder="Create a strong password"
                />
              </div>
              <div>
                <label htmlFor="admin-setup-confirm" className="block text-xs font-medium text-[#A2AAB7] mb-1.5">
                  Confirm Password
                </label>
                <input
                  id="admin-setup-confirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#0D1015] border border-[#282F3C] rounded-md text-[#F4F4F1] focus:border-amber-500 focus:outline-none"
                  placeholder="Repeat password"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div
                className="grid grid-cols-2 gap-1 p-1 bg-[#0D1015] border border-[#252B36] rounded-md"
                role="tablist"
                aria-label="Login method"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'password'}
                  onClick={() => {
                    setMode('password');
                    setError(null);
                  }}
                  className={`py-1.5 text-xs font-medium rounded transition-colors ${
                    mode === 'password'
                      ? 'bg-amber-500 text-[#0C0E12]'
                      : 'text-[#A2AAB7] hover:text-[#F4F4F1]'
                  }`}
                >
                  Password
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'token'}
                  onClick={() => {
                    setMode('token');
                    setError(null);
                  }}
                  className={`py-1.5 text-xs font-medium rounded transition-colors ${
                    mode === 'token'
                      ? 'bg-amber-500 text-[#0C0E12]'
                      : 'text-[#A2AAB7] hover:text-[#F4F4F1]'
                  }`}
                >
                  Access Token
                </button>
              </div>

              {mode === 'password' ? (
                <div>
                  <label htmlFor="admin-login-pass" className="block text-xs font-medium text-[#A2AAB7] mb-1.5">
                    Admin Password
                  </label>
                  <input
                    id="admin-login-pass"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0D1015] border border-[#282F3C] rounded-md text-[#F4F4F1] focus:border-amber-500 focus:outline-none"
                    placeholder="Enter admin password"
                  />
                </div>
              ) : (
                <div>
                  <label htmlFor="admin-login-token" className="block text-xs font-medium text-[#A2AAB7] mb-1.5">
                    Bearer Access Token
                  </label>
                  <textarea
                    id="admin-login-token"
                    rows={3}
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    className="w-full px-3 py-2 font-mono text-xs bg-[#0D1015] border border-[#282F3C] rounded-md text-[#F4F4F1] focus:border-amber-500 focus:outline-none"
                    placeholder="Paste signed admin token..."
                  />
                </div>
              )}

              <p className="text-[11px] text-[#7D8696] leading-relaxed">
                Session tokens are verified on the server and held strictly in memory for this tab — never saved to browser storage.
              </p>
            </div>
          )}

          {error && (
            <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/25 rounded-md px-3 py-2" role="alert">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#B8C0CC] hover:text-[#F4F4F1]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-[#0C0E12] bg-amber-500 rounded-md hover:bg-amber-400 transition-colors disabled:opacity-50"
            >
              <KeyRound className="w-4 h-4" />
              {busy
                ? 'Verifying...'
                : authStatus.setupRequired
                  ? 'Save & Unlock'
                  : 'Unlock Admin'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
