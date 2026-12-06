import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export const ADMIN_WHATSAPP = (import.meta.env.VITE_ADMIN_WHATSAPP || '919238393961').replace(/\D/g, '');
const DEFAULT_GSTIN = '27AABCM9238K1Z5';
const DEFAULT_FSSAI = '11524036001289';
const DEFAULT_STORE_ADDRESS = 'Shop 4, Ground Floor, Deccan Gymkhana, Pune - 411004, Maharashtra';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function computeOrderGst(order) {
  const subtotal = Number(order?.subtotal || 0);
  const gstRate = Number(order?.gst_rate || 5);
  const taxable =
    order?.taxable_amount !== undefined && order?.taxable_amount !== null && Number(order.taxable_amount) > 0
      ? Number(order.taxable_amount)
      : Number((subtotal / (1 + gstRate / 100)).toFixed(2));
  const totalGst = Number((subtotal - taxable).toFixed(2));
  const cgst =
    order?.cgst_amount !== undefined && order?.cgst_amount !== null && Number(order.cgst_amount) > 0
      ? Number(order.cgst_amount)
      : Number((totalGst / 2).toFixed(2));
  const sgst =
    order?.sgst_amount !== undefined && order?.sgst_amount !== null && Number(order.sgst_amount) > 0
      ? Number(order.sgst_amount)
      : Number((totalGst - cgst).toFixed(2));
  const deliveryFee = Number(order?.delivery_fee || 0);
  const total = Number(order?.total_amount || subtotal + deliveryFee);
  const invoiceNo =
    order?.invoice_number || String(order?.order_number || 'MK-DRAFT').replace(/^MK-/, 'INV-');

  return {
    invoiceNo,
    gstRate,
    taxable,
    cgst,
    sgst,
    totalGst,
    subtotal,
    deliveryFee,
    total,
  };
}

export function buildInvoiceHtml(order) {
  const tax = computeOrderGst(order);
  const gstin = order?.storeMeta?.gstin || DEFAULT_GSTIN;
  const address = order?.storeMeta?.address || DEFAULT_STORE_ADDRESS;

  const rows = (order.items || [])
    .map((item, index) => {
      const lineTotal = Number(item.total_price || 0);
      const lineTaxable = Number((lineTotal / (1 + tax.gstRate / 100)).toFixed(2));
      return `
      <tr>
        <td>${index + 1}</td>
        <td><strong>${escapeHtml(item.product_name)}</strong><br/><small>${escapeHtml(item.weight)}</small></td>
        <td style="text-align:center;">21069099</td>
        <td style="text-align:center;">${Number(item.quantity)}</td>
        <td style="text-align:right;">₹${Number(item.unit_price).toFixed(2)}</td>
        <td style="text-align:right;">₹${lineTaxable.toFixed(2)}</td>
        <td style="text-align:right;"><strong>₹${lineTotal.toFixed(2)}</strong></td>
      </tr>`;
    })
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Maati Ka GST Tax Invoice - ${escapeHtml(tax.invoiceNo)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #141416; background: #fff; margin: 0; padding: 28px; }
    .bill { max-width: 780px; margin: 0 auto; border: 1.5px solid #141416; border-radius: 12px; overflow: hidden; }
    .head { background: #141416; color: #fff; padding: 20px 24px; display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
    .head h1 { margin: 0 0 4px; font-size: 22px; letter-spacing: -0.02em; }
    .tag { display: inline-block; background: #E85021; color: #fff; font-size: 11px; font-weight: 700; padding: 3px 9px; border-radius: 999px; letter-spacing: 0.04em; text-transform: uppercase; margin-bottom: 6px; }
    .body { padding: 22px 24px; }
    .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; border-bottom: 1px solid #E5E7EB; padding-bottom: 14px; margin-bottom: 16px; font-size: 13px; line-height: 1.5; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 16px; }
    th, td { padding: 9px 8px; border-bottom: 1px solid #E5E7EB; text-align: left; }
    th { background: #FFF3EE; font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: #7C2D12; }
    .bottom-grid { display: grid; grid-template-columns: 1fr 300px; gap: 20px; align-items: start; }
    .gst-note { background: #F8F9FB; border: 1px solid #E5E7EB; border-radius: 8px; padding: 12px; font-size: 12px; color: #4B5563; line-height: 1.55; }
    .totals { font-size: 13px; display: grid; gap: 6px; background: #FFF8F5; padding: 14px; border-radius: 10px; border: 1px solid #FADCD1; }
    .totals div { display: flex; justify-content: space-between; }
    .grand { font-size: 16px; font-weight: 800; border-top: 2px solid #141416; padding-top: 8px; margin-top: 4px; color: #E85021; }
    .foot { margin-top: 20px; padding-top: 12px; border-top: 1px dashed #D1D5DB; font-size: 11.5px; color: #6B7280; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="bill">
    <div class="head">
      <div>
        <span class="tag">Tax Invoice</span>
        <h1>MAATI KA SWEETS &amp; SNACKS</h1>
        <div style="font-size:12px;color:#D1D5DB;">${escapeHtml(address)}</div>
        <div style="font-size:12px;color:#D1D5DB;margin-top:4px;">GSTIN: <strong>${escapeHtml(gstin)}</strong> &middot; FSSAI: ${DEFAULT_FSSAI}</div>
      </div>
      <div style="text-align:right;font-size:13px;">
        <div style="font-size:15px;font-weight:800;">${escapeHtml(tax.invoiceNo)}</div>
        <div style="color:#FBBF24;">Order: ${escapeHtml(order.order_number)}</div>
        <div style="color:#D1D5DB;font-size:12px;">${escapeHtml(new Date(order.created_at).toLocaleString())}</div>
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
          <strong>Order &amp; GST Info:</strong><br/>
          Status: <strong>${escapeHtml(order.status)}</strong><br/>
          Payment: ${escapeHtml(order.payment_method)} (${escapeHtml(order.payment_status)})<br/>
          ${order.estimated_delivery_text ? `Est. Delivery: ${escapeHtml(order.estimated_delivery_text)}<br/>` : ''}
          ${order.razorpay_payment_id ? `Txn ID: ${escapeHtml(order.razorpay_payment_id)}` : ''}
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Sweet / Snack Item</th>
            <th style="text-align:center;">HSN</th>
            <th style="text-align:center;">Qty</th>
            <th style="text-align:right;">Rate</th>
            <th style="text-align:right;">Taxable</th>
            <th style="text-align:right;">Total (Incl. GST)</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>

      <div class="bottom-grid">
        <div class="gst-note">
          <strong>GST Declaration (5% Composite Sweets &amp; Namkeen Rate):</strong><br/>
          All item rates above are inclusive of ${tax.gstRate}% GST (2.5% CGST + 2.5% SGST) under HSN 21069099.
          Prepared 100% pure vegetarian in pure cow ghee.<br/>
          Support Desk: +91 92383 93961
        </div>
        <div class="totals">
          <div><span>Taxable Value</span><span>₹${tax.taxable.toFixed(2)}</span></div>
          <div><span>CGST @ ${(tax.gstRate / 2).toFixed(1)}%</span><span>₹${tax.cgst.toFixed(2)}</span></div>
          <div><span>SGST @ ${(tax.gstRate / 2).toFixed(1)}%</span><span>₹${tax.sgst.toFixed(2)}</span></div>
          <div><span>Items Subtotal</span><span>₹${tax.subtotal.toFixed(2)}</span></div>
          <div><span>Delivery Fee</span><span>${tax.deliveryFee === 0 ? 'Free' : `₹${tax.deliveryFee.toFixed(2)}`}</span></div>
          <div class="grand"><span>Grand Total</span><span>₹${tax.total.toFixed(2)}</span></div>
        </div>
      </div>

      <div class="foot">
        <span>100% Pure Vegetarian Artisanal Kitchen</span>
        <span>Computer-generated GST Tax Invoice — Valid without signature</span>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export function downloadOrderBill(order) {
  const tax = computeOrderGst(order);
  const gstin = order?.storeMeta?.gstin || DEFAULT_GSTIN;
  const address = order?.storeMeta?.address || DEFAULT_STORE_ADDRESS;

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner
  doc.setFillColor(20, 20, 22);
  doc.rect(0, 0, pageWidth, 108, 'F');

  // Tax Invoice Pill
  doc.setFillColor(232, 80, 33);
  doc.roundedRect(36, 18, 88, 18, 4, 4, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.text('TAX INVOICE', 47, 30);

  doc.setFontSize(17);
  doc.text('MAATI KA SWEETS & SNACKS', 36, 56);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(215, 220, 226);
  doc.text(address, 36, 73);
  doc.text(`GSTIN: ${gstin}   |   FSSAI: ${DEFAULT_FSSAI}   |   Helpdesk: +91 92383 93961`, 36, 89);

  // Invoice Right Block
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(tax.invoiceNo, pageWidth - 36, 42, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(255, 190, 90);
  doc.text(`Order: ${order.order_number || ''}`, pageWidth - 36, 58, { align: 'right' });
  doc.setTextColor(215, 220, 226);
  doc.setFontSize(8.5);
  doc.text(`Date: ${new Date(order.created_at || Date.now()).toLocaleString()}`, pageWidth - 36, 74, {
    align: 'right',
  });

  // Customer & Order Metadata Box
  doc.setDrawColor(230, 232, 236);
  doc.setFillColor(249, 250, 251);
  doc.roundedRect(36, 124, pageWidth - 72, 76, 6, 6, 'FD');

  doc.setTextColor(20, 20, 22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('BILLED & SHIPPED TO', 48, 142);
  doc.text('ORDER & PAYMENT SUMMARY', 325, 142);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(65, 70, 80);
  const custLines = [
    order.shipping_name || 'Customer',
    order.shipping_phone ? `Phone: ${order.shipping_phone}` : '',
    order.shipping_address || '',
  ]
    .filter(Boolean)
    .join('\n');
  doc.text(doc.splitTextToSize(custLines, 250), 48, 157);

  const metaLines = [
    `Status: ${order.status || 'PLACED'}`,
    `Payment: ${order.payment_method || 'COD'} (${order.payment_status || 'PENDING'})`,
    order.estimated_delivery_text ? `Est. Delivery: ${order.estimated_delivery_text}` : '',
    order.razorpay_payment_id ? `Txn Ref: ${order.razorpay_payment_id}` : '',
  ]
    .filter(Boolean)
    .join('\n');
  doc.text(doc.splitTextToSize(metaLines, 225), 325, 157);

  // Line Items Table
  const tableRows = (order.items || []).map((item, idx) => {
    const lineTotal = Number(item.total_price || 0);
    const lineTaxable = Number((lineTotal / (1 + tax.gstRate / 100)).toFixed(2));
    return [
      String(idx + 1),
      `${item.product_name} (${item.weight || 'Pack'})`,
      '21069099',
      String(Number(item.quantity || 1)),
      `Rs. ${Number(item.unit_price || 0).toFixed(2)}`,
      `Rs. ${lineTaxable.toFixed(2)}`,
      `Rs. ${lineTotal.toFixed(2)}`,
    ];
  });

  autoTable(doc, {
    startY: 216,
    margin: { left: 36, right: 36 },
    head: [['#', 'Item Description', 'HSN', 'Qty', 'Rate', 'Taxable', 'Total (Incl. GST)']],
    body: tableRows,
    headStyles: {
      fillColor: [232, 80, 33],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    bodyStyles: {
      fontSize: 8.8,
      textColor: [30, 32, 38],
      cellPadding: 7,
    },
    alternateRowStyles: {
      fillColor: [255, 248, 245],
    },
    columnStyles: {
      0: { cellWidth: 26, halign: 'center' },
      2: { cellWidth: 56, halign: 'center' },
      3: { cellWidth: 32, halign: 'center' },
      4: { cellWidth: 68, halign: 'right' },
      5: { cellWidth: 68, halign: 'right' },
      6: { cellWidth: 82, halign: 'right', fontStyle: 'bold' },
    },
  });

  const finalY = (doc.lastAutoTable?.finalY || 320) + 18;

  // Tax Summary Card (Right)
  doc.setFillColor(255, 245, 240);
  doc.setDrawColor(246, 204, 188);
  doc.roundedRect(330, finalY, pageWidth - 366, 134, 6, 6, 'FD');

  const summaryRows = [
    ['Taxable Value', `Rs. ${tax.taxable.toFixed(2)}`],
    [`CGST @ ${(tax.gstRate / 2).toFixed(1)}%`, `Rs. ${tax.cgst.toFixed(2)}`],
    [`SGST @ ${(tax.gstRate / 2).toFixed(1)}%`, `Rs. ${tax.sgst.toFixed(2)}`],
    ['Items Subtotal', `Rs. ${tax.subtotal.toFixed(2)}`],
    ['Delivery Fee', tax.deliveryFee === 0 ? 'Free' : `Rs. ${tax.deliveryFee.toFixed(2)}`],
  ];

  let yPos = finalY + 20;
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(55, 60, 70);
  summaryRows.forEach(([label, val]) => {
    doc.text(label, 344, yPos);
    doc.text(val, pageWidth - 48, yPos, { align: 'right' });
    yPos += 17;
  });

  doc.setDrawColor(20, 20, 22);
  doc.line(344, yPos - 4, pageWidth - 48, yPos - 4);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(232, 80, 33);
  doc.text('GRAND TOTAL', 344, yPos + 13);
  doc.text(`Rs. ${tax.total.toFixed(2)}`, pageWidth - 48, yPos + 13, { align: 'right' });

  // GST Note Block (Left)
  doc.setFillColor(248, 249, 251);
  doc.setDrawColor(229, 231, 235);
  doc.roundedRect(36, finalY, 276, 108, 6, 6, 'FD');
  doc.setTextColor(20, 20, 22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.text('GST COMPLIANCE NOTE', 48, finalY + 18);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(75, 85, 99);
  const gstNote = doc.splitTextToSize(
    `All Indian sweets & savoury snacks under HSN 21069099 attract ${tax.gstRate}% GST (2.5% CGST + 2.5% SGST), already included in item rates.\n100% Pure Vegetarian Kitchen — Deccan Gymkhana, Pune.\nAdmin WhatsApp Desk: +91 92383 93961`,
    252
  );
  doc.text(gstNote, 48, finalY + 34);

  // Footer
  doc.setDrawColor(220, 224, 230);
  doc.line(36, finalY + 158, pageWidth - 36, finalY + 158);
  doc.setFontSize(8);
  doc.setTextColor(120, 125, 135);
  doc.text('Thank you for ordering fresh mithai from Maati Ka Sweets & Snacks!', 36, finalY + 174);
  doc.text('Computer-generated GST Invoice', pageWidth - 36, finalY + 174, { align: 'right' });

  doc.save(`Maati-Ka-GST-Invoice-${order.order_number || tax.invoiceNo}.pdf`);
}

export function printOrderBill(order) {
  const html = buildInvoiceHtml(order);
  const win = window.open('', '_blank', 'width=860,height=920');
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
  const targetPhone = (order?.storeMeta?.adminWhatsapp || ADMIN_WHATSAPP || '919238393961').replace(/\D/g, '');
  const tax = computeOrderGst(order);
  const itemsText = (order.items || [])
    .map((item) => `• ${item.product_name} (${item.weight}) x ${item.quantity} = ₹${Number(item.total_price).toFixed(0)}`)
    .join('\n');

  const trackUrl = `${window.location.origin}/track/${order.order_number}`;
  const message = [
    `*New Order Alert — Maati Ka Sweets & Snacks*`,
    `Order Code: *${order.order_number}* (${tax.invoiceNo})`,
    `Customer: ${order.shipping_name}${order.shipping_phone ? ` (${order.shipping_phone})` : ''}`,
    `Address: ${order.shipping_address}`,
    ``,
    `*Items:*`,
    itemsText,
    ``,
    `Taxable: ₹${tax.taxable.toFixed(2)} | CGST+SGST (5%): ₹${tax.totalGst.toFixed(2)}`,
    `Total Payable: *₹${tax.total.toFixed(0)}* (${order.payment_method} · ${order.payment_status})`,
    order.estimated_delivery_text ? `Queue ETA: *${order.estimated_delivery_text}*` : '',
    `Track Live: ${trackUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  return `https://wa.me/${targetPhone}?text=${encodeURIComponent(message)}`;
}
