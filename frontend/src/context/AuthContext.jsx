import { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('maati_customer_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('maati_customer_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('maati_customer_token')));

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    apiRequest('/api/auth/me', { token })
      .then((res) => {
        if (!cancelled) {
          setUser(res.user);
          localStorage.setItem('maati_customer_user', JSON.stringify(res.user));
        }
      })
      .catch(() => {
        if (!cancelled) {
          localStorage.removeItem('maati_customer_token');
          localStorage.removeItem('maati_customer_user');
          setToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  async function syncGuestCart(authToken) {
    try {
      const raw = localStorage.getItem('maati_guest_cart');
      const guestItems = raw ? JSON.parse(raw) : [];
      if (Array.isArray(guestItems) && guestItems.length > 0) {
        await apiRequest('/api/cart/sync', {
          method: 'POST',
          token: authToken,
          body: {
            items: guestItems.map((i) => ({
              productId: i.product_id,
              quantity: i.quantity,
            })),
          },
        });
        localStorage.removeItem('maati_guest_cart');
      }
    } catch {
      // Non-fatal if sync fails
    }
  }

  async function login(email, password) {
    const res = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    localStorage.setItem('maati_customer_token', res.token);
    localStorage.setItem('maati_customer_user', JSON.stringify(res.user));
    await syncGuestCart(res.token);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }

  async function signup(payload) {
    const res = await apiRequest('/api/auth/signup', {
      method: 'POST',
      body: payload,
    });
    localStorage.setItem('maati_customer_token', res.token);
    localStorage.setItem('maati_customer_user', JSON.stringify(res.user));
    await syncGuestCart(res.token);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }

  function logout() {
    localStorage.removeItem('maati_customer_token');
    localStorage.removeItem('maati_customer_user');
    setToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, token, loading, login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
