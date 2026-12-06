import { useEffect, useRef, useState } from 'react';
import { BrowserRouter, Link, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import {
  BellRing,
  ExternalLink,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Moon,
  PackageCheck,
  Sun,
  Tag,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { adminRequest } from './api/client.js';
import { buildCustomerConfirmationWhatsAppUrl } from './utils/invoice.js';
import AdminLoginPage from './pages/AdminLoginPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import OrdersManagerPage from './pages/OrdersManagerPage.jsx';
import ProductsManagerPage from './pages/ProductsManagerPage.jsx';
import CategoriesManagerPage from './pages/CategoriesManagerPage.jsx';
import LabelStudioPage from './pages/LabelStudioPage.jsx';

function playOrderChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // Browser autoplay policies may mute chime until interaction
  }
}

export default function App() {
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('maati_admin_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('maati_admin_theme', theme);
  }, [theme]);

  function toggleTheme() {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }

  const [adminUser, setAdminUser] = useState(() => {
    try {
      const saved = localStorage.getItem('maati_admin_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [newOrderAlert, setNewOrderAlert] = useState(null);
  const [pendingOrdersCount, setPendingOrdersCount] = useState(0);
  const lastSeenOrderId = useRef(null);

  useEffect(() => {
    if (!adminUser) return;
    let active = true;

    async function pollRecentOrders() {
      try {
        const res = await adminRequest('/api/admin/stats');
        if (!active) return;
        setPendingOrdersCount(Number(res.stats?.activeOrders || 0));
        const newest = res.recentOrders?.[0];
        if (newest) {
          if (lastSeenOrderId.current !== null && newest.id > lastSeenOrderId.current) {
            setNewOrderAlert(newest);
            playOrderChime();
          }
          lastSeenOrderId.current = newest.id;
        }
      } catch {
        // Ignore transient poll errors
      }
    }

    pollRecentOrders();
    const timer = setInterval(pollRecentOrders, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [adminUser]);

  function handleLogout() {
    localStorage.removeItem('maati_admin_token');
    localStorage.removeItem('maati_admin_user');
    lastSeenOrderId.current = null;
    setAdminUser(null);
  }

  if (!adminUser) {
    return <AdminLoginPage onLogin={setAdminUser} theme={theme} onToggleTheme={toggleTheme} />;
  }

  return (
    <BrowserRouter>
      <div className="admin-layout">
        <aside className="admin-sidebar no-print">
          <div className="admin-brand">
            <div className="admin-brand-left">
              <span className="admin-emblem">MK</span>
              <div>
                <strong style={{ display: 'block', fontFamily: 'var(--font-display)', fontSize: '1.1rem' }}>
                  Maati Ka
                </strong>
                <span style={{ fontSize: '0.75rem', color: '#B8BECB' }}>Kitchen Admin</span>
              </div>
            </div>

            <button
              type="button"
              className="theme-toggle-pill"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
          </div>

          <nav className="admin-nav" aria-label="Admin sections">
            <NavLink to="/" end className={({ isActive }) => `admin-link ${isActive ? 'active' : ''}`}>
              <LayoutDashboard size={17} />
              <span>Overview</span>
            </NavLink>
            <NavLink to="/orders" className={({ isActive }) => `admin-link ${isActive ? 'active' : ''}`}>
              <PackageCheck size={17} />
              <span style={{ flex: 1 }}>Orders &amp; ETA</span>
              {pendingOrdersCount > 0 && (
                <span
                  className="tabular-nums"
                  style={{
                    background: '#FFB800',
                    color: '#111114',
                    padding: '0.1rem 0.48rem',
                    borderRadius: '999px',
                    fontSize: '0.74rem',
                    fontWeight: 800,
                  }}
                >
                  {pendingOrdersCount}
                </span>
              )}
            </NavLink>
            <NavLink to="/products" className={({ isActive }) => `admin-link ${isActive ? 'active' : ''}`}>
              <UtensilsCrossed size={17} />
              <span>Menu Items</span>
            </NavLink>
            <NavLink to="/categories" className={({ isActive }) => `admin-link ${isActive ? 'active' : ''}`}>
              <FolderKanban size={17} />
              <span>Categories</span>
            </NavLink>
            <NavLink to="/labels" className={({ isActive }) => `admin-link ${isActive ? 'active' : ''}`}>
              <Tag size={17} />
              <span>Box Label Studio</span>
            </NavLink>
          </nav>

          <div className="admin-sidebar-footer">
            <div className="admin-helpline-box">
              Admin WhatsApp Alert No:
              <strong style={{ display: 'block', color: '#FFFFFF', marginTop: 2 }}>+91 92383 93961</strong>
            </div>

            <a
              href={import.meta.env.VITE_STORE_URL || 'http://localhost:5173'}
              target="_blank"
              rel="noreferrer"
              className="admin-link"
              style={{ border: '1px solid rgba(255,255,255,0.16)' }}
            >
              <ExternalLink size={16} />
              <span>Open Customer Store</span>
            </a>
            <button
              type="button"
              onClick={handleLogout}
              className="admin-link"
              style={{ border: 'none', background: 'transparent', cursor: 'pointer', textAlign: 'left' }}
            >
              <LogOut size={16} />
              <span>Sign Out ({adminUser.name.split(' ')[0]})</span>
            </button>
          </div>
        </aside>

        <main className="admin-main">
          {newOrderAlert && (
            <div
              className="no-print"
              role="status"
              style={{
                background: '#111114',
                color: '#FFFFFF',
                padding: '0.9rem 1.15rem',
                borderRadius: '14px',
                marginBottom: '1.25rem',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                border: '1px solid #E85021',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <BellRing size={19} color="#FFB800" />
                <span>
                  New Order Placed: <strong className="tabular-nums">{newOrderAlert.order_number}</strong>{' '}
                  from <strong>{newOrderAlert.shipping_name}</strong> (₹
                  {Number(newOrderAlert.total_amount).toFixed(0)} · {newOrderAlert.payment_method})
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                <Link
                  to="/orders"
                  className="btn btn-primary btn-sm"
                  onClick={() => setNewOrderAlert(null)}
                >
                  Manage Order &amp; ETA
                </Link>
                <a
                  href={buildCustomerConfirmationWhatsAppUrl(newOrderAlert)}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-whatsapp btn-sm"
                >
                  <MessageCircle size={14} /> Confirm Customer
                </a>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setNewOrderAlert(null)}
                  aria-label="Dismiss alert"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          )}

          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/orders" element={<OrdersManagerPage />} />
            <Route path="/products" element={<ProductsManagerPage />} />
            <Route path="/categories" element={<CategoriesManagerPage />} />
            <Route path="/labels" element={<LabelStudioPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
