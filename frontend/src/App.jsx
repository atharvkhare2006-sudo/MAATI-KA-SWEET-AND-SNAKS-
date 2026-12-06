import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { AuthProvider } from './context/AuthContext.jsx';
import { CartProvider, useCart } from './context/CartContext.jsx';
import { LanguageProvider } from './context/LanguageContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import Navbar from './components/Navbar.jsx';
import CartDrawer from './components/CartDrawer.jsx';
import Footer from './components/Footer.jsx';
import AiConcierge from './components/AiConcierge.jsx';
import MobileBottomNav from './components/MobileBottomNav.jsx';
import HomePage from './pages/HomePage.jsx';
import MenuPage from './pages/MenuPage.jsx';
import ProductDetailPage from './pages/ProductDetailPage.jsx';
import CartPage from './pages/CartPage.jsx';
import CheckoutPage from './pages/CheckoutPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import SignupPage from './pages/SignupPage.jsx';
import MyOrdersPage from './pages/MyOrdersPage.jsx';
import TrackOrderPage from './pages/TrackOrderPage.jsx';

function ToastDisplay() {
  const { toast } = useCart();
  if (!toast) return null;
  return (
    <div className="toast-banner" role="status" aria-live="polite">
      <CheckCircle2 size={18} color="#FFB800" />
      <span>{toast}</span>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <LanguageProvider>
          <AuthProvider>
            <CartProvider>
              <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
                <Navbar />
                <div style={{ flex: 1 }}>
                  <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/menu" element={<MenuPage />} />
                    <Route path="/product/:slug" element={<ProductDetailPage />} />
                    <Route path="/cart" element={<CartPage />} />
                    <Route path="/checkout" element={<CheckoutPage />} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/signup" element={<SignupPage />} />
                    <Route path="/orders" element={<MyOrdersPage />} />
                    <Route path="/track" element={<TrackOrderPage />} />
                    <Route path="/track/:orderNumber" element={<TrackOrderPage />} />
                  </Routes>
                </div>
                <Footer />
                <CartDrawer />
                <AiConcierge />
                <MobileBottomNav />
                <ToastDisplay />
              </div>
            </CartProvider>
          </AuthProvider>
        </LanguageProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
