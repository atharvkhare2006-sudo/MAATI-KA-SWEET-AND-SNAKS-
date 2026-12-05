import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { LogIn, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';

export default function LoginPage() {
  const { login } = useAuth();
  const { refreshCart } = useCart();
  const [searchParams] = useSearchParams();
  const rawRedirect = searchParams.get('redirect') || '/menu';
  const redirect = rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') ? rawRedirect : '/menu';
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      await refreshCart();
      navigate(redirect, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function fillDemoCustomer() {
    setEmail('aarav@maatika.in');
    setPassword('Sweet@123');
  }

  return (
    <main className="section-block">
      <div className="container" style={{ maxWidth: '480px' }}>
        <div className="panel" style={{ padding: '2rem' }}>
          <h1 style={{ fontSize: '2rem', marginBottom: '0.45rem' }}>Welcome Back</h1>
          <p style={{ color: 'var(--ink-secondary)', marginBottom: '1.5rem' }}>
            Sign in to view your saved addresses, sweet bag, and live order tracking.
          </p>

          {error && (
            <div className="alert alert-error" style={{ marginBottom: '1rem' }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="field-group">
              <label htmlFor="login-email">Email Address</label>
              <input
                id="login-email"
                type="email"
                className="input"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>

            <div className="field-group">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type="password"
                className="input"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', marginTop: '0.4rem' }}
              disabled={loading}
            >
              <LogIn size={17} />
              <span>{loading ? 'Signing in...' : 'Sign In'}</span>
            </button>
          </form>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ width: '100%', marginTop: '0.85rem' }}
            onClick={fillDemoCustomer}
          >
            <Sparkles size={15} />
            <span>Fill Demo Customer (aarav@maatika.in)</span>
          </button>

          <p
            style={{
              marginTop: '1.35rem',
              textAlign: 'center',
              fontSize: '0.92rem',
              color: 'var(--ink-secondary)',
            }}
          >
            New to Maati Ka?{' '}
            <Link
              to={`/signup?redirect=${encodeURIComponent(redirect)}`}
              style={{ color: 'var(--accent-terracotta)', fontWeight: 700 }}
            >
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
