import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export const ADMIN_SUPPORT_PHONE = '919238393961';
const DEFAULT_GSTIN = '27AABCM9238K1Z5';
const DEFAULT_FSSAI = '11524036001289';
const DEFAULT_STORE_ADDRESS = 'Shop 4, Ground Floor, Deccan Gymkhana, Pune - 411004, Maharashtra';
const STORE_URL = (import.meta.env.VITE_STORE_URL || 'http://localhost:5173').replace(/\/$/, '');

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

export function downloadOrderBill(order) {
  const tax = computeOrderGst(order);
  const gstin = order?.storeMeta?.gstin || DEFAULT_GSTIN;
  const address = order?.storeMeta?.address || DEFAULT_STORE_ADDRESS;

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(17, 17, 20);
  doc.rect(0, 0, pageWidth, 108, 'F');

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
  doc.text(`GSTIN: ${gstin}   |   FSSAI: ${DEFAULT_FSSAI}   |   Kitchen Desk: +91 92383 93961`, 36, 89);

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
    `All Indian sweets & savoury snacks under HSN 21069099 attract ${tax.gstRate}% GST (2.5% CGST + 2.5% SGST), already included in item rates.\n100% Pure Vegetarian Kitchen — Deccan Gymkhana, Pune.\nAdmin Kitchen Desk: +91 92383 93961`,
    252
  );
  doc.text(gstNote, 48, finalY + 34);

  doc.setDrawColor(220, 224, 230);
  doc.line(36, finalY + 158, pageWidth - 36, finalY + 158);
  doc.setFontSize(8);
  doc.setTextColor(120, 125, 135);
  doc.text('Maati Ka Sweets & Snacks — Official Kitchen Copy', 36, finalY + 174);
  doc.text('Computer-generated GST Invoice', pageWidth - 36, finalY + 174, { align: 'right' });

  doc.save(`Maati-Ka-GST-Invoice-${order.order_number || tax.invoiceNo}.pdf`);
}

export function normalizeIndianWhatsApp(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return ADMIN_SUPPORT_PHONE;
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildCustomerConfirmationWhatsAppUrl(order, customEtaText) {
  const customerPhone = normalizeIndianWhatsApp(order?.shipping_phone);
  const eta = customEtaText || order?.estimated_delivery_text || '25-35 mins';
  const tax = computeOrderGst(order);
  const trackUrl = `${STORE_URL}/track/${order.order_number}`;
  const statusLabel = String(order.status || 'CONFIRMED').replaceAll('_', ' ');

  const lines = [
    `Namaste ${order.shipping_name || 'Guest'},`,
    `Thank you for ordering from *Maati Ka Sweets & Snacks*!`,
    ``,
    `Order Code: *${order.order_number}* (${tax.invoiceNo})`,
    `Current Status: *${statusLabel}*`,
    `Estimated Delivery Time: *${eta}* (calculated from current Pune kitchen workload)`,
    `Order Total: *₹${tax.total.toFixed(0)}* (${order.payment_method} · ${order.payment_status})`,
    ``,
    `Track your order & live delivery route map:`,
    trackUrl,
    ``,
    `Need changes? Reply directly to Maati Ka Kitchen Desk (+91 92383 93961).`,
  ];

  return `https://wa.me/${customerPhone}?text=${encodeURIComponent(lines.join('\n'))}`;
}
