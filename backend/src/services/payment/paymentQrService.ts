import crypto from 'crypto';
import QRCode from 'qrcode';
import { Types } from 'mongoose';
import { ENV } from '../../config/env';
import { WorkRequest, IWorkRequest } from '../../models/WorkRequest';
import { PaymentQrSession, IPaymentQrSession } from '../../models/PaymentQrSession';
import { PaymentTransaction, IPaymentTransaction } from '../../models/PaymentTransaction';
import { PaymentStatusHistory } from '../../models/PaymentStatusHistory';
import { AuditLog } from '../../models/AuditLog';
import { Job } from '../../models/Job';
import { Notification } from '../../models/Notification';
import { SocketService } from '../SocketService';
import { EmailService } from '../EmailService';
import { refundGatewayPayment } from './razorpayGatewayService';

const QR_EXPIRY_DAYS = 7;

const getEncryptionKey = (): Buffer =>
  crypto.createHash('sha256').update(`${ENV.JWT_SECRET}:thari_qr_token_v1`).digest();

export const hashQrToken = (rawToken: string): string =>
  crypto.createHash('sha256').update(rawToken).digest('hex');

export const encryptQrToken = (rawToken: string): string => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(rawToken, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
};

export const decryptQrToken = (payload: string): string | null => {
  try {
    const [ivHex, tagHex, dataHex] = payload.split(':');
    if (!ivHex || !tagHex || !dataHex) return null;
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      getEncryptionKey(),
      Buffer.from(ivHex, 'hex')
    );
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final()
    ]);
    return decrypted.toString('utf8');
  } catch {
    return null;
  }
};

export const getWorkRequestConfirmedFullAmount = (wr: IWorkRequest | any): number => {
  const amt =
    wr.finalChargeSnapshot?.finalAmount ??
    wr.finalAmount ??
    wr.estimatedAmount ??
    wr.pricingSnapshot?.totalAmount ??
    0;
  return Math.round(Number(amt) * 100) / 100;
};

export const renderQrMedia = async (paymentUrl: string) => {
  const [qrDataUrl, qrSvg] = await Promise.all([
    QRCode.toDataURL(paymentUrl, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#1e1b4b', light: '#ffffff' }
    }),
    QRCode.toString(paymentUrl, {
      type: 'svg',
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#1e1b4b', light: '#ffffff' }
    })
  ]);
  return { qrDataUrl, qrSvg };
};

const generateUniqueCode = async (prefix: string, countFn: () => Promise<number>): Promise<string> => {
  const year = new Date().getFullYear();
  const count = await countFn();
  const seq = String(count + 1).padStart(4, '0');
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${year}-${seq}-${suffix}`;
};

export const getOrCreateQrSessionForWorkRequest = async (params: {
  workRequest: IWorkRequest;
  actorId: Types.ObjectId;
  regenerate?: boolean;
}) => {
  const { workRequest, actorId, regenerate = false } = params;
  const confirmedAmount = getWorkRequestConfirmedFullAmount(workRequest);
  const clientBase = (ENV.CLIENT_URL || 'http://localhost:3000').replace(/\/+$/, '');

  if (workRequest.status !== 'COMPLETED') {
    throw Object.assign(new Error('Payment QR can only be generated for completed work requests.'), {
      statusCode: 400
    });
  }

  if (workRequest.paymentStatus === 'PAID') {
    throw Object.assign(new Error('This work request has already been paid in full.'), {
      statusCode: 400
    });
  }

  if (!workRequest.assignedWorkerId) {
    throw Object.assign(new Error('Work request does not have an assigned Master.'), {
      statusCode: 400
    });
  }

  if (confirmedAmount <= 0) {
    throw Object.assign(new Error('Work request has no valid confirmed payable amount.'), {
      statusCode: 400
    });
  }

  // Mark expired sessions
  await PaymentQrSession.updateMany(
    {
      workRequestId: workRequest._id,
      status: 'ACTIVE',
      expiresAt: { $lt: new Date() }
    },
    { $set: { status: 'EXPIRED' } }
  );

  if (!regenerate) {
    const existing = await PaymentQrSession.findOne({
      workRequestId: workRequest._id,
      status: { $in: ['ACTIVE', 'PROCESSING'] },
      expiresAt: { $gt: new Date() },
      confirmedAmountSnapshot: confirmedAmount
    }).sort({ createdAt: -1 });

    if (existing) {
      const decryptedToken = decryptQrToken(existing.encryptedToken);
      if (decryptedToken) {
        const paymentUrl = `${clientBase}/pay/${decryptedToken}`;
        const media = await renderQrMedia(paymentUrl);
        return { session: existing, paymentUrl, ...media, reused: true };
      }
    }
  }

  // Supersede previous active/expired sessions while preserving historical audit records
  await PaymentQrSession.updateMany(
    {
      workRequestId: workRequest._id,
      status: { $in: ['ACTIVE', 'EXPIRED'] }
    },
    {
      $set: {
        status: 'SUPERSEDED',
        supersededAt: new Date()
      }
    }
  );

  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashQrToken(rawToken);
  const encryptedToken = encryptQrToken(rawToken);
  const sessionId = await generateUniqueCode('QRPAY', () => PaymentQrSession.countDocuments());
  const expiresAt = new Date(Date.now() + QR_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

  const session = await PaymentQrSession.create({
    sessionId,
    workRequestId: workRequest._id,
    weaverId: workRequest.weaverId,
    workerId: workRequest.assignedWorkerId,
    tokenHash,
    encryptedToken,
    confirmedAmountSnapshot: confirmedAmount,
    currency: 'INR',
    status: 'ACTIVE',
    expiresAt,
    generatedBy: actorId
  });

  const paymentUrl = `${clientBase}/pay/${rawToken}`;
  const media = await renderQrMedia(paymentUrl);

  return { session, paymentUrl, ...media, reused: false };
};

const toLabel = (val: any, fallback = ''): string => {
  if (!val) return fallback;
  if (typeof val === 'string') return val;
  return val.en || val.ta || fallback;
};

export const extractServiceSummary = (wr: any) => {
  if (Array.isArray(wr.items) && wr.items.length > 0) {
    const first = wr.items[0];
    return {
      serviceType: toLabel(first.serviceName, 'Jacquard Service'),
      serviceOption: toLabel(first.optionName, ''),
      quantity: first.inputValue,
      unit: first.unit || 'Monai',
      items: wr.items
    };
  }
  if (wr.pricingSnapshot?.serviceNameSnapshot) {
    return {
      serviceType: toLabel(wr.pricingSnapshot.serviceNameSnapshot, 'Jacquard Work'),
      serviceOption: '',
      quantity: wr.quantity,
      unit: 'Loom',
      items: []
    };
  }
  if (wr.workTypeId?.name) {
    return {
      serviceType: toLabel(wr.workTypeId.name, 'Jacquard Work'),
      serviceOption: '',
      quantity: wr.quantity,
      unit: 'Loom',
      items: []
    };
  }
  return {
    serviceType: 'Jacquard Work',
    serviceOption: '',
    quantity: wr.quantity || 1,
    unit: 'Loom',
    items: []
  };
};

export const buildDigitalReceipt = (wr: any, tx: IPaymentTransaction | any) => {
  const svc = extractServiceSummary(wr);
  return {
    receiptId: tx.receiptId || wr.receiptId || tx.paymentRef,
    paymentRef: tx.paymentRef,
    workRequestId: String(wr._id),
    requestId: wr.requestId,
    weaverName: wr.weaverId?.businessName || wr.weaverId?.name || 'Weaver',
    weaverEmail: wr.weaverId?.email,
    masterName: wr.assignedWorkerId?.name || 'Master',
    masterDistrict: wr.assignedWorkerId?.location?.district,
    serviceType: svc.serviceType,
    serviceOption: svc.serviceOption,
    quantity: svc.quantity,
    unit: svc.unit,
    items: svc.items,
    confirmedAmount: tx.confirmedAmountSnapshot,
    amountPaid: tx.confirmedAmountSnapshot,
    currency: tx.currency || 'INR',
    paymentMethod: 'UPI' as const,
    gateway: tx.gateway,
    gatewayOrderId: tx.gatewayOrderId,
    gatewayPaymentId: tx.gatewayPaymentId,
    paidAt: tx.paidAt || wr.paidAt,
    verifiedAt: tx.verifiedAt || tx.paidAt,
    status: 'SUCCESS' as const
  };
};

export const finalizeVerifiedPaymentSuccess = async (params: {
  transaction: IPaymentTransaction;
  gatewayPaymentId: string;
  gatewaySignature?: string;
  webhookEventKey?: string;
  actorUserId?: Types.ObjectId;
}): Promise<{
  alreadyProcessed: boolean;
  duplicateDetected: boolean;
  transaction: IPaymentTransaction;
  workRequest: any;
}> => {
  const { transaction, gatewayPaymentId, gatewaySignature, webhookEventKey, actorUserId } = params;

  // Idempotent return if this exact transaction is already SUCCESS
  if (transaction.status === 'SUCCESS' && transaction.verificationStatus === 'VERIFIED') {
    if (webhookEventKey && !transaction.webhookEventsProcessed.includes(webhookEventKey)) {
      transaction.webhookEventsProcessed.push(webhookEventKey);
      await transaction.save();
    }
    const wr = await WorkRequest.findById(transaction.workRequestId)
      .populate('weaverId', 'name email businessName')
      .populate('assignedWorkerId', 'name email')
      .populate('workTypeId');
    return { alreadyProcessed: true, duplicateDetected: false, transaction, workRequest: wr };
  }

  const now = new Date();
  const receiptId =
    transaction.receiptId ||
    (await generateUniqueCode('THARI-RCPT', () =>
      PaymentTransaction.countDocuments({ status: 'SUCCESS' })
    ));

  try {
    transaction.status = 'SUCCESS';
    transaction.verificationStatus = 'VERIFIED';
    transaction.gatewayPaymentId = gatewayPaymentId;
    if (gatewaySignature) transaction.gatewaySignature = gatewaySignature;
    transaction.receiptId = receiptId;
    transaction.paidAt = transaction.paidAt || now;
    transaction.verifiedAt = now;
    if (webhookEventKey && !transaction.webhookEventsProcessed.includes(webhookEventKey)) {
      transaction.webhookEventsProcessed.push(webhookEventKey);
    }
    await transaction.save();
  } catch (err: any) {
    // Unique partial index { workRequestId, status: 'SUCCESS' } caught a concurrent duplicate capture!
    if (err?.code === 11000) {
      transaction.status = 'REFUND_PENDING';
      transaction.verificationStatus = 'DUPLICATE_DETECTED';
      transaction.gatewayPaymentId = gatewayPaymentId;
      transaction.failureReason =
        'Duplicate successful payment detected for an already-paid Work Request; automatic refund triggered.';
      try {
        const refundRes = await refundGatewayPayment(gatewayPaymentId, transaction.amountPaise, {
          reason: 'duplicate_payment_protection',
          workRequestId: String(transaction.workRequestId)
        });
        transaction.refundId = refundRes.refundId;
        transaction.status = 'REFUNDED';
      } catch (refundErr: any) {
        transaction.failureReason = `${transaction.failureReason} (Refund pending manual reconciliation: ${refundErr.message})`;
      }
      await transaction.save();

      await AuditLog.create({
        userId: actorUserId || transaction.weaverId,
        action: 'DUPLICATE_PAYMENT_DETECTED',
        entity: 'PaymentTransaction',
        entityId: String(transaction._id),
        details: {
          workRequestId: String(transaction.workRequestId),
          gatewayPaymentId,
          refundId: transaction.refundId,
          status: transaction.status
        }
      });

      const wr = await WorkRequest.findById(transaction.workRequestId)
        .populate('weaverId', 'name email businessName')
        .populate('assignedWorkerId', 'name email')
        .populate('workTypeId');
      return { alreadyProcessed: false, duplicateDetected: true, transaction, workRequest: wr };
    }
    throw err;
  }

  // Expire / mark PAID all QR sessions for this Work Request so QR cannot initiate new payments
  await PaymentQrSession.updateMany(
    {
      workRequestId: transaction.workRequestId,
      status: { $in: ['ACTIVE', 'PROCESSING'] }
    },
    { $set: { status: 'PAID', paidAt: now } }
  );

  // Atomically update Work Request to PAID
  const workRequest = await WorkRequest.findByIdAndUpdate(
    transaction.workRequestId,
    {
      $set: {
        paymentStatus: 'PAID',
        paymentMode: 'ONLINE',
        paymentMethod: 'UPI',
        paidAmount: transaction.confirmedAmountSnapshot,
        paidAt: now,
        receiptId,
        paymentTransactionId: transaction._id
      }
    },
    { new: true }
  )
    .populate('weaverId', 'name email businessName')
    .populate('assignedWorkerId', 'name email')
    .populate('workTypeId');

  // Sync associated Job if present
  await Job.updateMany(
    { requestId: transaction.workRequestId },
    { $set: { paymentStatus: 'PAID' } }
  );

  await PaymentStatusHistory.create({
    requestId: transaction.workRequestId,
    workRequestId: transaction.workRequestId,
    workerId: transaction.workerId,
    previousStatus: 'UNPAID',
    newStatus: 'PAID',
    paymentMode: 'ONLINE',
    paidAmount: transaction.confirmedAmountSnapshot,
    amount: transaction.confirmedAmountSnapshot,
    notes: `Verified UPI payment (${gatewayPaymentId}) • Receipt ${receiptId}`,
    recordedBy: actorUserId || transaction.weaverId
  });

  await AuditLog.create({
    userId: actorUserId || transaction.weaverId,
    action: 'QR_PAYMENT_VERIFIED',
    entity: 'PaymentTransaction',
    entityId: String(transaction._id),
    details: {
      requestId: workRequest?.requestId,
      receiptId,
      gatewayOrderId: transaction.gatewayOrderId,
      gatewayPaymentId,
      amount: transaction.confirmedAmountSnapshot
    }
  });

  // Notify Weaver & Master ONLY after authoritative verification
  if (workRequest) {
    const weaverDoc = workRequest.weaverId as any;
    const masterDoc = workRequest.assignedWorkerId as any;
    const reqCode = workRequest.requestId;
    const amt = transaction.confirmedAmountSnapshot;

    try {
      await Notification.insertMany([
        {
          userId: weaverDoc?._id || transaction.weaverId,
          title: {
            en: `Payment Successful — ${reqCode}`,
            ta: `கட்டணம் வெற்றி — ${reqCode}`
          },
          message: {
            en: `Payment successful. Your full payment of ₹${amt} for Work Request ${reqCode} has been completed. Receipt: ${receiptId}.`,
            ta: `பணி கோரிக்கை ${reqCode}-க்கான முழு தொகை ₹${amt} வெற்றிகரமாக செலுத்தப்பட்டது. ரசீது எண்: ${receiptId}.`
          },
          type: 'PAYMENT_RECORDED',
          read: false,
          link: `/weaver/requests/${workRequest._id}`,
          metadata: { requestId: reqCode, receiptId, amount: amt }
        },
        {
          userId: masterDoc?._id || transaction.workerId,
          title: {
            en: `Full Payment Received — ${reqCode}`,
            ta: `முழு கட்டணம் பெறப்பட்டது — ${reqCode}`
          },
          message: {
            en: `Full payment received (₹${amt}) for Work Request ${reqCode}. Receipt: ${receiptId}.`,
            ta: `பணி கோரிக்கை ${reqCode}-க்கான முழு கட்டணம் ₹${amt} UPI மூலம் பெறப்பட்டது. ரசீது: ${receiptId}.`
          },
          type: 'PAYMENT_RECORDED',
          read: false,
          link: `/worker/charges`,
          metadata: { requestId: reqCode, receiptId, amount: amt }
        }
      ]);

      SocketService.emitToUser(String(weaverDoc?._id || transaction.weaverId), 'PAYMENT_VERIFIED', {
        requestId: reqCode,
        receiptId,
        amount: amt,
        paymentStatus: 'PAID'
      });
      SocketService.emitToUser(String(masterDoc?._id || transaction.workerId), 'PAYMENT_VERIFIED', {
        requestId: reqCode,
        receiptId,
        amount: amt,
        paymentStatus: 'PAID'
      });

      const emailSvc = EmailService.getInstance();
      if (weaverDoc?.email) {
        await emailSvc.sendPaymentReceiptNotification({
          toEmail: weaverDoc.email,
          recipientName: weaverDoc.name || 'Weaver',
          roleLabel: 'Weaver',
          requestId: reqCode,
          receiptId,
          amount: amt,
          gatewayPaymentId,
          paidAt: now
        });
      }
      if (masterDoc?.email) {
        await emailSvc.sendPaymentReceiptNotification({
          toEmail: masterDoc.email,
          recipientName: masterDoc.name || 'Master',
          roleLabel: 'Master',
          requestId: reqCode,
          receiptId,
          amount: amt,
          gatewayPaymentId,
          paidAt: now
        });
      }
    } catch (notifErr) {
      console.error('[QrPayment] Non-blocking notification error:', notifErr);
    }
  }

  return { alreadyProcessed: false, duplicateDetected: false, transaction, workRequest };
};
