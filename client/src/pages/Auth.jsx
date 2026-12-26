import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import PublicHeader from '../components/PublicHeader';
import Footer from '../components/Footer';
import api, { errorMessage } from '../api';

export default function Auth() {
  const [isRegister, setIsRegister] = useState(useLocation().pathname === '/register');
  const [form, setForm] = useState({ name: '', username: '', email: '', city: '', password: '' });
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError('');
    try {
      const { data } = await api.post(isRegister ? '/auth/register' : '/auth/login', isRegister ? form : { email: form.email, password: form.password });
      localStorage.setItem('token', data.token);
      navigate('/');
    } catch (err) { setError(errorMessage(err)); }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader />
      <main className="flex-1 px-5 py-6">
        <form onSubmit={submit} className="bg-surface rounded-lg p-6 space-y-3 w-full max-w-md mx-auto mt-6">
          <h1>{isRegister ? 'Create your account' : 'Log in'}</h1>
          {isRegister && <>
            <input className="input" name="name" placeholder="Full name" value={form.name} onChange={change} required />
            <input className="input" name="username" placeholder="Username (letters, numbers, _)" value={form.username} onChange={change} required />
            <input className="input" name="city" placeholder="City" value={form.city} onChange={change} required />
          </>}
          <input className="input" name="email" type={isRegister ? 'email' : 'text'} placeholder={isRegister ? 'Email' : 'Email or username'} value={form.email} onChange={change} required />
          <input className="input" name="password" type="password" placeholder="Password" value={form.password} onChange={change} minLength={isRegister ? 8 : undefined} required />
          {error && <p className="text-sm text-red-400">{error}</p>}
          <button className="btn w-full">{isRegister ? 'Register' : 'Log in'}</button>
          <button type="button" className="w-full text-sm text-muted cursor-pointer" onClick={() => { setIsRegister(!isRegister); setError(''); }}>
            {isRegister ? 'Already have an account? Log in' : 'New here? Create an account'}
          </button>
        </form>
      </main>
      <Footer />
    </div>
  );
}
