import { useState } from 'react';
import { Moon, ShieldCheck, Sparkles, Sun } from 'lucide-react';
import { adminRequest } from '../api/client.js';

export default function AdminLoginPage({ onLogin, theme, onToggleTheme }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await adminRequest('/api/auth/admin-login', {
        method: 'POST',
        token: '',
        body: { email, password },
      });
      localStorage.setItem('maati_admin_token', res.token);
      localStorage.setItem('maati_admin_user', JSON.stringify(res.user));
      onLogin(res.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function fillDemoAdmin() {
    setEmail('admin@maatika.in');
    setPassword('Admin@123');
  }

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '1.5rem' }}>
      <div className="panel" style={{ width: 'min(440px, 100%)', padding: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.7rem', marginBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
            <span className="admin-emblem">MK</span>
            <div>
              <h1 style={{ fontSize: '1.45rem' }}>Maati Ka Admin Desk</h1>
              <span style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                Kitchen Catalog, Orders &amp; Label Studio
              </span>
            </div>
          </div>
          {onToggleTheme && (
            <button
              type="button"
              className="theme-toggle-pill"
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            </button>
          )}
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: '1rem' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="admin-email">Operator Email</label>
            <input
              id="admin-email"
              type="email"
              className="input"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@maatika.in"
            />
          </div>

          <div className="field">
            <label htmlFor="admin-password">Password</label>
            <input
              id="admin-password"
              type="password"
              className="input"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter admin password"
            />
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
            <ShieldCheck size={17} />
            <span>{loading ? 'Verifying...' : 'Sign In to Admin'}</span>
          </button>
        </form>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          style={{ width: '100%', marginTop: '0.75rem' }}
          onClick={fillDemoAdmin}
        >
          <Sparkles size={15} />
          <span>Fill Demo Admin (admin@maatika.in)</span>
        </button>
      </div>
    </div>
  );
}
