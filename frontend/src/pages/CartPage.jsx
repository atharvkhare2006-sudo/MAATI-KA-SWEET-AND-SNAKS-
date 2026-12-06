import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { resolveImageUrl } from '../api/client.js';
import { useCart } from '../context/CartContext.jsx';

export default function CartPage() {
  const { cart, updateQuantity, removeItem } = useCart();
  const navigate = useNavigate();

  const remainingForFree = Math.max(0, cart.freeDeliveryThreshold - cart.subtotal);

  return (
    <main className="section-block">
      <div className="container">
        <h1 style={{ fontSize: 'clamp(2rem, 3.5vw, 2.8rem)', marginBottom: '1.5rem' }}>
          Your Shopping Bag
        </h1>

        {cart.items.length === 0 ? (
          <div className="panel" style={{ textAlign: 'center', padding: '3.5rem 1.5rem' }}>
            <ShoppingBag size={38} color="var(--accent-terracotta)" style={{ marginInline: 'auto', marginBottom: '1rem' }} />
            <h2 style={{ fontSize: '1.55rem', marginBottom: '0.5rem' }}>Your bag is empty</h2>
            <p style={{ color: 'var(--ink-secondary)', marginInline: 'auto', marginBottom: '1.4rem' }}>
              Explore freshly steamed modaks, puran poli, and crisp chaklis prepared this morning.
            </p>
            <Link to="/menu" className="btn btn-primary">
              Browse Menu
            </Link>
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 290px), 1fr))',
              gap: '2rem',
              alignItems: 'start',
            }}
          >
            <div style={{ display: 'grid', gap: '1rem' }}>
              {cart.items.map((item) => (
                <div
                  key={item.id}
                  className="panel"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '76px minmax(0, 1fr) auto',
                    gap: '0.85rem',
                    alignItems: 'center',
                    padding: '0.9rem',
                  }}
                >
                  <img
                    src={resolveImageUrl(item.image_url)}
                    alt={item.name}
                    style={{
                      width: '76px',
                      height: '72px',
                      objectFit: 'cover',
                      borderRadius: 'var(--radius-sm)',
                    }}
                  />
                  <div>
                    <Link
                      to={`/product/${item.slug}`}
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: '1.15rem',
                        fontWeight: 700,
                      }}
                    >
                      {item.name}
                    </Link>
                    <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', marginTop: '0.2rem' }}>
                      {item.weight} · ₹{Number(item.price).toFixed(0)} each
                    </p>
                    <div style={{ marginTop: '0.65rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div className="qty-stepper">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          aria-label={`Decrease ${item.name} quantity`}
                        >
                          <Minus size={14} />
                        </button>
                        <span className="tabular-nums">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          aria-label={`Increase ${item.name} quantity`}
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => removeItem(item.id)}
                      >
                        <Trash2 size={15} />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                  <strong className="tabular-nums" style={{ fontSize: '1.15rem' }}>
                    ₹{Number(item.lineTotal).toFixed(0)}
                  </strong>
                </div>
              ))}
            </div>

            <aside className="panel" style={{ background: 'var(--bg-surface)' }}>
              <h2 style={{ fontSize: '1.45rem', marginBottom: '1rem' }}>Order Summary</h2>
              {remainingForFree > 0 ? (
                <div
                  style={{
                    background: 'var(--bg-warm)',
                    padding: '0.8rem 1rem',
                    borderRadius: 'var(--radius-sm)',
                    fontSize: '0.88rem',
                    marginBottom: '1rem',
                  }}
                >
                  Add <strong className="tabular-nums">₹{remainingForFree.toFixed(0)}</strong> more to get
                  free delivery.
                </div>
              ) : (
                <div className="alert alert-success" style={{ marginBottom: '1rem' }}>
                  Free delivery applied on orders ₹499 and above.
                </div>
              )}

              <div style={{ display: 'grid', gap: '0.65rem', fontSize: '0.96rem', marginBottom: '1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--ink-secondary)' }}>Items ({cart.itemCount})</span>
                  <span className="tabular-nums">₹{cart.subtotal.toFixed(0)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--ink-secondary)' }}>Delivery Fee</span>
                  <span className="tabular-nums">
                    {cart.deliveryFee === 0 ? 'Free' : `₹${cart.deliveryFee.toFixed(0)}`}
                  </span>
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    borderTop: '1px solid var(--border-hairline)',
                    paddingTop: '0.75rem',
                    fontSize: '1.2rem',
                    fontWeight: 800,
                  }}
                >
                  <span>Grand Total</span>
                  <span className="tabular-nums">₹{cart.totalAmount.toFixed(0)}</span>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                style={{ width: '100%' }}
                onClick={() => navigate('/checkout')}
              >
                <span>Proceed to Checkout</span>
                <ArrowRight size={17} />
              </button>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
