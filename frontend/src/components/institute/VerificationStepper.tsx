import { useState, type FormEvent } from 'react';
import { api, errorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { VerificationBadge } from '../common/Badge';
import type { Institute, VerificationDocument } from '../../types';

const fileLabels = ['Representative authorisation or ID', 'Institute address proof', 'Business or registration proof'];
const fieldStyle = 'mt-1 w-full rounded-xl border border-[#e3e3df] bg-[#f3f3ef] p-2.5';

interface Props {
  profile: Institute;
  existingDoc: VerificationDocument | null;
  onSubmitted: () => void;
}

export function VerificationStepper({ profile, existingDoc, onSubmitted }: Props) {
  const { user } = useAuth();
  const { showToast } = useApp();
  const [repName, setRepName] = useState(existingDoc?.repName ?? user?.name ?? '');
  const [repDesignation, setRepDesignation] = useState(existingDoc?.repDesignation ?? '');
  const [officialWebsite, setOfficialWebsite] = useState(existingDoc?.officialWebsite ?? '');
  const [city, setCity] = useState(profile.location.city);
  const [state, setState] = useState(profile.location.state);
  const [address, setAddress] = useState(profile.location.address);
  const [mode, setMode] = useState(profile.mode);
  const [proofs, setProofs] = useState<(File | undefined)[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const status = profile.verificationStatus;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const files = proofs.filter((file): file is File => !!file);
    if (files.length !== 3 || files.some(file => file.size > 2 * 1024 * 1024)) {
      setError('Attach a PDF, JPEG or PNG up to 2 MB for each document.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await api.submitVerificationDocs({ repName, repDesignation, officialWebsite, city, state, address, mode, proofs: files });
      showToast('Verification submitted', 'You can track its status here.', 'success');
      onSubmitted();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="bg-white border border-[#e3e3df] rounded-2xl p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-bold">Verification status</h2>
        <VerificationBadge status={status} />
      </div>
      {status === 'verified' && <p className="text-sm">Your institute is verified and appears in student discovery.</p>}
      {status === 'pending' && <p className="text-sm">Your documents are under review.
        {existingDoc?.submittedAt && ` Submitted on ${new Date(existingDoc.submittedAt).toLocaleDateString()}.`}
      </p>}
      {status === 'rejected' && <p role="status" className="text-sm text-rose-700">{existingDoc?.rejectionReason || 'Update your documents and submit a new request.'}</p>}
      {(status === 'unverified' || status === 'rejected') && (
        <form onSubmit={submit} className="space-y-4 text-sm">
          <div className="grid gap-4 sm:grid-cols-2">
            <label>Representative name<input className={fieldStyle} required value={repName} onChange={e => setRepName(e.target.value)} /></label>
            <label>Representative designation<input className={fieldStyle} required value={repDesignation} onChange={e => setRepDesignation(e.target.value)} /></label>
            <label>City<input className={fieldStyle} required value={city} onChange={e => setCity(e.target.value)} /></label>
            <label>State<input className={fieldStyle} required value={state} onChange={e => setState(e.target.value)} /></label>
            <label>Institute address<input className={fieldStyle} required value={address} onChange={e => setAddress(e.target.value)} /></label>
            <label>Mode of instruction<select className={fieldStyle} value={mode} onChange={e => setMode(e.target.value as Institute['mode'])}>
              <option>Offline</option><option>Online</option><option>Hybrid</option>
            </select></label>
            <label>Official website (optional)<input className={fieldStyle} type="url" value={officialWebsite} onChange={e => setOfficialWebsite(e.target.value)} /></label>
          </div>
          <fieldset className="space-y-3 pt-3">
            <legend className="font-semibold">Proof documents</legend>
            <p className="text-[#737373]">PDF, JPEG or PNG, up to 2 MB each.</p>
            {fileLabels.map((label, index) => (
              <label key={label} className="block">{label}
                <input className={fieldStyle} type="file" required accept=".pdf,.jpg,.jpeg,.png"
                  onChange={event => {
                    const file = event.currentTarget.files?.[0];
                    setProofs(previous => {
                      const updated = [...previous];
                      updated[index] = file;
                      return updated;
                    });
                  }} />
              </label>
            ))}
          </fieldset>
          {error && <p role="alert" className="text-rose-700">{error}</p>}
          <button disabled={saving} className="rounded-xl bg-[#128C7E] text-white font-semibold px-5 py-2.5 disabled:opacity-50">
            {saving ? 'Uploading documents…' : 'Submit for verification'}
          </button>
        </form>
      )}
    </section>
  );
}
