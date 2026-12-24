'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ApiError, apiRequest } from '@/lib/api';

interface RequestDemoButtonProps {
  className: string;
  children: ReactNode;
}

interface DemoResponse {
  success: boolean;
  leadId: number;
  message: string;
}

export function RequestDemoButton({
  className,
  children,
}: RequestDemoButtonProps) {
  const [open, setOpen] = useState(false);
  const [contactPerson, setContactPerson] = useState('');
  const [societyName, setSocietyName] = useState('');
  const [city, setCity] = useState('');
  const [unitsCount, setUnitsCount] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function closeModal() {
    setOpen(false);
    setError(null);
    setSuccess(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);

    try {
      const response = await apiRequest<DemoResponse>('/demo-requests', {
        method: 'POST',
        body: JSON.stringify({
          contactPerson,
          societyName,
          phone,
          email,
          city: city || undefined,
          unitsCount: unitsCount ? Number(unitsCount) : undefined,
          message: message || undefined,
        }),
      });
      setSuccess(response.message);
      setContactPerson('');
      setSocietyName('');
      setCity('');
      setUnitsCount('');
      setPhone('');
      setEmail('');
      setMessage('');
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to submit request. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {children}
      </button>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
            onClick={closeModal}
          >
          <div
            className="relative max-h-[calc(100vh-2rem)] w-full max-w-[480px] overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 text-left shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeModal}
              aria-label="Close modal"
              className="absolute right-4 top-4 rounded-md p-1 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <i aria-hidden="true" className="fi fi-rr-cross-small text-xl leading-none" />
            </button>

            <div className="mb-4">
              <span className="mb-1.5 inline-block rounded-full bg-[#f0fdfa] px-2.5 py-0.5 text-xs font-semibold text-[#0f766e]">
                Live Walkthrough
              </span>
              <h3 className="text-xl font-bold text-slate-900">
                Schedule Your Society Demo
              </h3>
              <p className="mt-0.5 text-[0.82rem] text-slate-500">
                Experience how SocioSmart simplifies management for your
                committee and residents.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-3 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-[0.82rem] text-red-700"
              >
                {error}
              </div>
            )}

            {success && (
              <div
                role="status"
                className="mb-3 rounded-md border border-green-200 bg-green-50 px-3.5 py-2.5 text-[0.82rem] text-green-700"
              >
                {success}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Your Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                  placeholder="e.g. Ramesh Sharma"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Society Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={societyName}
                    onChange={(e) => setSocietyName(e.target.value)}
                    placeholder="e.g. Royal Palms CHS"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    City *
                  </label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Mumbai"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Total Flats *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={unitsCount}
                    onChange={(e) => setUnitsCount(e.target.value)}
                    placeholder="e.g. 150"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Phone *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98000 00000"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@society.com"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Message / Requirements
                </label>
                <textarea
                  rows={2}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Tell us about your society requirements"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 w-full rounded-md bg-[#0f766e] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0d655f] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Schedule Free Demo Walkthrough'}
              </button>
            </form>
          </div>
          </div>,
          document.body,
        )}
    </>
  );
}
