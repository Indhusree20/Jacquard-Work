import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const ENV = {
  PORT: process.env.PORT ? parseInt(process.env.PORT, 10) : 5000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/jacquard_work_db',
  JWT_SECRET: process.env.JWT_SECRET || 'super_secret_jacquard_jwt_token_key_2026',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:3000',
  STORAGE_PROVIDER: (process.env.STORAGE_PROVIDER || 'local') as 'local' | 'cloudinary',
  UPLOAD_DIR: process.env.UPLOAD_DIR || 'uploads',
  EMAIL_PROVIDER: process.env.EMAIL_PROVIDER || 'console',
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || '',
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET || '',
  GOOGLE_CALLBACK_URL: process.env.GOOGLE_CALLBACK_URL || 'http://localhost:3000/login',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
  OPENAI_API_KEY: process.env.OPENAI_API_KEY || '',
  VOICE_PROVIDER_TIMEOUT_MS: process.env.VOICE_PROVIDER_TIMEOUT_MS
    ? parseInt(process.env.VOICE_PROVIDER_TIMEOUT_MS, 10)
    : 15000,
  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID || '',
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET || '',
  RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  PAYMENT_GATEWAY_MODE: (process.env.PAYMENT_GATEWAY_MODE ||
    (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET ? 'razorpay' : 'sandbox')) as
    | 'razorpay'
    | 'sandbox'
};

