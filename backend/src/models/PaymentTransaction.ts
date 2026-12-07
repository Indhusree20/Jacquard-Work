import mongoose, { Document, Schema, Types } from 'mongoose';

export type PaymentTransactionStatus =
  | 'CREATED'
  | 'PENDING'
  | 'PROCESSING'
  | 'SUCCESS'
  | 'FAILED'
  | 'EXPIRED'
  | 'REFUND_PENDING'
  | 'REFUNDED';

export type PaymentVerificationStatus =
  | 'UNVERIFIED'
  | 'VERIFIED'
  | 'FAILED'
  | 'DUPLICATE_DETECTED';

export interface IPaymentTransaction extends Document {
  paymentRef: string;
  receiptId?: string;
  workRequestId: Types.ObjectId;
  qrSessionId: Types.ObjectId;
  weaverId: Types.ObjectId;
  workerId: Types.ObjectId;
  confirmedAmountSnapshot: number;
  amountPaise: number;
  currency: string;
  method: 'UPI';
  gateway: 'RAZORPAY' | 'RAZORPAY_SANDBOX';
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  gatewaySignature?: string;
  idempotencyKey: string;
  status: PaymentTransactionStatus;
  verificationStatus: PaymentVerificationStatus;
  failureReason?: string;
  refundId?: string;
  webhookEventsProcessed: string[];
  paidAt?: Date;
  verifiedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentTransactionSchema = new Schema<IPaymentTransaction>(
  {
    paymentRef: { type: String, required: true, unique: true, uppercase: true },
    receiptId: { type: String, unique: true, sparse: true, uppercase: true },
    workRequestId: { type: Schema.Types.ObjectId, ref: 'WorkRequest', required: true },
    qrSessionId: { type: Schema.Types.ObjectId, ref: 'PaymentQrSession', required: true, index: true },
    weaverId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    workerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    confirmedAmountSnapshot: { type: Number, required: true, min: 1 },
    amountPaise: { type: Number, required: true, min: 100 },
    currency: { type: String, default: 'INR' },
    method: { type: String, enum: ['UPI'], default: 'UPI' },
    gateway: { type: String, enum: ['RAZORPAY', 'RAZORPAY_SANDBOX'], required: true },
    gatewayOrderId: { type: String, unique: true, sparse: true },
    gatewayPaymentId: { type: String, unique: true, sparse: true },
    gatewaySignature: { type: String },
    idempotencyKey: { type: String, required: true, unique: true },
    status: {
      type: String,
      enum: ['CREATED', 'PENDING', 'PROCESSING', 'SUCCESS', 'FAILED', 'EXPIRED', 'REFUND_PENDING', 'REFUNDED'],
      default: 'CREATED',
      index: true
    },
    verificationStatus: {
      type: String,
      enum: ['UNVERIFIED', 'VERIFIED', 'FAILED', 'DUPLICATE_DETECTED'],
      default: 'UNVERIFIED',
      index: true
    },
    failureReason: { type: String },
    refundId: { type: String },
    webhookEventsProcessed: { type: [String], default: [] },
    paidAt: { type: Date },
    verifiedAt: { type: Date }
  },
  {
    timestamps: true
  }
);

// Database-level guarantee: AT MOST ONE successful payment transaction per Work Request
PaymentTransactionSchema.index(
  { workRequestId: 1 },
  {
    name: 'unique_success_payment_per_work_request',
    unique: true,
    partialFilterExpression: { status: 'SUCCESS' }
  }
);
PaymentTransactionSchema.index({ workRequestId: 1, createdAt: -1 });

PaymentTransactionSchema.index({ weaverId: 1, createdAt: -1 });
PaymentTransactionSchema.index({ workerId: 1, status: 1, paidAt: -1 });

export const PaymentTransaction = mongoose.model<IPaymentTransaction>(
  'PaymentTransaction',
  PaymentTransactionSchema
);
