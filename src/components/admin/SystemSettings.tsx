'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, apiRequest } from '@/lib/api';
import { getToken } from '@/lib/auth';

interface PlatformSettings {
  id: number;
  platformName: string;
  platformTagline: string;
  supportEmail: string;
  defaultCurrency: string;
}

export function SystemSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [platformName, setPlatformName] = useState('SocioSmart');
  const [platformTagline, setPlatformTagline] = useState('');
  const [supportEmail, setSupportEmail] = useState('');
  const [defaultCurrency, setDefaultCurrency] = useState('');

  useEffect(() => {
    let active = true;
    const token = getToken();
    const headers: Record<string, string> = token
      ? { Authorization: `Bearer ${token}` }
      : {};

    apiRequest<PlatformSettings>('/system-settings', { headers })
      .then((data) => {
        if (!active) return;
        setPlatformName(data.platformName);
        setPlatformTagline(data.platformTagline);
        setSupportEmail(data.supportEmail);
        setDefaultCurrency(data.defaultCurrency);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Failed to load system settings.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);

    try {
      const token = getToken();
      const updated = await apiRequest<PlatformSettings>('/system-settings', {
        method: 'PATCH',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: JSON.stringify({
          platformTagline: platformTagline.trim(),
          supportEmail: supportEmail.trim(),
          defaultCurrency: defaultCurrency.trim(),
        }),
      });
      setPlatformName(updated.platformName);
      setPlatformTagline(updated.platformTagline);
      setSupportEmail(updated.supportEmail);
      setDefaultCurrency(updated.defaultCurrency);
      setSuccess('Settings updated successfully.');
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Failed to update system settings.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Platform &amp; System Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Configure global environment variables, branding and system
          preferences.
        </p>
      </div>

      <div className="max-w-3xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4 text-sm font-bold text-slate-900">
          SocioSmart SaaS Master Branding
        </div>
        <div className="p-5">
          {success && (
            <div className="mb-4 rounded-lg border border-green-200 bg-green-50 px-3.5 py-2.5 text-xs text-green-800">
              {success}
            </div>
          )}
          {error && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="platformName"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Platform Name
              </label>
              <input
                id="platformName"
                type="text"
                readOnly
                value={platformName}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-600 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="platformTagline"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Platform Tagline
              </label>
              <input
                id="platformTagline"
                type="text"
                disabled={loading}
                value={platformTagline}
                onChange={(e) => setPlatformTagline(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="supportEmail"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                System Support Email
              </label>
              <input
                id="supportEmail"
                type="email"
                disabled={loading}
                value={supportEmail}
                onChange={(e) => setSupportEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="defaultCurrency"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Default Currency
              </label>
              <input
                id="defaultCurrency"
                type="text"
                disabled={loading}
                value={defaultCurrency}
                onChange={(e) => setDefaultCurrency(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none disabled:opacity-60"
              />
            </div>

            <button
              type="submit"
              disabled={loading || saving}
              className="rounded-md bg-[#0f766e] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0d655f] disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
