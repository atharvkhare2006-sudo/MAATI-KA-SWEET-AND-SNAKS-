import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, Minus, Plus, ShieldCheck, ShoppingBag, Truck } from 'lucide-react';
import { apiRequest, resolveImageUrl } from '../api/client.js';
import ProductCard from '../components/ProductCard.jsx';
import { useCart } from '../context/CartContext.jsx';

export default function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    setQuantity(1);
    apiRequest(`/api/products/${slug}`)
      .then((res) => {
        setProduct(res.product);
        setRelated(res.related || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <main className="section-block container">
        <p style={{ color: 'var(--ink-secondary)' }}>Loading product details...</p>
      </main>
    );
  }

  if (error || !product) {
    return (
      <main className="section-block container">
        <div className="panel" style={{ textAlign: 'center', padding: '3rem' }}>
          <h2 style={{ marginBottom: '0.6rem' }}>Item not found</h2>
          <p style={{ color: 'var(--ink-secondary)', marginInline: 'auto', marginBottom: '1.25rem' }}>
            {error || 'This sweet or snack could not be located.'}
          </p>
          <Link to="/menu" className="btn btn-primary">
            Back to Menu
          </Link>
        </div>
      </main>
    );
  }

  async function handleBuyNow() {
    await addToCart(product, quantity, { openDrawer: false });
    navigate('/checkout');
  }

  const outOfStock = product.stock <= 0 || !product.is_available;

  return (
    <main className="section-block">
      <div className="container">
        <Link
          to="/menu"
          className="btn btn-ghost btn-sm"
          style={{ marginBottom: '1.5rem', paddingLeft: 0 }}
        >
          <ArrowLeft size={16} />
          <span>Back to Menu</span>
        </Link>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
            gap: '2.5rem',
            alignItems: 'start',
          }}
        >
          <div
            style={{
              borderRadius: 'var(--radius-lg)',
              overflow: 'hidden',
              border: '1px solid var(--border-hairline)',
              background: 'var(--bg-surface)',
              aspectRatio: '4 / 3',
            }}
          >
            <img
              src={resolveImageUrl(product.image_url)}
              alt={product.name}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', flexWrap: 'wrap' }}>
              <span className="veg-mark" />
              <span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
                {product.category_name}
              </span>
              {product.badge && (
                <span className="status-badge status-PLACED">{product.badge}</span>
              )}
            </div>

            <h1 style={{ fontSize: 'clamp(2rem, 4vw, 3rem)' }}>{product.name}</h1>

            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.9rem' }}>
              <span
                className="tabular-nums"
                style={{ fontFamily: 'var(--font-display)', fontSize: '2rem', fontWeight: 800 }}
              >
                ₹{Number(product.price).toFixed(0)}
              </span>
              {product.compare_at_price && Number(product.compare_at_price) > Number(product.price) && (
                <span className="price-strike tabular-nums" style={{ fontSize: '1.1rem' }}>
                  ₹{Number(product.compare_at_price).toFixed(0)}
                </span>
              )}
              <span
                className="count-tag tabular-nums"
                style={{ fontSize: '0.88rem', padding: '0.3rem 0.75rem' }}
              >
                Pack: {product.weight}
              </span>
            </div>

            <p style={{ color: 'var(--ink-secondary)', fontSize: '1.02rem' }}>
              {product.description}
            </p>

            <div
              className="panel"
              style={{ display: 'grid', gap: '0.8rem', background: 'var(--bg-warm)' }}
            >
              {product.ingredients && (
                <div>
                  <strong style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.2rem' }}>
                    Ingredients
                  </strong>
                  <span style={{ fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>
                    {product.ingredients}
                  </span>
                </div>
              )}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '1.2rem',
                  fontSize: '0.88rem',
                  color: 'var(--ink-secondary)',
                }}
              >
                {product.shelf_life && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Clock size={16} color="var(--accent-terracotta)" />
                    Shelf life: {product.shelf_life}
                  </span>
                )}
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  <ShieldCheck size={16} color="var(--accent-leaf)" />
                  {product.stock > 0 ? `${product.stock} packs ready today` : 'Currently sold out'}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Truck size={16} color="var(--accent-terracotta)" />
                  Free delivery above ₹499
                </span>
              </div>
            </div>

            {!outOfStock ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.9rem' }}>
                <div className="qty-stepper" style={{ height: '46px' }}>
                  <button
                    type="button"
                    style={{ width: '42px', height: '44px' }}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                  >
                    <Minus size={16} />
                  </button>
                  <span className="tabular-nums" style={{ minWidth: '34px' }}>
                    {quantity}
                  </span>
                  <button
                    type="button"
                    style={{ width: '42px', height: '44px' }}
                    onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                    aria-label="Increase quantity"
                  >
                    <Plus size={16} />
                  </button>
                </div>

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => addToCart(product, quantity)}
                >
                  <ShoppingBag size={17} />
                  <span>Add to Bag · ₹{(Number(product.price) * quantity).toFixed(0)}</span>
                </button>

                <button type="button" className="btn btn-dark" onClick={handleBuyNow}>
                  Buy Now
                </button>
              </div>
            ) : (
              <div className="alert alert-error">This batch is currently sold out. Check back soon!</div>
            )}
          </div>
        </div>

        {related.length > 0 && (
          <section style={{ marginTop: '4rem' }}>
            <h2 style={{ fontSize: '1.85rem', marginBottom: '1.5rem' }}>
              More from {product.category_name}
            </h2>
            <div className="product-grid">
              {related.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
