import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Languages, LogOut, Menu, Moon, PackageCheck, ShoppingBag, Sun, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { cart, setDrawerOpen } = useCart();
  const { lang, toggleLang, t } = useLanguage();
  const { isDark, toggleTheme } = useTheme();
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
            {t.navHome}
          </NavLink>
          <NavLink
            to="/menu"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            onClick={() => setMobileOpen(false)}
          >
            {t.navMenu}
          </NavLink>
          <NavLink
            to="/track"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            onClick={() => setMobileOpen(false)}
          >
            {t.navTrack}
          </NavLink>
          {user && (
            <>
              <NavLink
                to="/orders"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                onClick={() => setMobileOpen(false)}
              >
                {t.navOrders}
              </NavLink>
              <button
                type="button"
                className="nav-link mobile-only-signout"
                onClick={handleLogout}
              >
                {t.navSignOut}
              </button>
            </>
          )}
        </nav>

        <div className="header-actions">
          <button
            type="button"
            className="theme-switch-btn"
            onClick={toggleTheme}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {isDark ? <Sun size={16} /> : <Moon size={16} />}
            <span className="theme-switch-label">{isDark ? 'Light' : 'Dark'}</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm lang-toggle-btn"
            onClick={toggleLang}
            title={lang === 'en' ? 'Translate UI to Hindi' : 'Switch back to English'}
            aria-label={lang === 'en' ? 'Translate UI to Hindi' : 'Switch back to English'}
          >
            <Languages size={15} />
            <span>{lang === 'en' ? 'हिं' : 'EN'}</span>
          </button>

          <button
            type="button"
            className="cart-trigger"
            onClick={() => setDrawerOpen(true)}
            aria-label={`Open shopping bag with ${cart.itemCount} items`}
          >
            <ShoppingBag size={17} strokeWidth={2} />
            <span className="cart-trigger-label">{t.navBag}</span>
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
                className="btn btn-ghost btn-sm desktop-only-signout"
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut size={16} />
              </button>
            </div>
          ) : (
            <Link to="/login" className="btn btn-dark btn-sm header-signin-pill">
              <User size={15} />
              <span className="header-signin-label">{t.navSignIn}</span>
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
