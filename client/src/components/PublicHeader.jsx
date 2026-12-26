import { Link } from 'react-router-dom';

export default function PublicHeader() {
  return (
    <header className="bg-surface flex items-center justify-between px-5 py-3">
      <Link to="/home" className="text-4xl text-accent">Inizio</Link>
      <nav className="flex items-center gap-6 text-accent">
        <Link to="/home">Home</Link>
        <Link to="/login">Log in</Link>
        <Link to="/register" className="btn">Register</Link>
      </nav>
    </header>
  );
}
