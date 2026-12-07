import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AuthRequest } from '../middlewares/auth';
import { WorkRequest } from '../models/WorkRequest';
import { PaymentQrSession } from '../models/PaymentQrSession';
import { PaymentTransaction } from '../models/PaymentTransaction';
import { AuditLog } from '../models/AuditLog';
import { recordAuditLog } from '../middlewares/audit';
import {
  buildDigitalReceipt,
  extractServiceSummary,
  finalizeVerifiedPaymentSuccess,
  getOrCreateQrSessionForWorkRequest,
  getWorkRequestConfirmedFullAmount,
  hashQrToken
} from '../services/payment/paymentQrService';
import {
  createGatewayOrder,
  fetchGatewayOrderPayments,
  fetchGatewayPayment,
  isLiveRazorpayConfigured,
  setSandboxPaymentState,
  signSandboxCheckout,
  verifyCheckoutSignature,
  verifyWebhookSignature
} from '../services/payment/razorpayGatewayService';

const verifyPaymentSchema = z.object({
  token: z.string().min(10),
  razorpay_order_id: z.string().min(4),
  razorpay_payment_id: z.string().min(4),
  razorpay_signature: z.string().min(8)
});

export const generateWorkRequestPaymentQr = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }

    const { id } = req.params;
    const regenerate = Boolean(req.body?.regenerate);

    const workRequest = await WorkRequest.findById(id)
      .populate('weaverId', 'name businessName email')
      .populate('assignedWorkerId', 'name email')
      .populate('workTypeId');

    if (!workRequest) {
      res.status(404).json({ success: false, message: 'Work request not found.' });
      return;
    }

    const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'PRIMARY_ADMIN';
    const isAssignedMaster =
      req.user.role === 'JACQUARD_WORKER' &&
      workRequest.assignedWorkerId &&
      String((workRequest.assignedWorkerId as any)._id || workRequest.assignedWorkerId) ===
        String(req.user._id);

    if (!isAdmin && !isAssignedMaster) {
      res.status(403).json({
        success: false,
        message: 'Only the assigned Master or an authorized Admin can generate a Payment QR.'
      });
      return;
    }

    const qrResult = await getOrCreateQrSessionForWorkRequest({
      workRequest,
      actorId: req.user._id,
      regenerate
    });

    await recordAuditLog(req, regenerate ? 'REGENERATE_PAYMENT_QR' : 'GENERATE_PAYMENT_QR', 'PaymentQrSession', String(qrResult.session._id), {
      sessionId: qrResult.session.sessionId,
      requestId: workRequest.requestId,
      confirmedAmount: qrResult.session.confirmedAmountSnapshot
    });

    const svc = extractServiceSummary(workRequest);

    res.status(200).json({
      success: true,
      data: {
        sessionId: qrResult.session.sessionId,
        status: qrResult.session.status,
        paymentUrl: qrResult.paymentUrl,
        qrDataUrl: qrResult.qrDataUrl,
        qrSvg: qrResult.qrSvg,
        confirmedAmount: qrResult.session.confirmedAmountSnapshot,
        currency: qrResult.session.currency,
        expiresAt: qrResult.session.expiresAt,
        createdAt: qrResult.session.createdAt,
        reused: qrResult.reused,
        workRequest: {
          _id: workRequest._id,
          requestId: workRequest.requestId,
          weaverName: (workRequest.weaverId as any)?.businessName || (workRequest.weaverId as any)?.name || 'Weaver',
          masterName: (workRequest.assignedWorkerId as any)?.name || 'Master',
          serviceType: svc.serviceType,
          completedAt: workRequest.completedAt,
          paymentStatus: workRequest.paymentStatus
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

export const getPaymentSessionByToken = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }

    const { token } = req.params;
    const tokenHash = hashQrToken(token);

    const session = await PaymentQrSession.findOne({ tokenHash });
    if (!session) {
      res.status(404).json({ success: false, message: 'Invalid or unrecognized payment QR code.' });
      return;
    }

    const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'PRIMARY_ADMIN';
    const isOwnerWeaver =
      req.user.role === 'WEAVER' && String(session.weaverId) === String(req.user._id);

    if (!isAdmin && !isOwnerWeaver) {
      res.status(403).json({
        success: false,
        message: 'Unauthorized. This payment link belongs to another Weaver.'
      });
      return;
    }

    const workRequest = await WorkRequest.findById(session.workRequestId)
      .populate('weaverId', 'name businessName email phone')
      .populate('assignedWorkerId', 'name experienceYears')
      .populate('workTypeId');

    if (!workRequest) {
      res.status(404).json({ success: false, message: 'Associated work request not found.' });
      return;
    }

    const svc = extractServiceSummary(workRequest);
    const confirmedAmount = getWorkRequestConfirmedFullAmount(workRequest);

    const existingSuccessTx = await PaymentTransaction.findOne({
      workRequestId: workRequest._id,
      status: 'SUCCESS'
    });

    if (existingSuccessTx || workRequest.paymentStatus === 'PAID') {
      res.status(200).json({
        success: true,
        data: {
          alreadyPaid: true,
          status: 'PAID',
          message: 'PAYMENT ALREADY COMPLETED',
          workRequest: {
            _id: workRequest._id,
            requestId: workRequest.requestId,
            weaverName: (workRequest.weaverId as any)?.businessName || (workRequest.weaverId as any)?.name,
            masterName: (workRequest.assignedWorkerId as any)?.name,
            serviceType: svc.serviceType,
            serviceOption: svc.serviceOption,
            quantity: svc.quantity,
            unit: svc.unit,
            completedAt: workRequest.completedAt,
            confirmedAmount,
            amountPaid: existingSuccessTx?.confirmedAmountSnapshot || workRequest.paidAmount || confirmedAmount,
            outstandingAmount: 0,
            paymentStatus: 'PAID'
          },
          receipt: existingSuccessTx ? buildDigitalReceipt(workRequest, existingSuccessTx) : null
        }
      });
      return;
    }

    if (session.status === 'SUPERSEDED') {
      res.status(410).json({
        success: false,
        code: 'QR_SUPERSEDED',
        message: 'This payment QR code has been replaced by a newer QR code. Please scan the latest QR.'
      });
      return;
    }

    if (session.status === 'EXPIRED' || session.expiresAt.getTime() < Date.now()) {
      if (session.status !== 'EXPIRED') {
        session.status = 'EXPIRED';
        await session.save();
      }
      res.status(410).json({
        success: false,
        code: 'QR_EXPIRED',
        message: 'This payment QR code has expired. Please ask the Master to generate a fresh QR code.'
      });
      return;
    }

    const activeTx = await PaymentTransaction.findOne({
      workRequestId: workRequest._id,
      status: { $in: ['CREATED', 'PENDING', 'PROCESSING'] }
    }).sort({ createdAt: -1 });

    const lastFailedTx = !activeTx
      ? await PaymentTransaction.findOne({
          workRequestId: workRequest._id,
          status: 'FAILED'
        }).sort({ createdAt: -1 })
      : null;

    res.status(200).json({
      success: true,
      data: {
        alreadyPaid: false,
        status: activeTx?.status === 'PROCESSING' ? 'PROCESSING' : 'UNPAID',
        sessionId: session.sessionId,
        expiresAt: session.expiresAt,
        gatewayMode: isLiveRazorpayConfigured() ? 'razorpay' : 'sandbox',
        workRequest: {
          _id: workRequest._id,
          requestId: workRequest.requestId,
          weaverName: (workRequest.weaverId as any)?.businessName || (workRequest.weaverId as any)?.name,
          masterName: (workRequest.assignedWorkerId as any)?.name,
          serviceType: svc.serviceType,
          serviceOption: svc.serviceOption,
          quantity: svc.quantity,
          unit: svc.unit,
          completedAt: workRequest.completedAt,
          confirmedAmount,
          amountPaid: 0,
          outstandingAmount: confirmedAmount,
          paymentStatus: workRequest.paymentStatus
        },
        activeTransaction: activeTx
          ? {
              paymentRef: activeTx.paymentRef,
              gatewayOrderId: activeTx.gatewayOrderId,
              status: activeTx.status,
              amountPaise: activeTx.amountPaise
            }
          : null,
        lastFailureReason: lastFailedTx?.failureReason || null
      }
    });
  } catch (error) {
    next(error);
  }
};

export const createFullPaymentOrder = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user || req.user.role !== 'WEAVER') {
      res.status(403).json({ success: false, message: 'Only the owning Weaver can initiate payment.' });
      return;
    }

    const { token } = req.params;
    const tokenHash = hashQrToken(token);

    const session = await PaymentQrSession.findOne({ tokenHash });
    if (!session) {
      res.status(404).json({ success: false, message: 'Invalid payment QR session.' });
      return;
    }

    if (String(session.weaverId) !== String(req.user._id)) {
      res.status(403).json({
        success: false,
        message: 'Unauthorized. You cannot initiate payment for another Weaver’s work request.'
      });
      return;
    }

    if (session.status === 'SUPERSEDED') {
      res.status(410).json({ success: false, message: 'This QR code has been superseded.' });
      return;
    }

    if (session.status === 'EXPIRED' || session.expiresAt.getTime() < Date.now()) {
      session.status = 'EXPIRED';
      await session.save();
      res.status(410).json({ success: false, message: 'This payment QR code has expired.' });
      return;
    }

    const workRequest = await WorkRequest.findById(session.workRequestId).populate('weaverId', 'name email phone');
    if (!workRequest) {
      res.status(404).json({ success: false, message: 'Work request not found.' });
      return;
    }

    if (workRequest.status !== 'COMPLETED') {
      res.status(400).json({
        success: false,
        message: 'Payment can only be initiated after the work is marked completed.'
      });
      return;
    }

    const confirmedAmount = getWorkRequestConfirmedFullAmount(workRequest);
    const expectedPaise = Math.round(confirmedAmount * 100);

    // Reject any frontend amount tampering or partial payment attempt
    if (req.body && (req.body.amount !== undefined || req.body.paidAmount !== undefined)) {
      const requestedAmt = Number(req.body.amount ?? req.body.paidAmount);
      if (!Number.isFinite(requestedAmt) || Math.round(requestedAmt * 100) !== expectedPaise) {
        await recordAuditLog(req, 'PAYMENT_AMOUNT_TAMPER_REJECTED', 'WorkRequest', String(workRequest._id), {
          attemptedAmount: req.body.amount ?? req.body.paidAmount,
          confirmedAmount
        });
        res.status(400).json({
          success: false,
          message: `Partial or modified payment amounts are not allowed. Full confirmed amount ₹${confirmedAmount} must be paid in one transaction.`
        });
        return;
      }
    }

    if (req.body?.partialPayment === true) {
      res.status(400).json({
        success: false,
        message: 'Partial payments are not supported. Full outstanding amount is required.'
      });
      return;
    }

    const existingSuccess = await PaymentTransaction.findOne({
      workRequestId: workRequest._id,
      status: 'SUCCESS'
    });
    if (existingSuccess || workRequest.paymentStatus === 'PAID') {
      res.status(409).json({
        success: false,
        code: 'ALREADY_PAID',
        message: 'This work request has already been paid in full.'
      });
      return;
    }

    // Reconcile or idempotently reuse any active in-flight order so double-clicks/multi-tabs never create duplicates
    const existingPending = await PaymentTransaction.findOne({
      workRequestId: workRequest._id,
      status: { $in: ['CREATED', 'PENDING', 'PROCESSING'] }
    }).sort({ createdAt: -1 });

    if (existingPending && existingPending.gatewayOrderId) {
      try {
        const gwPayments = await fetchGatewayOrderPayments(existingPending.gatewayOrderId);
        const captured = gwPayments.find(
          (p) => p.status === 'captured' && p.amountPaise === expectedPaise && p.currency === 'INR'
        );
        if (captured) {
          await finalizeVerifiedPaymentSuccess({
            transaction: existingPending,
            gatewayPaymentId: captured.paymentId,
            actorUserId: req.user._id
          });
          res.status(409).json({
            success: false,
            code: 'ALREADY_PAID',
            message: 'Previous payment was captured and verified. Work request is now PAID.'
          });
          return;
        }
      } catch {
        // Proceed to reuse existing order
      }

      res.status(200).json({
        success: true,
        reusedOrder: true,
        data: {
          paymentRef: existingPending.paymentRef,
          gateway: existingPending.gateway,
          gatewayMode: isLiveRazorpayConfigured() ? 'razorpay' : 'sandbox',
          orderId: existingPending.gatewayOrderId,
          amountPaise: existingPending.amountPaise,
          confirmedAmount: existingPending.confirmedAmountSnapshot,
          currency: existingPending.currency,
          keyId: process.env.RAZORPAY_KEY_ID || 'rzp_test_thari_sandbox_key',
          prefill: {
            name: (workRequest.weaverId as any)?.name || req.user.name,
            email: (workRequest.weaverId as any)?.email || req.user.email,
            contact: (workRequest.weaverId as any)?.phone || req.user.phone || ''
          }
        }
      });
      return;
    }

    // Atomic session lock to prevent simultaneous race conditions
    const lockedSession = await PaymentQrSession.findOneAndUpdate(
      { _id: session._id, status: { $in: ['ACTIVE', 'PROCESSING'] } },
      { $set: { status: 'PROCESSING' } },
      { new: true }
    );

    if (!lockedSession) {
      res.status(409).json({
        success: false,
        message: 'Payment session is no longer active. Refresh the page to check status.'
      });
      return;
    }

    const paymentRef = `THARI-PAY-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const idempotencyKey = `${workRequest._id}:${lockedSession._id}:${crypto.randomBytes(6).toString('hex')}`;

    const gwOrder = await createGatewayOrder({
      amountPaise: expectedPaise,
      currency: 'INR',
      receipt: paymentRef,
      notes: {
        workRequestId: String(workRequest._id),
        requestId: workRequest.requestId,
        qrSessionId: lockedSession.sessionId
      }
    });

    const tx = await PaymentTransaction.create({
      paymentRef,
      workRequestId: workRequest._id,
      qrSessionId: lockedSession._id,
      weaverId: workRequest.weaverId._id || workRequest.weaverId,
      workerId: workRequest.assignedWorkerId,
      confirmedAmountSnapshot: confirmedAmount,
      amountPaise: expectedPaise,
      currency: 'INR',
      method: 'UPI',
      gateway: gwOrder.gateway,
      gatewayOrderId: gwOrder.orderId,
      idempotencyKey,
      status: 'PENDING',
      verificationStatus: 'UNVERIFIED'
    });

    await recordAuditLog(req, 'CREATE_PAYMENT_ORDER', 'PaymentTransaction', String(tx._id), {
      requestId: workRequest.requestId,
      paymentRef,
      gatewayOrderId: gwOrder.orderId,
      confirmedAmount
    });

    res.status(201).json({
      success: true,
      reusedOrder: false,
      data: {
        paymentRef: tx.paymentRef,
        gateway: gwOrder.gateway,
        gatewayMode: gwOrder.gateway === 'RAZORPAY' ? 'razorpay' : 'sandbox',
        orderId: gwOrder.orderId,
        amountPaise: gwOrder.amountPaise,
        confirmedAmount,
        currency: gwOrder.currency,
        keyId: gwOrder.keyId,
        prefill: {
          name: (workRequest.weaverId as any)?.name || req.user.name,
          email: (workRequest.weaverId as any)?.email || req.user.email,
          contact: (workRequest.weaverId as any)?.phone || req.user.phone || ''
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

export const verifyFullPayment = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user || req.user.role !== 'WEAVER') {
      res.status(403).json({ success: false, message: 'Only the owning Weaver can verify payment.' });
      return;
    }

    const validated = verifyPaymentSchema.parse(req.body);
    const tokenHash = hashQrToken(validated.token);

    const session = await PaymentQrSession.findOne({ tokenHash });
    if (!session || String(session.weaverId) !== String(req.user._id)) {
      res.status(403).json({ success: false, message: 'Invalid or unauthorized payment session.' });
      return;
    }

    const tx = await PaymentTransaction.findOne({
      gatewayOrderId: validated.razorpay_order_id,
      workRequestId: session.workRequestId
    });

    if (!tx) {
      res.status(404).json({ success: false, message: 'Payment order record not found.' });
      return;
    }

    if (tx.status === 'SUCCESS' && tx.verificationStatus === 'VERIFIED') {
      const wr = await WorkRequest.findById(tx.workRequestId)
        .populate('weaverId', 'name businessName')
        .populate('assignedWorkerId', 'name')
        .populate('workTypeId');
      res.status(200).json({
        success: true,
        alreadyVerified: true,
        data: {
          status: 'SUCCESS',
          receipt: buildDigitalReceipt(wr, tx),
          workRequest: wr
        }
      });
      return;
    }

    // 1. Verify Razorpay Checkout HMAC-SHA256 signature
    const sigValid = verifyCheckoutSignature(
      validated.razorpay_order_id,
      validated.razorpay_payment_id,
      validated.razorpay_signature
    );

    if (!sigValid) {
      tx.status = 'FAILED';
      tx.verificationStatus = 'FAILED';
      tx.failureReason = 'Invalid gateway payment signature.';
      await tx.save();

      await PaymentQrSession.updateOne(
        { _id: session._id, status: 'PROCESSING' },
        { $set: { status: 'ACTIVE' } }
      );

      await recordAuditLog(req, 'PAYMENT_SIGNATURE_INVALID', 'PaymentTransaction', String(tx._id), {
        orderId: validated.razorpay_order_id,
        paymentId: validated.razorpay_payment_id
      });

      res.status(400).json({
        success: false,
        message: 'Payment signature verification failed. Work Request remains UNPAID.'
      });
      return;
    }

    // 2. Fetch authoritative transaction status & exact amount from gateway
    const gwPayment = await fetchGatewayPayment(
      validated.razorpay_payment_id,
      validated.razorpay_order_id
    );

    if (
      gwPayment.orderId !== tx.gatewayOrderId ||
      gwPayment.currency !== 'INR' ||
      gwPayment.amountPaise !== tx.amountPaise
    ) {
      tx.status = 'FAILED';
      tx.verificationStatus = 'FAILED';
      tx.failureReason = `Amount or order mismatch (expected ${tx.amountPaise} paise INR, got ${gwPayment.amountPaise} ${gwPayment.currency}).`;
      await tx.save();

      await PaymentQrSession.updateOne(
        { _id: session._id, status: 'PROCESSING' },
        { $set: { status: 'ACTIVE' } }
      );

      await recordAuditLog(req, 'PAYMENT_AMOUNT_MISMATCH', 'PaymentTransaction', String(tx._id), {
        expectedPaise: tx.amountPaise,
        receivedPaise: gwPayment.amountPaise
      });

      res.status(400).json({
        success: false,
        message: 'Gateway payment amount or currency mismatch detected. Full payment is required.'
      });
      return;
    }

    if (gwPayment.status === 'created' || gwPayment.status === 'authorized') {
      tx.status = 'PROCESSING';
      tx.gatewayPaymentId = gwPayment.paymentId;
      await tx.save();
      res.status(202).json({
        success: true,
        data: {
          status: 'PROCESSING',
          message: 'Payment verification is pending confirmation from UPI/bank.'
        }
      });
      return;
    }

    if (gwPayment.status !== 'captured') {
      tx.status = 'FAILED';
      tx.verificationStatus = 'FAILED';
      tx.failureReason = gwPayment.errorDescription || `Gateway status: ${gwPayment.status}`;
      await tx.save();

      await PaymentQrSession.updateOne(
        { _id: session._id, status: 'PROCESSING' },
        { $set: { status: 'ACTIVE' } }
      );

      res.status(400).json({
        success: false,
        message: 'Payment was not captured by the gateway. Please retry full payment.'
      });
      return;
    }

    // 3. Authoritatively finalize payment
    const result = await finalizeVerifiedPaymentSuccess({
      transaction: tx,
      gatewayPaymentId: gwPayment.paymentId,
      gatewaySignature: validated.razorpay_signature,
      actorUserId: req.user._id
    });

    if (result.duplicateDetected) {
      res.status(409).json({
        success: false,
        code: 'DUPLICATE_PAYMENT_REFUNDED',
        message:
          'A successful payment was already recorded for this Work Request. Duplicate charge refund has been initiated.'
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Full payment verified successfully.',
      data: {
        status: 'SUCCESS',
        receipt: buildDigitalReceipt(result.workRequest, result.transaction),
        workRequest: result.workRequest
      }
    });
  } catch (error) {
    next(error);
  }
};

export const markSessionPaymentFailed = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user || req.user.role !== 'WEAVER') {
      res.status(403).json({ success: false, message: 'Unauthorized.' });
      return;
    }

    const { token } = req.params;
    const { orderId, reason } = req.body || {};
    const session = await PaymentQrSession.findOne({ tokenHash: hashQrToken(token) });

    if (!session || String(session.weaverId) !== String(req.user._id)) {
      res.status(403).json({ success: false, message: 'Unauthorized payment session.' });
      return;
    }

    const txQuery: any = {
      workRequestId: session.workRequestId,
      status: { $in: ['CREATED', 'PENDING', 'PROCESSING'] }
    };
    if (orderId) txQuery.gatewayOrderId = orderId;

    const tx = await PaymentTransaction.findOne(txQuery).sort({ createdAt: -1 });
    if (tx) {
      tx.status = 'FAILED';
      tx.verificationStatus = 'FAILED';
      tx.failureReason = reason || 'Payment cancelled or failed during checkout.';
      await tx.save();
    }

    await PaymentQrSession.updateOne(
      { _id: session._id, status: 'PROCESSING' },
      { $set: { status: 'ACTIVE' } }
    );

    res.status(200).json({
      success: true,
      message: 'Payment attempt marked as failed. Work Request remains UNPAID; you may retry.'
    });
  } catch (error) {
    next(error);
  }
};

export const reconcileSessionPaymentStatus = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }

    const { token } = req.params;
    const session = await PaymentQrSession.findOne({ tokenHash: hashQrToken(token) });
    if (!session) {
      res.status(404).json({ success: false, message: 'Payment QR session not found.' });
      return;
    }

    const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'PRIMARY_ADMIN';
    if (!isAdmin && String(session.weaverId) !== String(req.user._id)) {
      res.status(403).json({ success: false, message: 'Unauthorized.' });
      return;
    }

    const existingSuccess = await PaymentTransaction.findOne({
      workRequestId: session.workRequestId,
      status: 'SUCCESS'
    });

    if (existingSuccess) {
      const wr = await WorkRequest.findById(session.workRequestId)
        .populate('weaverId', 'name businessName')
        .populate('assignedWorkerId', 'name')
        .populate('workTypeId');
      res.status(200).json({
        success: true,
        data: {
          status: 'SUCCESS',
          receipt: buildDigitalReceipt(wr, existingSuccess)
        }
      });
      return;
    }

    const latestTx = await PaymentTransaction.findOne({
      workRequestId: session.workRequestId
    }).sort({ createdAt: -1 });

    if (latestTx && latestTx.gatewayOrderId && ['CREATED', 'PENDING', 'PROCESSING'].includes(latestTx.status)) {
      try {
        const gwPayments = await fetchGatewayOrderPayments(latestTx.gatewayOrderId);
        const captured = gwPayments.find(
          (p) => p.status === 'captured' && p.amountPaise === latestTx.amountPaise && p.currency === 'INR'
        );
        if (captured) {
          const result = await finalizeVerifiedPaymentSuccess({
            transaction: latestTx,
            gatewayPaymentId: captured.paymentId,
            actorUserId: req.user._id
          });
          res.status(200).json({
            success: true,
            data: {
              status: result.duplicateDetected ? 'FAILED' : 'SUCCESS',
              receipt: result.duplicateDetected
                ? null
                : buildDigitalReceipt(result.workRequest, result.transaction)
            }
          });
          return;
        }
      } catch {
        // leave current state
      }
    }

    res.status(200).json({
      success: true,
      data: {
        status: latestTx?.status || 'UNPAID',
        failureReason: latestTx?.failureReason || null
      }
    });
  } catch (error) {
    next(error);
  }
};

export const handleRazorpayWebhook = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const signature = String(req.headers['x-razorpay-signature'] || '');
    const rawBody: Buffer | string = (req as any).rawBody || JSON.stringify(req.body);

    if (!verifyWebhookSignature(rawBody, signature)) {
      res.status(401).json({ success: false, message: 'Invalid webhook signature.' });
      return;
    }

    const eventType = String(req.body?.event || '');
    const paymentEntity = req.body?.payload?.payment?.entity;
    const orderEntity = req.body?.payload?.order?.entity;

    const gatewayOrderId = paymentEntity?.order_id || orderEntity?.id;
    const gatewayPaymentId = paymentEntity?.id;

    if (!gatewayOrderId) {
      res.status(200).json({ success: true, ignored: true });
      return;
    }

    const tx = await PaymentTransaction.findOne({ gatewayOrderId });
    if (!tx) {
      res.status(200).json({ success: true, ignored: true });
      return;
    }

    const eventKey = `${eventType}:${gatewayPaymentId || gatewayOrderId}`;
    if (tx.webhookEventsProcessed.includes(eventKey)) {
      res.status(200).json({ success: true, duplicate: true });
      return;
    }

    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      const amountPaise = Number(paymentEntity?.amount ?? orderEntity?.amount_paid ?? 0);
      const currency = String(paymentEntity?.currency || orderEntity?.currency || 'INR');

      if (amountPaise !== tx.amountPaise || currency !== 'INR') {
        tx.status = 'FAILED';
        tx.verificationStatus = 'FAILED';
        tx.failureReason = `Webhook amount/currency mismatch (expected ${tx.amountPaise}, got ${amountPaise} ${currency}).`;
        tx.webhookEventsProcessed.push(eventKey);
        await tx.save();
        res.status(400).json({ success: false, message: 'Webhook amount mismatch.' });
        return;
      }

      if (!gatewayPaymentId) {
        res.status(400).json({ success: false, message: 'Missing payment ID in webhook.' });
        return;
      }

      await finalizeVerifiedPaymentSuccess({
        transaction: tx,
        gatewayPaymentId,
        webhookEventKey: eventKey
      });

      res.status(200).json({ success: true, processed: true });
      return;
    }

    if (eventType === 'payment.failed') {
      if (tx.status !== 'SUCCESS') {
        tx.status = 'FAILED';
        tx.verificationStatus = 'FAILED';
        tx.failureReason = paymentEntity?.error_description || 'Payment failed at gateway.';
        tx.webhookEventsProcessed.push(eventKey);
        await tx.save();

        await PaymentQrSession.updateOne(
          { _id: tx.qrSessionId, status: 'PROCESSING' },
          { $set: { status: 'ACTIVE' } }
        );
      }
      res.status(200).json({ success: true, processed: true });
      return;
    }

    tx.webhookEventsProcessed.push(eventKey);
    await tx.save();
    res.status(200).json({ success: true, ignored: true });
  } catch (error) {
    next(error);
  }
};

export const getVerifiedReceipt = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }

    const { workRequestId } = req.params;
    const workRequest = await WorkRequest.findById(workRequestId)
      .populate('weaverId', 'name businessName')
      .populate('assignedWorkerId', 'name')
      .populate('workTypeId');

    if (!workRequest) {
      res.status(404).json({ success: false, message: 'Work request not found.' });
      return;
    }

    const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'PRIMARY_ADMIN';
    const isWeaverOwner =
      req.user.role === 'WEAVER' &&
      String((workRequest.weaverId as any)?._id || workRequest.weaverId) === String(req.user._id);
    const isAssignedMaster =
      req.user.role === 'JACQUARD_WORKER' &&
      workRequest.assignedWorkerId &&
      String((workRequest.assignedWorkerId as any)?._id || workRequest.assignedWorkerId) ===
        String(req.user._id);

    if (!isAdmin && !isWeaverOwner && !isAssignedMaster) {
      res.status(403).json({ success: false, message: 'Unauthorized access to receipt.' });
      return;
    }

    const verifiedTx = await PaymentTransaction.findOne({
      workRequestId: workRequest._id,
      status: 'SUCCESS',
      verificationStatus: 'VERIFIED'
    });

    if (!verifiedTx) {
      res.status(404).json({
        success: false,
        message: 'No verified gateway payment receipt exists for this work request.'
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: {
        receipt: buildDigitalReceipt(workRequest, verifiedTx)
      }
    });
  } catch (error) {
    next(error);
  }
};

export const getRolePaymentHistory = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }

    const { status, search, startDate, endDate, page = '1', limit = '20' } = req.query;
    const role = req.user.role;

    if (role === 'WEAVER') {
      const requests = await WorkRequest.find({
        weaverId: req.user._id,
        status: 'COMPLETED'
      })
        .populate('assignedWorkerId', 'name')
        .populate('workTypeId')
        .sort({ completedAt: -1, createdAt: -1 })
        .lean();

      const reqIds = requests.map((r) => r._id);
      const txs = await PaymentTransaction.find({
        workRequestId: { $in: reqIds },
        status: 'SUCCESS'
      }).lean();
      const txByReqId = new Map(txs.map((t) => [String(t.workRequestId), t]));

      const items = requests.map((wr: any) => {
        const svc = extractServiceSummary(wr);
        const tx = txByReqId.get(String(wr._id));
        const confirmedAmount = getWorkRequestConfirmedFullAmount(wr);
        return {
          workRequestId: String(wr._id),
          requestId: wr.requestId,
          masterName: wr.assignedWorkerId?.name || 'Master',
          serviceType: svc.serviceType,
          confirmedAmount,
          paidAmount: tx ? tx.confirmedAmountSnapshot : wr.paymentStatus === 'PAID' ? wr.paidAmount || confirmedAmount : 0,
          paymentStatus: tx ? 'PAID' : wr.paymentStatus,
          paidAt: tx?.paidAt || wr.paidAt || null,
          completedAt: wr.completedAt || wr.updatedAt,
          receiptId: tx?.receiptId || wr.receiptId || null,
          gatewayPaymentId: tx?.gatewayPaymentId || null,
          hasVerifiedReceipt: Boolean(tx)
        };
      });

      res.status(200).json({
        success: true,
        data: { items }
      });
      return;
    }

    if (role === 'JACQUARD_WORKER') {
      const completedRequests = await WorkRequest.find({
        assignedWorkerId: req.user._id,
        status: 'COMPLETED'
      })
        .populate('weaverId', 'name businessName')
        .populate('workTypeId')
        .sort({ completedAt: -1, createdAt: -1 })
        .lean();

      const reqIds = completedRequests.map((r) => r._id);
      const [verifiedTxs, activeQrs] = await Promise.all([
        PaymentTransaction.find({
          workRequestId: { $in: reqIds },
          status: 'SUCCESS'
        }).lean(),
        PaymentQrSession.find({
          workRequestId: { $in: reqIds },
          status: { $in: ['ACTIVE', 'PROCESSING'] },
          expiresAt: { $gt: new Date() }
        })
          .select('workRequestId sessionId status expiresAt')
          .lean()
      ]);

      const txByReq = new Map(verifiedTxs.map((t) => [String(t.workRequestId), t]));
      const qrByReq = new Map(activeQrs.map((q) => [String(q.workRequestId), q]));

      const awaitingPayment: any[] = [];
      const paidWorks: any[] = [];
      const monthlyMap = new Map<string, { monthKey: string; label: string; count: number; amount: number }>();

      let totalVerifiedEarnings = 0;

      for (const wr of completedRequests as any[]) {
        const svc = extractServiceSummary(wr);
        const tx = txByReq.get(String(wr._id));
        const activeQr = qrByReq.get(String(wr._id));
        const confirmedAmount = getWorkRequestConfirmedFullAmount(wr);

        const row = {
          workRequestId: String(wr._id),
          requestId: wr.requestId,
          weaverName: wr.weaverId?.businessName || wr.weaverId?.name || 'Weaver',
          serviceType: svc.serviceType,
          confirmedAmount,
          completedAt: wr.completedAt || wr.updatedAt,
          paymentStatus: tx ? 'PAID' : wr.paymentStatus,
          paidAt: tx?.paidAt || wr.paidAt || null,
          receiptId: tx?.receiptId || wr.receiptId || null,
          gatewayPaymentId: tx?.gatewayPaymentId || null,
          hasActiveQr: Boolean(activeQr),
          qrSessionId: activeQr?.sessionId || null
        };

        if (tx || wr.paymentStatus === 'PAID') {
          const earned = tx ? tx.confirmedAmountSnapshot : wr.paidAmount || confirmedAmount;
          totalVerifiedEarnings += earned;
          paidWorks.push({ ...row, paidAmount: earned });

          const d = new Date(row.paidAt || row.completedAt);
          const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
          const label = d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
          const cur = monthlyMap.get(monthKey) || { monthKey, label, count: 0, amount: 0 };
          cur.count += 1;
          cur.amount += earned;
          monthlyMap.set(monthKey, cur);
        } else {
          awaitingPayment.push(row);
        }
      }

      res.status(200).json({
        success: true,
        data: {
          awaitingPayment,
          paidWorks,
          totalVerifiedEarnings: Math.round(totalVerifiedEarnings * 100) / 100,
          monthlySummary: Array.from(monthlyMap.values()).sort((a, b) =>
            b.monthKey.localeCompare(a.monthKey)
          )
        }
      });
      return;
    }

    // ADMIN / PRIMARY_ADMIN monitoring
    const txQuery: any = {};
    if (status && status !== 'ALL') {
      txQuery.status = status;
    }
    if (startDate || endDate) {
      txQuery.createdAt = {};
      if (startDate) txQuery.createdAt.$gte = new Date(String(startDate));
      if (endDate) {
        const end = new Date(String(endDate));
        end.setHours(23, 59, 59, 999);
        txQuery.createdAt.$lte = end;
      }
    }

    const allTxs = await PaymentTransaction.find(txQuery)
      .populate('workRequestId', 'requestId status paymentStatus completedAt')
      .populate('weaverId', 'name businessName')
      .populate('workerId', 'name')
      .sort({ createdAt: -1 })
      .lean();

    const searchLower = typeof search === 'string' ? search.trim().toLowerCase() : '';
    const filteredTxs = searchLower
      ? allTxs.filter((tx: any) => {
          const reqId = (tx.workRequestId?.requestId || '').toLowerCase();
          const weaver = (tx.weaverId?.businessName || tx.weaverId?.name || '').toLowerCase();
          const master = (tx.workerId?.name || '').toLowerCase();
          const ref = (tx.gatewayPaymentId || tx.paymentRef || tx.receiptId || '').toLowerCase();
          return (
            reqId.includes(searchLower) ||
            weaver.includes(searchLower) ||
            master.includes(searchLower) ||
            ref.includes(searchLower)
          );
        })
      : allTxs;

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(50, Math.max(1, Number(limit) || 20));
    const pagedTxs = filteredTxs.slice((pageNum - 1) * limitNum, pageNum * limitNum);

    const [successCount, pendingCount, failedCount, refundedCount, unpaidCompletedCount, successVolumeAgg] =
      await Promise.all([
        PaymentTransaction.countDocuments({ status: 'SUCCESS' }),
        PaymentTransaction.countDocuments({ status: { $in: ['CREATED', 'PENDING', 'PROCESSING'] } }),
        PaymentTransaction.countDocuments({ status: 'FAILED' }),
        PaymentTransaction.countDocuments({ status: { $in: ['REFUND_PENDING', 'REFUNDED'] } }),
        WorkRequest.countDocuments({ status: 'COMPLETED', paymentStatus: { $in: ['UNPAID', 'PENDING'] } }),
        PaymentTransaction.aggregate([
          { $match: { status: 'SUCCESS' } },
          { $group: { _id: null, total: { $sum: '$confirmedAmountSnapshot' } } }
        ])
      ]);

    res.status(200).json({
      success: true,
      data: {
        summary: {
          totalSuccessfulPayments: successCount,
          totalPendingPayments: pendingCount + unpaidCompletedCount,
          failedTransactions: failedCount,
          refundedTransactions: refundedCount,
          totalVerifiedVolume: successVolumeAgg[0]?.total || 0
        },
        transactions: pagedTxs,
        total: filteredTxs.length,
        page: pageNum,
        pages: Math.max(1, Math.ceil(filteredTxs.length / limitNum))
      }
    });
  } catch (error) {
    next(error);
  }
};

export const sandboxSimulateCheckout = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (isLiveRazorpayConfigured()) {
      res.status(403).json({
        success: false,
        message: 'Sandbox payment simulation is disabled when live Razorpay keys are active.'
      });
      return;
    }
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const { token, orderId, outcome = 'SUCCESS', vpa = 'weaver@okaxis' } = req.body || {};
    if (!token || !orderId) {
      res.status(400).json({ success: false, message: 'token and orderId are required.' });
      return;
    }

    const tokenHash = hashQrToken(String(token));
    const session = await PaymentQrSession.findOne({ tokenHash });
    if (!session) {
      res.status(404).json({ success: false, message: 'Payment QR session not found.' });
      return;
    }

    if (session.weaverId.toString() !== req.user._id.toString()) {
      res.status(403).json({ success: false, message: 'Only the assigned Weaver can authorize this payment.' });
      return;
    }

    const tx = await PaymentTransaction.findOne({
      workRequestId: session.workRequestId,
      gatewayOrderId: String(orderId)
    });
    if (!tx) {
      res.status(404).json({ success: false, message: 'Payment order not found.' });
      return;
    }

    const paymentId = `pay_sandbox_${crypto.randomBytes(8).toString('hex')}`;

    if (outcome === 'FAILED') {
      setSandboxPaymentState({
        paymentId,
        orderId: tx.gatewayOrderId!,
        amountPaise: tx.amountPaise,
        currency: tx.currency,
        status: 'failed',
        method: 'upi',
        vpa: String(vpa),
        errorDescription: 'UPI transaction declined in sandbox mode'
      });
      res.status(200).json({
        success: true,
        data: {
          outcome: 'FAILED',
          error: 'UPI payment was declined by bank (Sandbox).'
        }
      });
      return;
    }

    if (outcome === 'PROCESSING') {
      setSandboxPaymentState({
        paymentId,
        orderId: tx.gatewayOrderId!,
        amountPaise: tx.amountPaise,
        currency: tx.currency,
        status: 'authorized',
        method: 'upi',
        vpa: String(vpa)
      });
      const signature = signSandboxCheckout(tx.gatewayOrderId!, paymentId);
      res.status(200).json({
        success: true,
        data: {
          outcome: 'PROCESSING',
          razorpay_order_id: tx.gatewayOrderId,
          razorpay_payment_id: paymentId,
          razorpay_signature: signature
        }
      });
      return;
    }

    setSandboxPaymentState({
      paymentId,
      orderId: tx.gatewayOrderId!,
      amountPaise: tx.amountPaise,
      currency: tx.currency,
      status: 'captured',
      method: 'upi',
      vpa: String(vpa)
    });
    const signature = signSandboxCheckout(tx.gatewayOrderId!, paymentId);
    res.status(200).json({
      success: true,
      data: {
        outcome: 'SUCCESS',
        razorpay_order_id: tx.gatewayOrderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: signature
      }
    });
  } catch (error) {
    next(error);
  }
};
