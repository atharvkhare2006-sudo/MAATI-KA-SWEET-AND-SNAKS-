import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../api/client.js';
import { useAuth } from './AuthContext.jsx';

const CartContext = createContext(null);
const GUEST_CART_KEY = 'maati_guest_cart';

function computeGuestCart(items) {
  const subtotal = items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
  const deliveryFee = items.length === 0 ? 0 : subtotal >= 499 ? 0 : 40;
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  return {
    items: items.map((item) => ({
      ...item,
      lineTotal: Number((Number(item.price) * item.quantity).toFixed(2)),
    })),
    subtotal: Number(subtotal.toFixed(2)),
    deliveryFee: Number(deliveryFee.toFixed(2)),
    freeDeliveryThreshold: 499,
    totalAmount: Number((subtotal + deliveryFee).toFixed(2)),
    itemCount,
  };
}

export function CartProvider({ children }) {
  const { token } = useAuth();
  const [cart, setCart] = useState({
    items: [],
    subtotal: 0,
    deliveryFee: 0,
    freeDeliveryThreshold: 499,
    totalAmount: 0,
    itemCount: 0,
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message) => {
    setToast(message);
    setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2600);
  }, []);

  const refreshCart = useCallback(async () => {
    if (token) {
      const data = await apiRequest('/api/cart', { token });
      setCart(data);
      return;
    }
    try {
      const raw = localStorage.getItem(GUEST_CART_KEY);
      const guestItems = raw ? JSON.parse(raw) : [];
      setCart(computeGuestCart(Array.isArray(guestItems) ? guestItems : []));
    } catch {
      setCart(computeGuestCart([]));
    }
  }, [token]);

  useEffect(() => {
    refreshCart().catch(() => {});
  }, [refreshCart]);

  async function addToCart(product, quantity = 1, { openDrawer = true } = {}) {
    if (token) {
      const data = await apiRequest('/api/cart', {
        method: 'POST',
        token,
        body: { productId: product.id, quantity },
      });
      setCart(data);
    } else {
      const raw = localStorage.getItem(GUEST_CART_KEY);
      const guestItems = raw ? JSON.parse(raw) : [];
      const idx = guestItems.findIndex((item) => item.product_id === product.id);
      if (idx >= 0) {
        guestItems[idx].quantity = Math.min(product.stock || 50, guestItems[idx].quantity + quantity);
      } else {
        guestItems.push({
          id: `guest-${product.id}`,
          product_id: product.id,
          name: product.name,
          slug: product.slug,
          price: Number(product.price),
          weight: product.weight,
          image_url: product.image_url,
          stock: product.stock || 50,
          category_name: product.category_name || '',
          quantity,
        });
      }
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(guestItems));
      setCart(computeGuestCart(guestItems));
    }

    showToast(`Added ${product.name} to bag`);
    if (openDrawer) setDrawerOpen(true);
  }

  async function updateQuantity(itemId, quantity) {
    if (token) {
      const data = await apiRequest(`/api/cart/${itemId}`, {
        method: 'PUT',
        token,
        body: { quantity },
      });
      setCart(data);
      return;
    }
    const raw = localStorage.getItem(GUEST_CART_KEY);
    let guestItems = raw ? JSON.parse(raw) : [];
    if (quantity <= 0) {
      guestItems = guestItems.filter((item) => item.id !== itemId);
    } else {
      guestItems = guestItems.map((item) =>
        item.id === itemId ? { ...item, quantity: Math.min(item.stock || 50, quantity) } : item
      );
    }
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(guestItems));
    setCart(computeGuestCart(guestItems));
  }

  async function removeItem(itemId) {
    if (token) {
      const data = await apiRequest(`/api/cart/${itemId}`, {
        method: 'DELETE',
        token,
      });
      setCart(data);
      return;
    }
    const raw = localStorage.getItem(GUEST_CART_KEY);
    const guestItems = (raw ? JSON.parse(raw) : []).filter((item) => item.id !== itemId);
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(guestItems));
    setCart(computeGuestCart(guestItems));
  }

  async function clearCart() {
    if (token) {
      const data = await apiRequest('/api/cart', { method: 'DELETE', token });
      setCart(data);
    } else {
      localStorage.removeItem(GUEST_CART_KEY);
      setCart(computeGuestCart([]));
    }
  }

  function getProductQty(productId) {
    const found = cart.items.find((item) => item.product_id === productId);
    return found ? found : null;
  }

  return (
    <CartContext.Provider
      value={{
        cart,
        drawerOpen,
        setDrawerOpen,
        toast,
        showToast,
        refreshCart,
        addToCart,
        updateQuantity,
        removeItem,
        clearCart,
        getProductQty,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
