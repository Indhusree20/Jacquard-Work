import crypto from 'crypto';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../app';
import { connectDB, disconnectDB } from '../config/db';
import { ENV } from '../config/env';
import { User } from '../models/User';
import { Service } from '../models/Service';
import { WorkRequest } from '../models/WorkRequest';
import { PaymentQrSession } from '../models/PaymentQrSession';
import { PaymentTransaction } from '../models/PaymentTransaction';
import { PaymentStatusHistory } from '../models/PaymentStatusHistory';
import { AuditLog } from '../models/AuditLog';
import {
  clearSandboxStore,
  setSandboxPaymentState,
  signSandboxCheckout,
  signSandboxWebhook
} from '../services/payment/razorpayGatewayService';

describe('Thari QR-Based Full Payment System Integration Suite', () => {
  let weaverToken: string;
  let otherWeaverToken: string;
  let workerToken: string;
  let otherWorkerToken: string;
  let adminToken: string;

  let weaverUser: any;
  let otherWeaverUser: any;
  let workerUser: any;
  let otherWorkerUser: any;
  let adminUser: any;
  let borderService: any;

  const signToken = (user: any) =>
    jwt.sign({ userId: user._id, role: user.role, email: user.email }, ENV.JWT_SECRET, {
      expiresIn: '1h'
    });

  const createCompletedWorkRequest = async (opts?: {
    confirmedAmount?: number;
    status?: string;
    paymentStatus?: string;
  }) => {
    const amount = opts?.confirmedAmount ?? 2700;
    const status = opts?.status ?? 'COMPLETED';
    const paymentStatus = opts?.paymentStatus ?? 'UNPAID';
    const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();

    return WorkRequest.create({
      requestId: `JWR-QR-${Date.now()}-${suffix}`,
      weaverId: weaverUser._id,
      assignedWorkerId: workerUser._id,
      serviceId: borderService._id,
      items: [
        {
          serviceId: borderService._id,
          serviceCode: 'BORDER',
          serviceName: { en: 'Border', ta: 'பார்டர்' },
          optionKey: 'DOUBLE_SIDE_BORDER',
          optionName: { en: 'Double Side Border', ta: 'இரு பக்க பார்டர்' },
          pricingModel: 'PER_MONAI',
          unit: 'Monai',
          inputValue: 400,
          rate: 6,
          subtotal: amount - 300,
          pricingVersion: 1
        }
      ],
      quantity: 400,
      description: 'Double side border QR payment test work',
      preferredDate1: '2026-10-15',
      preferredDate2: '2026-10-16',
      requiredDate: new Date('2026-10-15'),
      selectedWorkDate: '2026-10-15',
      pricingSnapshot: {
        serviceNameSnapshot: { en: 'Border', ta: 'பார்டர்' },
        selectedOptionsSnapshot: { optionKey: 'DOUBLE_SIDE_BORDER' },
        pricingVersion: 1,
        baseAmount: amount - 300,
        additionalAmount: 0,
        totalAmount: amount - 300,
        currency: 'INR',
        breakdown: [
          {
            label: { en: 'Border (400 Monai)', ta: 'பார்டர் (400 மோனை)' },
            amount: amount - 300
          }
        ],
        calculatedAt: new Date()
      },
      finalChargeSnapshot: {
        baseServiceAmount: amount - 300,
        petrolAllowance: 200,
        viluthuCharge: 100,
        finalAmount: amount,
        selectedDate: '2026-10-15',
        submittedBy: workerUser._id,
        submittedAt: new Date(),
        version: 1,
        approvalDeadline: new Date(Date.now() + 24 * 3600 * 1000),
        userConfirmedAt: new Date()
      },
      userFinalConfirmed: true,
      userFinalConfirmedAt: new Date(),
      estimatedAmount: amount - 300,
      finalAmount: amount,
      status,
      paymentStatus,
      paidAmount: paymentStatus === 'PAID' ? amount : 0,
      startedAt: new Date(Date.now() - 2 * 3600 * 1000),
      completedAt: status === 'COMPLETED' ? new Date() : undefined,
      location: {
        address: '15 Loom Street',
        city: 'Coimbatore',
        district: 'Coimbatore',
        pincode: '641004',
        lat: 11.0168,
        lng: 76.9558
      }
    });
  };

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    await connectDB();
    clearSandboxStore();

    // Ensure unique partial indexes exist in test DB before concurrent tests run
    await PaymentQrSession.syncIndexes();
    await PaymentTransaction.syncIndexes();

    const ts = Date.now();

    weaverUser = await User.create({
      name: 'QR Primary Weaver',
      businessName: 'Lakshmi Handlooms',
      email: `qr.weaver.${ts}@jacquard.test`,
      passwordHash: 'dummy',
      role: 'WEAVER',
      status: 'ACTIVE',
      phone: '9000001001'
    });

    otherWeaverUser = await User.create({
      name: 'Other Weaver',
      businessName: 'Cauvery Silks',
      email: `qr.otherweaver.${ts}@jacquard.test`,
      passwordHash: 'dummy',
      role: 'WEAVER',
      status: 'ACTIVE',
      phone: '9000001002'
    });

    workerUser = await User.create({
      name: 'Murugan Master',
      email: `qr.master.${ts}@jacquard.test`,
      passwordHash: 'dummy',
      role: 'JACQUARD_WORKER',
      status: 'ACTIVE',
      phone: '9000001003',
      serviceCategories: ['BORDER', 'TURNING'],
      isAvailable: true,
      location: {
        address: '42 Weaver Colony',
        city: 'Coimbatore',
        district: 'Coimbatore',
        pincode: '641004',
        state: 'Tamil Nadu',
        lat: 11.0168,
        lng: 76.9558
      }
    });

    otherWorkerUser = await User.create({
      name: 'Other Master',
      email: `qr.othermaster.${ts}@jacquard.test`,
      passwordHash: 'dummy',
      role: 'JACQUARD_WORKER',
      status: 'ACTIVE',
      phone: '9000001004',
      serviceCategories: ['BORDER'],
      isAvailable: true
    });

    adminUser = await User.create({
      name: 'QR Admin',
      email: `qr.admin.${ts}@jacquard.test`,
      passwordHash: 'dummy',
      role: 'ADMIN',
      status: 'ACTIVE'
    });

    weaverToken = signToken(weaverUser);
    otherWeaverToken = signToken(otherWeaverUser);
    workerToken = signToken(workerUser);
    otherWorkerToken = signToken(otherWorkerUser);
    adminToken = signToken(adminUser);

    borderService = await Service.create({
      name: { en: 'Border', ta: 'பார்டர்' },
      code: `BORDER_QR_${ts}`,
      category: 'BORDER',
      description: { en: 'Border work', ta: 'பார்டர் வேலை' },
      active: true,
      options: [
        {
          optionKey: 'DOUBLE_SIDE_BORDER',
          name: { en: 'Double Side Border', ta: 'இரு பக்க பார்டர்' },
          pricingModel: 'PER_MONAI',
          unit: 'Monai',
          rate: 6,
          active: true
        }
      ]
    });
  });

  afterAll(async () => {
    clearSandboxStore();
    await disconnectDB();
  });

  const extractTokenFromUrl = (paymentUrl: string): string => {
    const parts = paymentUrl.split('/pay/');
    return parts[parts.length - 1];
  };

  describe('1. QR Generation, Opaque Tokens, Expiration & Regeneration', () => {
    it('generates a unique QR session with hashed token storage and PNG QR image', async () => {
      const wr = await createCompletedWorkRequest({ confirmedAmount: 2700 });

      const res = await request(app)
        .post(`/api/qr-payments/work-requests/${wr._id}/qr`)
        .set('Authorization', `Bearer ${workerToken}`)
        .send({});

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.confirmedAmount).toBe(2700);
      expect(res.body.data.paymentUrl).toContain('/pay/');
      expect(res.body.data.qrDataUrl).toMatch(/^data:image\/png;base64,/);

      const rawToken = extractTokenFromUrl(res.body.data.paymentUrl);
      expect(rawToken.length).toBeGreaterThan(20);

      // Raw token must NOT be stored in plain text in PaymentQrSession
      const dbSession = await PaymentQrSession.findOne({ sessionId: res.body.data.sessionId });
      expect(dbSession).toBeTruthy();
      expect(dbSession!.tokenHash).not.toBe(rawToken);
      expect(dbSession!.tokenHash.length).toBe(64);
    });

    it('rejects QR generation if Work Request is not yet COMPLETED', async () => {
      const wr = await createCompletedWorkRequest({ status: 'IN_PROGRESS', paymentStatus: 'UNPAID' });

      const res = await request(app)
        .post(`/api/qr-payments/work-requests/${wr._id}/qr`)
        .set('Authorization', `Bearer ${workerToken}`)
        .send({});

      expect(res.status).toBe(400);
    });

    it('reuses active QR idempotently and invalidates prior token on regeneration', async () => {
      const wr = await createCompletedWorkRequest({ confirmedAmount: 1950 });

      const first = await request(app)
        .post(`/api/qr-payments/work-requests/${wr._id}/qr`)
        .set('Authorization', `Bearer ${workerToken}`)
        .send({});
      expect(first.status).toBe(200);
      const token1 = extractTokenFromUrl(first.body.data.paymentUrl);

      const reused = await request(app)
        .post(`/api/qr-payments/work-requests/${wr._id}/qr`)
        .set('Authorization', `Bearer ${workerToken}`)
        .send({});
      expect(reused.status).toBe(200);
      expect(reused.body.data.reused).toBe(true);
      expect(extractTokenFromUrl(reused.body.data.paymentUrl)).toBe(token1);

      const regen = await request(app)
        .post(`/api/qr-payments/work-requests/${wr._id}/qr`)
        .set('Authorization', `Bearer ${workerToken}`)
        .send({ regenerate: true });
      expect(regen.status).toBe(200);
      const token2 = extractTokenFromUrl(regen.body.data.paymentUrl);
      expect(token2).not.toBe(token1);

      // Old superseded token must return 410 QR_SUPERSEDED
      const oldScan = await request(app)
        .get(`/api/qr-payments/session/${token1}`)
        .set('Authorization', `Bearer ${weaverToken}`);
      expect(oldScan.status).toBe(410);
      expect(oldScan.body.code).toBe('QR_SUPERSEDED');

      // New token works cleanly
      const newScan = await request(app)
        .get(`/api/qr-payments/session/${token2}`)
        .set('Authorization', `Bearer ${weaverToken}`);
      expect(newScan.status).toBe(200);
      expect(newScan.body.data.workRequest.confirmedAmount).toBe(1950);
    });

    it('rejects expired QR sessions with 410 QR_EXPIRED', async () => {
      const wr = await createCompletedWorkRequest({ confirmedAmount: 1500 });
      const qr = await request(app)
        .post(`/api/qr-payments/work-requests/${wr._id}/qr`)
        .set('Authorization', `Bearer ${workerToken}`)
        .send({});
      const token = extractTokenFromUrl(qr.body.data.paymentUrl);

      await PaymentQrSession.updateOne(
        { sessionId: qr.body.data.sessionId },
        { $set: { expiresAt: new Date(Date.now() - 60000) } }
      );

      const scan = await request(app)
        .get(`/api/qr-payments/session/${token}`)
        .set('Authorization', `Bearer ${weaverToken}`);
      expect(scan.status).toBe(410);
      expect(scan.body.code).toBe('QR_EXPIRED');
    });
  });

  describe('2. Weaver Ownership Authorization, Partial Payment & Tamper Prevention', () => {
    it('blocks unauthorized Weavers and Masters from inspecting or paying another Weaver session', async () => {
      const wr = await createCompletedWorkRequest({ confirmedAmount: 2200 });
      const qr = await request(app)
        .post(`/api/qr-payments/work-requests/${wr._id}/qr`)
        .set('Authorization', `Bearer ${workerToken}`)
        .send({});
      const token = extractTokenFromUrl(qr.body.data.paymentUrl);

      const otherWeaverScan = await request(app)
        .get(`/api/qr-payments/session/${token}`)
        .set('Authorization', `Bearer ${otherWeaverToken}`);
      expect(otherWeaverScan.status).toBe(403);

      const otherWeaverOrder = await request(app)
        .post(`/api/qr-payments/session/${token}/create-order`)
        .set('Authorization', `Bearer ${otherWeaverToken}`)
        .send({});
      expect(otherWeaverOrder.status).toBe(403);

      const masterPayAttempt = await request(app)
        .post(`/api/qr-payments/session/${token}/create-order`)
        .set('Authorization', `Bearer ${workerToken}`)
        .send({});
      expect(masterPayAttempt.status).toBe(403);
    });

    it('blocks partial payments and tampered frontend amounts with 400 + audit log', async () => {
      const wr = await createCompletedWorkRequest({ confirmedAmount: 2700 });
      const qr = await request(app)
        .post(`/api/qr-payments/work-requests/${wr._id}/qr`)
        .set('Authorization', `Bearer ${workerToken}`)
        .send({});
      const token = extractTokenFromUrl(qr.body.data.paymentUrl);

      const halfAmountRes = await request(app)
        .post(`/api/qr-payments/session/${token}/create-order`)
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({ amount: 1350 });
      expect(halfAmountRes.status).toBe(400);

      const partialFlagRes = await request(app)
        .post(`/api/qr-payments/session/${token}/create-order`)
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({ partialPayment: true });
      expect(partialFlagRes.status).toBe(400);

      const auditEntry = await AuditLog.findOne({
        action: 'PAYMENT_AMOUNT_TAMPER_REJECTED',
        entityId: wr._id.toString()
      });
      expect(auditEntry).toBeTruthy();
    });

    it('forbids Masters from manually calling PATCH /payment-status (Admin-only)', async () => {
      const wr = await createCompletedWorkRequest({ confirmedAmount: 1800 });

      const masterAttempt = await request(app)
        .patch(`/api/work-requests/${wr._id}/payment-status`)
        .set('Authorization', `Bearer ${workerToken}`)
        .send({ paymentStatus: 'PAID', paymentMode: 'ONLINE', paidAmount: 1800 });
      expect(masterAttempt.status).toBe(403);

      const adminAttempt = await request(app)
        .patch(`/api/work-requests/${wr._id}/payment-status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ paymentStatus: 'PAID', paymentMode: 'ONLINE', paidAmount: 1800 });
      expect(adminAttempt.status).toBe(200);
    });
  });

  describe('3. Full Payment Verification, Invalid Signatures, Failed & Pending States', () => {
    it('rejects tampered checkout signature and keeps Work Request UNPAID', async () => {
      const wr = await createCompletedWorkRequest({ confirmedAmount: 3100 });
      const qr = await request(app)
        .post(`/api/qr-payments/work-requests/${wr._id}/qr`)
        .set('Authorization', `Bearer ${workerToken}`)
        .send({});
      const token = extractTokenFromUrl(qr.body.data.paymentUrl);

      const orderRes = await request(app)
        .post(`/api/qr-payments/session/${token}/create-order`)
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({});
      expect(orderRes.status).toBe(201);
      expect(orderRes.body.data.amountPaise).toBe(310000);

      const badSigRes = await request(app)
        .post('/api/qr-payments/verify')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({
          token,
          razorpay_order_id: orderRes.body.data.orderId,
          razorpay_payment_id: 'pay_fake_001',
          razorpay_signature: 'tampered_signature_hex'
        });
      expect(badSigRes.status).toBe(400);

      const refreshed = await WorkRequest.findById(wr._id);
      expect(refreshed!.paymentStatus).toBe('UNPAID');
    });

    it('keeps Work Request UNPAID on UPI failure and allows retry cleanly', async () => {
      const wr = await createCompletedWorkRequest({ confirmedAmount: 2400 });
      const qr = await request(app)
        .post(`/api/qr-payments/work-requests/${wr._id}/qr`)
        .set('Authorization', `Bearer ${workerToken}`)
        .send({});
      const token = extractTokenFromUrl(qr.body.data.paymentUrl);

      const order1 = await request(app)
        .post(`/api/qr-payments/session/${token}/create-order`)
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({});
      expect(order1.status).toBe(201);

      const failRes = await request(app)
        .post(`/api/qr-payments/session/${token}/mark-failed`)
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({ orderId: order1.body.data.orderId, reason: 'UPI PIN incorrect' });
      expect(failRes.status).toBe(200);

      const stillUnpaid = await WorkRequest.findById(wr._id);
      expect(stillUnpaid!.paymentStatus).toBe('UNPAID');

      // Retry creates new order cleanly and completes full payment
      const order2 = await request(app)
        .post(`/api/qr-payments/session/${token}/create-order`)
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({});
      expect(order2.status).toBe(201);
      expect(order2.body.data.orderId).not.toBe(order1.body.data.orderId);

      const paymentId = `pay_retry_ok_${Date.now()}`;
      setSandboxPaymentState({
        paymentId,
        orderId: order2.body.data.orderId,
        amountPaise: 240000,
        currency: 'INR',
        status: 'captured',
        method: 'upi'
      });
      const sig = signSandboxCheckout(order2.body.data.orderId, paymentId);

      const verifyRes = await request(app)
        .post('/api/qr-payments/verify')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({
          token,
          razorpay_order_id: order2.body.data.orderId,
          razorpay_payment_id: paymentId,
          razorpay_signature: sig
        });
      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body.data.status).toBe('SUCCESS');
      expect(verifyRes.body.data.receipt.amountPaid).toBe(2400);

      const paidWr = await WorkRequest.findById(wr._id);
      expect(paidWr!.paymentStatus).toBe('PAID');
      expect(paidWr!.paidAmount).toBe(2400);
      expect(paidWr!.paymentMethod).toBe('UPI');
    });

    it('handles PROCESSING (authorized) payment and reconciles to PAID once captured', async () => {
      const wr = await createCompletedWorkRequest({ confirmedAmount: 2900 });
      const qr = await request(app)
        .post(`/api/qr-payments/work-requests/${wr._id}/qr`)
        .set('Authorization', `Bearer ${workerToken}`)
        .send({});
      const token = extractTokenFromUrl(qr.body.data.paymentUrl);

      const orderRes = await request(app)
        .post(`/api/qr-payments/session/${token}/create-order`)
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({});

      const paymentId = `pay_pending_proc_${Date.now()}`;
      setSandboxPaymentState({
        paymentId,
        orderId: orderRes.body.data.orderId,
        amountPaise: 290000,
        currency: 'INR',
        status: 'authorized',
        method: 'upi'
      });
      const sig = signSandboxCheckout(orderRes.body.data.orderId, paymentId);

      const pendingVerify = await request(app)
        .post('/api/qr-payments/verify')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({
          token,
          razorpay_order_id: orderRes.body.data.orderId,
          razorpay_payment_id: paymentId,
          razorpay_signature: sig
        });
      expect(pendingVerify.status).toBe(202);
      expect(pendingVerify.body.data.status).toBe('PROCESSING');

      // Reconcile while still authorized -> PROCESSING, not PAID
      const recon1 = await request(app)
        .get(`/api/qr-payments/session/${token}/status`)
        .set('Authorization', `Bearer ${weaverToken}`);
      expect(recon1.status).toBe(200);
      expect(recon1.body.data.status).toBe('PROCESSING');

      // Gateway now captures payment
      setSandboxPaymentState({
        paymentId,
        orderId: orderRes.body.data.orderId,
        amountPaise: 290000,
        currency: 'INR',
        status: 'captured',
        method: 'upi'
      });

      const recon2 = await request(app)
        .get(`/api/qr-payments/session/${token}/status`)
        .set('Authorization', `Bearer ${weaverToken}`);
      expect(recon2.status).toBe(200);
      expect(recon2.body.data.status).toBe('SUCCESS');
      expect(recon2.body.data.receipt.confirmedAmount).toBe(2900);
    });
  });

  describe('4. Webhook Security, Idempotency, Duplicate Protection & Post-Paid Locking', () => {
    it('rejects webhooks with invalid X-Razorpay-Signature (401)', async () => {
      const res = await request(app)
        .post('/api/qr-payments/webhook/razorpay')
        .set('x-razorpay-signature', 'invalid_webhook_sig')
        .send({ event: 'payment.captured', payload: {} });

      expect(res.status).toBe(401);
    });

    it('settles via signed webhook and handles duplicate webhook deliveries idempotently', async () => {
      const wr = await createCompletedWorkRequest({ confirmedAmount: 3500 });
      const qr = await request(app)
        .post(`/api/qr-payments/work-requests/${wr._id}/qr`)
        .set('Authorization', `Bearer ${workerToken}`)
        .send({});
      const token = extractTokenFromUrl(qr.body.data.paymentUrl);

      const orderRes = await request(app)
        .post(`/api/qr-payments/session/${token}/create-order`)
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({});
      const orderId = orderRes.body.data.orderId;
      const paymentId = `pay_webhook_${Date.now()}`;

      const webhookBody = JSON.stringify({
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id: paymentId,
              order_id: orderId,
              amount: 350000,
              currency: 'INR',
              status: 'captured'
            }
          }
        }
      });
      const sig = signSandboxWebhook(webhookBody);

      const wh1 = await request(app)
        .post('/api/qr-payments/webhook/razorpay')
        .set('Content-Type', 'application/json')
        .set('x-razorpay-signature', sig)
        .send(webhookBody);
      expect(wh1.status).toBe(200);
      expect(wh1.body.processed).toBe(true);

      // Duplicate identical webhook event -> idempotent no-op
      const wh2 = await request(app)
        .post('/api/qr-payments/webhook/razorpay')
        .set('Content-Type', 'application/json')
        .set('x-razorpay-signature', sig)
        .send(webhookBody);
      expect(wh2.status).toBe(200);
      expect(wh2.body.duplicate).toBe(true);

      // Exactly 1 SUCCESS transaction for this WorkRequest
      const successTxs = await PaymentTransaction.find({ workRequestId: wr._id, status: 'SUCCESS' });
      expect(successTxs.length).toBe(1);

      // Scanning already paid QR shows alreadyPaid: true; creating another order returns 409 ALREADY_PAID
      const rescan = await request(app)
        .get(`/api/qr-payments/session/${token}`)
        .set('Authorization', `Bearer ${weaverToken}`);
      expect(rescan.status).toBe(200);
      expect(rescan.body.data.alreadyPaid).toBe(true);
      expect(rescan.body.data.receipt.requestId).toBe(wr.requestId);

      const dupOrder = await request(app)
        .post(`/api/qr-payments/session/${token}/create-order`)
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({});
      expect(dupOrder.status).toBe(409);
      expect(dupOrder.body.code).toBe('ALREADY_PAID');

      // Audit log + PaymentStatusHistory recorded
      const statusHist = await PaymentStatusHistory.findOne({ workRequestId: wr._id, newStatus: 'PAID' });
      expect(statusHist).toBeTruthy();
    });
  });

  describe('5. Verified Digital Receipts, Immutability, History & Admin Monitoring', () => {
    it('preserves historical paid amount & receipt details even if service rates later change', async () => {
      const wr = await createCompletedWorkRequest({ confirmedAmount: 2700 });
      const qr = await request(app)
        .post(`/api/qr-payments/work-requests/${wr._id}/qr`)
        .set('Authorization', `Bearer ${workerToken}`)
        .send({});
      const token = extractTokenFromUrl(qr.body.data.paymentUrl);

      const orderRes = await request(app)
        .post(`/api/qr-payments/session/${token}/create-order`)
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({});
      const paymentId = `pay_immutable_${Date.now()}`;
      setSandboxPaymentState({
        paymentId,
        orderId: orderRes.body.data.orderId,
        amountPaise: 270000,
        currency: 'INR',
        status: 'captured',
        method: 'upi'
      });
      const sig = signSandboxCheckout(orderRes.body.data.orderId, paymentId);

      await request(app)
        .post('/api/qr-payments/verify')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({
          token,
          razorpay_order_id: orderRes.body.data.orderId,
          razorpay_payment_id: paymentId,
          razorpay_signature: sig
        });

      // Mutate Service rate AFTER payment
      await Service.findByIdAndUpdate(borderService._id, {
        $set: { 'options.0.rate': 25 }
      });

      // Receipt enforces ownership (unrelated Weaver/Master denied)
      const unauthReceipt = await request(app)
        .get(`/api/qr-payments/receipt/${wr._id}`)
        .set('Authorization', `Bearer ${otherWeaverToken}`);
      expect(unauthReceipt.status).toBe(403);

      const otherMasterReceipt = await request(app)
        .get(`/api/qr-payments/receipt/${wr._id}`)
        .set('Authorization', `Bearer ${otherWorkerToken}`);
      expect(otherMasterReceipt.status).toBe(403);

      // Owning Weaver, Master, and Admin can fetch receipt cleanly with original ₹2700
      const weaverReceipt = await request(app)
        .get(`/api/qr-payments/receipt/${wr._id}`)
        .set('Authorization', `Bearer ${weaverToken}`);
      expect(weaverReceipt.status).toBe(200);
      expect(weaverReceipt.body.data.receipt.confirmedAmount).toBe(2700);
      expect(weaverReceipt.body.data.receipt.amountPaid).toBe(2700);
      expect(weaverReceipt.body.data.receipt.status).toBe('SUCCESS');

      const masterReceipt = await request(app)
        .get(`/api/qr-payments/receipt/${wr._id}`)
        .set('Authorization', `Bearer ${workerToken}`);
      expect(masterReceipt.status).toBe(200);
    });

    it('returns accurate Weaver, Master, and Admin role-scoped payment histories', async () => {
      const weaverHist = await request(app)
        .get('/api/qr-payments/history')
        .set('Authorization', `Bearer ${weaverToken}`);
      expect(weaverHist.status).toBe(200);
      expect(Array.isArray(weaverHist.body.data.items)).toBe(true);
      expect(weaverHist.body.data.items.some((i: any) => i.paymentStatus === 'PAID')).toBe(true);

      const masterHist = await request(app)
        .get('/api/qr-payments/history')
        .set('Authorization', `Bearer ${workerToken}`);
      expect(masterHist.status).toBe(200);
      expect(masterHist.body.data.totalVerifiedEarnings).toBeGreaterThan(0);
      expect(Array.isArray(masterHist.body.data.paidWorks)).toBe(true);
      expect(Array.isArray(masterHist.body.data.awaitingPayment)).toBe(true);

      const adminHist = await request(app)
        .get('/api/qr-payments/history?status=SUCCESS')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminHist.status).toBe(200);
      expect(adminHist.body.data.summary.totalSuccessfulPayments).toBeGreaterThan(0);
      expect(adminHist.body.data.summary.totalVerifiedVolume).toBeGreaterThan(0);
      expect(adminHist.body.data.transactions.every((tx: any) => tx.status === 'SUCCESS')).toBe(true);
    });

    it('completing a work via standard endpoint + sandbox-checkout route works end-to-end', async () => {
      const wr = await createCompletedWorkRequest({ status: 'IN_PROGRESS', paymentStatus: 'UNPAID', confirmedAmount: 1650 });

      const compRes = await request(app)
        .post(`/api/work-requests/${wr._id}/complete`)
        .set('Authorization', `Bearer ${workerToken}`)
        .send({ paymentStatus: 'UNPAID', completionNotes: 'Completed cleanly' });
      expect(compRes.status).toBe(200);
      expect(compRes.body.data.workRequest.status).toBe('COMPLETED');
      expect(compRes.body.data.workRequest.paymentStatus).toBe('UNPAID');

      const qr = await request(app)
        .post(`/api/qr-payments/work-requests/${wr._id}/qr`)
        .set('Authorization', `Bearer ${workerToken}`)
        .send({});
      expect(qr.status).toBe(200);
      const token = extractTokenFromUrl(qr.body.data.paymentUrl);

      const orderRes = await request(app)
        .post(`/api/qr-payments/session/${token}/create-order`)
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({});
      expect([200, 201]).toContain(orderRes.status);

      const simRes = await request(app)
        .post('/api/qr-payments/sandbox-checkout')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({ token, orderId: orderRes.body.data.orderId, outcome: 'SUCCESS' });
      expect(simRes.status).toBe(200);

      const verifyRes = await request(app)
        .post('/api/qr-payments/verify')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({
          token,
          razorpay_order_id: simRes.body.data.razorpay_order_id,
          razorpay_payment_id: simRes.body.data.razorpay_payment_id,
          razorpay_signature: simRes.body.data.razorpay_signature
        });
      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body.data.status).toBe('SUCCESS');
    });
  });
});
