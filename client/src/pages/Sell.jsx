import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage, imgUrl } from '../api';
import { CATEGORIES, CONDITIONS, resizeToJpeg, rupees } from '../util';

const empty = { title: '', category: CATEGORIES[0], condition: 'Used', price: '', city: '', area: '', description: '', openToSwap: true };

export default function Sell() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState(empty);
  const [photos, setPhotos] = useState([]); // existing image ids or new data URLs
  const [mine, setMine] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (id) {
      api.get(`/products/${id}`).then(({ data }) => {
        setForm({ title: data.title, category: data.category, condition: data.condition, price: data.price, city: data.city, area: data.area, description: data.description, openToSwap: data.openToSwap });
        setPhotos(data.images);
      }).catch((e) => setError(errorMessage(e)));
    } else {
      api.get('/auth/me').then(({ data }) => setForm((f) => ({ ...f, city: data.city })));
      api.get('/products/mine').then(({ data }) => setMine(data));
    }
  }, [id]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function addPhotos(e) {
    setError('');
    try {
      const room = 4 - photos.length;
      const files = [...e.target.files].slice(0, room);
      const urls = await Promise.all(files.map((f) => resizeToJpeg(f, 900)));
      setPhotos([...photos, ...urls]);
    } catch (err) { setError(err.message); }
    e.target.value = '';
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (photos.length < 1) return setError('Add at least one photo');
    setBusy(true);
    try {
      const body = { ...form, price: Number(form.price), images: photos };
      const { data } = id ? await api.put(`/products/${id}`, body) : await api.post('/products', body);
      navigate(`/product/${data._id}`);
    } catch (err) { setError(errorMessage(err)); setBusy(false); }
  }

  return (
    <div className="max-w-3xl mx-auto p-4 space-y-5">
      <h1>{id ? 'Edit listing' : 'Sell an item'}</h1>
      <form onSubmit={submit} className="bg-surface rounded-2xl p-4 grid md:grid-cols-2 gap-3">
        <label className="md:col-span-2 text-sm">Title<input className="input mt-1" value={form.title} onChange={set('title')} maxLength="80" required /></label>
        <label className="text-sm">Category<select className="input mt-1" value={form.category} onChange={set('category')}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="text-sm">Condition<select className="input mt-1" value={form.condition} onChange={set('condition')}>{CONDITIONS.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="text-sm">Price (₹)<input className="input mt-1" type="number" min="0" max="10000000" value={form.price} onChange={set('price')} required /></label>
        <label className="text-sm">City<input className="input mt-1" value={form.city} onChange={set('city')} required /></label>
        <label className="text-sm md:col-span-2">Area or locality<input className="input mt-1" value={form.area} onChange={set('area')} maxLength="60" /></label>
        <label className="text-sm md:col-span-2">Description<textarea className="input mt-1" rows="4" maxLength="1000" value={form.description} onChange={set('description')} placeholder="How much is left? Any marks? Why are you selling?" /></label>
        <label className="text-sm flex items-center gap-2 md:col-span-2"><input type="checkbox" checked={form.openToSwap} onChange={set('openToSwap')} /> I am open to swaps for this item</label>

        <div className="md:col-span-2">
          <p className="text-sm mb-1">Photos ({photos.length}/4)</p>
          <div className="flex flex-wrap gap-2">
            {photos.map((p, i) => (
              <div key={i} className="relative w-24 h-24 rounded-lg overflow-hidden border border-[#ddd]">
                <img src={p.startsWith('data:') ? p : imgUrl(p)} alt="" className="w-full h-full object-cover" />
                <button type="button" aria-label="Remove photo" onClick={() => setPhotos(photos.filter((_, j) => j !== i))} className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 text-white text-sm cursor-pointer">×</button>
              </div>
            ))}
            {photos.length < 4 && (
              <label className="w-24 h-24 rounded-lg border-2 border-dashed border-[#aaa] flex items-center justify-center text-2xl text-muted cursor-pointer">
                +<input type="file" accept="image/*" multiple className="hidden" onChange={addPhotos} />
              </label>
            )}
          </div>
        </div>
        {error && <p className="text-sm text-red-400 md:col-span-2">{error}</p>}
        <div className="md:col-span-2 flex gap-2">
          <button className="btn" disabled={busy}>{busy ? 'Saving...' : id ? 'Save changes' : 'Publish listing'}</button>
          {id && <Link to={`/product/${id}`} className="btn-ghost">Cancel</Link>}
        </div>
      </form>

      {!id && (
        <section>
          <h2 className="font-semibold mb-2">Your listings</h2>
          {mine.length === 0 ? <p className="text-sm text-muted">You haven't listed anything yet.</p> : (
            <ul className="space-y-2">
              {mine.map((m) => (
                <li key={m._id}><Link to={`/product/${m._id}`} className="bg-surface rounded-xl p-2 flex items-center gap-3">
                  <img src={imgUrl(m.images[0])} alt="" className="w-12 h-12 rounded-lg object-cover" />
                  <span className="flex-1 truncate">{m.title}</span><span className="text-sm">{rupees(m.price)}</span><span className="chip capitalize">{m.status}</span>
                </Link></li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
