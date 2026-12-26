import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api, { errorMessage } from '../api';
import { rupees } from '../util';

const monthLabel = (m) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' });

function Overview() {
  const [s, setS] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { api.get('/admin/stats').then(({ data }) => setS(data)).catch((e) => setErr(errorMessage(e))); }, []);
  async function download() {
    const res = await api.get('/admin/report', { responseType: 'blob' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(res.data);
    a.download = `inizio-report-${new Date().toLocaleDateString('en-CA')}.csv`;
    a.click(); URL.revokeObjectURL(a.href);
  }
  if (err) return <p className="text-red-400">{err}</p>;
  if (!s) return <p className="text-muted">Loading...</p>;
  const tiles = [
    ['Users', s.users], ['Active (30 days)', s.activeUsers], ['Engagement', `${s.engagementRate}%`], ['New (30 days)', s.newUsers],
    ['Listings created', s.listings.total], ['Available now', s.listings.available], ['Sold', s.listings.sold], ['Conversion rate', `${s.conversionRate}%`],
    ['Completed deals', s.deals.total], ['Purchases', s.deals.buy], ['Swaps done', s.deals.swap], ['Open reports', s.openReports],
  ];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {tiles.map(([l, v]) => <div key={l} className="bg-surface rounded-xl p-3"><p className="text-xs text-muted">{l}</p><p className="text-2xl font-semibold">{v}</p></div>)}
      </div>
      <div className="bg-surface rounded-xl p-3">
        <h2 className="font-semibold mb-2">Last 6 months</h2>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={s.months}>
            <CartesianGrid stroke="#ddd" vertical={false} />
            <XAxis dataKey="month" tickFormatter={monthLabel} stroke="#6f766a" fontSize={11} />
            <YAxis allowDecimals={false} stroke="#6f766a" fontSize={11} width={30} />
            <Tooltip labelFormatter={monthLabel} contentStyle={{ background: '#fff', border: '1px solid #ddd', borderRadius: 8 }} />
            <Legend />
            <Bar dataKey="listings" name="Listings created" fill="#596155" radius={[4, 4, 0, 0]} />
            <Bar dataKey="deals" name="Deals completed" fill="#3f6b4b" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <button onClick={download} className="btn">⬇ Download analytics report (CSV)</button>
    </div>
  );
}

function Users() {
  const [q, setQ] = useState('');
  const [rows, setRows] = useState([]);
  const [note, setNote] = useState('');
  const load = () => api.get('/admin/users', { params: { search: q } }).then(({ data }) => setRows(data)).catch((e) => setNote(errorMessage(e)));
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [q]); // eslint-disable-line
  const patch = async (u, body) => { setNote(''); try { await api.patch(`/admin/users/${u._id}`, body); load(); } catch (e) { setNote(errorMessage(e)); } };
  const del = async (u) => {
    if (!window.confirm(`Delete ${u.name} and everything they listed?`)) return;
    try { await api.delete(`/admin/users/${u._id}`); load(); } catch (e) { setNote(errorMessage(e)); }
  };
  return (
    <div className="space-y-3">
      <input className="input" placeholder="Search name, username, email or city" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search users" />
      {note && <p className="text-sm text-red-400">{note}</p>}
      <ul className="space-y-2">
        {rows.map((u) => (
          <li key={u._id} className="bg-surface rounded-xl p-3 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">{u.name}</span><span className="text-muted">@{u.username}</span>
              <span className="chip">{u.role}</span><span className={`chip ${u.disabled ? '!text-red-400' : '!text-mint'}`}>{u.disabled ? 'blocked' : 'active'}</span>
            </div>
            <p className="text-xs text-muted">{u.email} · {u.city} · {u.listings} listings · joined {u.createdAt.slice(0, 10)}</p>
            <div className="flex flex-wrap gap-2 mt-2">
              <button className="btn-ghost" onClick={() => patch(u, { disabled: !u.disabled })}>{u.disabled ? 'Unblock' : 'Block'}</button>
              <button className="btn-ghost" onClick={() => patch(u, { role: u.role === 'admin' ? 'user' : 'admin' })}>{u.role === 'admin' ? 'Make user' : 'Make admin'}</button>
              <button className="btn-ghost btn-danger" onClick={() => del(u)}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Listings() {
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [rows, setRows] = useState([]);
  const load = () => api.get('/admin/products', { params: { status, search: q } }).then(({ data }) => setRows(data));
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [status, q]); // eslint-disable-line
  const set = async (p, s) => { await api.patch(`/admin/products/${p._id}`, { status: s }); load(); };
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <input className="input" placeholder="Search listings" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search listings" />
        <select className="input !w-40" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status"><option value="">All</option>{['available', 'reserved', 'sold', 'removed'].map((s) => <option key={s}>{s}</option>)}</select>
      </div>
      <ul className="space-y-2">
        {rows.map((p) => (
          <li key={p._id} className="bg-surface rounded-xl p-3 text-sm flex flex-wrap items-center gap-2">
            <Link to={`/product/${p._id}`} className="font-semibold flex-1 min-w-[160px]">{p.title}</Link>
            <span className="text-muted">{rupees(p.price)} · {p.seller.name}</span><span className="chip">{p.status}</span>
            {p.status === 'removed' ? <button className="btn-ghost" onClick={() => set(p, 'available')}>Restore</button> : <button className="btn-ghost btn-danger" onClick={() => set(p, 'removed')}>Remove</button>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Reports() {
  const [rows, setRows] = useState([]);
  const [notes, setNotes] = useState({});
  const load = () => api.get('/admin/reports').then(({ data }) => setRows(data));
  useEffect(() => { load(); }, []);
  const resolve = async (r, action) => { await api.patch(`/admin/reports/${r._id}`, { action, adminNote: notes[r._id] || '' }); load(); };
  return (
    <ul className="space-y-2">
      {rows.length === 0 && <p className="text-muted text-sm">No reports.</p>}
      {rows.map((r) => (
        <li key={r._id} className="bg-surface rounded-xl p-3 text-sm space-y-1">
          <div className="flex gap-2 items-center"><span className="chip">{r.status}</span><span className="text-muted">by @{r.reporter?.username} · {r.createdAt.slice(0, 10)}</span></div>
          <p>{r.reason}</p>
          <p className="text-xs text-muted">Listing: {r.product ? <Link to={`/product/${r.product._id}`} className="text-accent">{r.product.title}</Link> : 'deleted'} · Seller: @{r.targetUser?.username}</p>
          {r.status === 'open' ? <>
            <input className="input" placeholder="Admin note (optional)" value={notes[r._id] || ''} onChange={(e) => setNotes({ ...notes, [r._id]: e.target.value })} />
            <div className="flex flex-wrap gap-2">
              <button className="btn" onClick={() => resolve(r, 'none')}>Resolve</button>
              <button className="btn-ghost" onClick={() => resolve(r, 'remove_listing')}>Resolve + remove listing</button>
              <button className="btn-ghost btn-danger" onClick={() => resolve(r, 'block_seller')}>Resolve + block seller</button>
            </div>
          </> : r.adminNote && <p className="text-xs">Note: {r.adminNote}</p>}
        </li>
      ))}
    </ul>
  );
}

export default function Admin() {
  const [tab, setTab] = useState('overview');
  const [ok, setOk] = useState(null);
  const navigate = useNavigate();
  useEffect(() => { api.get('/auth/me').then(({ data }) => (data.role === 'admin' ? setOk(true) : navigate('/'))).catch(() => navigate('/')); }, [navigate]);
  if (!ok) return null;
  const tabs = [['overview', 'Overview'], ['users', 'Users'], ['listings', 'Listings'], ['reports', 'Disputes']];
  return (
    <div className="max-w-4xl mx-auto p-4 space-y-4">
      <h1>Admin panel</h1>
      <div className="flex gap-2 flex-wrap">{tabs.map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={tab === k ? 'btn' : 'btn-ghost'}>{l}</button>)}</div>
      {tab === 'overview' && <Overview />}{tab === 'users' && <Users />}{tab === 'listings' && <Listings />}{tab === 'reports' && <Reports />}
    </div>
  );
}
