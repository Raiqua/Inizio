import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage, imgUrl } from '../api';
import Avatar from '../Avatar';
import { rupees, timeAgo } from '../util';

export default function Chat() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [list, setList] = useState([]);
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const endRef = useRef(null);
  const lastRef = useRef('');

  const loadList = () => api.get('/chats').then(({ data }) => setList(data)).catch(() => {});
  useEffect(() => { loadList(); const t = setInterval(loadList, 10000); return () => clearInterval(t); }, []);

  useEffect(() => {
    setMsgs([]); lastRef.current = ''; setError('');
    if (!id) return;
    let alive = true;
    const poll = () => api.get(`/chats/${id}/messages`, { params: lastRef.current ? { after: lastRef.current } : {} })
      .then(({ data }) => {
        if (!alive || !data.length) return;
        lastRef.current = data[data.length - 1].createdAt;
        setMsgs((m) => { const seen = new Set(m.map((x) => x._id)); return [...m, ...data.filter((x) => !seen.has(x._id))]; });
      }).catch((e) => alive && setError(errorMessage(e)));
    poll();
    const t = setInterval(poll, 4000);
    return () => { alive = false; clearInterval(t); };
  }, [id]);

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [msgs]);

  async function send(e) {
    e.preventDefault();
    if (!text.trim()) return;
    try {
      const { data } = await api.post(`/chats/${id}/messages`, { text });
      lastRef.current = data.createdAt;
      setMsgs((m) => m.some((x) => x._id === data._id) ? m : [...m, data]);
      setText(''); loadList();
    } catch (err) { setError(errorMessage(err)); }
  }

  const current = list.find((c) => c._id === id);
  return (
    <div className="max-w-5xl mx-auto p-4 grid md:grid-cols-[300px_1fr] gap-4">
      <aside className={`${id ? 'hidden md:block' : ''}`}>
        <h1 className="mb-2">Chat</h1>
        {list.length === 0 ? <p className="bg-surface rounded-xl p-4 text-sm text-muted">No conversations yet. Open a listing and tap "Message seller".</p> : (
          <ul className="space-y-2">
            {list.map((c) => (
              <li key={c._id}><Link to={`/chat/${c._id}`} className={`bg-surface rounded-xl p-2 flex items-center gap-2 ${c._id === id ? '!border-accent' : ''}`}>
                <Avatar user={c.other} size={40} />
                <span className="flex-1 min-w-0">
                  <span className="flex justify-between"><span className="font-semibold truncate">{c.other.name}</span><span className="text-xs text-muted shrink-0">{timeAgo(c.lastMessageAt)}</span></span>
                  <span className="block text-xs text-muted truncate">{c.product?.title}</span>
                  <span className="block text-sm truncate">{c.lastMessage}</span>
                </span>
                {c.unread > 0 && <span className="bg-accent text-white text-xs rounded-full px-1.5 py-0.5">{c.unread}</span>}
              </Link></li>
            ))}
          </ul>
        )}
      </aside>

      {id ? (
        <section className="bg-surface rounded-2xl flex flex-col h-[70vh]">
          <div className="p-3 border-b border-field flex items-center gap-3">
            <button onClick={() => navigate('/chat')} className="md:hidden text-accent cursor-pointer" aria-label="Back to chats">←</button>
            {current?.product ? <>
              {current.product.images[0] && <img src={imgUrl(current.product.images[0])} alt="" className="w-10 h-10 rounded-lg object-cover" />}
              <Link to={`/product/${current.product._id}`} className="flex-1 min-w-0"><span className="block font-semibold truncate">{current.product.title}</span><span className="text-xs text-muted">{rupees(current.product.price)} · with {current.other.name}</span></Link>
            </> : <span className="text-muted text-sm">Conversation</span>}
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {msgs.length === 0 && !error && <p className="text-sm text-muted text-center">Say hello to start negotiating.</p>}
            {msgs.map((m) => (
              <div key={m._id} className={`flex ${m.mine ? 'justify-end' : ''}`}>
                <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${m.mine ? 'bg-accent text-white' : 'bg-field'}`}>
                  <p className="whitespace-pre-wrap break-words">{m.text}</p>
                  <p className={`text-[10px] mt-0.5 ${m.mine ? 'text-white/70' : 'text-muted'}`}>{new Date(m.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </div>
          {error && <p className="px-3 text-sm text-red-400">{error}</p>}
          <form onSubmit={send} className="p-3 border-t border-field flex gap-2">
            <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a message" maxLength="1000" aria-label="Message" />
            <button className="btn shrink-0">Send</button>
          </form>
        </section>
      ) : <section className="hidden md:flex bg-surface rounded-2xl items-center justify-center text-muted h-[40vh]">Select a conversation</section>}
    </div>
  );
}
