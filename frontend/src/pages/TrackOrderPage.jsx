import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  ChefHat,
  Clock,
  Download,
  FileText,
  MessageCircle,
  PackageCheck,
  Printer,
  Search,
  Truck,
  XCircle,
} from 'lucide-react';
import { apiRequest, resolveImageUrl } from '../api/client.js';
import DeliveryMap from '../components/DeliveryMap.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import {
  buildAdminWhatsAppUrl,
  computeOrderGst,
  downloadOrderBill,
  printOrderBill,
} from '../utils/invoice.js';

const STAGES = [
  { key: 'PLACED', labelKey: 'stagePLACED', icon: PackageCheck, detail: 'Received & Admin Notified' },
  { key: 'CONFIRMED', labelKey: 'stageCONFIRMED', icon: CheckCircle2, detail: 'Batch & ETA Scheduled' },
  { key: 'PREPARING', labelKey: 'stagePREPARING', icon: ChefHat, detail: 'Handcrafted & Packed Fresh' },
  { key: 'OUT_FOR_DELIVERY', labelKey: 'stageOUT_FOR_DELIVERY', icon: Truck, detail: 'Live GPS Rider Active' },
  { key: 'DELIVERED', labelKey: 'stageDELIVERED', icon: CheckCircle2, detail: 'Enjoy Fresh Maati Ka!' },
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
  const tax = order ? computeOrderGst(order) : null;

  return (
    <main className="section-block">
      <div className="container">
        <div style={{ maxWidth: '720px', marginBottom: '1.75rem' }}>
          <h1 style={{ fontSize: 'clamp(1.9rem, 3.5vw, 2.65rem)', marginBottom: '0.45rem' }}>
            {t.liveTrackingTitle}
          </h1>
          <p className="muted" style={{ marginBottom: '1.15rem' }}>
            {t.liveTrackingDesc}
          </p>

          <form
            onSubmit={handleSearch}
            style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}
          >
            <div style={{ position: 'relative', flex: '1 1 260px' }}>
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
                Order <strong>{order.order_number}</strong> placed! Notified directly to Maati Ka Admin Desk
                (+91 92383 93961) · Queue ETA: <strong>{order.estimated_delivery_text || '25-35 mins'}</strong>.
              </span>
            </span>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-dark btn-sm"
                onClick={() => downloadOrderBill(order)}
              >
                <Download size={15} />
                <span>Download GST PDF</span>
              </button>
              <a
                href={buildAdminWhatsAppUrl(order)}
                target="_blank"
                rel="noreferrer"
                className="btn btn-primary btn-sm"
              >
                <MessageCircle size={15} />
                <span>Confirm on Admin WhatsApp</span>
              </a>
            </div>
          </div>
        )}

        {error && <div className="alert alert-error">{error}</div>}
        {loading && <p className="muted">Checking order status &amp; GPS route...</p>}

        {order && (
          <div className="panel" style={{ padding: '1.5rem' }}>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.9rem',
                paddingBottom: '1rem',
                borderBottom: '1px solid var(--border-hairline)',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                  <h2 className="tabular-nums" style={{ fontSize: '1.55rem' }}>
                    Order {order.order_number}
                  </h2>
                  <span className="status-badge status-PAID">
                    <FileText size={13} />
                    {tax.invoiceNo}
                  </span>
                </div>
                <span className="muted" style={{ fontSize: '0.86rem' }}>
                  Placed {new Date(order.created_at).toLocaleString()} · {order.payment_method} (
                  {order.payment_status})
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                {order.estimated_delivery_text && order.status !== 'DELIVERED' && order.status !== 'CANCELLED' && (
                  <span className="map-eta-pill">
                    <Clock size={14} />
                    ETA: {order.estimated_delivery_text}
                  </span>
                )}
                <span className={`status-badge status-${order.status}`} style={{ fontSize: '0.86rem' }}>
                  {order.status.replaceAll('_', ' ')}
                </span>
              </div>
            </div>

            {order.status === 'CANCELLED' ? (
              <div className="alert alert-error" style={{ marginBlock: '1.5rem' }}>
                <XCircle size={18} />
                <span>This order was cancelled. Reach out to Maati Ka kitchen desk (+91 92383 93961) for help.</span>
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
                        style={{ marginBottom: '0.5rem' }}
                      />
                      <strong style={{ display: 'block', fontSize: '0.94rem', marginBottom: '0.18rem' }}>
                        {t[stage.labelKey]}
                      </strong>
                      <span className="muted" style={{ fontSize: '0.78rem' }}>
                        {stage.detail}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Live Map Tracking System (prominent during OUT_FOR_DELIVERY & active tracking) */}
            {order.status === 'OUT_FOR_DELIVERY' && order.trackingMap && (
              <DeliveryMap
                trackingMap={order.trackingMap}
                orderStatus={order.status}
                estimatedDeliveryText={order.estimated_delivery_text}
                shippingAddress={order.shipping_address}
              />
            )}

            {order.status !== 'OUT_FOR_DELIVERY' && order.status !== 'CANCELLED' && order.trackingMap && (
              <details style={{ marginBottom: '1.25rem' }}>
                <summary
                  style={{
                    cursor: 'pointer',
                    fontWeight: 700,
                    fontSize: '0.92rem',
                    color: 'var(--accent-terracotta)',
                    marginBottom: '0.5rem',
                  }}
                >
                  Preview Kitchen-to-Doorstep Delivery Route Map ({order.trackingMap.rider.progressPct}% Ready)
                </summary>
                <DeliveryMap
                  trackingMap={order.trackingMap}
                  orderStatus={order.status}
                  estimatedDeliveryText={order.estimated_delivery_text}
                  shippingAddress={order.shipping_address}
                />
              </details>
            )}

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 270px), 1fr))',
                gap: '1.5rem',
                borderTop: '1px solid var(--border-hairline)',
                paddingTop: '1.25rem',
              }}
            >
              <div>
                <h3 style={{ fontSize: '1.12rem', marginBottom: '0.75rem' }}>Packed Items</h3>
                <div style={{ display: 'grid', gap: '0.65rem' }}>
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '0.75rem',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <img
                          src={resolveImageUrl(item.product_image)}
                          alt={item.product_name}
                          style={{ width: '44px', height: '44px', objectFit: 'cover', borderRadius: '8px' }}
                        />
                        <div>
                          <strong style={{ fontSize: '0.94rem' }}>{item.product_name}</strong>
                          <div className="muted" style={{ fontSize: '0.8rem' }}>
                            HSN 21069099 · {item.weight} × {item.quantity}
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
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                <h3 style={{ fontSize: '1.12rem', marginBottom: '0.55rem' }}>Delivery &amp; GST Tax Summary</h3>
                <p className="muted" style={{ fontSize: '0.88rem', marginBottom: '0.8rem' }}>
                  <strong>Recipient:</strong> {order.shipping_name}
                  <br />
                  <strong>Address:</strong> {order.shipping_address}
                  <br />
                  <strong>GSTIN:</strong> {order.storeMeta?.gstin || '27AABCM9238K1Z5'}
                </p>
                <div style={{ display: 'grid', gap: '0.32rem', fontSize: '0.9rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span className="muted">Taxable Value</span>
                    <span className="tabular-nums">₹{tax.taxable.toFixed(2)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span className="muted">CGST @ 2.5%</span>
                    <span className="tabular-nums">₹{tax.cgst.toFixed(2)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span className="muted">SGST @ 2.5%</span>
                    <span className="tabular-nums">₹{tax.sgst.toFixed(2)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Items Subtotal (Incl. GST)</span>
                    <span className="tabular-nums">₹{tax.subtotal.toFixed(2)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Delivery</span>
                    <span className="tabular-nums">
                      {tax.deliveryFee === 0 ? 'Free' : `₹${tax.deliveryFee.toFixed(2)}`}
                    </span>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontWeight: 800,
                      fontSize: '1.08rem',
                      paddingTop: '0.45rem',
                      marginTop: '0.2rem',
                      borderTop: '1px solid var(--border-strong)',
                    }}
                  >
                    <span>Grand Total</span>
                    <span className="tabular-nums" style={{ color: 'var(--accent-terracotta)' }}>
                      ₹{tax.total.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div style={{ marginTop: '1.25rem', display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => downloadOrderBill(order)}
              >
                <Download size={15} />
                <span>Download GST Bill (PDF)</span>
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
                <span>Notify Admin (+91 92383 93961)</span>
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
