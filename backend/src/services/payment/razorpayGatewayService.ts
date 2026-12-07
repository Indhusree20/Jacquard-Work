import crypto from 'crypto';
import { ENV } from '../../config/env';

export interface GatewayOrderResult {
  gateway: 'RAZORPAY' | 'RAZORPAY_SANDBOX';
  orderId: string;
  amountPaise: number;
  currency: string;
  keyId: string;
}

export interface GatewayPaymentDetails {
  paymentId: string;
  orderId: string;
  amountPaise: number;
  currency: string;
  status: 'created' | 'authorized' | 'captured' | 'refunded' | 'failed';
  method?: string;
  vpa?: string;
  errorDescription?: string;
}

// In-memory store for sandbox test orders/payments ONLY when PAYMENT_GATEWAY_MODE === 'sandbox'
const sandboxOrders = new Map<
  string,
  { orderId: string; amountPaise: number; currency: string; receipt: string }
>();
const sandboxPayments = new Map<string, GatewayPaymentDetails>();

const getEffectiveKeyId = (): string =>
  ENV.RAZORPAY_KEY_ID || 'rzp_test_thari_sandbox_key';

const getEffectiveKeySecret = (): string =>
  ENV.RAZORPAY_KEY_SECRET || 'thari_sandbox_gateway_secret_2026';

const getEffectiveWebhookSecret = (): string =>
  ENV.RAZORPAY_WEBHOOK_SECRET || 'thari_sandbox_webhook_secret_2026';

export const isLiveRazorpayConfigured = (): boolean =>
  Boolean(ENV.RAZORPAY_KEY_ID && ENV.RAZORPAY_KEY_SECRET && ENV.PAYMENT_GATEWAY_MODE === 'razorpay');

export const setSandboxPaymentState = (payment: GatewayPaymentDetails): void => {
  sandboxPayments.set(payment.paymentId, payment);
};

export const clearSandboxStore = (): void => {
  sandboxOrders.clear();
  sandboxPayments.clear();
};

export const createGatewayOrder = async (params: {
  amountPaise: number;
  currency?: string;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<GatewayOrderResult> => {
  const currency = params.currency || 'INR';

  if (isLiveRazorpayConfigured()) {
    const auth = Buffer.from(`${ENV.RAZORPAY_KEY_ID}:${ENV.RAZORPAY_KEY_SECRET}`).toString('base64');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);

    try {
      const resp = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json'
        },
        signal: controller.signal,
        body: JSON.stringify({
          amount: params.amountPaise,
          currency,
          receipt: params.receipt,
          payment_capture: 1,
          partial_payment: false,
          notes: params.notes || {}
        })
      });

      const data: any = await resp.json();
      if (!resp.ok || !data?.id) {
        throw new Error(data?.error?.description || 'Razorpay order creation failed.');
      }

      return {
        gateway: 'RAZORPAY',
        orderId: data.id,
        amountPaise: Number(data.amount),
        currency: data.currency || currency,
        keyId: ENV.RAZORPAY_KEY_ID
      };
    } finally {
      clearTimeout(timer);
    }
  }

  // Sandbox mode (used in test/dev when Razorpay merchant keys are not configured)
  const orderId = `order_sandbox_${crypto.randomBytes(8).toString('hex')}`;
  sandboxOrders.set(orderId, {
    orderId,
    amountPaise: params.amountPaise,
    currency,
    receipt: params.receipt
  });

  return {
    gateway: 'RAZORPAY_SANDBOX',
    orderId,
    amountPaise: params.amountPaise,
    currency,
    keyId: getEffectiveKeyId()
  };
};

export const fetchGatewayPayment = async (
  paymentId: string,
  expectedOrderId?: string
): Promise<GatewayPaymentDetails> => {
  if (isLiveRazorpayConfigured()) {
    const auth = Buffer.from(`${ENV.RAZORPAY_KEY_ID}:${ENV.RAZORPAY_KEY_SECRET}`).toString('base64');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);

    try {
      const resp = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
        method: 'GET',
        headers: { Authorization: `Basic ${auth}` },
        signal: controller.signal
      });
      const data: any = await resp.json();
      if (!resp.ok || !data?.id) {
        throw new Error(data?.error?.description || 'Failed to fetch payment from Razorpay.');
      }
      return {
        paymentId: data.id,
        orderId: data.order_id,
        amountPaise: Number(data.amount),
        currency: data.currency,
        status: data.status,
        method: data.method,
        vpa: data.vpa,
        errorDescription: data.error_description
      };
    } finally {
      clearTimeout(timer);
    }
  }

  // Sandbox lookup
  if (sandboxPayments.has(paymentId)) {
    return sandboxPayments.get(paymentId)!;
  }

  if (expectedOrderId && sandboxOrders.has(expectedOrderId)) {
    const ord = sandboxOrders.get(expectedOrderId)!;
    const details: GatewayPaymentDetails = {
      paymentId,
      orderId: ord.orderId,
      amountPaise: ord.amountPaise,
      currency: ord.currency,
      status: 'captured',
      method: 'upi'
    };
    sandboxPayments.set(paymentId, details);
    return details;
  }

  throw new Error('Payment reference not found in gateway.');
};

export const fetchGatewayOrderPayments = async (
  orderId: string
): Promise<GatewayPaymentDetails[]> => {
  if (isLiveRazorpayConfigured()) {
    const auth = Buffer.from(`${ENV.RAZORPAY_KEY_ID}:${ENV.RAZORPAY_KEY_SECRET}`).toString('base64');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const resp = await fetch(
        `https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}/payments`,
        {
          method: 'GET',
          headers: { Authorization: `Basic ${auth}` },
          signal: controller.signal
        }
      );
      const data: any = await resp.json();
      if (!resp.ok) return [];
      return (data?.items || []).map((p: any) => ({
        paymentId: p.id,
        orderId: p.order_id,
        amountPaise: Number(p.amount),
        currency: p.currency,
        status: p.status,
        method: p.method,
        vpa: p.vpa
      }));
    } finally {
      clearTimeout(timer);
    }
  }

  return Array.from(sandboxPayments.values()).filter((p) => p.orderId === orderId);
};

export const refundGatewayPayment = async (
  paymentId: string,
  amountPaise: number,
  notes?: Record<string, string>
): Promise<{ refundId: string; status: string }> => {
  if (isLiveRazorpayConfigured()) {
    const auth = Buffer.from(`${ENV.RAZORPAY_KEY_ID}:${ENV.RAZORPAY_KEY_SECRET}`).toString('base64');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const resp = await fetch(
        `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refund`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Type': 'application/json'
          },
          signal: controller.signal,
          body: JSON.stringify({ amount: amountPaise, notes: notes || {} })
        }
      );
      const data: any = await resp.json();
      if (!resp.ok || !data?.id) {
        throw new Error(data?.error?.description || 'Gateway refund failed.');
      }
      return { refundId: data.id, status: data.status || 'processed' };
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    refundId: `rfnd_sandbox_${crypto.randomBytes(6).toString('hex')}`,
    status: 'processed'
  };
};

export const verifyCheckoutSignature = (
  orderId: string,
  paymentId: string,
  signature: string
): boolean => {
  if (!orderId || !paymentId || !signature) return false;
  const expected = crypto
    .createHmac('sha256', getEffectiveKeySecret())
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
};

export const verifyWebhookSignature = (rawBody: Buffer | string, signatureHeader: string): boolean => {
  if (!rawBody || !signatureHeader) return false;
  const expected = crypto
    .createHmac('sha256', getEffectiveWebhookSecret())
    .update(rawBody)
    .digest('hex');

  const sigBuf = Buffer.from(signatureHeader, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
};

// Helper for sandbox checkout / automated tests to generate valid Razorpay-format HMAC signatures
export const signSandboxCheckout = (orderId: string, paymentId: string): string => {
  return crypto
    .createHmac('sha256', getEffectiveKeySecret())
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
};

export const signSandboxWebhook = (rawBody: string): string => {
  return crypto
    .createHmac('sha256', getEffectiveWebhookSecret())
    .update(rawBody)
    .digest('hex');
};
