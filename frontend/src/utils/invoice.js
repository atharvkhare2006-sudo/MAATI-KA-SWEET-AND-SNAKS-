const ADMIN_WHATSAPP = (import.meta.env.VITE_ADMIN_WHATSAPP || '919820011223').replace(/\D/g, '');

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildInvoiceHtml(order) {
  const rows = (order.items || [])
    .map(
      (item, index) => `
      <tr>
        <td>${index + 1}</td>
        <td><strong>${escapeHtml(item.product_name)}</strong><br/><small>${escapeHtml(item.weight)}</small></td>
        <td style="text-align:center;">${Number(item.quantity)}</td>
        <td style="text-align:right;">₹${Number(item.unit_price).toFixed(2)}</td>
        <td style="text-align:right;"><strong>₹${Number(item.total_price).toFixed(2)}</strong></td>
      </tr>`
    )
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Maati Ka Bill - ${escapeHtml(order.order_number)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #1E1713; background: #fff; margin: 0; padding: 32px; }
    .bill { max-width: 720px; margin: 0 auto; border: 2px solid #1E1713; border-radius: 10px; overflow: hidden; }
    .head { background: #A83C24; color: #FAF6F0; padding: 20px 24px; display: flex; justify-content: space-between; align-items: center; }
    .head h1 { margin: 0; font-size: 24px; }
    .body { padding: 24px; }
    .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; border-bottom: 1px solid #E5D9C8; padding-bottom: 16px; margin-bottom: 16px; font-size: 14px; }
    table { width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 16px; }
    th, td { padding: 10px 8px; border-bottom: 1px solid #E5D9C8; text-align: left; }
    th { background: #FAF6F0; font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em; }
    .totals { max-width: 280px; margin-left: auto; font-size: 14px; display: grid; gap: 6px; }
    .totals div { display: flex; justify-content: space-between; }
    .grand { font-size: 18px; font-weight: 800; border-top: 2px solid #1E1713; padding-top: 8px; margin-top: 4px; }
    .foot { margin-top: 24px; padding-top: 12px; border-top: 1px dashed #C8B69F; font-size: 12px; color: #5E4D42; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="bill">
    <div class="head">
      <div>
        <h1>MAATI KA SWEETS &amp; SNACKS</h1>
        <div>Tax Invoice / Order Bill</div>
      </div>
      <div style="text-align:right;">
        <strong>${escapeHtml(order.order_number)}</strong><br/>
        <small>${escapeHtml(new Date(order.created_at).toLocaleString())}</small>
      </div>
    </div>
    <div class="body">
      <div class="meta">
        <div>
          <strong>Billed &amp; Shipped To:</strong><br/>
          ${escapeHtml(order.shipping_name)}<br/>
          ${order.shipping_phone ? `Phone: ${escapeHtml(order.shipping_phone)}<br/>` : ''}
          ${escapeHtml(order.shipping_address)}
        </div>
        <div>
          <strong>Order &amp; Payment Status:</strong><br/>
          Status: <strong>${escapeHtml(order.status)}</strong><br/>
          Payment: ${escapeHtml(order.payment_method)} (${escapeHtml(order.payment_status)})<br/>
          ${order.razorpay_payment_id ? `Txn ID: ${escapeHtml(order.razorpay_payment_id)}` : ''}
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Sweet / Snack Item</th>
            <th style="text-align:center;">Qty</th>
            <th style="text-align:right;">Rate</th>
            <th style="text-align:right;">Amount</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>

      <div class="totals">
        <div><span>Subtotal</span><span>₹${Number(order.subtotal).toFixed(2)}</span></div>
        <div><span>Delivery Fee</span><span>${Number(order.delivery_fee) === 0 ? 'Free' : `₹${Number(order.delivery_fee).toFixed(2)}`}</span></div>
        <div class="grand"><span>Total</span><span>₹${Number(order.total_amount).toFixed(2)}</span></div>
      </div>

      <div class="foot">
        <span>100% Pure Vegetarian Artisanal Kitchen</span>
        <span>Thank you for ordering from Maati Ka!</span>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export function downloadOrderBill(order) {
  const html = buildInvoiceHtml(order);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Maati-Ka-Bill-${order.order_number}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function printOrderBill(order) {
  const html = buildInvoiceHtml(order);
  const win = window.open('', '_blank', 'width=820,height=900');
  if (!win) {
    downloadOrderBill(order);
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 250);
}

export function buildAdminWhatsAppUrl(order) {
  const itemsText = (order.items || [])
    .map((item) => `• ${item.product_name} (${item.weight}) x ${item.quantity} = ₹${Number(item.total_price).toFixed(0)}`)
    .join('\n');

  const trackUrl = `${window.location.origin}/track/${order.order_number}`;
  const message = [
    `*New Order — Maati Ka Sweets & Snacks*`,
    `Order Code: *${order.order_number}*`,
    `Customer: ${order.shipping_name}${order.shipping_phone ? ` (${order.shipping_phone})` : ''}`,
    `Address: ${order.shipping_address}`,
    ``,
    `*Items:*`,
    itemsText,
    ``,
    `Total: *₹${Number(order.total_amount).toFixed(0)}* (${order.payment_method} · ${order.payment_status})`,
    `Track Live: ${trackUrl}`,
  ].join('\n');

  return `https://wa.me/${ADMIN_WHATSAPP}?text=${encodeURIComponent(message)}`;
}
