import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ShieldCheck, KeyRound, Eye, EyeOff } from 'lucide-react';
import { BrandMark } from '../components/BrandMark.tsx';
import { apiRequest, setAuthToken } from '../lib/api.ts';
import { showToast } from '../lib/buttonActivity.ts';

export type AuthMode = 'login' | 'register' | 'forgot' | 'reset' | 'claim-admin';

interface AuthPageProps {
  initialMode: AuthMode;
  canClaimInitialAdmin: boolean;
  requiresSetupPasscode: boolean;
  onSuccess: () => void;
  onBackHome: () => void;
  registerBackHandler?: (fn: (() => boolean) | null) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({
  initialMode,
  canClaimInitialAdmin,
  requiresSetupPasscode,
  onSuccess,
  onBackHome,
  registerBackHandler,
}) => {
  const [mode, setMode] = useState<AuthMode>(initialMode);

  const handleBack = useCallback((): boolean => {
    if (mode !== 'login') {
      setMode('login');
      return true;
    }
    onBackHome();
    return true;
  }, [mode, onBackHome]);

  useEffect(() => {
    if (!registerBackHandler) return;
    registerBackHandler(handleBack);
    return () => registerBackHandler(null);
  }, [registerBackHandler, handleBack]);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [password, setPassword] = useState('');
  const [setupPasscode, setSetupPasscode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [previewCode, setPreviewCode] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setPreviewCode(null);
    setLoading(true);

    try {
      if (mode === 'login') {
        const res = await apiRequest<{ token: string }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setAuthToken(res.token);
        showToast({ kind: 'success', title: 'Signed In', text: 'Welcome back to SmartVarfy.' });
        onSuccess();
      } else if (mode === 'register') {
        const res = await apiRequest<{ token: string; previewVerificationCode?: string }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ fullName, email, phone, companyName, password }),
        });
        setAuthToken(res.token);
        if (res.previewVerificationCode) {
          setInfo(`Account created! Preview email OTP code: ${res.previewVerificationCode}`);
        }
        showToast({ kind: 'success', title: 'Account Created', text: 'Your SmartVarfy account is ready.' });
        onSuccess();
      } else if (mode === 'claim-admin') {
        const res = await apiRequest<{ token: string }>('/api/auth/claim-admin', {
          method: 'POST',
          body: JSON.stringify({ fullName, email, password, setupPasscode }),
        });
        setAuthToken(res.token);
        showToast({ kind: 'success', title: 'Admin Activated', text: 'Administrator access configured.' });
        onSuccess();
      } else if (mode === 'forgot') {
        const res = await apiRequest<{ message: string; previewResetToken?: string }>('/api/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
        setInfo(res.message);
        showToast({ kind: 'success', text: res.message });
        if (res.previewResetToken) {
          setPreviewCode(res.previewResetToken);
          setResetToken(res.previewResetToken);
          setMode('reset');
        }
      } else if (mode === 'reset') {
        const res = await apiRequest<{ message: string }>('/api/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ token: resetToken, newPassword: password }),
        });
        setInfo(res.message);
        showToast({ kind: 'success', title: 'Password Updated', text: res.message });
        setPassword('');
        setMode('login');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Something went wrong. Please try again.';
      setError(msg);
      showToast({ kind: 'error', text: msg });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#083D1F] flex flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex lg:w-5/12 relative flex-col justify-between p-12 text-white overflow-hidden">
        <img
          src="/src/assets/images/hero_lagos_fintech_1797865255272.jpg"
          alt="Lagos financial district"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-25"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#083D1F]/85 via-[#083D1F]/90 to-[#062D17]" />

        <div className="relative">
          <button type="button" onClick={onBackHome} className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white">
            <BrandMark tone="dark" />
          </button>
        </div>

        <div className="relative space-y-5 max-w-sm">
          <h2 className="font-display text-3xl font-bold leading-tight">
            Centralized identity verification built for trust.
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Access your NGN wallet, consent-tracked NIN and BVN checks, downloadable receipts, and NDPC-aligned audit records across desktop, mobile web, and Android.
          </p>
          <div className="pt-4 border-t border-white/15 space-y-2.5 text-xs text-slate-300">
            <p className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              Scrypt password hashing &amp; encrypted API keys
            </p>
            <p className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-emerald-400 shrink-0" />
              Unique idempotent references on every check
            </p>
          </div>
        </div>

        <p className="relative text-xs text-slate-500">SmartVarfy Platform</p>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex-1 bg-[#F3F6F4] flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 p-6 sm:p-8">
          <div className="flex items-center justify-between mb-6">
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D5C2F] hover:text-[#083D1F]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {mode === 'login' ? 'Back to Home' : 'Back to Sign In'}
            </button>
            <div className="lg:hidden">
              <BrandMark tone="light" />
            </div>
          </div>

          <h1 className="font-display text-2xl font-bold text-[#0B172A]">
            {mode === 'login' && 'Sign in to your account'}
            {mode === 'register' && 'Create a customer account'}
            {mode === 'forgot' && 'Reset your password'}
            {mode === 'reset' && 'Set a new password'}
            {mode === 'claim-admin' && 'Initial Super Admin Setup'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            {mode === 'login' && 'Enter your email and password to access your dashboard.'}
            {mode === 'register' && 'Register to receive your NGN wallet and start verifying.'}
            {mode === 'forgot' && 'Enter your email address to generate a secure reset token.'}
            {mode === 'reset' && 'Provide the reset token and choose a strong new password.'}
            {mode === 'claim-admin' && 'One-time setup to claim the first administrator account. This form locks permanently after completion.'}
          </p>

          {error && (
            <div className="mt-5 rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-800">
              {error}
            </div>
          )}
          {info && (
            <div className="mt-5 rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-900">
              {info}
            </div>
          )}
          {previewCode && (
            <div className="mt-3 rounded-lg bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
              Preview reset token (SMTP not configured): <span className="font-mono font-semibold break-all">{previewCode}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {(mode === 'register' || mode === 'claim-admin') && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Adebayo Okafor"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
                />
              </div>
            )}

            {mode !== 'reset' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
                />
              </div>
            )}

            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Phone Number</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0803 000 0000"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Business Name (Optional)</label>
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Your company or organization"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
                  />
                </div>
              </>
            )}

            {mode === 'reset' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Reset Token</label>
                <input
                  type="text"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  placeholder="Paste reset token"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-xs focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
                />
              </div>
            )}

            {mode !== 'forgot' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {mode === 'reset' ? 'New Password' : 'Password'}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={mode === 'login' ? 1 : mode === 'claim-admin' ? 10 : 8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'claim-admin' ? 'At least 10 characters' : mode === 'login' ? 'Enter password' : 'At least 8 characters'}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 pr-10 text-sm focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === 'claim-admin' && requiresSetupPasscode && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Admin Setup Passcode</label>
                <input
                  type="password"
                  required
                  value={setupPasscode}
                  onChange={(e) => setSetupPasscode(e.target.value)}
                  placeholder="Configured ADMIN_SETUP_PASSWORD"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-[#0D5C2F] hover:bg-[#0A4B26] disabled:opacity-60 text-sm font-semibold text-white transition-colors"
            >
              {loading
                ? 'Please wait…'
                : mode === 'login'
                  ? 'Sign In'
                  : mode === 'register'
                    ? 'Create Account'
                    : mode === 'forgot'
                      ? 'Send Reset Instructions'
                      : mode === 'reset'
                        ? 'Update Password'
                        : 'Create Super Admin Account'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200 flex flex-col gap-2.5 text-xs text-slate-600 text-center">
            {mode === 'login' && (
              <>
                <button type="button" onClick={() => { setError(null); setMode('forgot'); }} className="hover:text-[#0B172A]">
                  Forgot your password?
                </button>
                <p>
                  New to SmartVarfy?{' '}
                  <button type="button" onClick={() => { setError(null); setMode('register'); }} className="font-semibold text-[#059669] hover:underline">
                    Create customer account
                  </button>
                </p>
              </>
            )}
            {mode !== 'login' && (
              <button type="button" onClick={() => { setError(null); setMode('login'); }} className="font-semibold text-[#059669] hover:underline">
                Return to Sign In
              </button>
            )}
            {canClaimInitialAdmin && mode !== 'claim-admin' && (
              <button type="button" onClick={() => { setError(null); setMode('claim-admin'); }} className="text-slate-500 hover:text-[#0B172A]">
                First-time setup: Claim Super Admin account
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
