import { useState, type FormEvent } from 'react';
import { api, errorMessage, type AuthPurpose } from '../../services/api';
import type { User } from '../../types';

type Props = {
  email: string;
  purpose: AuthPurpose;
  onVerified: (session: { token: string; user: User }) => void;
  onResend: () => Promise<unknown>;
  onBack: () => void;
};

export function AccountCodeForm({ email, purpose, onVerified, onResend, onBack }: Props) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void run(async () => onVerified(await api.verifyAccount({ email, code, purpose })));
  }

  return (
    <div className="min-h-[80vh] bg-[#fafaf7] flex items-center justify-center px-4 py-12">
      <form onSubmit={submit} className="max-w-md w-full bg-white border border-[#e3e3df] rounded-3xl p-8 space-y-4">
        <h1 className="text-xl font-bold">{purpose === 'registration' ? 'Verify your email' : 'Confirm your login'}</h1>
        <p className="text-sm text-[#737373]">Enter the six-digit code we sent to {email}.</p>
        <label className="block text-sm font-medium">
          Email verification code
          <input value={code} onChange={event => setCode(event.target.value)} inputMode="numeric"
            maxLength={6} pattern="[0-9]{6}" required autoComplete="one-time-code" autoFocus
            className="mt-1 w-full rounded-xl border border-[#e3e3df] bg-[#f3f3ef] p-3 tracking-widest" />
        </label>
        {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
        {notice && <p role="status" className="text-sm text-[#075E54]">{notice}</p>}
        <button disabled={busy} className="w-full rounded-xl bg-[#128C7E] text-white text-sm font-semibold py-3 disabled:opacity-50">
          {busy ? 'Please wait…' : 'Verify and continue'}
        </button>
        <div className="flex justify-between text-sm text-[#075E54]">
          <button disabled={busy} type="button" onClick={onBack}>Back</button>
          <button disabled={busy} type="button" onClick={() => void run(async () => {
            await onResend();
            setNotice('A new code was sent.');
          })}>Resend code</button>
        </div>
      </form>
    </div>
  );
}
