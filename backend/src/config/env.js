import dotenv from 'dotenv';

dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';
const jwtSecret = process.env.JWT_SECRET;
if (nodeEnv === 'production' && (!jwtSecret || jwtSecret.length < 24)) {
  throw new Error('FATAL: JWT_SECRET must be set to a strong secret (>= 24 chars) in production.');
}

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv,
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD ?? '',
    name: process.env.DB_NAME || 'maati_sweets',
    ssl: process.env.DB_SSL === 'true',
  },
  jwt: {
    secret: jwtSecret || 'maati_ka_fallback_dev_secret_change_me',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  corsOrigins: (
    process.env.CORS_ORIGINS ||
    process.env.CORS_ORIGIN ||
    'http://localhost:5173,http://localhost:5174'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
  },
  upi: {
    merchantId: process.env.MERCHANT_UPI_ID || 'maatika@upi',
    merchantName: process.env.MERCHANT_NAME || 'Maati Ka Sweets and Snacks',
  },
  store: {
    adminWhatsapp: process.env.ADMIN_WHATSAPP || '919238393961',
    gstin: process.env.SHOP_GSTIN || '27AABCM9238K1Z5',
    address:
      process.env.SHOP_ADDRESS ||
      'Shop 4, Bhandarkar Road, Deccan Gymkhana, Pune, Maharashtra - 411004',
  },
  geminiApiKey: process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '',
};
