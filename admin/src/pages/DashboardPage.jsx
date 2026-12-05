import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { adminRequest } from '../api/client.js';

const STATUSES = ['PLACED', 'CONFIRMED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'];

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadDashboard() {
    setLoading(true);
    setError('');
    try {
      const res = await adminRequest('/api/admin/stats');
      setStats(res.stats);
      setRecentOrders(res.recentOrders || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  async function handleStatusChange(orderId, status) {
    try {
      await adminRequest(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: { status },
      });
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1rem',
          marginBottom: '1.5rem',
        }}
      >
        <div>
          <h1 style={{ fontSize: '2rem' }}>Kitchen Operations</h1>
          <p style={{ margin: 0, color: 'var(--ink-secondary)' }}>
            Live revenue, incoming sweets orders, and stock health from MySQL.
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={loadDashboard}>
          <RefreshCw size={15} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: '1rem' }}>
          {error}
        </div>
      )}

      {loading || !stats ? (
        <p>Loading dashboard metrics...</p>
      ) : (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <span>Total Revenue</span>
              <strong className="tabular-nums">₹{Number(stats.totalRevenue || 0).toFixed(0)}</strong>
            </div>
            <div className="kpi-card">
              <span>Active Orders</span>
              <strong className="tabular-nums">{stats.activeOrders || 0}</strong>
            </div>
            <div className="kpi-card">
              <span>Delivered Orders</span>
              <strong className="tabular-nums">{stats.deliveredOrders || 0}</strong>
            </div>
            <div className="kpi-card">
              <span>Menu Items ({stats.lowStockProducts || 0} low stock)</span>
              <strong className="tabular-nums">{stats.totalProducts || 0}</strong>
            </div>
          </div>

          <section className="panel">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '1rem',
              }}
            >
              <h2 style={{ fontSize: '1.35rem' }}>Recent Orders</h2>
              <Link to="/orders" className="btn btn-secondary btn-sm">
                <span>Manage All Orders</span>
                <ArrowRight size={15} />
              </Link>
            </div>

            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Order Code</th>
                    <th>Customer</th>
                    <th>Payment</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Update Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map((order) => (
                    <tr key={order.id}>
                      <td>
                        <strong className="tabular-nums">{order.order_number}</strong>
                      </td>
                      <td>
                        <div>{order.shipping_name}</div>
                        <small style={{ color: 'var(--ink-secondary)' }}>{order.shipping_phone}</small>
                      </td>
                      <td>
                        {order.payment_method} · <small>{order.payment_status}</small>
                      </td>
                      <td className="tabular-nums">
                        <strong>₹{Number(order.total_amount).toFixed(0)}</strong>
                      </td>
                      <td>
                        <span className={`status-badge status-${order.status}`}>
                          {order.status.replaceAll('_', ' ')}
                        </span>
                      </td>
                      <td>
                        <select
                          className="select"
                          style={{ width: 'auto', minWidth: '165px' }}
                          value={order.status}
                          onChange={(e) => handleStatusChange(order.id, e.target.value)}
                          aria-label={`Change status for ${order.order_number}`}
                        >
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s.replaceAll('_', ' ')}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
