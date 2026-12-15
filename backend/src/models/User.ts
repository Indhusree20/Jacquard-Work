import mongoose, { Document, Schema, Types } from 'mongoose';
import bcrypt from 'bcryptjs';

export type UserRole = 'WEAVER' | 'JACQUARD_WORKER' | 'ADMIN' | 'PRIMARY_ADMIN';
export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'PENDING_VERIFICATION' | 'SUSPENDED';

export interface IUserLocation {
  buildingNumber?: string;
  address: string;
  landmark?: string;
  city: string;
  district: string;
  districtId?: Types.ObjectId | string;
  pincode: string;
  state: string;
  lat: number;
  lng: number;
}

export type AuthProviderType = 'local' | 'google' | 'both';

export interface IUser extends Document {
  name: string;
  email: string;
  phone?: string;
  passwordHash?: string;
  role: UserRole;
  status: UserStatus;
  authProvider?: AuthProviderType;
  googleId?: string;
  googleLinkedAt?: Date;
  avatar?: string;
  preferredLanguage: 'en' | 'ta';
  experienceYears?: number;
  specialization?: string[];
  serviceCategories?: string[];
  loomCount?: number;
  businessName?: string;
  location?: IUserLocation;
  isAvailable?: boolean; // For Jacquard Workers
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

const UserLocationSchema = new Schema<IUserLocation>(
  {
    buildingNumber: { type: String, trim: true },
    address: { type: String, required: true },
    landmark: { type: String },
    city: { type: String, required: true },
    district: { type: String, required: false },
    districtId: { type: Schema.Types.ObjectId, ref: 'District' },
    pincode: { type: String, required: true },
    state: { type: String, default: 'Tamil Nadu' },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true }
  },
  { _id: false }
);

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    phone: { type: String, trim: true, default: '' },
    passwordHash: { type: String, required: false },
    role: {
      type: String,
      enum: ['WEAVER', 'JACQUARD_WORKER', 'ADMIN', 'PRIMARY_ADMIN'],
      required: true,
      index: true
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE', 'PENDING_VERIFICATION', 'SUSPENDED'],
      default: 'ACTIVE',
      index: true
    },
    authProvider: {
      type: String,
      enum: ['local', 'google', 'both'],
      default: 'local',
      index: true
    },
    googleId: { type: String, sparse: true, index: true },
    googleLinkedAt: { type: Date },
    avatar: { type: String },
    preferredLanguage: { type: String, enum: ['en', 'ta'], default: 'en' },
    experienceYears: { type: Number },
    specialization: [{ type: String }],
    serviceCategories: [{ type: String, uppercase: true, trim: true }],
    loomCount: { type: Number },
    businessName: { type: String },
    location: { type: UserLocationSchema },
    isAvailable: { type: Boolean, default: true }
  },
  {
    timestamps: true
  }
);

UserSchema.index({ role: 1, status: 1, 'location.district': 1, isAvailable: 1 });

UserSchema.methods.comparePassword = async function (candidatePassword: string): Promise<boolean> {
  if (!this.passwordHash) {
    return false;
  }
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

export const User = mongoose.model<IUser>('User', UserSchema);

