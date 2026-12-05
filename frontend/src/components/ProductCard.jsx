import { Link } from 'react-router-dom';
import { Minus, Plus, ShoppingBag } from 'lucide-react';
import { resolveImageUrl } from '../api/client.js';
import { useCart } from '../context/CartContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';

export default function ProductCard({ product }) {
  const { addToCart, updateQuantity, getProductQty } = useCart();
  const { t } = useLanguage();
  const inCart = getProductQty(product.id);
  const outOfStock = product.stock <= 0 || !product.is_available;

  return (
    <article className="product-card">
      <Link to={`/product/${product.slug}`} className="product-media">
        <img src={resolveImageUrl(product.image_url)} alt={product.name} loading="lazy" />
        {product.badge && <span className="product-badge">{product.badge}</span>}
      </Link>

      <div className="product-body">
        <div className="product-meta-row">
          <span className="product-meta-left">
            <span className="veg-mark" title="100% Pure Vegetarian" />
            <span>{product.category_name}</span>
          </span>
          <span className="tabular-nums" style={{ fontWeight: 600 }}>
            {product.weight}
          </span>
        </div>

        <h3 className="product-title">
          <Link to={`/product/${product.slug}`}>{product.name}</Link>
        </h3>

        <p className="product-desc">{product.description}</p>

        <div className="product-footer">
          <div className="price-block">
            <span className="price-current tabular-nums">₹{Number(product.price).toFixed(0)}</span>
            {product.compare_at_price && Number(product.compare_at_price) > Number(product.price) && (
              <span className="price-strike tabular-nums">
                ₹{Number(product.compare_at_price).toFixed(0)}
              </span>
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
              <ShoppingBag size={15} />
              <span>{t.addToBag}</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
