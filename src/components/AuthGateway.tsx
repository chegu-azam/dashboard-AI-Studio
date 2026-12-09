import { useState, type FormEvent } from 'react';
import { GraduationCap, KeyRound, Lock, Mail, User, ArrowRight } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { AuthStatus, PortalUser } from '../types/portal';

interface AuthGatewayProps {
  authStatus: AuthStatus;
  onAuthenticated: (token: string, user: PortalUser) => void;
}

type AuthMode = 'claim' | 'login' | 'register' | 'admin-code';

export function AuthGateway({ authStatus, onAuthenticated }: AuthGatewayProps) {
  const defaultMode: AuthMode =
    !authStatus.hasAdmin && !authStatus.hasEnvAdminCode ? 'claim' : 'login';

  const [mode, setMode] = useState<AuthMode>(defaultMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adminCode, setAdminCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      if (mode === 'claim') {
        const result = await apiRequest<{ token: string; user: PortalUser }>(
          '/api/auth/claim-admin',
          {
            method: 'POST',
            body: { name, email, password },
          }
        );
        onAuthenticated(result.token, result.user);
      } else if (mode === 'admin-code') {
        const result = await apiRequest<{ token: string; user: PortalUser }>(
          '/api/auth/admin-code',
          {
            method: 'POST',
            body: { name, email, code: adminCode },
          }
        );
        onAuthenticated(result.token, result.user);
      } else if (mode === 'register') {
        const result = await apiRequest<{ token: string; user: PortalUser }>(
          '/api/auth/register',
          {
            method: 'POST',
            body: { name, email, password },
          }
        );
        onAuthenticated(result.token, result.user);
      } else {
        const result = await apiRequest<{ token: string; user: PortalUser }>(
          '/api/auth/login',
          {
            method: 'POST',
            body: { email, password },
          }
        );
        onAuthenticated(result.token, result.user);
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Unable to complete authentication'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const tabs: Array<{ id: AuthMode; label: string; visible: boolean }> = [
    {
      id: 'claim',
      label: 'Setup Admin',
      visible: !authStatus.hasAdmin && !authStatus.hasEnvAdminCode,
    },
    { id: 'login', label: 'Sign In', visible: true },
    { id: 'register', label: 'Register Viewer', visible: true },
    {
      id: 'admin-code',
      label: 'Admin Code',
      visible: authStatus.hasEnvAdminCode,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-[1160px] bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left Auth Column */}
        <div className="lg:col-span-6 p-6 sm:p-10 lg:p-12 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5 text-[#0F172A]">
              <div className="w-9 h-9 rounded-lg bg-[#2563EB] text-white flex items-center justify-center shrink-0">
                <GraduationCap className="w-5 h-5" aria-hidden="true" />
              </div>
              <span className="text-lg font-bold tracking-tight whitespace-nowrap">
                Akademia Pulse
              </span>
            </div>

            <div className="mt-8">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                Student outcomes and cohort health, unified.
              </h1>
              <p className="mt-2.5 text-sm text-slate-600 leading-relaxed max-w-md">
                Sign in to inspect cohort performance trajectories, manage student
                assessments, and govern team permissions across Admin, Manager, and Viewer
                roles.
              </p>
            </div>

            {/* Segmented Mode Tabs */}
            <div
              role="tablist"
              aria-label="Authentication options"
              className="mt-6 inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
            >
              {tabs
                .filter((t) => t.visible)
                .map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={mode === tab.id}
                    onClick={() => {
                      setMode(tab.id);
                      setErrorMessage(null);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      mode === tab.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
            </div>

            {mode === 'claim' && (
              <p className="mt-4 text-xs text-slate-600 leading-relaxed">
                First-time setup: create the initial Portal Admin account to unlock user
                management and full academic analytics.
              </p>
            )}

            {mode === 'register' && (
              <p className="mt-4 text-xs text-slate-600 leading-relaxed">
                New registrations start with read-only Viewer access until promoted by an
                Admin.
              </p>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {(mode === 'claim' || mode === 'register' || mode === 'admin-code') && (
                <div>
                  <label
                    htmlFor="auth-name"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <User
                      className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-name"
                      type="text"
                      required={mode !== 'admin-code'}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Dr. Faridah Hassan"
                      className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Institutional Email
                </label>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-email"
                    type="email"
                    required={mode !== 'admin-code'}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@akademia.edu"
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  />
                </div>
              </div>

              {mode === 'admin-code' ? (
                <div>
                  <label
                    htmlFor="auth-admin-code"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Admin Access Code
                  </label>
                  <div className="relative">
                    <KeyRound
                      className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-admin-code"
                      type="password"
                      required
                      value={adminCode}
                      onChange={(e) => setAdminCode(e.target.value)}
                      placeholder="Enter server access code"
                      className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-password"
                      type="password"
                      required
                      minLength={mode === 'login' ? 1 : 8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        mode === 'login' ? 'Enter password' : 'Minimum 8 characters'
                      }
                      className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                    />
                  </div>
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="px-3 py-2.5 text-xs text-[#DC2626] bg-red-50 border border-red-200 rounded-lg"
                >
                  {errorMessage}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>
                  {submitting
                    ? 'Verifying...'
                    : mode === 'claim'
                      ? 'Create Admin & Enter Portal'
                      : mode === 'register'
                        ? 'Register Viewer Account'
                        : mode === 'admin-code'
                          ? 'Verify Code & Enter'
                          : 'Sign In to Portal'}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </form>
          </div>

          <div className="mt-8 pt-5 border-t border-slate-200 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <span>Role Tiers:</span>
            <span>Admin</span>
            <span aria-hidden="true">·</span>
            <span>Manager</span>
            <span aria-hidden="true">·</span>
            <span>Viewer</span>
          </div>
        </div>

        {/* Right Editorial Media Column */}
        <div className="lg:col-span-6 relative min-h-[280px] lg:min-h-[600px] bg-slate-100">
          {!imageFailed ? (
            <img
              src="/src/assets/images/academic_portal_studio_1796793273870.jpg"
              alt="Sunlit modern university academic atrium and student collaborative tables"
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
              className="w-full h-full object-cover lg:h-full"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-slate-200 via-slate-100 to-blue-50 flex items-center justify-center p-8">
              <GraduationCap className="w-16 h-16 text-slate-400" aria-hidden="true" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-slate-900/25 to-transparent flex flex-col justify-end p-6 sm:p-10 text-white">
            <p className="text-xs font-medium tracking-wide text-slate-200">
              Semester 1 2026 · Academic Analytics
            </p>
            <p className="mt-1.5 text-lg font-semibold leading-snug max-w-md">
              Monitor assessment mastery, attendance continuity, and early intervention
              cohorts in one structured workspace.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
