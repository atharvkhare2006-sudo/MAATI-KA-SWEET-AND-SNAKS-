import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useCart } from '../context/CartContext.jsx';
import { resolveImageUrl } from '../api/client.js';
import { useLanguage } from '../context/LanguageContext.jsx';

export default function CartDrawer() {
  const { cart, drawerOpen, setDrawerOpen, updateQuantity, removeItem } = useCart();
  const { t } = useLanguage();
  const navigate = useNavigate();

  if (!drawerOpen) return null;

  const remainingForFree = Math.max(0, cart.freeDeliveryThreshold - cart.subtotal);
  const progressPct = Math.min(100, Math.round((cart.subtotal / cart.freeDeliveryThreshold) * 100));

  function handleCheckout() {
    setDrawerOpen(false);
    navigate('/checkout');
  }

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
      onClick={(e) => {
        if (e.target === e.currentTarget) setDrawerOpen(false);
      }}
    >
      <div className="drawer-panel">
        <div className="drawer-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <ShoppingBag size={20} strokeWidth={1.9} />
            <h2 style={{ fontSize: '1.25rem' }}>{t.bagTitle} ({cart.itemCount})</h2>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close bag"
          >
            <X size={20} />
          </button>
        </div>

        <div className="drawer-body">
          {cart.items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem 1rem' }}>
              <p style={{ color: 'var(--ink-secondary)', marginBottom: '1.2rem' }}>
                {t.bagEmpty}
              </p>
              <Link
                to="/menu"
                className="btn btn-primary"
                onClick={() => setDrawerOpen(false)}
              >
                Explore Menu
              </Link>
            </div>
          ) : (
            <>
              <div
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-hairline)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '0.85rem 1rem',
                }}
              >
                <p style={{ fontSize: '0.86rem', fontWeight: 600, marginBottom: '0.5rem' }}>
                  {remainingForFree > 0 ? (
                    <>
                      Add <strong className="tabular-nums">₹{remainingForFree.toFixed(0)}</strong> more for free
                      delivery
                    </>
                  ) : (
                    <span style={{ color: 'var(--accent-leaf)' }}>
                      Free doorstep delivery unlocked on this order
                    </span>
                  )}
                </p>
                <div
                  style={{
                    height: '6px',
                    borderRadius: '999px',
                    background: 'var(--bg-warm)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${progressPct}%`,
                      height: '100%',
                      background: remainingForFree > 0 ? 'var(--accent-terracotta)' : 'var(--accent-leaf)',
                      transition: 'width 260ms ease',
                    }}
                  />
                </div>
              </div>

              {cart.items.map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '68px 1fr',
                    gap: '0.85rem',
                    padding: '0.85rem',
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-hairline)',
                    borderRadius: 'var(--radius-md)',
                  }}
                >
                  <img
                    src={resolveImageUrl(item.image_url)}
                    alt={item.name}
                    style={{
                      width: '68px',
                      height: '68px',
                      objectFit: 'cover',
                      borderRadius: 'var(--radius-sm)',
                    }}
                  />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                      <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1rem' }}>
                        {item.name}
                      </strong>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        aria-label={`Remove ${item.name}`}
                        style={{
                          border: 'none',
                          background: 'transparent',
                          cursor: 'pointer',
                          color: 'var(--ink-muted)',
                          padding: 0,
                        }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                    <span style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>{item.weight}</span>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginTop: '0.25rem',
                      }}
                    >
                      <div className="qty-stepper">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          aria-label={`Decrease quantity of ${item.name}`}
                        >
                          <Minus size={14} />
                        </button>
                        <span className="tabular-nums">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          aria-label={`Increase quantity of ${item.name}`}
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                      <strong className="tabular-nums">₹{Number(item.lineTotal).toFixed(0)}</strong>
                    </div>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>

        {cart.items.length > 0 && (
          <div className="drawer-foot">
            <div style={{ display: 'grid', gap: '0.4rem', marginBottom: '1rem', fontSize: '0.92rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--ink-secondary)' }}>{t.subtotal}</span>
                <span className="tabular-nums">₹{cart.subtotal.toFixed(0)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--ink-secondary)' }}>{t.delivery}</span>
                <span className="tabular-nums">
                  {cart.deliveryFee === 0 ? t.free : `₹${cart.deliveryFee.toFixed(0)}`}
                </span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  borderTop: '1px solid var(--border-hairline)',
                  paddingTop: '0.5rem',
                  fontSize: '1.08rem',
                  fontWeight: 700,
                }}
              >
                <span>{t.total}</span>
                <span className="tabular-nums">₹{cart.totalAmount.toFixed(0)}</span>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: '0.65rem' }}>
              <Link
                to="/cart"
                className="btn btn-secondary"
                onClick={() => setDrawerOpen(false)}
              >
                {t.viewCartBtn}
              </Link>
              <button type="button" className="btn btn-primary" onClick={handleCheckout}>
                <span>{t.checkoutBtn}</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
