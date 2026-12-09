import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest, ApiError } from '../services/api';
import type { UserProfile } from '../types';
import { NavbarLogo3D } from '../three/NavbarLogo3D';

type AuthPanelMode = 'login' | 'verify' | 'forgot' | 'reset' | 'bootstrap';

export function LoginPage() {
  const { needsAdminSetup, setSession, refreshSetupStatus } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState<AuthPanelMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Verify / Reset / Admin Bootstrap states
  const [code, setCode] = useState('');
  const [previewCode, setPreviewCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [adminFullName, setAdminFullName] = useState('');

  const routeAfterLogin = (role: UserProfile['role']) => {
    if (role === 'admin') navigate('/admin', { replace: true });
    else if (role === 'staff') navigate('/staff', { replace: true });
    else navigate('/student', { replace: true });
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!email.trim() || !password) {
      setErrorMsg('Please enter both your email address and password.');
      return;
    }

    setLoading(true);
    try {
      const data = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password, rememberMe }),
      });
      setSession(data.user, data.token);
      showToast('success', 'Welcome back', `Signed in as ${data.user.full_name}`);
      routeAfterLogin(data.user.role);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'EMAIL_NOT_VERIFIED') {
        setErrorMsg(err.message);
        setMode('verify');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    setErrorMsg('');
    setLoading(true);
    try {
      const data = await apiRequest<{ message: string; verificationPreviewCode?: string }>(
        '/api/auth/resend-verification',
        {
          method: 'POST',
          body: JSON.stringify({ email: email.trim() }),
        }
      );
      if (data.verificationPreviewCode) setPreviewCode(data.verificationPreviewCode);
      showToast('info', 'Verification code sent', data.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not resend code.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const data = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), code: code.trim() }),
      });
      setSession(data.user, data.token);
      showToast('success', 'Email verified', 'Your student account is now active.');
      routeAfterLogin(data.user.role);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const data = await apiRequest<{ message: string; resetPreviewCode?: string }>(
        '/api/auth/forgot-password',
        {
          method: 'POST',
          body: JSON.stringify({ email: email.trim() }),
        }
      );
      if (data.resetPreviewCode) setPreviewCode(data.resetPreviewCode);
      showToast('info', 'Reset code generated', data.message);
      setMode('reset');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not start password reset.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const data = await apiRequest<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), code: code.trim(), newPassword }),
      });
      showToast('success', 'Password updated', data.message);
      setPassword('');
      setCode('');
      setPreviewCode('');
      setNewPassword('');
      setMode('login');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not reset password.');
    } finally {
      setLoading(false);
    }
  };

  const handleBootstrapAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const data = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/bootstrap-admin', {
        method: 'POST',
        body: JSON.stringify({
          fullName: adminFullName.trim(),
          email: email.trim(),
          password,
        }),
      });
      setSession(data.user, data.token);
      await refreshSetupStatus();
      showToast('success', 'Administrator initialized', 'Your Admin Console is ready.');
      navigate('/admin', { replace: true });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not initialize administrator.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#F5F7FC] px-4 py-12 dark:bg-[#091122]">
      <div className="mx-auto w-full max-w-md">
        <Link
          to="/"
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#2563EB] dark:text-slate-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Home
        </Link>

        {needsAdminSetup && mode !== 'bootstrap' && (
          <div className="mb-4 rounded-xl border border-[#D6AD55]/50 bg-amber-50/70 p-4 dark:border-amber-800/60 dark:bg-amber-950/30">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#B48428] dark:text-[#D6AD55]" />
              <div className="flex-1">
                <p className="text-xs font-semibold text-[#102A56] dark:text-amber-100">
                  First-Time Platform Setup
                </p>
                <p className="mt-1 text-xs text-slate-700 dark:text-amber-200/80">
                  No administrator account exists yet. Initialize your institutional Admin account to
                  manage departments, staff, and assignments.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setMode('bootstrap');
                  }}
                  className="mt-2.5 rounded-lg bg-[#102A56] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1a3e7d]"
                >
                  Initialize Administrator Account
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <NavbarLogo3D size={40} />
            <div>
              <h1 className="font-display text-xl font-bold text-[#102A56] dark:text-white">
                {mode === 'login' && 'Sign in to PGMS'}
                {mode === 'verify' && 'Verify Your Email'}
                {mode === 'forgot' && 'Reset Your Password'}
                {mode === 'reset' && 'Enter Reset Code'}
                {mode === 'bootstrap' && 'Initialize Administrator'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {mode === 'login' && 'Role-protected access for Students, Staff, and Administrators'}
                {mode === 'verify' && 'Enter the 6-digit verification code sent for your email'}
                {mode === 'forgot' && 'We will generate a time-limited 6-digit recovery code'}
                {mode === 'reset' && 'Set a new strong password for your account'}
                {mode === 'bootstrap' && 'One-time setup for the primary system administrator'}
              </p>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mt-5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
            >
              {errorMsg}
            </div>
          )}

          {previewCode && (mode === 'verify' || mode === 'reset') && (
            <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-[#102A56] dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
              Local verification code preview:{' '}
              <span className="font-mono font-bold tracking-wider">{previewCode}</span>
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@college.edu"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#102A56] focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-10 pl-3.5 text-sm text-[#102A56] focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#2563EB]"
                  />
                  Remember me
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setMode('forgot');
                  }}
                  className="font-semibold text-[#2563EB] hover:underline dark:text-blue-400"
                >
                  Forgot password?
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#102A56] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#193b75] disabled:opacity-60 dark:bg-[#2563EB] dark:hover:bg-blue-500"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Sign In
              </button>
            </form>
          )}

          {mode === 'verify' && (
            <form onSubmit={handleVerifyEmail} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  6-Digit Verification Code
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="123456"
                  className="font-mono mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm tracking-widest text-[#102A56] focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Verify &amp; Sign In
              </button>
              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={handleResendVerification}
                  className="font-semibold text-[#2563EB] hover:underline"
                >
                  Resend verification code
                </button>
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="text-slate-500 hover:underline"
                >
                  Back to login
                </button>
              </div>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgotPassword} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Registered Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@college.edu"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#102A56] focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#102A56] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#193b75] disabled:opacity-60 dark:bg-[#2563EB]"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                <KeyRound className="h-4 w-4" />
                Send Reset Code
              </button>
              <button
                type="button"
                onClick={() => setMode('login')}
                className="w-full text-center text-xs font-medium text-slate-500 hover:underline"
              >
                Return to login
              </button>
            </form>
          )}

          {mode === 'reset' && (
            <form onSubmit={handleResetPassword} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  6-Digit Reset Code
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="123456"
                  className="font-mono mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm tracking-widest text-[#102A56] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  New Password (8+ chars, upper/lower/number)
                </label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#102A56] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Update Password
              </button>
            </form>
          )}

          {mode === 'bootstrap' && (
            <form onSubmit={handleBootstrapAdmin} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Administrator Full Name
                </label>
                <input
                  type="text"
                  required
                  value={adminFullName}
                  onChange={(e) => setAdminFullName(e.target.value)}
                  placeholder="Dr. Elena Vance"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#102A56] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Institutional Admin Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@college.edu"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#102A56] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Password (8+ chars, uppercase, lowercase, number)
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#102A56] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#102A56] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#193b75] disabled:opacity-60"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Create Administrator Account
              </button>
              <button
                type="button"
                onClick={() => setMode('login')}
                className="w-full text-center text-xs font-medium text-slate-500 hover:underline"
              >
                Back to Sign In
              </button>
            </form>
          )}

          <div className="mt-6 border-t border-slate-100 pt-5 text-center text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
            New student?{' '}
            <Link
              to="/register"
              className="font-semibold text-[#2563EB] hover:underline dark:text-blue-400"
            >
              Create a student account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
