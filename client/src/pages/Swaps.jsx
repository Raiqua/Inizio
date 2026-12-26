import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage, imgUrl } from '../api';
import { rupees, timeAgo } from '../util';

const BADGE = { pending: 'Pending', accepted: 'Accepted', rejected: 'Rejected', cancelled: 'Cancelled', completed: 'Completed', requested: 'Requested' };

function Thumb({ p }) {
  if (!p) return <div className="w-14 h-14 rounded-lg bg-field" />;
  return <Link to={`/product/${p._id}`} className="block w-20"><img src={imgUrl(p.images[0])} alt="" className="w-14 h-14 rounded-lg object-cover" /><span className="block text-xs truncate">{p.title}</span><span className="block text-xs text-muted">{rupees(p.price)}</span></Link>;
}

export default function Swaps() {
  const [tab, setTab] = useState('swaps');
  const [swaps, setSwaps] = useState({ incoming: [], outgoing: [] });
  const [deals, setDeals] = useState({ buying: [], selling: [] });
  const [note, setNote] = useState('');

  const load = () => Promise.all([api.get('/swaps'), api.get('/transactions')]).then(([a, b]) => { setSwaps(a.data); setDeals(b.data); }).catch((e) => setNote(errorMessage(e)));
  useEffect(() => { load(); }, []);

  const act = async (url, action) => {
    setNote('');
    try { await api.patch(url, { action }); await load(); } catch (e) { setNote(errorMessage(e)); }
  };

  const SwapRow = ({ s, incoming }) => (
    <li className="bg-surface rounded-xl p-3 space-y-2">
      <div className="flex items-center gap-3">
        <Thumb p={s.product} /><span className="text-xl text-muted">⇄</span><Thumb p={s.offeredProduct} />
        <div className="ml-auto text-right"><span className="chip">{BADGE[s.status]}</span><p className="text-xs text-muted mt-1">{timeAgo(s.updatedAt)}</p></div>
      </div>
      <p className="text-sm text-muted">{incoming ? `From ${s.requester?.name}` : `To ${s.owner?.name}`}{s.message ? `: "${s.message}"` : ''}</p>
      <div className="flex flex-wrap gap-2">
        {incoming && s.status === 'pending' && <><button className="btn" onClick={() => act(`/swaps/${s._id}`, 'accept')}>Accept</button><button className="btn-ghost" onClick={() => act(`/swaps/${s._id}`, 'reject')}>Reject</button></>}
        {!incoming && s.status === 'pending' && <button className="btn-ghost" onClick={() => act(`/swaps/${s._id}`, 'cancel')}>Cancel request</button>}
        {s.status === 'accepted' && <><button className="btn" onClick={() => act(`/swaps/${s._id}`, 'complete')}>Mark swap completed</button><button className="btn-ghost" onClick={() => act(`/swaps/${s._id}`, 'cancel')}>Cancel swap</button></>}
      </div>
    </li>
  );

  const DealRow = ({ t, selling }) => (
    <li className="bg-surface rounded-xl p-3 flex items-center gap-3 flex-wrap">
      <Thumb p={{ _id: t.product?._id, images: t.product?.images || [], title: t.productTitle, price: t.price }} />
      <div className="flex-1 min-w-[140px] text-sm"><p>{selling ? `Buyer: ${t.buyer?.name}` : `Seller: ${t.seller?.name}`}</p><p className="text-xs text-muted">{timeAgo(t.createdAt)}</p></div>
      <span className="chip">{BADGE[t.status]}</span>
      {t.status === 'requested' && (selling
        ? <><button className="btn" onClick={() => act(`/transactions/${t._id}`, 'complete')}>Confirm sale</button><button className="btn-ghost" onClick={() => act(`/transactions/${t._id}`, 'decline')}>Decline</button></>
        : <button className="btn-ghost" onClick={() => act(`/transactions/${t._id}`, 'cancel')}>Cancel</button>)}
    </li>
  );

  const Section = ({ title, items, render, empty }) => (
    <section><h2 className="font-semibold mb-2">{title}</h2>{items.length === 0 ? <p className="text-sm text-muted">{empty}</p> : <ul className="space-y-2">{items.map(render)}</ul>}</section>
  );

  return (
    <div className="max-w-3xl mx-auto p-4 space-y-4">
      <h1>Swaps & deals</h1>
      <div className="flex gap-2">
        {[['swaps', 'Swap requests'], ['deals', 'Purchases']].map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)} className={`${tab === k ? 'btn' : 'btn-ghost'}`}>{label}</button>
        ))}
      </div>
      {note && <p className="text-sm text-red-400" role="alert">{note}</p>}
      {tab === 'swaps' ? <>
        <Section title="Requests you received" items={swaps.incoming} render={(s) => <SwapRow key={s._id} s={s} incoming />} empty="No one has asked to swap with you yet." />
        <Section title="Requests you sent" items={swaps.outgoing} render={(s) => <SwapRow key={s._id} s={s} />} empty="Open a listing marked 'Open to swaps' and tap Request a swap." />
      </> : <>
        <Section title="Buy requests you received" items={deals.selling} render={(t) => <DealRow key={t._id} t={t} selling />} empty="No buy requests yet." />
        <Section title="Items you asked to buy" items={deals.buying} render={(t) => <DealRow key={t._id} t={t} />} empty="You haven't asked to buy anything yet." />
      </>}
    </div>
  );
}
