import { Link } from 'react-router-dom';

export default function Footer({ loggedIn }) {
  return (
    <footer className="site-footer">
      <div><h3 className="font-bold text-lg mb-1">Company</h3><Link to={loggedIn ? '/' : '/home'}>Home</Link>{loggedIn && <Link to="/market">Marketplace</Link>}</div>
      <div><h3 className="font-bold text-lg mb-1">{loggedIn ? 'Your account' : 'Subscription'}</h3>
        {loggedIn ? <><Link to="/sell">Sell an item</Link><Link to="/profile">Profile</Link></> : <><Link to="/register">Register</Link><Link to="/login">Log in</Link></>}
      </div>
    </footer>
  );
}
