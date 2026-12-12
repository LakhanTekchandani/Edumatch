import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { api, errorMessage } from '../../services/api';
import { useApp } from '../../context/AppContext';

export const ResetPasswordPage: React.FC = () => {
  const { showToast } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState(location.state?.email ?? '');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (password !== confirmPassword) return setError('Passwords do not match.');
    setBusy(true);
    setError('');
    try {
      await api.resetPassword({ email, code, password });
      showToast('Password updated', 'Log in with your new password.', 'success');
      navigate('/login', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[80vh] bg-[#fafaf7] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full bg-white border border-[#e3e3df] rounded-3xl p-8 shadow-sm space-y-6">
        <div className="text-center space-y-2">
          <h2 className="text-2xl font-extrabold text-[#0f1a0f]">Set New Password</h2>
          <p className="text-xs text-[#737373]">Choose a secure password for your EduMatch account.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-sm">
          <label className="block">Email address
            <input type="email" required value={email} onChange={event => setEmail(event.target.value)}
              className="mt-1 w-full rounded-xl border border-[#e3e3df] bg-[#f3f3ef] p-2.5" />
          </label>
          <label className="block">Six-digit reset code
            <input inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={code}
              autoComplete="one-time-code" onChange={event => setCode(event.target.value)}
              className="mt-1 w-full rounded-xl border border-[#e3e3df] bg-[#f3f3ef] p-2.5" />
          </label>
          {error && <p role="alert" className="text-rose-700">{error}</p>}
          <div>
            <label className="block text-[#2d4a2d] mb-1 font-medium">New Password</label>
            <input
              type="password" minLength={8} autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-[#f3f3ef] border border-[#e3e3df] rounded-xl p-2.5 text-[#0f1a0f] focus:outline-none focus:ring-2 focus:ring-[#25D366]"
            />
          </div>

          <div>
            <label className="block text-[#2d4a2d] mb-1 font-medium">Confirm New Password</label>
            <input
              type="password" minLength={8} autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full bg-[#f3f3ef] border border-[#e3e3df] rounded-xl p-2.5 text-[#0f1a0f] focus:outline-none focus:ring-2 focus:ring-[#25D366]"
            />
          </div>

          <button
            type="submit" disabled={busy}
            className="w-full py-3 rounded-xl bg-[#128C7E] hover:bg-[#075E54] text-white font-semibold text-xs transition-colors shadow-xs"
          >
            Update password
          </button>
        </form>
        <Link to="/forgot-password" className="text-sm text-[#075E54] underline">Request another code</Link>
      </div>
    </div>
  );
};
