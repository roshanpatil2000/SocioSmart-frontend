'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { ApiError } from '@/lib/api';
import { BackgroundBeams } from '@/components/ui/background-beams';
import { login, saveSession } from '@/lib/auth';
import { getDashboardRoute, ROLES } from '@/lib/constants';

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [forgotNotice, setForgotNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Immediately strip any credentials if ever present in URL query string
  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      (window.location.search.includes('identifier=') ||
        window.location.search.includes('password='))
    ) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setForgotNotice(false);

    if (!identifier.trim() || !password) {
      setError('Please enter both your email/phone and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const session = await login(identifier, password);
      saveSession(session);
      const portals = session.user.availablePortals ?? [];
      if (session.user.role !== ROLES.SUPER_ADMIN && portals.length > 1) {
        router.push('/select-portal');
      } else {
        router.push(getDashboardRoute(session.user.role));
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to reach the server. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#ecfdf5] via-[#f4f9f8] to-[#e6f4f1] px-4 py-12">
      <BackgroundBeams />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200/80 bg-white p-8 shadow-[0_20px_50px_-20px_rgba(15,118,110,0.18)]">
        {/* Brand Header */}
        <div className="mb-7 flex flex-col items-center text-center">
          <Link href="/" className="mb-5 flex items-center gap-2.5">
            <Image
              src="/images/favicon.svg"
              alt="SocioSmart"
              width={44}
              height={44}
              className="h-11 w-11 shrink-0 rounded-xl"
            />
            <div className="flex flex-col text-left leading-tight">
              <span className="text-lg font-extrabold tracking-tight text-slate-900">
                SocioSmart
              </span>
              <span className="text-[0.62rem] font-bold uppercase tracking-[0.8px] text-[#0f766e]">
                Society Management Platform
              </span>
            </div>
          </Link>

          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Sign In to Your Account
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Enter your registered email address or mobile number
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {forgotNotice && (
          <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
            Please contact your Society Admin or Platform Super Admin to reset
            your password.
          </div>
        )}

        <form
          method="post"
          onSubmit={handleSubmit}
          className="space-y-5"
          noValidate
        >
          <div>
            <label
              htmlFor="identifier"
              className="mb-1.5 block text-sm font-semibold text-slate-700"
            >
              Email Address or Mobile Number
            </label>
            <input
              id="identifier"
              type="text"
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="you@example.com or 9000000009"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
              disabled={isSubmitting}
              required
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="password"
                className="block text-sm font-semibold text-slate-700"
              >
                Password
              </label>
              <button
                type="button"
                onClick={() => setForgotNotice((prev) => !prev)}
                className="text-xs font-semibold text-[#0f766e] hover:underline"
              >
                Forgot Password?
              </button>
            </div>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 outline-none transition focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
                disabled={isSubmitting}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-slate-700"
              >
                <i
                  aria-hidden="true"
                  className={`fi ${showPassword ? 'fi-rr-eye-crossed' : 'fi-rr-eye'} text-sm leading-none`}
                />
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0f766e] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0d655f] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span>{isSubmitting ? 'Signing in...' : 'Sign In'}</span>
            {!isSubmitting && (
              <i
                aria-hidden="true"
                className="fi fi-rr-arrow-right text-xs leading-none"
              />
            )}
          </button>
        </form>
      </div>

      <Link
        href="/"
        className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-[#0f766e]"
      >
        <i
          aria-hidden="true"
          className="fi fi-rr-arrow-left text-xs leading-none"
        />
        <span>Return to SocioSmart Home</span>
      </Link>
    </main>
  );
}
