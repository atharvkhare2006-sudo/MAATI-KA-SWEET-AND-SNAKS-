import { useState } from 'react';
import { BrowserRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import {
  ExternalLink,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  PackageCheck,
  Tag,
  UtensilsCrossed,
} from 'lucide-react';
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

  function handleLogout() {
    localStorage.removeItem('maati_admin_token');
    localStorage.removeItem('maati_admin_user');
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
              <span>Orders &amp; Status</span>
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
              href="http://localhost:5173"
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
