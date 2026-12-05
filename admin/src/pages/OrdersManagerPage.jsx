import { useCallback, useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { adminRequest } from '../api/client.js';

const STATUSES = ['ALL', 'PLACED', 'CONFIRMED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'];

export default function OrdersManagerPage() {
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (search.trim()) params.set('search', search.trim());
      const res = await adminRequest(`/api/admin/orders?${params.toString()}`);
      setOrders(res.orders || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    const timer = setTimeout(loadOrders, 150);
    return () => clearTimeout(timer);
  }, [loadOrders]);

  async function updateStatus(orderId, newStatus) {
    setError('');
    setFeedback('');
    try {
      const res = await adminRequest(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: { status: newStatus },
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      setFeedback(`Updated ${res.order.order_number} to ${newStatus.replaceAll('_', ' ')}`);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <div style={{ marginBottom: '1.25rem' }}>
        <h1 style={{ fontSize: '2rem' }}>Orders &amp; Tracking Control</h1>
        <p style={{ margin: 0, color: 'var(--ink-secondary)' }}>
          Any status update here updates the customer&apos;s live tracking timeline immediately.
        </p>
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: '1rem' }}>
          {error}
        </div>
      )}
      {feedback && (
        <div className="alert alert-success" style={{ marginBottom: '1rem' }}>
          {feedback}
        </div>
      )}

      <div className="panel" style={{ marginBottom: '1.25rem', display: 'grid', gap: '1rem' }}>
        <div style={{ position: 'relative' }}>
          <Search
            size={16}
            style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-secondary)' }}
          />
          <input
            type="search"
            className="input"
            style={{ paddingLeft: '2.4rem' }}
            placeholder="Search by order number (MK-...), customer name, or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
          {STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              className={`btn btn-sm ${statusFilter === s ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setStatusFilter(s)}
            >
              {s.replaceAll('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <p>Loading orders...</p>
      ) : orders.length === 0 ? (
        <div className="panel">No orders found matching this filter.</div>
      ) : (
        <div style={{ display: 'grid', gap: '1rem' }}>
          {orders.map((order) => (
            <article key={order.id} className="panel">
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.85rem',
                  paddingBottom: '0.85rem',
                  borderBottom: '1px solid var(--border)',
                }}
              >
                <div>
                  <strong className="tabular-nums" style={{ fontSize: '1.15rem' }}>
                    {order.order_number}
                  </strong>
                  <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                    {order.shipping_name} ({order.shipping_phone}) · {order.customer_email}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <span className={`status-badge status-${order.status}`}>
                    {order.status.replaceAll('_', ' ')}
                  </span>
                  <strong className="tabular-nums">₹{Number(order.total_amount).toFixed(0)}</strong>
                  <select
                    className="select"
                    style={{ width: 'auto', minWidth: '175px' }}
                    value={order.status}
                    onChange={(e) => updateStatus(order.id, e.target.value)}
                  >
                    {STATUSES.filter((s) => s !== 'ALL').map((s) => (
                      <option key={s} value={s}>
                        {s.replaceAll('_', ' ')}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                  gap: '1rem',
                  paddingTop: '0.85rem',
                  fontSize: '0.9rem',
                }}
              >
                <div>
                  <strong>Items Packed:</strong>
                  <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.15rem' }}>
                    {order.items.map((item) => (
                      <li key={item.id}>
                        {item.product_name} ({item.weight}) × {item.quantity} — ₹
                        {Number(item.total_price).toFixed(0)}
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <strong>Delivery Address &amp; Payment:</strong>
                  <p style={{ margin: '0.35rem 0 0', color: 'var(--ink-secondary)' }}>
                    {order.shipping_address}
                    <br />
                    Payment: <strong>{order.payment_method}</strong> ({order.payment_status})
                    {order.razorpay_payment_id && (
                      <>
                        <br />
                        Ref / UTR: <code className="tabular-nums">{order.razorpay_payment_id}</code>
                      </>
                    )}
                    {order.notes && (
                      <>
                        <br />
                        Notes: <em>{order.notes}</em>
                      </>
                    )}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
