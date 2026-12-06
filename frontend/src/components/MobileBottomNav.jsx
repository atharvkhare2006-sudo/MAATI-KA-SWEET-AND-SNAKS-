import { NavLink } from 'react-router-dom';
import { Home, MapPin, PackageCheck, ShoppingBag, UtensilsCrossed } from 'lucide-react';
import { useCart } from '../context/CartContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function MobileBottomNav() {
  const { cart, setDrawerOpen } = useCart();
  const { user } = useAuth();

  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile quick navigation">
      <NavLink to="/" end className={({ isActive }) => `mobile-bnav-item ${isActive ? 'active' : ''}`}>
        <Home size={19} />
        <span>Home</span>
      </NavLink>

      <NavLink to="/menu" className={({ isActive }) => `mobile-bnav-item ${isActive ? 'active' : ''}`}>
        <UtensilsCrossed size={19} />
        <span>Menu</span>
      </NavLink>

      <button
        type="button"
        className="mobile-bnav-item"
        onClick={() => setDrawerOpen(true)}
        aria-label={`Open bag with ${cart.itemCount} items`}
      >
        <span className="mobile-bnav-center">
          <ShoppingBag size={20} />
          {cart.itemCount > 0 && (
            <span className="mobile-bnav-badge tabular-nums">{cart.itemCount}</span>
          )}
        </span>
      </button>

      <NavLink to="/track" className={({ isActive }) => `mobile-bnav-item ${isActive ? 'active' : ''}`}>
        <MapPin size={19} />
        <span>Track</span>
      </NavLink>

      <NavLink
        to={user ? '/orders' : '/login'}
        className={({ isActive }) => `mobile-bnav-item ${isActive ? 'active' : ''}`}
      >
        <PackageCheck size={19} />
        <span>{user ? 'Orders' : 'Sign In'}</span>
      </NavLink>
    </nav>
  );
}
