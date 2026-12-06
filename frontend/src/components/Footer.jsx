import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-col">
            <div className="brand-mark" style={{ marginBottom: '0.9rem' }}>
              <span className="brand-emblem" aria-hidden="true">
                MK
              </span>
              <span className="brand-text">
                <strong>Maati Ka</strong>
                <span>Artisanal Mithai &amp; Namkeen</span>
              </span>
            </div>
            <p style={{ color: 'var(--ink-secondary)', fontSize: '0.92rem' }}>
              Small-batch Indian sweets and crisp traditional snacks made with A2 cow ghee, stone-ground
              flours, and zero synthetic preservatives.
            </p>
          </div>

          <div className="footer-col">
            <h4>Shop</h4>
            <div className="footer-links">
              <Link to="/menu">Full Menu</Link>
              <Link to="/menu?category=festive-sweets">Festive Sweets</Link>
              <Link to="/menu?category=ghee-mithai">Pure Ghee Mithai</Link>
              <Link to="/menu?category=crunchy-namkeen">Crunchy Namkeen</Link>
            </div>
          </div>

          <div className="footer-col">
            <h4>Orders &amp; Account</h4>
            <div className="footer-links">
              <Link to="/track">Track Order</Link>
              <Link to="/orders">My Orders</Link>
              <Link to="/cart">Shopping Bag</Link>
              <Link to="/login">Customer Sign In</Link>
            </div>
          </div>

          <div className="footer-col">
            <h4>Kitchen Promise</h4>
            <div className="footer-links">
              <span>100% Pure Vegetarian Kitchen</span>
              <span>Free Delivery Above ₹499 · 5% GST Invoice</span>
              <a
                href="https://wa.me/919238393961"
                target="_blank"
                rel="noreferrer"
              >
                Admin WhatsApp: +91 92383 93961
              </a>
              <a
                href={import.meta.env.VITE_ADMIN_URL || 'http://localhost:5174'}
                target="_blank"
                rel="noreferrer"
              >
                Kitchen Admin Portal
              </a>
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: '1rem',
            paddingTop: '1.25rem',
            fontSize: '0.84rem',
            color: 'var(--ink-secondary)',
          }}
        >
          <span>© 2026 Maati Ka Sweets &amp; Snacks. Crafted for authentic festive kitchens.</span>
          <span>Fresh batches dispatched daily from Pune Kitchen.</span>
        </div>
      </div>
    </footer>
  );
}
