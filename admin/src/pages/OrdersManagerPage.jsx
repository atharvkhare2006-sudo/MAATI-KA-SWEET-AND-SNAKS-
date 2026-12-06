import { useCallback, useEffect, useState } from 'react';
import { Clock, Download, FileText, MessageCircle, Search } from 'lucide-react';
import { adminRequest } from '../api/client.js';
import {
  buildCustomerConfirmationWhatsAppUrl,
  computeOrderGst,
  downloadOrderBill,
} from '../utils/invoice.js';

const STATUSES = ['ALL', 'PLACED', 'CONFIRMED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'];

export default function OrdersManagerPage() {
  const [orders, setOrders] = useState([]);
  const [workload, setWorkload] = useState({ pendingCount: 0, estimatedMinutes: 25, estimatedDeliveryText: '25-35 mins' });
  const [etaDrafts, setEtaDrafts] = useState({});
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
      const list = res.orders || [];
      setOrders(list);
      if (res.workload) setWorkload(res.workload);
      const nextDrafts = {};
      list.forEach((o) => {
        nextDrafts[o.id] = o.estimated_delivery_text || res.workload?.estimatedDeliveryText || '25-35 mins';
      });
      setEtaDrafts(nextDrafts);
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

  async function updateStatus(orderId, newStatus, customEtaText) {
    setError('');
    setFeedback('');
    const etaText = customEtaText ?? etaDrafts[orderId];
    const parsedNum = Number.parseInt(String(etaText || '').replace(/\D+/g, ''), 10);
    try {
      const res = await adminRequest(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: {
          status: newStatus,
          estimatedDeliveryText: etaText,
          estimatedMinutes: Number.isFinite(parsedNum) && parsedNum > 0 ? parsedNum : undefined,
        },
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      if (res.workload) setWorkload(res.workload);
      setFeedback(
        `Updated ${res.order.order_number} to ${newStatus.replaceAll('_', ' ')} (ETA: ${res.order.estimated_delivery_text || etaText})`
      );
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <div className="admin-topbar-row">
        <div>
          <h1 style={{ fontSize: '2rem' }}>Orders, ETA &amp; GST Billing</h1>
          <p style={{ margin: 0, color: 'var(--ink-secondary)' }}>
            Update status, set workload-based ETA, download GST Tax Invoice PDFs, and send WhatsApp confirmations.
          </p>
        </div>
      </div>

      <div className="workload-banner">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <Clock size={20} color="var(--accent-terracotta)" />
          <div>
            <strong>
              Live Kitchen Workload: {workload.pendingCount} pending active{' '}
              {workload.pendingCount === 1 ? 'order' : 'orders'}
            </strong>
            <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
              Auto-recommended new-order ETA based on current kitchen queue:{' '}
              <strong>{workload.estimatedDeliveryText}</strong>
            </div>
          </div>
        </div>
        <span className="status-badge status-PREPARING tabular-nums">
          Suggested Queue ETA: {workload.estimatedDeliveryText}
        </span>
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
          {orders.map((order) => {
            const tax = computeOrderGst(order);
            const currentEta = etaDrafts[order.id] ?? order.estimated_delivery_text ?? workload.estimatedDeliveryText;
            return (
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
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <strong className="tabular-nums" style={{ fontSize: '1.15rem' }}>
                        {order.order_number}
                      </strong>
                      <span className="status-badge status-PAID">
                        <FileText size={12} /> {tax.invoiceNo}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                      {order.shipping_name} ({order.shipping_phone}) · {order.customer_email}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                    <span className={`status-badge status-${order.status}`}>
                      {order.status.replaceAll('_', ' ')}
                    </span>
                    <strong className="tabular-nums" style={{ fontSize: '1.08rem' }}>
                      ₹{tax.total.toFixed(0)}
                    </strong>
                    <select
                      className="select"
                      style={{ width: 'auto', minWidth: '170px' }}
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
                    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 250px), 1fr))',
                    gap: '1rem',
                    paddingTop: '0.85rem',
                    fontSize: '0.9rem',
                  }}
                >
                  <div>
                    <strong>Items Packed (HSN 21069099):</strong>
                    <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.15rem' }}>
                      {order.items.map((item) => (
                        <li key={item.id}>
                          {item.product_name} ({item.weight}) × {item.quantity} — ₹
                          {Number(item.total_price).toFixed(0)}
                        </li>
                      ))}
                    </ul>
                    <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                      Taxable: ₹{tax.taxable.toFixed(2)} · CGST 2.5%: ₹{tax.cgst.toFixed(2)} · SGST 2.5%: ₹
                      {tax.sgst.toFixed(2)}
                    </div>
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

                  <div>
                    <strong>Customer Confirmation &amp; ETA:</strong>
                    <div style={{ display: 'flex', gap: '0.45rem', marginTop: '0.4rem', flexWrap: 'wrap' }}>
                      <input
                        type="text"
                        className="input"
                        style={{ flex: '1 1 130px', padding: '0.45rem 0.65rem', fontSize: '0.84rem' }}
                        value={currentEta}
                        onChange={(e) => setEtaDrafts((prev) => ({ ...prev, [order.id]: e.target.value }))}
                        placeholder="e.g. 25-35 mins"
                        aria-label={`ETA for ${order.order_number}`}
                      />
                      <button
                        type="button"
                        className="btn btn-dark btn-sm"
                        onClick={() =>
                          updateStatus(
                            order.id,
                            order.status === 'PLACED' ? 'CONFIRMED' : order.status,
                            currentEta
                          )
                        }
                      >
                        {order.status === 'PLACED' ? 'Confirm + Set ETA' : 'Update ETA'}
                      </button>
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.6rem', flexWrap: 'wrap' }}>
                      <a
                        href={buildCustomerConfirmationWhatsAppUrl(order, currentEta)}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-whatsapp btn-sm"
                      >
                        <MessageCircle size={14} />
                        <span>Send WhatsApp ETA</span>
                      </a>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => downloadOrderBill(order)}
                      >
                        <Download size={14} />
                        <span>Download GST PDF</span>
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
