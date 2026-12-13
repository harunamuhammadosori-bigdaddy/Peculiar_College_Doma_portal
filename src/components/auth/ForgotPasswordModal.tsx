import React, { useState } from 'react';
import { SchoolLogo } from '../SchoolLogo';
import {
  X,
  Phone,
  KeyRound,
  Lock,
  Mail,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  MessageSquare,
  ShieldCheck,
} from 'lucide-react';
import { ApiClient } from '../../services/apiClient';

interface ForgotPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessLoginPrefill: (identifier: string, newPassword: string) => void;
  initialIdentifier?: string;
}

export const ForgotPasswordModal: React.FC<ForgotPasswordModalProps> = ({
  isOpen,
  onClose,
  onSuccessLoginPrefill,
  initialIdentifier = '',
}) => {
  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [step, setStep] = useState<'REQUEST_OTP' | 'VERIFY_OTP' | 'SUCCESS'>('REQUEST_OTP');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // OTP & Reset state
  const [maskedDestination, setMaskedDestination] = useState('');
  const [deliveryChannel, setDeliveryChannel] = useState<'email' | 'sms'>('email');
  const [studentName, setStudentName] = useState('');
  const [accountRole, setAccountRole] = useState<string>('STUDENT');
  const [otpInput, setOtpInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const minPasswordLength = accountRole === 'STUDENT' ? 6 : 8;

  if (!isOpen) return null;

  const handleRequestOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await ApiClient.requestPasswordResetOtp(identifier);
      setMaskedDestination(res.maskedDestination || res.maskedPhone);
      setDeliveryChannel(res.channel || 'email');
      setStudentName(res.studentName);
      setAccountRole(res.role || 'STUDENT');
      setStep('VERIFY_OTP');
    } catch (err: any) {
      setError(err.message || 'Unable to send password reset code. Please verify your details.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtpAndReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < minPasswordLength) {
      setError(`Password must be at least ${minPasswordLength} characters long.`);
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('The passwords you entered do not match.');
      return;
    }

    setLoading(true);

    try {
      await ApiClient.verifyPasswordResetOtp(identifier, otpInput, newPassword);
      setStep('SUCCESS');
    } catch (err: any) {
      setError(err.message || 'Verification failed. Please check the OTP code.');
    } finally {
      setLoading(false);
    }
  };

  const handleFinishAndLogin = () => {
    onSuccessLoginPrefill(identifier, newPassword);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs">
      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        {/* Modal Header */}
        <div className="bg-emerald-900 text-white p-5 relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-full text-emerald-200 hover:text-white hover:bg-emerald-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-3">
            <SchoolLogo size="sm" showText={false} />
              <div>
                <h2 className="text-lg font-bold tracking-tight text-white">
                  Password Recovery (Email OTP)
                </h2>
                <p className="text-xs text-emerald-200">
                  Peculiar College Doma • Secure Verification Code
                </p>
              </div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2.5 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1: Enter Identifier & Request OTP */}
          {step === 'REQUEST_OTP' && (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              <div className="p-3.5 bg-emerald-50/80 rounded-xl border border-emerald-200 text-xs text-emerald-900 space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-emerald-950">
                  <Mail className="w-4 h-4 text-emerald-700" />
                  <span>Email OTP Verification</span>
                </div>
                <p className="text-slate-600 leading-relaxed">
                  Enter your registered email address or student admission number. A 6-digit OTP code will be sent directly to your email inbox (or parent&apos;s registered email for students).
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Registered Email or Student Admission Number
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="e.g. PCD/2026/0001 or staff@gmail.com"
                    className="w-full pl-9 pr-3 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-emerald-600 focus:bg-white transition-all font-mono sm:font-sans"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-emerald-800 hover:bg-emerald-700 text-white font-bold text-sm rounded-lg shadow-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {loading ? (
                  <span>Sending OTP code...</span>
                ) : (
                  <>
                    <span>Send OTP to Email</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* STEP 2: Verify OTP & Enter New Password */}
          {step === 'VERIFY_OTP' && (
            <form onSubmit={handleVerifyOtpAndReset} className="space-y-4">
              {/* Delivery Banner */}
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-950 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold flex items-center gap-1.5">
                    {deliveryChannel === 'sms' ? (
                      <MessageSquare className="w-3.5 h-3.5 text-amber-600" />
                    ) : (
                      <Mail className="w-3.5 h-3.5 text-amber-600" />
                    )}
                    <span>
                      {deliveryChannel === 'sms' ? 'SMS sent to:' : 'Email sent to:'} {maskedDestination}
                    </span>
                  </span>
                  <span className="bg-amber-200 text-amber-950 text-[10px] font-bold px-2 py-0.5 rounded-full truncate max-w-[140px]">
                    {studentName}
                  </span>
                </div>
                <p className="text-slate-600 text-[11px]">
                  {deliveryChannel === 'sms'
                    ? 'Check your phone SMS inbox and enter the 6-digit code below. It expires in 10 minutes.'
                    : 'Check your email inbox (and Spam/Junk folder) for the 6-digit code. It expires in 10 minutes.'}
                </p>
              </div>

              {/* 6-Digit OTP Code Input */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                    Enter 6-Digit OTP Code
                  </label>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleRequestOtp()}
                    className="text-[11px] font-semibold text-emerald-700 hover:underline disabled:opacity-50"
                  >
                    Resend Code
                  </button>
                </div>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="e.g. 584920"
                  className="w-full text-center text-xl font-bold tracking-widest py-2 bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-emerald-600 focus:bg-white font-mono"
                />
              </div>

              {/* New Password */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  New Password (minimum {minPasswordLength} characters)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={minPasswordLength}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new private password"
                    className="w-full pl-9 pr-16 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-emerald-600 focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'View password'}
                    title={showPassword ? 'Hide password' : 'View password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-1.5 py-1 text-[11px] font-semibold text-slate-500 hover:text-emerald-800 rounded transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{showPassword ? 'Hide' : 'View'}</span>
                  </button>
                </div>
              </div>

              {/* Confirm New Password */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Confirm New Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={minPasswordLength}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-type new password"
                    className="w-full pl-9 pr-16 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-emerald-600 focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide confirm password' : 'View confirm password'}
                    title={showPassword ? 'Hide password' : 'View password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-1.5 py-1 text-[11px] font-semibold text-slate-500 hover:text-emerald-800 rounded transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{showPassword ? 'Hide' : 'View'}</span>
                  </button>
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStep('REQUEST_OTP')}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 py-2.5 px-4 bg-emerald-800 hover:bg-emerald-700 text-white font-bold text-sm rounded-lg shadow-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {loading ? (
                    <span>Verifying and updating...</span>
                  ) : (
                    <>
                      <span>Verify OTP & Set New Password</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* STEP 3: SUCCESS */}
          {step === 'SUCCESS' && (
            <div className="text-center py-4 space-y-4">
              <div className="w-14 h-14 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">Password Reset Successful!</h3>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  Your password has been updated. You can now log in using{' '}
                  <span className="font-semibold text-slate-800">{identifier}</span> and your new password.
                </p>
              </div>

              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-xs text-emerald-900 flex items-center justify-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>Your previous password has been replaced securely.</span>
              </div>

              <button
                onClick={handleFinishAndLogin}
                className="w-full py-2.5 px-4 bg-emerald-800 hover:bg-emerald-700 text-white font-bold text-sm rounded-lg shadow-sm transition-all flex items-center justify-center gap-2"
              >
                <span>Proceed to Sign In Now</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
