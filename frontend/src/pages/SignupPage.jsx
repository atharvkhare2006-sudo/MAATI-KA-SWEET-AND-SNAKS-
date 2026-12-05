import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';

export default function SignupPage() {
  const { signup } = useAuth();
  const { refreshCart } = useCart();
  const [searchParams] = useSearchParams();
  const rawRedirect = searchParams.get('redirect') || '/menu';
  const redirect = rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') ? rawRedirect : '/menu';
  const navigate = useNavigate();

  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await signup(form);
      await refreshCart();
      navigate(redirect, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="section-block">
      <div className="container" style={{ maxWidth: '480px' }}>
        <div className="panel" style={{ padding: '2rem' }}>
          <h1 style={{ fontSize: '2rem', marginBottom: '0.45rem' }}>Create Your Account</h1>
          <p style={{ color: 'var(--ink-secondary)', marginBottom: '1.5rem' }}>
            Sign up in seconds for quick checkout and real-time order tracking.
          </p>

          {error && (
            <div className="alert alert-error" style={{ marginBottom: '1rem' }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="field-group">
              <label htmlFor="signup-name">Full Name</label>
              <input
                id="signup-name"
                className="input"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Priya Deshmukh"
              />
            </div>

            <div className="field-group">
              <label htmlFor="signup-email">Email Address</label>
              <input
                id="signup-email"
                type="email"
                className="input"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="priya@example.com"
              />
            </div>

            <div className="field-group">
              <label htmlFor="signup-phone">Mobile Number</label>
              <input
                id="signup-phone"
                className="input"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="9876543210"
              />
            </div>

            <div className="field-group">
              <label htmlFor="signup-password">Password (min 6 chars)</label>
              <input
                id="signup-password"
                type="password"
                className="input"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Create a secure password"
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', marginTop: '0.4rem' }}
              disabled={loading}
            >
              <UserPlus size={17} />
              <span>{loading ? 'Creating Account...' : 'Sign Up'}</span>
            </button>
          </form>

          <p
            style={{
              marginTop: '1.35rem',
              textAlign: 'center',
              fontSize: '0.92rem',
              color: 'var(--ink-secondary)',
            }}
          >
            Already registered?{' '}
            <Link
              to={`/login?redirect=${encodeURIComponent(redirect)}`}
              style={{ color: 'var(--accent-terracotta)', fontWeight: 700 }}
            >
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
