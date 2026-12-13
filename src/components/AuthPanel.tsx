import React, { useState } from 'react';
import { Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { User } from '../../shared/types';
import { ApiClient, AuthStatusData } from '../services/apiClient';

interface AuthPanelProps {
  authStatus: AuthStatusData | null;
  defaultName: string;
  onAuthenticated: (user: User) => void;
  onRefreshStatus: () => Promise<void>;
  onCancel?: () => void;
  onNotify?: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const AuthPanel: React.FC<AuthPanelProps> = ({
  authStatus,
  defaultName,
  onAuthenticated,
  onRefreshStatus,
  onCancel,
  onNotify,
}) => {
  const needsClaim = Boolean(
    authStatus && !authStatus.passcodeConfiguredViaEnv && !authStatus.bootstrapClaimed
  );

  const [email, setEmail] = useState('');
  const [name, setName] = useState(defaultName || '');
  const [passcode, setPasscode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedEmail = email.trim();
    const trimmedName = name.trim();
    const trimmedPasscode = passcode.trim();

    if (!trimmedEmail) {
      setErrorMsg('Please enter your institutional email address.');
      return;
    }

    if (needsClaim && trimmedPasscode.length < 8) {
      setErrorMsg('Choose a workspace passcode of at least 8 characters.');
      return;
    }

    if (!needsClaim && authStatus?.passcodeRequired && !trimmedPasscode) {
      setErrorMsg('Reviewer passcode is required to sign in.');
      return;
    }

    setSubmitting(true);
    try {
      const result = needsClaim
        ? await ApiClient.claimPasscode({
            email: trimmedEmail,
            name: trimmedName,
            passcode: trimmedPasscode,
          })
        : await ApiClient.login({
            email: trimmedEmail,
            name: trimmedName || undefined,
            passcode: trimmedPasscode || undefined,
          });

      setPasscode('');
      onAuthenticated(result.user);
      await onRefreshStatus();
      if (onNotify) {
        onNotify(
          needsClaim
            ? `Workspace passcode secured. Signed in as ${result.user.name}.`
            : `Signed in as ${result.user.name}.`,
          'success'
        );
      }
    } catch (err: any) {
      const msg = err?.message || 'Authentication failed. Please check your credentials.';
      setErrorMsg(msg);
      if (onNotify) onNotify(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="w-full py-6 sm:py-10">
      <div className="bg-white border border-[#E8D9B8] shadow-sm p-5 sm:p-8 max-w-2xl mx-auto space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 bg-[#0B3D2C] text-[#C9A86A] flex items-center justify-center shrink-0">
            {needsClaim ? <ShieldCheck className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
          </div>
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-[#0B3D2C]">
              {needsClaim ? 'Claim & Secure Workspace' : 'Sign in to Workspace'}
            </h2>
            {needsClaim && (
              <p className="text-sm text-[#57534E] leading-relaxed">
                Set a workspace passcode so uploads, transcripts, reviews, and exports can be protected.
              </p>
            )}
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-900 text-sm font-medium">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="block text-sm font-semibold text-[#0B3D2C]">
                Institutional Email <span className="text-red-700">*</span>
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="clerk@judiciary.go.ke"
                className="w-full min-h-[42px] px-3 py-2 text-sm bg-[#FAF7F0] border border-[#D4C5A2] text-[#1F2A24] focus:outline-none focus:ring-1 focus:ring-[#0B3D2C]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="auth-name" className="block text-sm font-semibold text-[#0B3D2C]">
                Reviewer Full Name <span className="text-red-700">*</span>
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Karani Wa Mahakama"
                className="w-full min-h-[42px] px-3 py-2 text-sm bg-[#FAF7F0] border border-[#D4C5A2] text-[#1F2A24] focus:outline-none focus:ring-1 focus:ring-[#0B3D2C]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="auth-passcode" className="block text-sm font-semibold text-[#0B3D2C]">
              {needsClaim ? 'Set Workspace Passcode (min 8 characters)' : 'Workspace Passcode'}{' '}
              <span className="text-red-700">*</span>
            </label>
            <input
              id="auth-passcode"
              type="password"
              required={needsClaim || Boolean(authStatus?.passcodeRequired)}
              minLength={needsClaim ? 8 : undefined}
              autoComplete={needsClaim ? 'new-password' : 'current-password'}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder={needsClaim ? 'Enter a strong passcode (at least 8 characters)' : 'Enter workspace passcode'}
              className="w-full min-h-[42px] px-3 py-2 text-sm bg-[#FAF7F0] border border-[#D4C5A2] text-[#1F2A24] focus:outline-none focus:ring-1 focus:ring-[#0B3D2C]"
            />
          </div>

          <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
            {onCancel ? (
              <button
                type="button"
                onClick={onCancel}
                className="min-h-[40px] px-4 py-2 bg-[#FAF7F0] hover:bg-[#E8D9B8] border border-[#E8D9B8] text-[#0B3D2C] text-sm font-semibold transition-colors"
              >
                Continue Without Signing In
              </button>
            ) : (
              <span className="text-xs text-[#57534E]">
                Session tokens remain in memory only and expire automatically.
              </span>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 bg-[#0B3D2C] hover:bg-[#082E21] disabled:opacity-50 text-[#FAF7F0] text-sm font-bold transition-colors"
            >
              <UserCheck className="w-4 h-4" />
              <span>
                {submitting
                  ? 'Verifying...'
                  : needsClaim
                  ? 'Secure Workspace & Sign In'
                  : 'Sign in to Workspace'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </section>
  );
};
