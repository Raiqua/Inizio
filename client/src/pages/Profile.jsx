import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import api, { errorMessage } from '../api';
import Avatar from '../Avatar';
import { resizeToJpeg } from '../util';

export default function Profile() {
  const { user, setUser } = useOutletContext();
  const [form, setForm] = useState({ name: '', city: '', phone: '' });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => { if (user) setForm({ name: user.name, city: user.city, phone: user.phone || '' }); }, [user]);

  async function save(e) {
    e.preventDefault(); setMsg(''); setError('');
    try { const { data } = await api.put('/auth/me', form); setUser(data); setMsg('Profile saved'); } catch (err) { setError(errorMessage(err)); }
  }
  async function photo(e) {
    setMsg(''); setError('');
    try { const url = await resizeToJpeg(e.target.files[0], 200, { square: true }); const { data } = await api.put('/auth/me/avatar', { avatar: url }); setUser(data); } catch (err) { setError(err.response ? errorMessage(err) : err.message); }
    e.target.value = '';
  }
  async function removePhoto() { const { data } = await api.put('/auth/me/avatar', { avatar: '' }); setUser(data); }

  return (
    <div className="max-w-md mx-auto p-4 space-y-4">
      <h1>Edit profile</h1>
      <div className="bg-surface rounded-2xl p-4 flex items-center gap-4">
        <Avatar user={user} size={64} />
        <div className="space-x-2">
          <label className="btn-ghost cursor-pointer">Upload photo<input type="file" accept="image/*" className="hidden" onChange={photo} /></label>
          {user?.avatar && <button className="btn-ghost" onClick={removePhoto}>Remove</button>}
        </div>
      </div>
      <form onSubmit={save} className="bg-surface rounded-2xl p-4 space-y-3">
        <p className="text-sm text-muted">@{user?.username} · {user?.email}</p>
        <label className="text-sm block">Name<input className="input mt-1" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
        <label className="text-sm block">City<input className="input mt-1" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} required /></label>
        <label className="text-sm block">Phone (optional)<input className="input mt-1" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
        {msg && <p className="text-sm text-mint">{msg}</p>}{error && <p className="text-sm text-red-400">{error}</p>}
        <button className="btn w-full">Save</button>
      </form>
    </div>
  );
}
