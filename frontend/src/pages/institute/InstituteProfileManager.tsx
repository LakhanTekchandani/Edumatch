import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { api, errorMessage } from '../../services/api';
import type { CourseFeeInfo, Institute } from '../../types';

const fieldClass = 'mt-1 w-full rounded-xl border border-[#e3e3df] bg-[#f3f3ef] p-2.5';
const modes: Institute['mode'][] = ['Offline', 'Online', 'Hybrid'];
const splitList = (input: string) => input.split('\n').map(item => item.trim()).filter(Boolean);

function ModeSelect({ value, onChange }: { value: Institute['mode']; onChange: (mode: Institute['mode']) => void }) {
  return <select className={fieldClass} value={value} onChange={event => onChange(event.target.value as Institute['mode'])}>
    {modes.map(mode => <option key={mode}>{mode}</option>)}
  </select>;
}

export function InstituteProfileManager() {
  const { showToast } = useApp();
  const [profile, setProfile] = useState<Institute | null>(null);
  const [facilities, setFacilities] = useState('');
  const [photos, setPhotos] = useState('');
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);
  const [photoInputKey, setPhotoInputKey] = useState(0);
  const [batchYears, setBatchYears] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    api.getOwnInstitute().then(item => {
      if (!current) return;
      setProfile(item);
      setFacilities(item.facilities.join('\n'));
      setPhotos((item.photos ?? []).join('\n'));
      setBatchYears((item.batchYears ?? []).join('\n'));
    }).catch(err => {
      if (current) setError(errorMessage(err));
    }).finally(() => {
      if (current) setLoading(false);
    });
    return () => { current = false; };
  }, []);

  function change(values: Partial<Institute>) {
    setProfile(previous => previous && { ...previous, ...values });
  }

  function changeCourse(index: number, updates: Partial<CourseFeeInfo>) {
    setProfile(previous => previous && { ...previous,
      courses: previous.courses.map((course, courseIndex) => courseIndex === index ? { ...course, ...updates } : course)
    });
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!profile) return;
    setError('');
    if (photoFiles.length > 3 || photoFiles.some(file => file.size > 2 * 1024 * 1024)) {
      setError('Add up to three new photos at a time, each up to 2 MB.');
      return;
    }
    setSaving(true);
    try {
      const updated = await api.updateInstitute({ ...profile, facilities: splitList(facilities),
        photos: splitList(photos), batchYears: splitList(batchYears) }, photoFiles);
      setProfile(updated);
      setPhotos((updated.photos ?? []).join('\n'));
      setPhotoFiles([]);
      setPhotoInputKey(key => key + 1);
      showToast('Institute profile saved', undefined, 'success');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className="p-8 text-center" role="status">Loading institute profile…</p>;
  if (!profile) return <p className="p-8 text-center text-rose-700" role="alert">{error}</p>;
  if (profile.verificationStatus !== 'verified') return (
    <section className="mx-auto max-w-2xl p-8 space-y-3">
      <h1 className="text-2xl font-bold">Institute profile</h1>
      <p>Complete verification to publish and edit your listing.</p>
      <Link className="text-[#075E54] underline" to="/institute/verification">View verification status</Link>
    </section>
  );

  return (
    <section className="mx-auto max-w-4xl px-4 py-10 space-y-5">
      <h1 className="text-2xl font-bold">Manage institute profile</h1>
      <form onSubmit={save} className="bg-white rounded-2xl border border-[#e3e3df] p-6 space-y-5 text-sm">
        <div className="grid sm:grid-cols-2 gap-4">
          <label>Institute name<input className={fieldClass} required value={profile.name} onChange={e => change({ name: e.target.value })} /></label>
          <label>Tagline<input className={fieldClass} value={profile.tagline} onChange={e => change({ tagline: e.target.value })} /></label>
          <label>City<input className={fieldClass} required value={profile.location.city} onChange={e => change({ location: { ...profile.location, city: e.target.value } })} /></label>
          <label>State<input className={fieldClass} required value={profile.location.state} onChange={e => change({ location: { ...profile.location, state: e.target.value } })} /></label>
          <label>Address<input className={fieldClass} required value={profile.location.address} onChange={e => change({ location: { ...profile.location, address: e.target.value } })} /></label>
          <label>Institute mode<ModeSelect value={profile.mode} onChange={mode => change({ mode })} /></label>
          <label>Contact email<input className={fieldClass} type="email" required value={profile.contact.email} onChange={e => change({ contact: { ...profile.contact, email: e.target.value } })} /></label>
          <label>Contact phone<input className={fieldClass} type="tel" required value={profile.contact.phone} onChange={e => change({ contact: { ...profile.contact, phone: e.target.value } })} /></label>
          <label>Official website<input className={fieldClass} type="url" value={profile.contact.website ?? ''} onChange={e => change({ contact: { ...profile.contact, website: e.target.value } })} /></label>
          <label>Batch years (one per line)<textarea className={fieldClass} value={batchYears} onChange={e => setBatchYears(e.target.value)} placeholder="2025-2026" /></label>
        </div>
        <label className="block">About the institute<textarea className={fieldClass} rows={4} value={profile.about} onChange={e => change({ about: e.target.value })} /></label>
        <label className="block">Batch details<textarea className={fieldClass} rows={2} value={profile.batchInfo} onChange={e => change({ batchInfo: e.target.value })} /></label>
        <label className="block">Facilities (one per line)<textarea className={fieldClass} rows={2} value={facilities} onChange={e => setFacilities(e.target.value)} /></label>
        <label className="block">Photo URLs (one HTTPS URL per line)<textarea className={fieldClass} rows={2} value={photos} onChange={e => setPhotos(e.target.value)} /></label>

        <label className="block">Upload new photos (up to three JPEG or PNG files)
          <input key={photoInputKey} className={fieldClass} type="file" multiple accept=".jpg,.jpeg,.png"
            onChange={event => setPhotoFiles(Array.from(event.target.files ?? []))} />
        </label>

        <fieldset className="space-y-3">
          <legend className="font-bold">Courses and fees</legend>
          {profile.courses.map((course, index) => (
            <div key={index} className="grid gap-3 sm:grid-cols-2 border border-[#e3e3df] rounded-xl p-4">
              <label>Course name<input className={fieldClass} required value={course.courseName} onChange={e => changeCourse(index, { courseName: e.target.value })} /></label>
              <label>Exam or category<input className={fieldClass} required value={course.examCategory} onChange={e => changeCourse(index, { examCategory: e.target.value })} /></label>
              <label>Approximate fee (₹)<input className={fieldClass} type="number" min={0} max={10000000} required value={course.approxFee ?? ''} onChange={e => changeCourse(index, { approxFee: e.target.value ? Number(e.target.value) : null })} /></label>
              <label>Duration<input className={fieldClass} required value={course.duration} onChange={e => changeCourse(index, { duration: e.target.value })} /></label>
              <label>Course mode<ModeSelect value={course.mode} onChange={mode => changeCourse(index, { mode })} /></label>
              <button type="button" className="self-end justify-self-end text-rose-700 p-2" onClick={() =>
                change({ courses: profile.courses.filter((_, itemIndex) => itemIndex !== index) })}>Remove course</button>
            </div>
          ))}
          <button type="button" className="text-[#075E54] underline" onClick={() => change({ courses: [...profile.courses,
            { courseName: '', examCategory: '', approxFee: null, duration: '', mode: profile.mode }] })}>Add course</button>
        </fieldset>

        {error && <p role="alert" className="text-rose-700">{error}</p>}
        <button disabled={saving} className="rounded-xl px-5 py-2.5 bg-[#128C7E] text-white font-semibold disabled:opacity-50">
          {saving ? 'Saving…' : 'Save profile'}
        </button>
      </form>
    </section>
  );
}
