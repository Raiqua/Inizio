import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { errorMessage } from '../api';
import ListingCard from '../components/ListingCard';
import { CATEGORIES, CONDITIONS } from '../util';

export default function Marketplace() {
  const [params] = useSearchParams();
  const savedView = params.get('saved') === '1';
  const [f, setF] = useState({ q: '', category: '', condition: '', city: '', minPrice: '', maxPrice: '', sort: 'newest', swap: false });
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, pages: 1 });
  const [savedIds, setSavedIds] = useState(new Set());
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/saved').then(({ data }) => setSavedIds(new Set(data.map((p) => p._id)))).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const t = setTimeout(() => {
      const req = savedView
        ? api.get('/saved').then(({ data }) => ({ items: data, total: data.length, pages: 1 }))
        : api.get('/products', { params: { ...f, swap: f.swap || undefined, page } }).then((r) => r.data);
      req.then(setData).catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [f, page, savedView]);

  const set = (k) => (e) => { setPage(1); setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }); };

  async function toggle(id) {
    const { data: r } = await api.post(`/saved/${id}`);
    setSavedIds((s) => { const n = new Set(s); r.saved ? n.add(id) : n.delete(id); return n; });
    if (savedView && !r.saved) setData((d) => ({ ...d, items: d.items.filter((p) => p._id !== id) }));
  }

  return (
    <div className="max-w-5xl mx-auto p-4 space-y-4">
      <h1>{savedView ? 'Saved items' : 'Marketplace'}</h1>
      {!savedView && (
        <div className="bg-surface rounded-xl p-3 grid grid-cols-2 md:grid-cols-4 gap-2">
          <input className="input col-span-2" placeholder="Search paints, brushes, canvas..." value={f.q} onChange={set('q')} aria-label="Search" />
          <select className="input" value={f.category} onChange={set('category')} aria-label="Category"><option value="">All categories</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
          <select className="input" value={f.condition} onChange={set('condition')} aria-label="Condition"><option value="">Any condition</option>{CONDITIONS.map((c) => <option key={c}>{c}</option>)}</select>
          <input className="input" placeholder="City" value={f.city} onChange={set('city')} aria-label="City" />
          <input className="input" type="number" min="0" placeholder="Min ₹" value={f.minPrice} onChange={set('minPrice')} aria-label="Minimum price" />
          <input className="input" type="number" min="0" placeholder="Max ₹" value={f.maxPrice} onChange={set('maxPrice')} aria-label="Maximum price" />
          <select className="input" value={f.sort} onChange={set('sort')} aria-label="Sort">
            <option value="newest">Newest first</option><option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option><option value="popular">Most viewed</option>
          </select>
          <label className="text-sm flex items-center gap-2 col-span-2"><input type="checkbox" checked={f.swap} onChange={set('swap')} /> Open to swaps only</label>
        </div>
      )}
      {error && <p className="text-red-400 text-sm">{error}</p>}
      <p className="text-sm text-muted">{loading ? 'Loading...' : `${data.total} item${data.total === 1 ? '' : 's'}`}</p>
      {!loading && data.items.length === 0 && <p className="bg-surface rounded-xl p-6 text-center text-muted">Nothing found. Try different filters.</p>}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {data.items.map((p) => <ListingCard key={p._id} p={p} saved={savedIds.has(p._id)} onToggleSave={toggle} />)}
      </div>
      {data.pages > 1 && (
        <div className="flex justify-center items-center gap-3">
          <button className="btn-ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Prev</button>
          <span className="text-sm text-muted">Page {page} of {data.pages}</span>
          <button className="btn-ghost" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next →</button>
        </div>
      )}
    </div>
  );
}
