'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ApiError, apiRequest } from '@/lib/api';
import {
  demoRequestSchema,
  type DemoRequestFieldErrors,
} from '@/lib/validation/demo-request';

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
  const [fieldErrors, setFieldErrors] = useState<DemoRequestFieldErrors>({});
  const [submittedLead, setSubmittedLead] = useState<DemoResponse | null>(null);

  function resetForm() {
    setContactPerson('');
    setSocietyName('');
    setCity('');
    setUnitsCount('');
    setPhone('');
    setEmail('');
    setMessage('');
    setError(null);
    setFieldErrors({});
    setSubmittedLead(null);
  }

  function closeModal() {
    setOpen(false);
    resetForm();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});

    const parsed = demoRequestSchema.safeParse({
      contactPerson,
      societyName,
      city,
      unitsCount,
      phone,
      email,
      message,
    });

    if (!parsed.success) {
      const nextErrors: DemoRequestFieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof DemoRequestFieldErrors | undefined;
        if (key && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const response = await apiRequest<DemoResponse>('/demo-requests', {
        method: 'POST',
        body: JSON.stringify({
          contactPerson: parsed.data.contactPerson,
          societyName: parsed.data.societyName,
          phone: parsed.data.phone,
          email: parsed.data.email,
          city: parsed.data.city,
          unitsCount: Number(parsed.data.unitsCount),
          message: parsed.data.message,
        }),
      });
      setSubmittedLead(response);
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

  function clearFieldError(field: keyof DemoRequestFieldErrors) {
    if (!fieldErrors[field]) return;
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  const inputClass = (field: keyof DemoRequestFieldErrors) =>
    `w-full rounded-md border px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 ${
      fieldErrors[field]
        ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
        : 'border-slate-300 focus:border-[#0f766e] focus:ring-[#0f766e]/20'
    }`;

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
                <i
                  aria-hidden="true"
                  className="fi fi-rr-cross-small text-xl leading-none"
                />
              </button>

              {submittedLead ? (
                <div className="py-6 text-center">
                  <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-[#15803d]">
                    <i
                      aria-hidden="true"
                      className="fi fi-rr-check text-2xl leading-none"
                    />
                  </div>
                  <h3 className="text-xl font-bold text-slate-900">
                    Thank you!
                  </h3>
                  <p className="mx-auto mt-2 max-w-xs text-sm text-slate-600">
                    {submittedLead.message}
                  </p>
                  <p className="mt-3 inline-block rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                    Reference ID: #{submittedLead.leadId}
                  </p>
                  <button
                    type="button"
                    onClick={closeModal}
                    className="mt-6 w-full rounded-md bg-[#0f766e] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0d655f]"
                  >
                    Done
                  </button>
                </div>
              ) : (
                <>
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

                  <form onSubmit={handleSubmit} className="space-y-3" noValidate>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Your Full Name *
                      </label>
                      <input
                        type="text"
                        value={contactPerson}
                        onChange={(e) => {
                          setContactPerson(e.target.value);
                          clearFieldError('contactPerson');
                        }}
                        placeholder="e.g. Ramesh Sharma"
                        className={inputClass('contactPerson')}
                      />
                      {fieldErrors.contactPerson && (
                        <p className="mt-1 text-xs text-red-600">
                          {fieldErrors.contactPerson}
                        </p>
                      )}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Society Name *
                        </label>
                        <input
                          type="text"
                          value={societyName}
                          onChange={(e) => {
                            setSocietyName(e.target.value);
                            clearFieldError('societyName');
                          }}
                          placeholder="e.g. Royal Palms CHS"
                          className={inputClass('societyName')}
                        />
                        {fieldErrors.societyName && (
                          <p className="mt-1 text-xs text-red-600">
                            {fieldErrors.societyName}
                          </p>
                        )}
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          City *
                        </label>
                        <input
                          type="text"
                          value={city}
                          onChange={(e) => {
                            setCity(e.target.value);
                            clearFieldError('city');
                          }}
                          placeholder="e.g. Mumbai"
                          className={inputClass('city')}
                        />
                        {fieldErrors.city && (
                          <p className="mt-1 text-xs text-red-600">
                            {fieldErrors.city}
                          </p>
                        )}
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
                          value={unitsCount}
                          onChange={(e) => {
                            setUnitsCount(e.target.value);
                            clearFieldError('unitsCount');
                          }}
                          placeholder="e.g. 150"
                          className={inputClass('unitsCount')}
                        />
                        {fieldErrors.unitsCount && (
                          <p className="mt-1 text-xs text-red-600">
                            {fieldErrors.unitsCount}
                          </p>
                        )}
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Phone *
                        </label>
                        <input
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          value={phone}
                          onChange={(e) => {
                            setPhone(e.target.value);
                            clearFieldError('phone');
                          }}
                          placeholder="9800000000"
                          className={inputClass('phone')}
                        />
                        {fieldErrors.phone && (
                          <p className="mt-1 text-xs text-red-600">
                            {fieldErrors.phone}
                          </p>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          clearFieldError('email');
                        }}
                        placeholder="admin@society.com"
                        className={inputClass('email')}
                      />
                      {fieldErrors.email && (
                        <p className="mt-1 text-xs text-red-600">
                          {fieldErrors.email}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Message / Requirements *
                      </label>
                      <textarea
                        rows={2}
                        value={message}
                        onChange={(e) => {
                          setMessage(e.target.value);
                          clearFieldError('message');
                        }}
                        placeholder="Tell us about your society requirements"
                        className={inputClass('message')}
                      />
                      {fieldErrors.message && (
                        <p className="mt-1 text-xs text-red-600">
                          {fieldErrors.message}
                        </p>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="mt-2 w-full rounded-md bg-[#0f766e] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0d655f] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {submitting
                        ? 'Submitting...'
                        : 'Schedule Free Demo Walkthrough'}
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
