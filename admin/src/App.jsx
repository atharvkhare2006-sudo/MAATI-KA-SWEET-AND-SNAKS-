import { useEffect, useRef, useState } from 'react';
import { BrowserRouter, Link, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import {
  BellRing,
  ExternalLink,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  PackageCheck,
  Tag,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { adminRequest } from './api/client.js';
import AdminLoginPage from './pages/AdminLoginPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import OrdersManagerPage from './pages/OrdersManagerPage.jsx';
import ProductsManagerPage from './pages/ProductsManagerPage.jsx';
import CategoriesManagerPage from './pages/CategoriesManagerPage.jsx';
import LabelStudioPage from './pages/LabelStudioPage.jsx';

export default function App() {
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
    return <AdminLoginPage onLogin={setAdminUser} />;
  }

  return (
    <BrowserRouter>
      <div className="admin-layout">
        <aside className="admin-sidebar no-print">
          <div className="admin-brand">
            <span className="admin-emblem">MK</span>
            <div>
              <strong style={{ display: 'block', fontFamily: 'var(--font-display)', fontSize: '1.1rem' }}>
                Maati Ka
              </strong>
              <span style={{ fontSize: '0.76rem', color: '#CBBBAE' }}>Kitchen Admin</span>
            </div>
          </div>

          <nav className="admin-nav" aria-label="Admin sections">
            <NavLink to="/" end className={({ isActive }) => `admin-link ${isActive ? 'active' : ''}`}>
              <LayoutDashboard size={18} />
              <span>Overview</span>
            </NavLink>
            <NavLink to="/orders" className={({ isActive }) => `admin-link ${isActive ? 'active' : ''}`}>
              <PackageCheck size={18} />
              <span style={{ flex: 1 }}>Orders &amp; Status</span>
              {pendingOrdersCount > 0 && (
                <span
                  className="tabular-nums"
                  style={{
                    background: '#F4B844',
                    color: '#1E1713',
                    padding: '0.1rem 0.48rem',
                    borderRadius: '999px',
                    fontSize: '0.75rem',
                    fontWeight: 800,
                  }}
                >
                  {pendingOrdersCount}
                </span>
              )}
            </NavLink>
            <NavLink to="/products" className={({ isActive }) => `admin-link ${isActive ? 'active' : ''}`}>
              <UtensilsCrossed size={18} />
              <span>Menu Items</span>
            </NavLink>
            <NavLink to="/categories" className={({ isActive }) => `admin-link ${isActive ? 'active' : ''}`}>
              <FolderKanban size={18} />
              <span>Categories</span>
            </NavLink>
            <NavLink to="/labels" className={({ isActive }) => `admin-link ${isActive ? 'active' : ''}`}>
              <Tag size={18} />
              <span>Box Label Studio</span>
            </NavLink>
          </nav>

          <div style={{ marginTop: 'auto', display: 'grid', gap: '0.5rem' }}>
            <a
              href={import.meta.env.VITE_STORE_URL || 'http://localhost:5173'}
              target="_blank"
              rel="noreferrer"
              className="admin-link"
              style={{ border: '1px solid rgba(250,246,240,0.16)' }}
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
                background: '#1E1713',
                color: '#FAF6F0',
                padding: '0.9rem 1.2rem',
                borderRadius: '10px',
                marginBottom: '1.25rem',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <BellRing size={19} color="#F4B844" />
                <span>
                  New Order Arrived: <strong className="tabular-nums">{newOrderAlert.order_number}</strong>{' '}
                  from <strong>{newOrderAlert.shipping_name}</strong> (₹
                  {Number(newOrderAlert.total_amount).toFixed(0)} · {newOrderAlert.payment_method})
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Link
                  to="/orders"
                  className="btn btn-primary btn-sm"
                  onClick={() => setNewOrderAlert(null)}
                >
                  Open Order
                </Link>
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
