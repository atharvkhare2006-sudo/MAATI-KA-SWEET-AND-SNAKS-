import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Download, Package } from 'lucide-react';
import { apiRequest, resolveImageUrl } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { downloadOrderBill } from '../utils/invoice.js';

export default function MyOrdersPage() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) {
      navigate('/login?redirect=/orders', { replace: true });
      return;
    }

    apiRequest('/api/orders/my', { token })
      .then((res) => setOrders(res.orders || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [token, navigate]);

  return (
    <main className="section-block">
      <div className="container">
        <div className="section-header">
          <div>
            <h1>My Orders</h1>
            <p>Review past mithai boxes and track active deliveries.</p>
          </div>
          <Link to="/menu" className="btn btn-primary btn-sm">
            Order Again
          </Link>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <p style={{ color: 'var(--ink-secondary)' }}>Loading your orders...</p>
        ) : orders.length === 0 ? (
          <div className="panel" style={{ textAlign: 'center', padding: '3rem' }}>
            <Package size={36} color="var(--accent-terracotta)" style={{ marginInline: 'auto', marginBottom: '0.8rem' }} />
            <h2 style={{ fontSize: '1.5rem', marginBottom: '0.45rem' }}>No orders placed yet</h2>
            <p style={{ color: 'var(--ink-secondary)', marginInline: 'auto', marginBottom: '1.2rem' }}>
              Place your first order from our menu and track it step-by-step here.
            </p>
            <Link to="/menu" className="btn btn-primary">
              Browse Menu
            </Link>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '1.15rem' }}>
            {orders.map((order) => (
              <article key={order.id} className="panel">
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.75rem',
                    paddingBottom: '0.9rem',
                    borderBottom: '1px solid var(--border-hairline)',
                  }}
                >
                  <div>
                    <strong className="tabular-nums" style={{ fontFamily: 'var(--font-display)', fontSize: '1.18rem' }}>
                      {order.order_number}
                    </strong>
                    <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                      Placed on {new Date(order.created_at).toLocaleString()} · {order.payment_method} (
                      {order.payment_status})
                      {order.estimated_delivery_text ? ` · ETA: ${order.estimated_delivery_text}` : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span className={`status-badge status-${order.status}`}>
                      {order.status.replaceAll('_', ' ')}
                    </span>
                    <strong className="tabular-nums" style={{ fontSize: '1.12rem' }}>
                      ₹{Number(order.total_amount).toFixed(0)}
                    </strong>
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '1rem',
                    paddingTop: '1rem',
                  }}
                >
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem' }}>
                    {order.items.map((item) => (
                      <div
                        key={item.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.55rem',
                          background: 'var(--bg-canvas)',
                          padding: '0.4rem 0.7rem 0.4rem 0.4rem',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid var(--border-hairline)',
                        }}
                      >
                        <img
                          src={resolveImageUrl(item.product_image)}
                          alt={item.product_name}
                          style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '4px' }}
                        />
                        <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>
                          {item.product_name} × {item.quantity}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => downloadOrderBill(order)}
                    >
                      <Download size={15} />
                      <span>Download GST PDF</span>
                    </button>
                    <Link to={`/track/${order.order_number}`} className="btn btn-dark btn-sm">
                      <span>Track Live</span>
                      <ArrowRight size={15} />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
