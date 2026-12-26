import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage, imgUrl } from '../api';
import Avatar from '../Avatar';
import { rupees, timeAgo } from '../util';

export default function Product() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [p, setP] = useState(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [img, setImg] = useState(0);
  const [swapOpen, setSwapOpen] = useState(false);
  const [mine, setMine] = useState([]);
  const [offer, setOffer] = useState('');
  const [msg, setMsg] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [buyer, setBuyer] = useState('');

  const load = () => api.get(`/products/${id}`).then(({ data }) => setP(data)).catch((e) => setError(errorMessage(e)));
  useEffect(() => { setImg(0); load(); }, [id]); // eslint-disable-line

  const run = async (fn, ok) => {
    setNote('');
    try { const r = await fn(); if (ok) setNote(ok); return r; } catch (e) { setNote(errorMessage(e)); }
  };

  async function toggleSave() { const r = await run(() => api.post(`/saved/${id}`)); if (r) setP({ ...p, saved: r.data.saved }); }
  async function chat() { const r = await run(() => api.post('/chats', { productId: id })); if (r) navigate(`/chat/${r.data._id}`); }
  async function buy() { const r = await run(() => api.post('/transactions', { productId: id })); if (r) navigate(`/chat/${r.data.conversationId}`); }
  async function openSwap() {
    setSwapOpen(true);
    const { data } = await api.get('/products/mine');
    const ok = data.filter((x) => x.status === 'available');
    setMine(ok); setOffer(ok[0]?._id || '');
  }
  async function sendSwap() {
    const r = await run(() => api.post('/swaps', { productId: id, offeredProductId: offer, message: msg }), 'Swap request sent. Track it under Swaps & deals.');
    if (r) setSwapOpen(false);
  }
  async function report() {
    const r = await run(() => api.post('/reports', { productId: id, reason }), 'Report sent to the admins.');
    if (r) { setReportOpen(false); setReason(''); }
  }
  async function setStatus(status) { const r = await run(() => api.patch(`/products/${id}/status`, { status, buyerUsername: status === 'sold' ? buyer : undefined })); if (r) { setBuyer(''); load(); } }
  async function remove() {
    if (!window.confirm('Delete this listing for good?')) return;
    const r = await run(() => api.delete(`/products/${id}`)); if (r) navigate('/sell');
  }

  if (error) return <div className="p-6"><p className="text-red-400">{error}</p><Link to="/market" className="text-accent">← Back to marketplace</Link></div>;
  if (!p) return <p className="p-6 text-muted">Loading...</p>;
  const available = p.status === 'available';

  return (
    <div className="max-w-4xl mx-auto p-4 grid md:grid-cols-2 gap-6">
      <div>
        <div className="aspect-square bg-field rounded-xl overflow-hidden border border-[#ddd]">
          {p.images[img] && <img src={imgUrl(p.images[img])} alt={p.title} className="w-full h-full object-cover" />}
        </div>
        {p.images.length > 1 && (
          <div className="flex gap-2 mt-2">
            {p.images.map((x, i) => (
              <button key={x} onClick={() => setImg(i)} aria-label={`Photo ${i + 1}`} className={`w-16 h-16 rounded-lg overflow-hidden border-2 cursor-pointer ${i === img ? 'border-accent' : 'border-transparent'}`}>
                <img src={imgUrl(x)} alt="" className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="space-y-3">
        <Link to="/market" className="text-sm text-muted">← Marketplace</Link>
        <h1 style={{ fontSize: '1.6rem' }}>{p.title}</h1>
        <p className="text-3xl font-semibold">{rupees(p.price)}</p>
        <div className="flex flex-wrap gap-1">
          <span className="chip">{p.category}</span><span className="chip">{p.condition}</span>
          {p.openToSwap && <span className="chip">Open to swaps</span>}
          <span className={`chip ${available ? '' : '!bg-accent !text-white'}`}>{p.status}</span>
        </div>
        <p className="text-sm text-muted">{p.city}{p.area ? `, ${p.area}` : ''} · listed {timeAgo(p.createdAt)} · {p.views} views</p>
        {p.description && <p className="whitespace-pre-line">{p.description}</p>}
        <div className="bg-surface rounded-xl p-3 flex items-center gap-3">
          <Avatar user={p.seller} size={40} />
          <div><p className="font-semibold leading-tight">{p.seller.name}</p><p className="text-xs text-muted">@{p.seller.username} · {p.seller.city}</p></div>
        </div>

        {note && <p className="text-sm bg-field rounded-lg px-3 py-2" role="status">{note}</p>}

        {p.isOwner ? (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <Link to={`/sell/${p._id}`} className="btn-ghost">Edit listing</Link>
              {p.status === 'sold' && <button className="btn-ghost" onClick={() => setStatus('available')}>Mark available again</button>}
              <button className="btn-ghost btn-danger" onClick={remove}>Delete</button>
            </div>
            {p.status !== 'sold' && (
              <div className="flex gap-2">
                <input className="input" placeholder="Buyer's username (optional)" value={buyer} onChange={(e) => setBuyer(e.target.value)} />
                <button className="btn shrink-0" onClick={() => setStatus('sold')}>Mark as sold</button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {available ? (
              <div className="flex flex-wrap gap-2">
                <button className="btn" onClick={buy}>Buy this item</button>
                {p.openToSwap && <button className="btn-ghost" onClick={openSwap}>Request a swap</button>}
                <button className="btn-ghost" onClick={chat}>Message seller</button>
              </div>
            ) : <p className="text-sm text-muted">This item is {p.status}, so it can't be bought or swapped right now.</p>}
            <div className="flex gap-4 text-sm">
              <button onClick={toggleSave} className="text-accent cursor-pointer">{p.saved ? '♥ Saved' : '♡ Save for later'}</button>
              <button onClick={() => setReportOpen(!reportOpen)} className="text-muted cursor-pointer">Report listing</button>
            </div>
            <p className="text-xs text-muted">Payments are not handled on Inizio. Agree the price in chat and meet in a public place.</p>
          </div>
        )}

        {swapOpen && (
          <div className="bg-surface rounded-xl p-3 space-y-2">
            <p className="font-semibold">Offer one of your items</p>
            {mine.length === 0 ? <p className="text-sm text-muted">You have no available listings to offer. <Link to="/sell" className="text-accent">List one first</Link>.</p> : <>
              <select className="input" value={offer} onChange={(e) => setOffer(e.target.value)} aria-label="Item to offer">{mine.map((m) => <option key={m._id} value={m._id}>{m.title} ({rupees(m.price)})</option>)}</select>
              <textarea className="input" rows="2" maxLength="300" placeholder="Message (optional)" value={msg} onChange={(e) => setMsg(e.target.value)} />
              <button className="btn" onClick={sendSwap}>Send swap request</button>
            </>}
          </div>
        )}
        {reportOpen && (
          <div className="bg-surface rounded-xl p-3 space-y-2">
            <textarea className="input" rows="3" maxLength="500" placeholder="What is wrong with this listing?" value={reason} onChange={(e) => setReason(e.target.value)} />
            <button className="btn" onClick={report}>Send report</button>
          </div>
        )}
      </div>
    </div>
  );
}
