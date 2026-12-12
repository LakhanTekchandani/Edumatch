import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { api, errorMessage, type AuthPurpose } from '../../services/api';
import { AccountCodeForm } from '../../components/auth/AccountCodeForm';
import { GraduationCap, Mail, User, Phone, ArrowRight } from 'lucide-react';

export const RegisterPage: React.FC = () => {
  const { signIn } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [mobile, setMobile] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [termsAccepted, setTermsAccepted] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  const [purpose, setPurpose] = useState<AuthPurpose | null>(null);
  const [busy, setBusy] = useState(false);

  const sendCode = () => api.register({
    fullName, email, mobileNumber: mobile, password, role: 'student'
  });

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (password !== confirmPassword) return setError('Passwords do not match.');
    if (!termsAccepted) return setError('Please confirm the review guidelines.');
    setBusy(true);
    try {
      const result = await sendCode();
      setPurpose(result.purpose);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (purpose) return <AccountCodeForm email={email} purpose={purpose} onResend={sendCode}
    onBack={() => setPurpose(null)} onVerified={session => {
      signIn(session);

      navigate('/student/dashboard', { replace: true });
    }} />;

  return (
    <div className="min-h-[85vh] bg-[#fafaf7] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full bg-white border border-[#e3e3df] rounded-3xl p-8 shadow-sm space-y-6">

        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#d4f0e1] border border-[#25D366]/40 flex items-center justify-center mx-auto text-[#128C7E]">
            <GraduationCap className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-extrabold text-[#0f1a0f]">Student Registration</h2>
          <p className="text-xs text-[#737373]">
            Create an account to shortlist, compare, and verify coaching experiences.
          </p>
        </div>

        {error && (
          <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">

          <div>
            <label className="block text-[#2d4a2d] mb-1 font-medium">Full Name *</label>
            <div className="relative">
              <User className="w-4 h-4 text-[#737373] absolute left-3 top-3" />
              <input
                type="text"
                required
                placeholder="e.g. Aman Deep"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full bg-[#f3f3ef] border border-[#e3e3df] rounded-xl py-2.5 pl-9 pr-3 text-[#0f1a0f] focus:outline-none focus:ring-2 focus:ring-[#25D366]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[#2d4a2d] mb-1 font-medium">Email / Gmail *</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#737373] absolute left-3 top-3" />
              <input
                type="email"
                required
                placeholder="student@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-[#f3f3ef] border border-[#e3e3df] rounded-xl py-2.5 pl-9 pr-3 text-[#0f1a0f] focus:outline-none focus:ring-2 focus:ring-[#25D366]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[#2d4a2d] mb-1 font-medium">Mobile Number *</label>
            <div className="relative">
              <Phone className="w-4 h-4 text-[#737373] absolute left-3 top-3" />
              <input
                type="tel"
                required
                placeholder="+91 98765 00000"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                className="w-full bg-[#f3f3ef] border border-[#e3e3df] rounded-xl py-2.5 pl-9 pr-3 text-[#0f1a0f] focus:outline-none focus:ring-2 focus:ring-[#25D366]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[#2d4a2d] mb-1 font-medium">Password *</label>
              <input
                type="password"
                required minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-[#f3f3ef] border border-[#e3e3df] rounded-xl p-2.5 text-[#0f1a0f] focus:outline-none focus:ring-2 focus:ring-[#25D366]"
              />
            </div>
            <div>
              <label className="block text-[#2d4a2d] mb-1 font-medium">Confirm *</label>
              <input
                type="password"
                required minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full bg-[#f3f3ef] border border-[#e3e3df] rounded-xl p-2.5 text-[#0f1a0f] focus:outline-none focus:ring-2 focus:ring-[#25D366]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="terms"
              checked={termsAccepted}
              onChange={(e) => setTermsAccepted(e.target.checked)}
              className="accent-[#25D366] rounded"
            />
            <label htmlFor="terms" className="text-[11px] text-[#737373]">
              I will review only institutes I attended.
            </label>
          </div>

          <button
            type="submit" disabled={busy}
            className="w-full py-3 rounded-xl bg-[#128C7E] hover:bg-[#075E54] text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-xs transition-colors"
          >
            Create Student Account <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="pt-2 text-center text-xs text-[#737373] border-t border-[#e3e3df]">
          Already registered?{' '}
          <Link to="/login" className="text-[#128C7E] font-semibold hover:underline">
            Sign In to your account
          </Link>
        </div>

      </div>
    </div>
  );
};
