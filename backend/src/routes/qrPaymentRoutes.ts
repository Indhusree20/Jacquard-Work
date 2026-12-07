import { Router, Response, NextFunction } from 'express';
import { authenticate, AuthRequest } from '../middlewares/auth';
import { requireRole } from '../middlewares/role';
import {
  createFullPaymentOrder,
  generateWorkRequestPaymentQr,
  getPaymentSessionByToken,
  getRolePaymentHistory,
  getVerifiedReceipt,
  handleRazorpayWebhook,
  markSessionPaymentFailed,
  reconcileSessionPaymentStatus,
  sandboxSimulateCheckout,
  verifyFullPayment
} from '../controllers/qrPaymentController';

// Sliding-window rate limiter for payment order creation (20 orders / minute per user)
const ORDER_WINDOW_MS = 60 * 1000;
const ORDER_MAX_REQUESTS = 20;
const orderRateStore = new Map<string, number[]>();

const paymentOrderRateLimiter = (req: AuthRequest, res: Response, next: NextFunction): void => {
  const key = req.user?._id?.toString() || req.ip || 'anonymous';
  const now = Date.now();
  const hits = (orderRateStore.get(key) || []).filter((ts) => now - ts < ORDER_WINDOW_MS);
  if (hits.length >= ORDER_MAX_REQUESTS) {
    res.status(429).json({
      success: false,
      message: 'Too many payment attempts. Please wait a minute before trying again.'
    });
    return;
  }
  hits.push(now);
  orderRateStore.set(key, hits);
  next();
};

const router = Router();

// Signed server-to-server gateway webhook (verified via HMAC-SHA256 X-Razorpay-Signature)
router.post('/webhook/razorpay', handleRazorpayWebhook);

// All interactive routes require authentication
router.use(authenticate);

// Master / Admin QR Generation & View
router.post(
  '/work-requests/:id/qr',
  requireRole('JACQUARD_WORKER', 'ADMIN', 'PRIMARY_ADMIN'),
  generateWorkRequestPaymentQr
);

// Weaver / Admin QR Session Inspection & Reconciliation
router.get(
  '/session/:token',
  requireRole('WEAVER', 'ADMIN', 'PRIMARY_ADMIN'),
  getPaymentSessionByToken
);
router.get(
  '/session/:token/status',
  requireRole('WEAVER', 'ADMIN', 'PRIMARY_ADMIN'),
  reconcileSessionPaymentStatus
);

// Weaver Full-Payment Order Creation, Verification & Failure Handling
router.post(
  '/session/:token/create-order',
  requireRole('WEAVER'),
  paymentOrderRateLimiter,
  createFullPaymentOrder
);
router.post(
  '/session/:token/mark-failed',
  requireRole('WEAVER'),
  markSessionPaymentFailed
);
router.post('/verify', requireRole('WEAVER'), verifyFullPayment);
router.post('/sandbox-checkout', requireRole('WEAVER'), sandboxSimulateCheckout);

// Digital Receipt & Role-Scoped Payment History
router.get('/receipt/:workRequestId', getVerifiedReceipt);
router.get('/history', getRolePaymentHistory);

export default router;
