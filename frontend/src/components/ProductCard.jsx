import { Link } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Star, Tag } from 'lucide-react';
import { resolveImageUrl } from '../api/client.js';
import { useCart } from '../context/CartContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';

export default function ProductCard({ product }) {
  const { addToCart, updateQuantity, getProductQty } = useCart();
  const { t } = useLanguage();
  const inCart = getProductQty(product.id);
  const outOfStock = product.stock <= 0 || !product.is_available;
  const price = Number(product.price || 0);
  const compareAt = Number(product.compare_at_price || 0);
  const savings = compareAt > price ? Math.round(compareAt - price) : 0;

  return (
    <article className="product-card">
      <Link to={`/product/${product.slug}`} className="product-media">
        <img src={resolveImageUrl(product.image_url)} alt={product.name} loading="lazy" />
        {product.badge && <span className="product-badge">{product.badge}</span>}
        <span className="product-rating-pill tabular-nums">
          <Star size={12} />
          <span>4.9 · 25m</span>
        </span>
      </Link>

      <div className="product-body">
        <div className="product-meta-row">
          <span className="product-meta-left">
            <span className="veg-mark" title="100% Pure Vegetarian" />
            <span>{product.category_name}</span>
          </span>
          <span className="tabular-nums" style={{ fontWeight: 700 }}>
            {product.weight}
          </span>
        </div>

        <h3 className="product-title">
          <Link to={`/product/${product.slug}`}>{product.name}</Link>
        </h3>

        <p className="product-desc">{product.description}</p>

        {savings > 0 && (
          <div className="product-offer-strip tabular-nums">
            <Tag size={12} />
            <span>Save ₹{savings} on this pack</span>
          </div>
        )}

        <div className="product-footer">
          <div className="price-block">
            <span className="price-current tabular-nums">₹{price.toFixed(0)}</span>
            {compareAt > price && (
              <span className="price-strike tabular-nums">₹{compareAt.toFixed(0)}</span>
            )}
          </div>

          {outOfStock ? (
            <span className="status-badge status-CANCELLED">Out of stock</span>
          ) : inCart ? (
            <div className="qty-stepper" aria-label={`Quantity in bag for ${product.name}`}>
              <button
                type="button"
                onClick={() => updateQuantity(inCart.id, inCart.quantity - 1)}
                aria-label={`Remove one ${product.name}`}
              >
                <Minus size={14} />
              </button>
              <span className="tabular-nums">{inCart.quantity}</span>
              <button
                type="button"
                onClick={() => updateQuantity(inCart.id, inCart.quantity + 1)}
                aria-label={`Add one more ${product.name}`}
              >
                <Plus size={14} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => addToCart(product, 1)}
            >
              <ShoppingBag size={14} />
              <span>{t.addToBag}</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
