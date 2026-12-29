'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ApiError, apiRequest } from '@/lib/api';
import { getStoredUser, getToken, logout, type UserProfile } from '@/lib/auth';

export function AdminProfile() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [currentPasswordForContact, setCurrentPasswordForContact] = useState('');

  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    let active = true;
    const token = getToken();
    const headers: Record<string, string> = token
      ? { Authorization: `Bearer ${token}` }
      : {};

    apiRequest<UserProfile>('/auth/me', { headers })
      .then((profile) => {
        if (!active) return;
        setName(profile.name);
        setEmail(profile.email);
        setPhone(profile.phone ?? '');
      })
      .catch((err: unknown) => {
        if (active) {
          setProfileError(
            err instanceof ApiError
              ? err.message
              : 'Failed to load profile information.',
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

  async function handleUpdateProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);

    if (!name.trim()) {
      setProfileError('Full Name is required.');
      return;
    }

    setSavingProfile(true);
    try {
      const token = getToken();
      const updated = await apiRequest<UserProfile>('/auth/profile', {
        method: 'PATCH',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim() || null,
          currentPassword: currentPasswordForContact || undefined,
        }),
      });
      setName(updated.name);
      setEmail(updated.email);
      setPhone(updated.phone ?? '');
      setCurrentPasswordForContact('');
      localStorage.setItem('sm_user', JSON.stringify(updated));
      setProfileSuccess('Profile information updated successfully.');
    } catch (err) {
      setProfileError(
        err instanceof ApiError
          ? err.message
          : 'Failed to update profile information.',
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError(null);

    if (!currentPassword || !newPassword || !confirmNewPassword) {
      setPasswordError('Please fill in all password fields.');
      return;
    }

    if (newPassword.length < 6) {
      setPasswordError('New password must contain at least 6 characters.');
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setPasswordError('New password and confirm new password do not match.');
      return;
    }

    setSavingPassword(true);
    try {
      const token = getToken();
      await apiRequest('/auth/change-password', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });
      logout();
      router.push('/login');
    } catch (err) {
      setPasswordError(
        err instanceof ApiError
          ? err.message
          : 'Failed to change password.',
      );
    } finally {
      setSavingPassword(false);
    }
  }

  const currentUser = getStoredUser();
  const isSuperAdmin = currentUser?.role === 'super_admin';
  const roleLabel = currentUser?.role
    ? currentUser.role.replace(/_/g, ' ')
    : 'Account';

  return (
    <div className="space-y-5">
      <div>
        <div className="mb-1.5 flex items-center gap-2">
          <span className="rounded-md border border-transparent bg-[#0f766e]/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#0f766e]">
            {roleLabel}
          </span>
          <span className="text-xs font-semibold text-slate-500">
            {isSuperAdmin ? 'Platform Owner Account' : (currentUser?.societyName ?? 'Society Account')}
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          My Profile
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage your personal credentials, contact details, and account
          security.
        </p>
      </div>

      <div className="grid max-w-5xl items-stretch gap-6 lg:grid-cols-2">
        {/* Profile Information Card */}
        <div className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4 text-sm font-bold text-slate-900">
            <i
              aria-hidden="true"
              className="fi fi-rr-user text-sm leading-none text-[#0f766e]"
            />
            <span>Profile Information</span>
          </div>
          <div className="flex flex-1 flex-col p-5">
            {profileSuccess && (
              <div className="mb-4 rounded-lg border border-green-200 bg-green-50 px-3.5 py-2.5 text-xs text-green-800">
                {profileSuccess}
              </div>
            )}
            {profileError && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
              >
                {profileError}
              </div>
            )}

            <form
              onSubmit={handleUpdateProfile}
              className="flex flex-1 flex-col gap-4"
            >
              <div>
                <label
                  htmlFor="profileName"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Full Name *
                </label>
                <input
                  id="profileName"
                  type="text"
                  required
                  disabled={loading}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter full name"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none disabled:opacity-60"
                />
              </div>

              <div>
                <label
                  htmlFor="profileEmail"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Email *
                </label>
                <input
                  id="profileEmail"
                  type="email"
                  required
                  disabled={loading}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter email address"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none disabled:opacity-60"
                />
              </div>

              <div>
                <label
                  htmlFor="profilePhone"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Phone / Mobile
                </label>
                <input
                  id="profilePhone"
                  type="text"
                  disabled={loading}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98000 00000"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none disabled:opacity-60"
                />
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <label
                  htmlFor="profileCurrentPassword"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Current Password (Required only if changing Email or Phone)
                </label>
                <input
                  id="profileCurrentPassword"
                  type="password"
                  autoComplete="new-password"
                  value={currentPasswordForContact}
                  onChange={(e) => setCurrentPasswordForContact(e.target.value)}
                  placeholder="Enter current password to authorize email/phone change"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                />
                <p className="mt-1.5 text-[11px] text-slate-500">
                  To protect your account, modifying your email address or phone
                  number requires entering your current password.
                </p>
              </div>

              <button
                type="submit"
                disabled={loading || savingProfile}
                className="mt-auto w-fit rounded-md bg-[#0f766e] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0d655f] disabled:opacity-60"
              >
                {savingProfile ? 'Saving...' : 'Save Changes'}
              </button>
            </form>
          </div>
        </div>

        {/* Change Password Card */}
        <div className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4 text-sm font-bold text-slate-900">
            <i
              aria-hidden="true"
              className="fi fi-rr-lock text-sm leading-none text-[#0f766e]"
            />
            <span>Change Password</span>
          </div>
          <div className="flex flex-1 flex-col p-5">
            {passwordError && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
              >
                {passwordError}
              </div>
            )}

            <form
              onSubmit={handleChangePassword}
              className="flex flex-1 flex-col gap-4"
            >
              <div>
                <label
                  htmlFor="current_password"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Current Password *
                </label>
                <input
                  id="current_password"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="new_password"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  New Password *
                </label>
                <input
                  id="new_password"
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="confirm_new_password"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Confirm New Password *
                </label>
                <input
                  id="confirm_new_password"
                  type="password"
                  required
                  minLength={6}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={savingPassword}
                className="mt-auto w-fit rounded-md bg-[#0f766e] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0d655f] disabled:opacity-60"
              >
                {savingPassword ? 'Updating...' : 'Change Password'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
