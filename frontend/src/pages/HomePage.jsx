import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Flame, PackageCheck, ShieldCheck, Sparkles } from 'lucide-react';
import { apiRequest, resolveImageUrl } from '../api/client.js';
import ProductCard from '../components/ProductCard.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';

export default function HomePage() {
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [activeFilter, setActiveFilter] = useState('all');
  const [trackCode, setTrackCode] = useState('');
  const [loading, setLoading] = useState(true);
  const { addToCart } = useCart();
  const { t } = useLanguage();
  const navigate = useNavigate();

  useEffect(() => {
    Promise.all([apiRequest('/api/categories'), apiRequest('/api/products')])
      .then(([catRes, prodRes]) => {
        setCategories(catRes.categories || []);
        setProducts(prodRes.products || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const visibleProducts =
    activeFilter === 'all'
      ? products.filter((p) => p.is_featured).slice(0, 6)
      : products.filter((p) => p.category_slug === activeFilter).slice(0, 6);

  const signatureModak = products.find((p) => p.slug === 'ukadiche-modak') || products[0];

  function handleQuickTrack(e) {
    e.preventDefault();
    if (!trackCode.trim()) return;
    navigate(`/track/${encodeURIComponent(trackCode.trim().toUpperCase())}`);
  }

  return (
    <main>
      {/* First Viewport: Editorial Mithai Showcase + Immediate Ordering Action */}
      <section className="hero-band">
        <div className="container hero-grid">
          <div className="hero-copy">
            <h1>{t.heroTitle}</h1>
            <p>{t.heroDesc}</p>
            <div className="hero-cta-row">
              <Link to="/menu" className="btn btn-primary">
                <span>{t.heroExplore}</span>
                <ArrowRight size={17} />
              </Link>
              {signatureModak && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => addToCart(signatureModak, 1)}
                >
                  <span>
                    {t.heroOrder} {signatureModak.name} · ₹{Number(signatureModak.price).toFixed(0)}
                  </span>
                </button>
              )}
            </div>

            <div className="hero-ledger">
              <div>
                <strong className="tabular-nums">{t.heroSpecialties}</strong>
                <span>{t.heroSpecialtiesSub}</span>
              </div>
              <div>
                <strong className="tabular-nums">{t.heroFreeDelivery}</strong>
                <span>{t.heroFreeDeliverySub}</span>
              </div>
              <div>
                <strong>{t.heroPayTrack}</strong>
                <span>{t.heroPayTrackSub}</span>
              </div>
            </div>
          </div>

          <div className="hero-visual">
            <div className="hero-photo-frame">
              <img
                src={resolveImageUrl('/images/hero-mithai.jpg')}
                alt="Maati Ka festive platter featuring steamed modaks, puran poli, bhajani chakli, and dryfruit chivda"
              />
            </div>

            {signatureModak && (
              <div className="hero-batch-dock">
                <div>
                  <strong>
                    {t.heroBatchPrefix} {signatureModak.name}
                  </strong>
                  <span>
                    {signatureModak.weight} · {signatureModak.shelf_life}
                  </span>
                </div>
                <Link to={`/product/${signatureModak.slug}`} className="btn btn-dark btn-sm">
                  {t.heroInspectPack}
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="section-block">
        <div className="container">
          <div className="section-header">
            <div>
              <h2>{t.catTitle}</h2>
              <p>{t.catDesc}</p>
            </div>
            <Link to="/menu" className="btn btn-secondary btn-sm">
              {t.viewAll}
            </Link>
          </div>

          <div className="category-grid">
            {categories.map((cat) => (
              <Link key={cat.id} to={`/menu?category=${cat.slug}`} className="category-tile">
                <div className="category-tile-img">
                  <img src={resolveImageUrl(cat.image_url)} alt={cat.name} loading="lazy" />
                </div>
                <div className="category-tile-body">
                  <div className="category-tile-top">
                    <h3>{cat.name}</h3>
                    <span className="count-tag tabular-nums">{cat.product_count} items</span>
                  </div>
                  <p>{cat.description}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive Signature Selection */}
      <section className="section-block" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="section-header">
            <div>
              <h2>{t.bestTitle}</h2>
              <p>{t.bestDesc}</p>
            </div>
          </div>

          <div className="filter-bar">
            <div className="pill-group" role="tablist" aria-label="Filter signature sweets and snacks">
              <button
                type="button"
                className={`filter-pill ${activeFilter === 'all' ? 'active' : ''}`}
                onClick={() => setActiveFilter('all')}
              >
                {t.chefFav}
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`filter-pill ${activeFilter === cat.slug ? 'active' : ''}`}
                  onClick={() => setActiveFilter(cat.slug)}
                >
                  {cat.name}
                </button>
              ))}
            </div>
            <Link to="/menu" className="btn btn-ghost btn-sm">
              {t.browseAll} ({products.length}) <ArrowRight size={15} />
            </Link>
          </div>

          {loading ? (
            <p style={{ color: 'var(--ink-secondary)' }}>Loading freshly prepared items...</p>
          ) : (
            <div className="product-grid">
              {visibleProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Architectural Craft Ledger */}
      <section className="section-block" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="craft-grid">
            <div className="craft-cell">
              <Flame size={26} strokeWidth={1.7} />
              <h3>Small-Batch Iron Kadhai Roasting</h3>
              <p>
                Every gram of besan, bhajani flour, and sesame is slow-roasted each morning in pure
                A2 cow ghee or cold-pressed groundnut oil.
              </p>
            </div>
            <div className="craft-cell">
              <ShieldCheck size={26} strokeWidth={1.7} />
              <h3>Honest Weight &amp; Shelf-Life Labels</h3>
              <p>
                Every pack carries transparent net weight, full ingredients, and clear shelf-life
                guidance with zero synthetic preservatives.
              </p>
            </div>
            <div className="craft-cell">
              <Sparkles size={26} strokeWidth={1.7} />
              <h3>Festive &amp; Daily Packaging</h3>
              <p>
                Moisture-sealed snack pouches and cushioned mithai boxes keep crisp chaklis intact and
                steamed modaks soft till arrival.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Live Order Tracking Band */}
      <section className="kiln-band">
        <div className="container kiln-grid">
          <div>
            <h2 style={{ fontSize: 'clamp(1.9rem, 3.2vw, 2.75rem)', marginBottom: '0.85rem' }}>
              {t.trackTitle}
            </h2>
            <p>{t.trackDesc}</p>
            <form className="track-quick-form" onSubmit={handleQuickTrack}>
              <input
                type="text"
                value={trackCode}
                onChange={(e) => setTrackCode(e.target.value)}
                placeholder={t.trackPlaceholder}
                aria-label="Order tracking code"
              />
              <button type="submit" className="btn btn-primary">
                {t.trackBtn}
              </button>
            </form>
            <div style={{ marginTop: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--ink-inverse-soft)' }}>
                {t.trySample}
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => navigate('/track/MK-261205-1001')}
              >
                MK-261205-1001
              </button>
            </div>
          </div>

          <div
            style={{
              background: 'var(--bg-kiln-soft)',
              border: '1px solid rgba(250,246,240,0.16)',
              borderRadius: 'var(--radius-md)',
              padding: '1.5rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1rem' }}>
              <PackageCheck size={20} color="#F4B844" />
              <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.15rem' }}>
                5-Stage Kitchen Transparency
              </strong>
            </div>
            <ol
              style={{
                margin: 0,
                paddingLeft: '1.2rem',
                display: 'grid',
                gap: '0.55rem',
                color: 'var(--ink-inverse-soft)',
                fontSize: '0.94rem',
              }}
            >
              <li>Order Placed &amp; Verified</li>
              <li>Confirmed by Pune Kitchen Desk</li>
              <li>Fresh Batch Preparation &amp; Packing</li>
              <li>Out for Local / Express Delivery</li>
              <li>Delivered to Your Doorstep</li>
            </ol>
          </div>
        </div>
      </section>
    </main>
  );
}
