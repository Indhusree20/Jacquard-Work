import mongoose, { Document, Schema, Types } from 'mongoose';

export type PaymentQrSessionStatus =
  | 'ACTIVE'
  | 'PROCESSING'
  | 'PAID'
  | 'EXPIRED'
  | 'SUPERSEDED';

export interface IPaymentQrSession extends Document {
  sessionId: string;
  workRequestId: Types.ObjectId;
  weaverId: Types.ObjectId;
  workerId: Types.ObjectId;
  tokenHash: string;
  encryptedToken: string;
  confirmedAmountSnapshot: number;
  currency: string;
  status: PaymentQrSessionStatus;
  expiresAt: Date;
  generatedBy: Types.ObjectId;
  paidAt?: Date;
  supersededAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentQrSessionSchema = new Schema<IPaymentQrSession>(
  {
    sessionId: { type: String, required: true, unique: true, uppercase: true },
    workRequestId: { type: Schema.Types.ObjectId, ref: 'WorkRequest', required: true, index: true },
    weaverId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    workerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    encryptedToken: { type: String, required: true },
    confirmedAmountSnapshot: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    status: {
      type: String,
      enum: ['ACTIVE', 'PROCESSING', 'PAID', 'EXPIRED', 'SUPERSEDED'],
      default: 'ACTIVE',
      index: true
    },
    expiresAt: { type: Date, required: true },
    generatedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    paidAt: { type: Date },
    supersededAt: { type: Date }
  },
  {
    timestamps: true
  }
);

PaymentQrSessionSchema.index({ workRequestId: 1, status: 1 });

export const PaymentQrSession = mongoose.model<IPaymentQrSession>(
  'PaymentQrSession',
  PaymentQrSessionSchema
);
