import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { errorMessage } from '../../services/api';

export function AccountSettings() {
  const { user, updateAccount } = useAuth();
  const { showToast } = useApp();
  const [name, setName] = useState(user?.name ?? '');
  const [mobile, setMobile] = useState(user?.mobile ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await updateAccount({ name, mobile });
      showToast('Account details saved', undefined, 'success');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const field = 'block mt-1 w-full rounded-xl bg-[#f3f3ef] border border-[#e3e3df] p-3 text-sm';
  return (
    <section className="max-w-2xl mx-auto px-4 py-10 space-y-5">
      <h1 className="text-2xl font-bold">{user?.role === 'institute' ? 'Representative account settings' : 'Student account settings'}</h1>
      <form onSubmit={save} className="bg-white border border-[#e3e3df] rounded-2xl p-6 space-y-4 text-sm">
        <label className="block">Full name<input className={field} required maxLength={120} value={name} onChange={e => setName(e.target.value)} /></label>
        <label className="block">Verified email<input className={field} type="email" readOnly value={user?.email ?? ''} /></label>
        <label className="block">Mobile number<input className={field} type="tel" required value={mobile} onChange={e => setMobile(e.target.value)} /></label>
        {error && <p role="alert" className="text-rose-700">{error}</p>}
        <div className="flex flex-wrap items-center gap-4">
          <button disabled={busy} className="rounded-xl bg-[#128C7E] text-white font-semibold px-5 py-2.5 disabled:opacity-50">
            {busy ? 'Saving…' : 'Save details'}
          </button>
          <Link to="/forgot-password" className="text-[#075E54] underline">Reset password</Link>
        </div>
      </form>
    </section>
  );
}
