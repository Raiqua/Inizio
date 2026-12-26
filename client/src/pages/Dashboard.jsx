import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errorMessage } from '../api';
import ListingCard from '../components/ListingCard';

export default function Dashboard() {
  const [d, setD] = useState(null);
  const [me, setMe] = useState(null);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    Promise.all([api.get('/dashboard'), api.get('/auth/me')])
      .then(([a, b]) => { setD(a.data); setMe(b.data); })
      .catch((err) => {
        if (err.response?.status === 401) { localStorage.removeItem('token'); navigate('/login'); }
        else setError(errorMessage(err));
      });
  }, [navigate]);

  if (error) return <p className="p-6 text-red-400">{error}</p>;
  if (!d) return <p className="p-6 text-muted">Loading...</p>;

  const tiles = [
    ['Your listings', d.listings.total, `${d.listings.available} available · ${d.listings.sold} sold`, '/sell'],
    ['Swap requests', d.swaps.incomingPending, `${d.swaps.outgoingOpen} of yours open`, '/swaps'],
    ['Buy requests', d.purchases.incomingRequests, `${d.purchases.outgoingRequests} sent by you`, '/swaps'],
    ['Unread messages', d.unreadMessages, `${d.completedDeals} deals completed`, '/chat'],
  ];
  return (
    <div className="max-w-4xl mx-auto p-4 space-y-5">
      <h1>Hi, {me?.name}</h1>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {tiles.map(([label, n, sub, to]) => (
          <Link key={label} to={to} className="bg-surface rounded-xl p-4">
            <p className="text-xs text-muted">{label}</p>
            <p className="text-2xl font-semibold">{n}</p>
            <p className="text-xs text-muted">{sub}</p>
          </Link>
        ))}
      </div>
      <div className="flex gap-2 flex-wrap">
        <Link to="/sell" className="btn">+ Sell an item</Link>
        <Link to="/market" className="btn-ghost">Browse marketplace</Link>
        <Link to="/market?saved=1" className="btn-ghost">♥ Saved items ({d.saved})</Link>
      </div>
      <section>
        <h2 className="font-semibold mb-2">Newest near the community</h2>
        {d.recent.length === 0 ? <p className="text-muted text-sm">No listings yet.</p> :
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">{d.recent.map((p) => <ListingCard key={p._id} p={p} />)}</div>}
      </section>
    </div>
  );
}
