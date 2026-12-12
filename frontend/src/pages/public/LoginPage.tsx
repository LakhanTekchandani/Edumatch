import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { api, errorMessage, type AuthPurpose } from '../../services/api';
import { AccountCodeForm } from '../../components/auth/AccountCodeForm';
import { GraduationCap, Lock, Mail, User, Building2, ArrowRight } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [loginRole, setLoginRole] = useState<'student' | 'institute'>(location.state?.role === 'institute' ? 'institute' : 'student');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');

  const [purpose, setPurpose] = useState<AuthPurpose | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const sendCode = () => api.login({ email, password, role: loginRole });

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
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
      const next = location.state?.next;
      navigate(typeof next === 'string' && /^\/(?:student\/|institute\/|institutes\/|explore(?:\?|$))/.test(next) ? next : `/${session.user.role}/dashboard`, { replace: true });
    }} />;

  return (
    <div className="min-h-[85vh] bg-[#fafaf7] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full bg-white border border-[#e3e3df] rounded-3xl p-8 shadow-sm space-y-6">
        
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#d4f0e1] border border-[#25D366]/40 flex items-center justify-center mx-auto text-[#128C7E]">
            <GraduationCap className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-extrabold text-[#0f1a0f]">Log in to EduMatch</h2>
          <p className="text-xs text-[#737373]">
            Access your student reviews, shortlist, or institute portal.
          </p>
        </div>

        {/* Role Selector Tabs */}
        <div className="grid grid-cols-2 gap-1 bg-[#f3f3ef] p-1 rounded-xl border border-[#e3e3df] text-xs">
          <button
            type="button"
            onClick={() => {
              setLoginRole('student');
            }}
            className={`py-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all ${
              loginRole === 'student' ? 'bg-[#128C7E] text-white shadow-xs' : 'text-[#737373] hover:text-[#0f1a0f]'
            }`}
          >
            <User className="w-3.5 h-3.5" /> Student Login
          </button>
          <button
            type="button"
            onClick={() => {
              setLoginRole('institute');
            }}
            className={`py-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all ${
              loginRole === 'institute' ? 'bg-[#128C7E] text-white shadow-xs' : 'text-[#737373] hover:text-[#0f1a0f]'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" /> Institute Login
          </button>
        </div>

        {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block text-[#2d4a2d] mb-1 font-medium">
              {loginRole === 'student' ? 'Student Email / Gmail' : 'Institute Representative Email'}
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#737373] absolute left-3 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-[#f3f3ef] border border-[#e3e3df] rounded-xl py-2.5 pl-9 pr-3 text-[#0f1a0f] focus:outline-none focus:ring-2 focus:ring-[#25D366]"
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="text-[#2d4a2d] font-medium">Password</label>
              <Link to="/forgot-password" className="text-[11px] text-[#128C7E] hover:underline font-medium">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#737373] absolute left-3 top-3" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-[#f3f3ef] border border-[#e3e3df] rounded-xl py-2.5 pl-9 pr-3 text-[#0f1a0f] focus:outline-none focus:ring-2 focus:ring-[#25D366]"
              />
            </div>
          </div>

          <button
            type="submit" disabled={busy}
            className="w-full py-3 rounded-xl bg-[#128C7E] hover:bg-[#075E54] text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-xs transition-colors"
          >
            Log In <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="pt-2 text-center text-xs text-[#737373] border-t border-[#e3e3df]">
          Don't have an account?{' '}
          <Link to="/register" className="text-[#128C7E] font-semibold hover:underline">
            Register as Student
          </Link>
          {' · '}
          <Link to="/institute/register" className="text-[#128C7E] font-semibold hover:underline">
            Institute Signup
          </Link>
        </div>

      </div>
    </div>
  );
};
