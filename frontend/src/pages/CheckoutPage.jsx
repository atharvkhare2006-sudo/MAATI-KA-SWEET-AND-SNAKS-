import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Banknote, CheckCircle2, CreditCard, MapPin, Plus, QrCode, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function CheckoutPage() {
  const { user, token } = useAuth();
  const { cart, refreshCart, showToast } = useCart();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [showNewAddress, setShowNewAddress] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [paymentConfig, setPaymentConfig] = useState({ razorpayConfigured: false, mode: 'sandbox_demo' });
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sandboxModal, setSandboxModal] = useState(null);
  const [upiQrModal, setUpiQrModal] = useState(null);
  const [upiUtr, setUpiUtr] = useState('');

  const [newAddress, setNewAddress] = useState({
    label: 'Home',
    full_name: user?.name || '',
    phone: user?.phone || '',
    street: '',
    landmark: '',
    city: '',
    state: 'Maharashtra',
    pincode: '',
    is_default: true,
  });

  useEffect(() => {
    if (!token) {
      navigate('/login?redirect=/checkout', { replace: true });
      return;
    }

    Promise.all([
      apiRequest('/api/addresses', { token }),
      apiRequest('/api/payments/config'),
    ]).then(([addrRes, payRes]) => {
      const list = addrRes.addresses || [];
      setAddresses(list);
      if (list.length > 0) {
        const def = list.find((a) => a.is_default) || list[0];
        setSelectedAddressId(def.id);
      } else {
        setShowNewAddress(true);
      }
      setPaymentConfig(payRes);
    });
  }, [token, navigate]);

  async function handleSaveAddress(e) {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest('/api/addresses', {
        method: 'POST',
        token,
        body: newAddress,
      });
      const updated = [res.address, ...addresses];
      setAddresses(updated);
      setSelectedAddressId(res.address.id);
      setShowNewAddress(false);
      showToast('Delivery address saved');
    } catch (err) {
      setError(err.message);
    }
  }

  async function finalizeOrder(extraPaymentFields = {}) {
    const res = await apiRequest('/api/orders', {
      method: 'POST',
      token,
      body: {
        addressId: selectedAddressId,
        paymentMethod,
        notes,
        ...extraPaymentFields,
      },
    });
    await refreshCart();
    showToast(`Order ${res.order.order_number} placed!`);
    navigate(`/track/${res.order.order_number}`, { state: { justPlaced: true } });
  }

  async function handlePlaceOrder() {
    setError('');
    if (!selectedAddressId) {
      setError('Please select or save a delivery address first.');
      return;
    }
    if (cart.items.length === 0) {
      setError('Your bag is empty.');
      return;
    }

    setSubmitting(true);
    try {
      if (paymentMethod === 'COD') {
        await finalizeOrder();
        return;
      }

      if (paymentMethod === 'UPI_QR') {
        const qrData = await apiRequest('/api/payments/upi/create-qr', {
          method: 'POST',
          token,
        });
        setUpiUtr('');
        setUpiQrModal(qrData);
        setSubmitting(false);
        return;
      }

      // Step 6: Razorpay Online Payment flow (live key or local test sandbox)
      const rzpOrder = await apiRequest('/api/payments/razorpay/create-order', {
        method: 'POST',
        token,
      });

      if (rzpOrder.simulated) {
        setSandboxModal(rzpOrder);
        setSubmitting(false);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded) {
        throw new Error('Could not load Razorpay Checkout SDK. Check internet connection.');
      }

      const options = {
        key: rzpOrder.keyId,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
        name: 'Maati Ka Sweets & Snacks',
        description: `Order for ${cart.itemCount} handcrafted item(s)`,
        order_id: rzpOrder.orderId,
        prefill: {
          name: user?.name,
          email: user?.email,
          contact: user?.phone,
        },
        theme: { color: '#A83C24' },
        handler: async (response) => {
          try {
            await apiRequest('/api/payments/razorpay/verify', {
              method: 'POST',
              token,
              body: response,
            });
            await finalizeOrder({
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
          } catch (verifyErr) {
            setError(verifyErr.message);
          } finally {
            setSubmitting(false);
          }
        },
        modal: {
          ondismiss: () => setSubmitting(false),
        },
      };

      const razorpay = new window.Razorpay(options);
      razorpay.open();
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  async function confirmSandboxPayment() {
    if (!sandboxModal) return;
    setSubmitting(true);
    setError('');
    try {
      const fakePaymentId = `pay_demo_${Date.now()}`;
      await apiRequest('/api/payments/razorpay/verify', {
        method: 'POST',
        token,
        body: {
          razorpay_order_id: sandboxModal.orderId,
          razorpay_payment_id: fakePaymentId,
          sandboxToken: sandboxModal.sandboxToken,
          simulated: true,
        },
      });
      setSandboxModal(null);
      await finalizeOrder({
        razorpayOrderId: sandboxModal.orderId,
        razorpayPaymentId: fakePaymentId,
        sandboxToken: sandboxModal.sandboxToken,
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmUpiPayment(e) {
    e.preventDefault();
    if (!upiQrModal) return;
    if (upiUtr.trim().length < 6) {
      setError('Please enter your 12-digit UPI UTR / Transaction Reference ID.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await finalizeOrder({
        upiReferenceId: upiQrModal.referenceId,
        upiTransactionId: upiUtr.trim(),
        upiProofToken: upiQrModal.upiProofToken,
      });
      setUpiQrModal(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (!token) return null;

  return (
    <main className="section-block">
      <div className="container">
        <h1 style={{ fontSize: 'clamp(2rem, 3.5vw, 2.8rem)', marginBottom: '1.5rem' }}>
          {t.checkoutTitle}
        </h1>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: '1.25rem' }}>
            {error}
          </div>
        )}

        {cart.items.length === 0 ? (
          <div className="panel">
            <p style={{ marginBottom: '1rem' }}>Your bag is currently empty.</p>
            <Link to="/menu" className="btn btn-primary">
              Add Items from Menu
            </Link>
          </div>
        ) : (
          <div className="checkout-grid">
            <div style={{ display: 'grid', gap: '1.5rem' }}>
              {/* Delivery Address */}
              <section className="panel">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '1rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                    <MapPin size={20} color="var(--accent-terracotta)" />
                    <h2 style={{ fontSize: '1.35rem' }}>{t.stepAddress}</h2>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setShowNewAddress((prev) => !prev)}
                  >
                    <Plus size={15} />
                    <span>{showNewAddress ? 'Cancel' : 'Add Address'}</span>
                  </button>
                </div>

                {addresses.length > 0 && (
                  <div style={{ display: 'grid', gap: '0.75rem', marginBottom: showNewAddress ? '1.25rem' : 0 }}>
                    {addresses.map((addr) => {
                      const active = selectedAddressId === addr.id;
                      return (
                        <label
                          key={addr.id}
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '0.75rem',
                            padding: '1rem',
                            borderRadius: 'var(--radius-sm)',
                            border: `1.5px solid ${active ? 'var(--accent-terracotta)' : 'var(--border-hairline)'}`,
                            background: active ? 'var(--bg-warm)' : 'var(--bg-canvas)',
                            cursor: 'pointer',
                          }}
                        >
                          <input
                            type="radio"
                            name="deliveryAddress"
                            checked={active}
                            onChange={() => setSelectedAddressId(addr.id)}
                            style={{ marginTop: '0.25rem' }}
                          />
                          <div>
                            <strong>
                              {addr.label} — {addr.full_name}
                            </strong>
                            <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)', marginTop: '0.2rem' }}>
                              {addr.street}
                              {addr.landmark ? `, ${addr.landmark}` : ''}, {addr.city}, {addr.state} —{' '}
                              <span className="tabular-nums">{addr.pincode}</span>
                            </p>
                            <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                              Phone: {addr.phone}
                            </span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}

                {showNewAddress && (
                  <form
                    onSubmit={handleSaveAddress}
                    style={{
                      borderTop: addresses.length > 0 ? '1px solid var(--border-hairline)' : 'none',
                      paddingTop: addresses.length > 0 ? '1.25rem' : 0,
                    }}
                  >
                    <div className="checkout-form-row-2">
                      <div className="field-group">
                        <label htmlFor="addr-name">Recipient Name</label>
                        <input
                          id="addr-name"
                          className="input"
                          required
                          value={newAddress.full_name}
                          onChange={(e) => setNewAddress({ ...newAddress, full_name: e.target.value })}
                        />
                      </div>
                      <div className="field-group">
                        <label htmlFor="addr-phone">Mobile Number</label>
                        <input
                          id="addr-phone"
                          className="input"
                          required
                          value={newAddress.phone}
                          onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="field-group">
                      <label htmlFor="addr-street">Flat / House No., Building, Street</label>
                      <input
                        id="addr-street"
                        className="input"
                        required
                        value={newAddress.street}
                        onChange={(e) => setNewAddress({ ...newAddress, street: e.target.value })}
                      />
                    </div>

                    <div className="checkout-form-row-2">
                      <div className="field-group">
                        <label htmlFor="addr-landmark">Landmark (Optional)</label>
                        <input
                          id="addr-landmark"
                          className="input"
                          value={newAddress.landmark}
                          onChange={(e) => setNewAddress({ ...newAddress, landmark: e.target.value })}
                        />
                      </div>
                      <div className="field-group">
                        <label htmlFor="addr-label">Address Label</label>
                        <select
                          id="addr-label"
                          className="select"
                          value={newAddress.label}
                          onChange={(e) => setNewAddress({ ...newAddress, label: e.target.value })}
                        >
                          <option value="Home">Home</option>
                          <option value="Work">Work</option>
                          <option value="Family">Family / Gift</option>
                        </select>
                      </div>
                    </div>

                    <div className="checkout-form-row-3">
                      <div className="field-group">
                        <label htmlFor="addr-city">City</label>
                        <input
                          id="addr-city"
                          className="input"
                          required
                          value={newAddress.city}
                          onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
                        />
                      </div>
                      <div className="field-group">
                        <label htmlFor="addr-state">State</label>
                        <input
                          id="addr-state"
                          className="input"
                          required
                          value={newAddress.state}
                          onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })}
                        />
                      </div>
                      <div className="field-group">
                        <label htmlFor="addr-pin">Pincode</label>
                        <input
                          id="addr-pin"
                          className="input"
                          required
                          pattern="\d{6}"
                          placeholder="411004"
                          value={newAddress.pincode}
                          onChange={(e) => setNewAddress({ ...newAddress, pincode: e.target.value })}
                        />
                      </div>
                    </div>

                    <button type="submit" className="btn btn-dark btn-sm">
                      Save &amp; Use This Address
                    </button>
                  </form>
                )}
              </section>

              {/* Payment Method (Step 6: COD + Razorpay) */}
              <section className="panel">
                <h2 style={{ fontSize: '1.35rem', marginBottom: '1rem' }}>{t.stepPayment}</h2>
                <div style={{ display: 'grid', gap: '0.85rem' }}>
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.85rem',
                      padding: '1rem',
                      borderRadius: 'var(--radius-sm)',
                      border: `1.5px solid ${paymentMethod === 'COD' ? 'var(--accent-terracotta)' : 'var(--border-hairline)'}`,
                      background: paymentMethod === 'COD' ? 'var(--bg-warm)' : 'var(--bg-canvas)',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === 'COD'}
                      onChange={() => setPaymentMethod('COD')}
                    />
                    <Banknote size={22} color="var(--accent-leaf)" />
                    <div>
                      <strong>Cash on Delivery (COD)</strong>
                      <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
                        Pay via cash or doorstep UPI scan when your sweets arrive.
                      </p>
                    </div>
                  </label>

                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.85rem',
                      padding: '1rem',
                      borderRadius: 'var(--radius-sm)',
                      border: `1.5px solid ${paymentMethod === 'UPI_QR' ? 'var(--accent-terracotta)' : 'var(--border-hairline)'}`,
                      background: paymentMethod === 'UPI_QR' ? 'var(--bg-warm)' : 'var(--bg-canvas)',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === 'UPI_QR'}
                      onChange={() => setPaymentMethod('UPI_QR')}
                    />
                    <QrCode size={22} color="var(--accent-terracotta)" />
                    <div>
                      <strong>Dynamic UPI QR Code (Exact Locked Bill Amount)</strong>
                      <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
                        Scan with GPay, PhonePe, or Paytm — auto-locks exact ₹{cart.totalAmount.toFixed(0)} bill.
                      </p>
                    </div>
                  </label>

                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.85rem',
                      padding: '1rem',
                      borderRadius: 'var(--radius-sm)',
                      border: `1.5px solid ${paymentMethod === 'RAZORPAY' ? 'var(--accent-terracotta)' : 'var(--border-hairline)'}`,
                      background: paymentMethod === 'RAZORPAY' ? 'var(--bg-warm)' : 'var(--bg-canvas)',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === 'RAZORPAY'}
                      onChange={() => setPaymentMethod('RAZORPAY')}
                    />
                    <CreditCard size={22} color="var(--accent-terracotta)" />
                    <div>
                      <strong>
                        Razorpay Online (UPI / Cards / Netbanking){' '}
                        {!paymentConfig.razorpayConfigured && '· Sandbox Ready'}
                      </strong>
                      <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
                        Instant order confirmation via Razorpay payment gateway.
                      </p>
                    </div>
                  </label>
                </div>

                <div className="field-group" style={{ marginTop: '1.15rem', marginBottom: 0 }}>
                  <label htmlFor="order-notes">Kitchen or Delivery Instructions (Optional)</label>
                  <textarea
                    id="order-notes"
                    rows={2}
                    className="textarea"
                    placeholder="E.g. Pack gift ribbon or call upon arrival..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
              </section>
            </div>

            {/* Order Summary */}
            <aside className="panel">
              <h2 style={{ fontSize: '1.35rem', marginBottom: '1rem' }}>Order Summary</h2>
              <div style={{ display: 'grid', gap: '0.65rem', marginBottom: '1rem' }}>
                {cart.items.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.92rem',
                      gap: '0.5rem',
                    }}
                  >
                    <span>
                      {item.name} × <strong className="tabular-nums">{item.quantity}</strong>
                    </span>
                    <span className="tabular-nums">₹{Number(item.lineTotal).toFixed(0)}</span>
                  </div>
                ))}
              </div>

              <div
                style={{
                  borderTop: '1px solid var(--border-hairline)',
                  paddingTop: '0.8rem',
                  display: 'grid',
                  gap: '0.45rem',
                  marginBottom: '1.25rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem' }}>
                  <span style={{ color: 'var(--ink-secondary)' }}>Taxable Value</span>
                  <span className="tabular-nums">₹{(cart.subtotal / 1.05).toFixed(2)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem' }}>
                  <span style={{ color: 'var(--ink-secondary)' }}>CGST + SGST (5% Incl.)</span>
                  <span className="tabular-nums">₹{(cart.subtotal - cart.subtotal / 1.05).toFixed(2)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.92rem' }}>
                  <span style={{ color: 'var(--ink-secondary)' }}>Items Subtotal</span>
                  <span className="tabular-nums">₹{cart.subtotal.toFixed(0)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.92rem' }}>
                  <span style={{ color: 'var(--ink-secondary)' }}>Delivery Fee</span>
                  <span className="tabular-nums">
                    {cart.deliveryFee === 0 ? 'Free' : `₹${cart.deliveryFee.toFixed(0)}`}
                  </span>
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '1.2rem',
                    fontWeight: 800,
                    paddingTop: '0.5rem',
                    borderTop: '1px solid var(--border-hairline)',
                  }}
                >
                  <span>Payable Total</span>
                  <span className="tabular-nums">₹{cart.totalAmount.toFixed(0)}</span>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                style={{ width: '100%' }}
                disabled={submitting}
                onClick={handlePlaceOrder}
              >
                <ShieldCheck size={18} />
                <span>
                  {submitting
                    ? 'Processing Order...'
                    : paymentMethod === 'COD'
                    ? `Place COD Order · ₹${cart.totalAmount.toFixed(0)}`
                    : paymentMethod === 'UPI_QR'
                    ? `Generate Exact ₹${cart.totalAmount.toFixed(0)} UPI QR`
                    : `Pay ₹${cart.totalAmount.toFixed(0)} Online`}
                </span>
              </button>
            </aside>
          </div>
        )}
      </div>

      {/* Dynamic Exact-Amount UPI QR Modal */}
      {upiQrModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Scan UPI QR code">
          <div className="modal-card" style={{ textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h3 style={{ fontSize: '1.35rem' }}>Scan to Pay Exact Bill</h3>
              <span className="status-badge status-DELIVERED tabular-nums">
                ₹{Number(upiQrModal.amount).toFixed(2)}
              </span>
            </div>

            <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', marginBottom: '1rem' }}>
              Locked to exact order total via NPCI UPI QR (GPay / PhonePe / Paytm). Neither less nor more can be paid.
            </p>

            <div
              style={{
                display: 'inline-block',
                padding: '0.85rem',
                background: '#FFFFFF',
                border: '1px solid var(--border-strong)',
                borderRadius: 'var(--radius-md)',
                marginBottom: '0.85rem',
              }}
            >
              <img
                src={upiQrModal.qrDataUrl}
                alt={`UPI QR code locked for ₹${Number(upiQrModal.amount).toFixed(2)}`}
                style={{ width: '210px', height: '210px', marginInline: 'auto' }}
              />
            </div>

            <div
              style={{
                background: 'var(--bg-warm)',
                padding: '0.7rem 0.95rem',
                borderRadius: 'var(--radius-sm)',
                fontSize: '0.86rem',
                marginBottom: '1rem',
              }}
            >
              <div>
                Payee UPI ID: <strong>{upiQrModal.merchantUpiId}</strong>
              </div>
              <div>
                Locked Amount: <strong className="tabular-nums">₹{Number(upiQrModal.amount).toFixed(2)}</strong>
              </div>
              <a
                href={upiQrModal.upiUri}
                style={{ color: 'var(--accent-terracotta)', fontWeight: 700, display: 'inline-block', marginTop: '0.3rem' }}
              >
                Open directly in UPI App
              </a>
            </div>

            <form onSubmit={confirmUpiPayment} style={{ textAlign: 'left' }}>
              <div className="field-group">
                <label htmlFor="upi-utr-input">Enter 12-digit UPI UTR / Transaction ID</label>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <input
                    id="upi-utr-input"
                    className="input tabular-nums"
                    required
                    minLength={6}
                    placeholder="e.g. 433912884501"
                    value={upiUtr}
                    onChange={(e) => setUpiUtr(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setUpiUtr(`UTR${Date.now().toString().slice(-9)}`)}
                  >
                    Demo UTR
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setUpiQrModal(null)}
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  <CheckCircle2 size={16} />
                  <span>{submitting ? 'Confirming...' : 'Confirm & Place Order'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Sandbox Razorpay Modal when live API keys aren't set yet */}
      {sandboxModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Razorpay test checkout">
          <div className="modal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ fontSize: '1.35rem' }}>Razorpay Sandbox Checkout</h3>
              <span className="status-badge status-PLACED">Test Mode</span>
            </div>
            <p style={{ fontSize: '0.92rem', color: 'var(--ink-secondary)', marginBottom: '1rem' }}>
              No live Razorpay keys are set in <code>backend/.env</code> yet, so this simulated gateway
              demonstrates the exact signature-verified payment flow.
            </p>
            <div
              style={{
                background: 'var(--bg-warm)',
                padding: '0.9rem 1rem',
                borderRadius: 'var(--radius-sm)',
                marginBottom: '1.25rem',
                fontSize: '0.9rem',
              }}
            >
              <div>
                Gateway Order ID: <code className="tabular-nums">{sandboxModal.orderId}</code>
              </div>
              <div style={{ marginTop: '0.35rem', fontWeight: 700 }}>
                Amount: <span className="tabular-nums">₹{(sandboxModal.amount / 100).toFixed(0)}</span>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSandboxModal(null)}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={confirmSandboxPayment}
                disabled={submitting}
              >
                <CheckCircle2 size={16} />
                <span>{submitting ? 'Confirming...' : 'Simulate Payment Success'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
