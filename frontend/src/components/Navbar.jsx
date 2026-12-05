import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Menu, PackageCheck, ShoppingBag, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { cart, setDrawerOpen } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    setMobileOpen(false);
    navigate('/');
  }

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link to="/" className="brand-mark" onClick={() => setMobileOpen(false)}>
          <span className="brand-emblem" aria-hidden="true">
            MK
          </span>
          <span className="brand-text">
            <strong>Maati Ka</strong>
            <span>Sweets &amp; Snacks</span>
          </span>
        </Link>

        <nav className={`main-nav ${mobileOpen ? 'open' : ''}`} aria-label="Primary navigation">
          <NavLink
            to="/"
            end
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            onClick={() => setMobileOpen(false)}
          >
            Home
          </NavLink>
          <NavLink
            to="/menu"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            onClick={() => setMobileOpen(false)}
          >
            Menu
          </NavLink>
          <NavLink
            to="/track"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            onClick={() => setMobileOpen(false)}
          >
            Track Order
          </NavLink>
          {user && (
            <NavLink
              to="/orders"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setMobileOpen(false)}
            >
              My Orders
            </NavLink>
          )}
        </nav>

        <div className="header-actions">
          <button
            type="button"
            className="cart-trigger"
            onClick={() => setDrawerOpen(true)}
            aria-label={`Open shopping bag with ${cart.itemCount} items`}
          >
            <ShoppingBag size={18} strokeWidth={1.9} />
            <span>Bag</span>
            <span className="cart-count-pill tabular-nums">{cart.itemCount}</span>
          </button>

          {user ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Link
                to="/orders"
                className="btn btn-secondary btn-sm header-user-pill"
                title="View your orders"
              >
                <PackageCheck size={16} />
                <span>{user.name.split(' ')[0]}</span>
              </Link>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut size={16} />
              </button>
            </div>
          ) : (
            <Link to="/login" className="btn btn-dark btn-sm">
              <User size={16} />
              <span>Sign In</span>
            </Link>
          )}

          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
    </header>
  );
}
