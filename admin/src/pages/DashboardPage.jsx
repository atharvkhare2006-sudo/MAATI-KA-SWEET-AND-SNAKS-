import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Download, MessageCircle, RefreshCw } from 'lucide-react';
import { adminRequest } from '../api/client.js';
import { buildCustomerConfirmationWhatsAppUrl, downloadOrderBill } from '../utils/invoice.js';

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
      <div className="admin-topbar-row">
        <div>
          <h1 style={{ fontSize: '2rem' }}>Kitchen Operations</h1>
          <p style={{ margin: 0, color: 'var(--ink-secondary)' }}>
            Live revenue, incoming sweets orders, workload ETA queue, and GST billing.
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
              <span>Active Kitchen Queue</span>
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
                flexWrap: 'wrap',
                gap: '0.75rem',
                marginBottom: '1rem',
              }}
            >
              <h2 style={{ fontSize: '1.35rem' }}>Recent Orders</h2>
              <Link to="/orders" className="btn btn-secondary btn-sm">
                <span>Manage All Orders &amp; ETA</span>
                <ArrowRight size={15} />
              </Link>
            </div>

            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Order &amp; Invoice</th>
                    <th>Customer</th>
                    <th>Payment</th>
                    <th>ETA</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Quick Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map((order) => (
                    <tr key={order.id}>
                      <td>
                        <strong className="tabular-nums">{order.order_number}</strong>
                        <div style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>
                          {order.invoice_number || order.order_number.replace(/^MK-/, 'INV-')}
                        </div>
                      </td>
                      <td>
                        <div>{order.shipping_name}</div>
                        <small style={{ color: 'var(--ink-secondary)' }}>{order.shipping_phone}</small>
                      </td>
                      <td>
                        {order.payment_method} · <small>{order.payment_status}</small>
                      </td>
                      <td className="tabular-nums" style={{ fontSize: '0.84rem' }}>
                        {order.estimated_delivery_text || '25-35 mins'}
                      </td>
                      <td className="tabular-nums">
                        <strong>₹{Number(order.total_amount).toFixed(0)}</strong>
                      </td>
                      <td>
                        <select
                          className="select"
                          style={{ width: 'auto', minWidth: '155px' }}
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
                      <td>
                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                          <a
                            href={buildCustomerConfirmationWhatsAppUrl(order)}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-whatsapp btn-sm"
                            title="Confirm customer via WhatsApp with ETA"
                          >
                            <MessageCircle size={13} /> WA
                          </a>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => downloadOrderBill(order)}
                            title="Download GST Tax Invoice PDF"
                          >
                            <Download size={13} /> PDF
                          </button>
                        </div>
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
