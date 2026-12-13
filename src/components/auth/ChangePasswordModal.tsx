import React, { useState } from 'react';
import { Eye, EyeOff, Lock, LogOut, ShieldCheck, X } from 'lucide-react';
import { apiUrl } from '../../services/apiClient';
import { UserRole } from '../../types';

interface ChangePasswordModalProps {
  token: string;
  userRole?: UserRole;
  userEmail?: string;
  onComplete: (newToken?: string) => void;
  onClose?: () => void;
  onSignOut?: () => void;
  isVoluntary?: boolean;
}

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  token,
  userRole,
  userEmail,
  onComplete,
  onClose,
  onSignOut,
  isVoluntary = false,
}) => {
  const minLength = userRole === 'STUDENT' ? 6 : 8;
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    if (newPassword.length < minLength) {
      setError(`The new password must be at least ${minLength} characters long.`);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('The new passwords do not match.');
      return;
    }
    setIsSaving(true);
    try {
      const response = await fetch(apiUrl('/api/auth/change-password'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const contentType = response.headers.get('content-type') || '';
      let newToken: string | undefined;
      if (contentType.includes('application/json')) {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Unable to change password.');
        if (typeof data.token === 'string' && data.token) newToken = data.token;
      } else if (!response.ok) {
        throw new Error(`Unable to change password (server returned ${response.status}).`);
      }
      setSuccess('Password updated successfully!');
      setTimeout(() => {
        onComplete(newToken);
      }, 900);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to complete password update.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs" role="dialog" aria-modal="true" aria-labelledby="password-change-title">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-5 relative">
        {(isVoluntary ? onClose : onSignOut) && (
          <button
            type="button"
            onClick={isVoluntary ? onClose : onSignOut}
            className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
            aria-label={isVoluntary ? 'Close modal' : 'Sign out and return to login'}
            title={isVoluntary ? 'Close' : 'Sign out and return to login'}
          >
            <X className="w-5 h-5" />
          </button>
        )}
        <div className="flex items-center gap-3 pr-8">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 id="password-change-title" className="font-bold text-slate-900 text-base">
              {isVoluntary ? 'Change Account Password' : 'Set Your Password'}
            </h2>
            <p className="text-xs text-slate-500">
              {isVoluntary
                ? 'Update your password to a private password of your choice.'
                : 'A new private password is required before continuing.'}
            </p>
            {userEmail && (
              <p className="text-[11px] text-emerald-800 font-medium mt-0.5 truncate">
                Account: {userEmail}
              </p>
            )}
          </div>
        </div>

        {error && <p role="alert" className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">{error}</p>}
        {success && <p className="p-3 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg font-medium">{success}</p>}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <label className="block text-xs font-semibold text-slate-700">
            Current or default password (enrolled phone number)
            <span className="relative block mt-1">
              <Lock className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
              <input
                required
                type={showCurrent ? 'text' : 'password'}
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                placeholder="Enter current password or your phone number"
                className="w-full pl-9 pr-16 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((prev) => !prev)}
                aria-label={showCurrent ? 'Hide current password' : 'View current password'}
                title={showCurrent ? 'Hide password' : 'View password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-1.5 py-1 text-[11px] font-semibold text-slate-500 hover:text-emerald-800 rounded transition-colors"
              >
                {showCurrent ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{showCurrent ? 'Hide' : 'View'}</span>
              </button>
            </span>
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            New password ({minLength} characters minimum)
            <span className="relative block mt-1">
              <Lock className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
              <input
                required
                minLength={minLength}
                type={showNew ? 'text' : 'password'}
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                placeholder="Enter new strong password"
                className="w-full pl-9 pr-16 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
              <button
                type="button"
                onClick={() => setShowNew((prev) => !prev)}
                aria-label={showNew ? 'Hide new password' : 'View new password'}
                title={showNew ? 'Hide password' : 'View password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-1.5 py-1 text-[11px] font-semibold text-slate-500 hover:text-emerald-800 rounded transition-colors"
              >
                {showNew ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{showNew ? 'Hide' : 'View'}</span>
              </button>
            </span>
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            Confirm new password
            <span className="relative block mt-1">
              <Lock className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
              <input
                required
                minLength={minLength}
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Re-enter new password"
                className="w-full pl-9 pr-16 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((prev) => !prev)}
                aria-label={showConfirm ? 'Hide confirm password' : 'View confirm password'}
                title={showConfirm ? 'Hide password' : 'View password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-1.5 py-1 text-[11px] font-semibold text-slate-500 hover:text-emerald-800 rounded transition-colors"
              >
                {showConfirm ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{showConfirm ? 'Hide' : 'View'}</span>
              </button>
            </span>
          </label>
          <div className="pt-2 flex gap-2">
            {isVoluntary && onClose && (
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold text-sm rounded-lg transition-colors"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={isSaving}
              className="flex-1 px-4 py-2.5 bg-emerald-800 hover:bg-emerald-700 text-white font-bold text-sm rounded-lg disabled:opacity-60 transition-colors shadow-sm"
            >
              {isSaving ? 'Updating password...' : 'Update password'}
            </button>
          </div>
          {!isVoluntary && onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              className="w-full px-4 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out / Back to Login</span>
            </button>
          )}
        </form>
      </div>
    </div>
  );
};