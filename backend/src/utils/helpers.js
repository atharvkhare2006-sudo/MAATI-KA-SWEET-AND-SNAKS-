import crypto from 'node:crypto';

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export function generateOrderNumber() {
  const now = new Date();
  const y = now.getFullYear().toString().slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let rand = '';
  for (let i = 0; i < 6; i += 1) {
    rand += chars[crypto.randomInt(0, chars.length)];
  }
  return `MK-${y}${m}${d}-${rand}`;
}

export function generateInvoiceNumber(orderNumber) {
  return String(orderNumber || '').replace(/^MK-/, 'INV-');
}

export function calculateDeliveryFee(subtotal) {
  return Number(subtotal) >= 499 ? 0 : 40;
}

export function computeGstBreakdown(subtotal, rate = 5) {
  const total = Number(subtotal) || 0;
  const taxableAmount = Number((total / (1 + rate / 100)).toFixed(2));
  const totalGst = Number((total - taxableAmount).toFixed(2));
  const cgstAmount = Number((totalGst / 2).toFixed(2));
  const sgstAmount = Number((totalGst - cgstAmount).toFixed(2));
  return {
    gstRate: rate,
    taxableAmount,
    cgstAmount,
    sgstAmount,
    gstAmount: totalGst,
  };
}

export function computeDynamicEta(pendingCount = 0) {
  const count = Math.max(0, Number(pendingCount) || 0);
  const minMins = 25 + count * 10;
  const maxMins = minMins + 10;
  return {
    estimatedMinutes: minMins,
    estimatedDeliveryText: `${minMins}-${maxMins} mins`,
    pendingCount: count,
  };
}

export function computeTrackingMap(order) {
  const kitchen = {
    name: 'Maati Ka Kitchen (Deccan Gymkhana, Pune)',
    lat: 18.5158,
    lng: 73.8414,
  };

  // Deterministic destination offset around Pune/city derived from order_number hash
  const hash = crypto.createHash('md5').update(String(order.order_number || order.id || 'MK')).digest();
  const latOffset = ((hash[0] % 60) - 25) / 1000;
  const lngOffset = ((hash[1] % 60) - 25) / 1000;

  const destination = {
    label: order.shipping_address || 'Delivery Destination',
    lat: Number((18.5246 + latOffset).toFixed(5)),
    lng: Number((73.8615 + lngOffset).toFixed(5)),
  };

  let progressPct = 0;
  if (order.status === 'PLACED') progressPct = 10;
  if (order.status === 'CONFIRMED') progressPct = 25;
  if (order.status === 'PREPARING') progressPct = 45;
  if (order.status === 'OUT_FOR_DELIVERY') progressPct = 74;
  if (order.status === 'DELIVERED') progressPct = 100;

  const ratio = progressPct / 100;
  const riderLat = Number((kitchen.lat + (destination.lat - kitchen.lat) * ratio).toFixed(5));
  const riderLng = Number((kitchen.lng + (destination.lng - kitchen.lng) * ratio).toFixed(5));

  return {
    kitchen,
    destination,
    rider: {
      name: 'Rohan Pawar (Maati Ka Express)',
      vehicle: 'MH-12 EV Delivery Scooter',
      lat: riderLat,
      lng: riderLng,
      progressPct,
    },
  };
}

export const ORDER_STATUSES = [
  'PLACED',
  'CONFIRMED',
  'PREPARING',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
];

export function parsePositiveIntId(rawValue, label = 'ID') {
  const num = Number(rawValue);
  if (!Number.isInteger(num) || num <= 0) {
    const err = new Error(`Invalid ${label}.`);
    err.statusCode = 400;
    throw err;
  }
  return num;
}

export function safeTimingEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function isSafeImageUrl(urlValue) {
  const val = String(urlValue || '').trim();
  if (!val) return false;
  if (val.startsWith('/images/')) return !val.includes('..');
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function hasValidImageMagicBytes(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return true;
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return true;
  }
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return true;
  }
  return false;
}
