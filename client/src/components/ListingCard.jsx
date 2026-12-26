import { Link } from 'react-router-dom';
import { imgUrl } from '../api';
import { rupees, timeAgo } from '../util';

export default function ListingCard({ p, saved, onToggleSave }) {
  const off = p.status === 'sold' || p.status === 'reserved' || p.status === 'removed';
  return (
    <div className="bg-surface !border-[#8acde8] rounded-lg overflow-hidden flex flex-col relative">
      <Link to={`/product/${p._id}`} className="block aspect-square bg-field relative">
        {p.images[0] && <img src={imgUrl(p.images[0])} alt={p.title} loading="lazy" className={`w-full h-full object-cover ${off ? 'opacity-60' : ''}`} />}
        {off && <span className="absolute top-2 left-2 chip bg-accent border-accent !text-white capitalize">{p.status}</span>}
      </Link>
      {onToggleSave && (
        <button onClick={() => onToggleSave(p._id)} aria-label={saved ? 'Remove from saved' : 'Save listing'}
          className="absolute top-2 right-2 w-8 h-8 rounded-full bg-surface/90 border border-[#ddd] cursor-pointer flex items-center justify-center text-lg leading-none">
          <span className={saved ? 'text-accent' : 'text-muted'}>{saved ? '♥' : '♡'}</span>
        </button>
      )}
      <Link to={`/product/${p._id}`} className="p-3 flex-1 flex flex-col gap-1">
        <p className="font-semibold text-lg">{rupees(p.price)}</p>
        <p className="text-sm leading-snug line-clamp-2">{p.title}</p>
        <div className="flex flex-wrap gap-1 mt-1">
          <span className="chip">{p.condition}</span>
          {p.openToSwap && <span className="chip">Swap ok</span>}
        </div>
        <p className="text-xs text-muted mt-auto pt-1">{p.city}{p.area ? `, ${p.area}` : ''} · {timeAgo(p.createdAt)}</p>
      </Link>
    </div>
  );
}
