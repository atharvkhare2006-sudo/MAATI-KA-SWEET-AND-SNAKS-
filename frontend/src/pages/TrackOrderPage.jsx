import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, ChefHat, Download, MessageCircle, PackageCheck, Printer, Search, Truck, XCircle } from 'lucide-react';
import { apiRequest, resolveImageUrl } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import { buildAdminWhatsAppUrl, downloadOrderBill, printOrderBill } from '../utils/invoice.js';

const STAGES = [
  { key: 'PLACED', labelKey: 'stagePLACED', icon: PackageCheck, detail: 'Received at Pune kitchen desk' },
  { key: 'CONFIRMED', labelKey: 'stageCONFIRMED', icon: CheckCircle2, detail: 'Ingredients & batch scheduled' },
  { key: 'PREPARING', labelKey: 'stagePREPARING', icon: ChefHat, detail: 'Handcrafted & packed airtight' },
  { key: 'OUT_FOR_DELIVERY', labelKey: 'stageOUT_FOR_DELIVERY', icon: Truck, detail: 'Dispatched with courier' },
  { key: 'DELIVERED', labelKey: 'stageDELIVERED', icon: CheckCircle2, detail: 'Enjoy fresh Maati Ka mithai!' },
];

export default function TrackOrderPage() {
  const { orderNumber } = useParams();
  const { token } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();

  const [lookupInput, setLookupInput] = useState(orderNumber || '');
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(Boolean(orderNumber));
  const [error, setError] = useState('');

  useEffect(() => {
    setLookupInput(orderNumber || '');
    if (!orderNumber) {
      setOrder(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    apiRequest(`/api/orders/track/${encodeURIComponent(orderNumber)}`, { token })
      .then((res) => setOrder(res.order))
      .catch((err) => {
        setOrder(null);
        setError(err.message);
      })
      .finally(() => setLoading(false));
  }, [orderNumber, token]);

  function handleSearch(e) {
    e.preventDefault();
    if (!lookupInput.trim()) return;
    navigate(`/track/${encodeURIComponent(lookupInput.trim().toUpperCase())}`);
  }

  const activeIndex = order ? STAGES.findIndex((s) => s.key === order.status) : -1;

  return (
    <main className="section-block">
      <div className="container">
        <div style={{ maxWidth: '720px', marginBottom: '2rem' }}>
          <h1 style={{ fontSize: 'clamp(2rem, 3.5vw, 2.8rem)', marginBottom: '0.5rem' }}>
            {t.liveTrackingTitle}
          </h1>
          <p style={{ color: 'var(--ink-secondary)', marginBottom: '1.25rem' }}>
            {t.liveTrackingDesc}
          </p>

          <form
            onSubmit={handleSearch}
            style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'center' }}
          >
            <div style={{ position: 'relative', flex: '1 1 280px' }}>
              <Search
                size={17}
                style={{
                  position: 'absolute',
                  left: '0.9rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--ink-muted)',
                }}
              />
              <input
                type="text"
                className="input"
                style={{ paddingLeft: '2.5rem' }}
                placeholder="Enter order code, e.g. MK-261205-1001"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                aria-label="Order tracking code"
              />
            </div>
            <button type="submit" className="btn btn-primary">
              Track Order
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => navigate('/track/MK-261205-1001')}
            >
              Demo: MK-261205-1001
            </button>
          </form>
        </div>

        {location.state?.justPlaced && order && (
          <div
            className="alert alert-success"
            style={{
              marginBottom: '1.5rem',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.85rem',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
              <CheckCircle2 size={18} />
              <span>
                Order <strong>{order.order_number}</strong> placed! Sent directly to Maati Ka Kitchen
                Admin Desk.
              </span>
            </span>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-dark btn-sm"
                onClick={() => downloadOrderBill(order)}
              >
                <Download size={15} />
                <span>Download Bill</span>
              </button>
              <a
                href={buildAdminWhatsAppUrl(order)}
                target="_blank"
                rel="noreferrer"
                className="btn btn-primary btn-sm"
              >
                <MessageCircle size={15} />
                <span>Send on Admin WhatsApp</span>
              </a>
            </div>
          </div>
        )}

        {error && <div className="alert alert-error">{error}</div>}
        {loading && <p style={{ color: 'var(--ink-secondary)' }}>Checking order status...</p>}

        {order && (
          <div className="panel" style={{ padding: '1.75rem' }}>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '1rem',
                paddingBottom: '1.1rem',
                borderBottom: '1px solid var(--border-hairline)',
              }}
            >
              <div>
                <h2 className="tabular-nums" style={{ fontSize: '1.6rem' }}>
                  Order {order.order_number}
                </h2>
                <span style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                  Placed {new Date(order.created_at).toLocaleString()} · {order.payment_method} (
                  {order.payment_status})
                </span>
              </div>
              <span className={`status-badge status-${order.status}`} style={{ fontSize: '0.88rem' }}>
                {order.status.replaceAll('_', ' ')}
              </span>
            </div>

            {order.status === 'CANCELLED' ? (
              <div className="alert alert-error" style={{ marginBlock: '1.5rem' }}>
                <XCircle size={18} />
                <span>This order was cancelled. Reach out to Maati Ka kitchen desk for support.</span>
              </div>
            ) : (
              <div className="tracker-steps" aria-label="Order fulfillment stages">
                {STAGES.map((stage, idx) => {
                  const Icon = stage.icon;
                  const isDone = idx < activeIndex || order.status === 'DELIVERED';
                  const isCurrent = idx === activeIndex && order.status !== 'DELIVERED';
                  return (
                    <div
                      key={stage.key}
                      className={`tracker-step ${isDone ? 'done' : ''} ${isCurrent ? 'current' : ''}`}
                    >
                      <Icon
                        size={20}
                        color={
                          isDone
                            ? 'var(--accent-leaf)'
                            : isCurrent
                            ? 'var(--accent-terracotta)'
                            : 'var(--ink-muted)'
                        }
                        style={{ marginBottom: '0.55rem' }}
                      />
                      <strong style={{ display: 'block', fontSize: '0.96rem', marginBottom: '0.2rem' }}>
                        {t[stage.labelKey]}
                      </strong>
                      <span style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                        {stage.detail}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                gap: '1.5rem',
                borderTop: '1px solid var(--border-hairline)',
                paddingTop: '1.25rem',
              }}
            >
              <div>
                <h3 style={{ fontSize: '1.15rem', marginBottom: '0.8rem' }}>Packed Items</h3>
                <div style={{ display: 'grid', gap: '0.65rem' }}>
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <img
                          src={resolveImageUrl(item.product_image)}
                          alt={item.product_name}
                          style={{ width: '44px', height: '44px', objectFit: 'cover', borderRadius: '6px' }}
                        />
                        <div>
                          <strong style={{ fontSize: '0.94rem' }}>{item.product_name}</strong>
                          <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                            {item.weight} × {item.quantity}
                          </div>
                        </div>
                      </div>
                      <strong className="tabular-nums">₹{Number(item.total_price).toFixed(0)}</strong>
                    </div>
                  ))}
                </div>
              </div>

              <div
                style={{
                  background: 'var(--bg-warm)',
                  padding: '1.1rem',
                  borderRadius: 'var(--radius-sm)',
                }}
              >
                <h3 style={{ fontSize: '1.15rem', marginBottom: '0.6rem' }}>Delivery &amp; Total</h3>
                <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)', marginBottom: '0.8rem' }}>
                  <strong>Recipient:</strong> {order.shipping_name}
                  <br />
                  <strong>Address:</strong> {order.shipping_address}
                </p>
                <div style={{ display: 'grid', gap: '0.35rem', fontSize: '0.92rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Subtotal</span>
                    <span className="tabular-nums">₹{Number(order.subtotal).toFixed(0)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Delivery</span>
                    <span className="tabular-nums">
                      {Number(order.delivery_fee) === 0 ? 'Free' : `₹${Number(order.delivery_fee).toFixed(0)}`}
                    </span>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontWeight: 800,
                      fontSize: '1.08rem',
                      paddingTop: '0.4rem',
                      borderTop: '1px solid var(--border-strong)',
                    }}
                  >
                    <span>Total Paid / Due</span>
                    <span className="tabular-nums">₹{Number(order.total_amount).toFixed(0)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div style={{ marginTop: '1.25rem', display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => downloadOrderBill(order)}
              >
                <Download size={15} />
                <span>{t.downloadBill}</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => printOrderBill(order)}
              >
                <Printer size={15} />
                <span>{t.printBill}</span>
              </button>
              <a
                href={buildAdminWhatsAppUrl(order)}
                target="_blank"
                rel="noreferrer"
                className="btn btn-dark btn-sm"
              >
                <MessageCircle size={15} />
                <span>{t.whatsappAdmin}</span>
              </a>
              <Link to="/menu" className="btn btn-secondary btn-sm">
                Order More Sweets
              </Link>
              <Link to="/orders" className="btn btn-ghost btn-sm">
                View All My Orders
              </Link>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
