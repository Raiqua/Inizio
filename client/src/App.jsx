import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './Layout';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Marketplace from './pages/Marketplace';
import Product from './pages/Product';
import Sell from './pages/Sell';
import Chat from './pages/Chat';
import Swaps from './pages/Swaps';
import Profile from './pages/Profile';
import Admin from './pages/Admin';
import Home from './pages/Home';

const Private = ({ children }) => (localStorage.getItem('token') ? children : <Navigate to="/home" />);
const Guest = ({ children }) => (localStorage.getItem('token') ? <Navigate to="/" /> : children);

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/home" element={<Guest><Home /></Guest>} />
        <Route path="/login" element={<Guest><Auth /></Guest>} />
        <Route path="/register" element={<Guest><Auth /></Guest>} />
        <Route element={<Private><Layout /></Private>}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/market" element={<Marketplace />} />
          <Route path="/product/:id" element={<Product />} />
          <Route path="/sell" element={<Sell />} />
          <Route path="/sell/:id" element={<Sell />} />
          <Route path="/chat" element={<Chat />} />
          <Route path="/chat/:id" element={<Chat />} />
          <Route path="/swaps" element={<Swaps />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/admin" element={<Admin />} />
        </Route>
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  );
}
