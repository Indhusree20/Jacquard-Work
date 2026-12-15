export type UserRole = 'WEAVER' | 'JACQUARD_WORKER' | 'ADMIN' | 'PRIMARY_ADMIN';
export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'PENDING_VERIFICATION' | 'SUSPENDED';

export interface IUserLocation {
  buildingNumber?: string;
  address: string;
  landmark?: string;
  city: string;
  district: string;
  pincode: string;
  state?: string;
  lat: number;
  lng: number;
}

export interface IDistrict {
  _id: string;
  name: {
    en: string;
    ta: string;
  };
  code: string;
  state: string;
  active: boolean;
  displayOrder?: number;
  description?: {
    en: string;
    ta: string;
  };
  createdAt?: string;
  updatedAt?: string;
}

export interface IUser {
  _id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  status: UserStatus;
  authProvider?: 'local' | 'google' | 'both';
  googleId?: string;
  googleLinkedAt?: string;
  avatar?: string;
  preferredLanguage?: 'en' | 'ta';
  experienceYears?: number;
  specialization?: string[];
  serviceCategories?: string[];
  loomCount?: number;
  businessName?: string;
  location?: IUserLocation;
  isAvailable?: boolean;
  permissions?: string[];
  createdAt: string;
  updatedAt?: string;
}


export interface IWorkType {
  _id: string;
  name: {
    en: string;
    ta: string;
  };
  code: string;
  description: {
    en: string;
    ta: string;
  };
  basePrice: number;
  unit: 'per_loom' | 'per_design' | 'per_day' | 'fixed';
  estimatedHours: number;
  active: boolean;
}

export interface IDesignFile {
  fileName: string;
  fileUrl: string;
  fileType: string;
  fileSize: number;
  uploadedAt: string;
}

export type ServiceCategory =
  | 'BORDER'
  | 'SELF'
  | 'TURNING'
  | 'STAND'
  | 'BOX'
  | 'EMBOSS'
  | 'OTHER';

export type PricingModel = 'PER_MONAI' | 'PER_SET' | 'PER_INCH' | 'FIXED_AMOUNT';
export type PaymentStatus = 'PENDING' | 'UNPAID' | 'PAID' | 'PARTIALLY_PAID';
export type PaymentMode = 'CASH' | 'ONLINE' | 'OTHER';

export interface IServiceOptionRule {
  optionKey: string;
  name: {
    en: string;
    ta: string;
  };
  pricingModel: PricingModel;
  unit: string;
  rate: number;
  minQuantity?: number;
  maxQuantity?: number;
  active: boolean;
  isDefault?: boolean;
  description?: {
    en: string;
    ta: string;
  };
}

export type FieldInputType = 'SELECT' | 'RADIO' | 'NUMBER' | 'TEXT';

export interface IFieldOption {
  key: string;
  label: {
    en: string;
    ta: string;
  };
  additionalPrice?: number;
  isDefault?: boolean;
}

export interface IFieldDefinition {
  fieldKey: string;
  label: {
    en: string;
    ta: string;
  };
  fieldType: FieldInputType;
  required: boolean;
  options: IFieldOption[];
  unit?: string;
  helperText?: {
    en: string;
    ta: string;
  };
}

export interface IOptionAddon {
  fieldKey: string;
  optionKey: string;
  additionalAmount: number;
  label?: {
    en: string;
    ta: string;
  };
}

export interface IMatrixPricingRule {
  conditions: Record<string, string>;
  price: number;
  description?: {
    en: string;
    ta: string;
  };
}

export interface IPricingConfig {
  basePrice: number;
  pricingType: 'FIXED' | 'PER_LOOM' | 'MATRIX';
  optionAddons: IOptionAddon[];
  matrixRules: IMatrixPricingRule[];
}

export interface IService {
  _id: string;
  name: {
    en: string;
    ta: string;
  };
  code: string;
  category: ServiceCategory | string;
  description: {
    en: string;
    ta: string;
  };
  active: boolean;
  version: number;
  options: IServiceOptionRule[];
  fieldDefinitions: IFieldDefinition[];
  pricingConfig: IPricingConfig;
  createdAt: string;
  updatedAt: string;
}

export interface IPricingBreakdownItem {
  label: {
    en: string;
    ta: string;
  };
  amount: number;
}

export interface IWorkRequestItem {
  serviceId: string | IService;
  serviceCode: string;
  serviceName: {
    en: string;
    ta: string;
  };
  optionKey: string;
  optionName: {
    en: string;
    ta: string;
  };
  pricingModel: PricingModel;
  unit: string;
  rate: number;
  inputValue: number;
  subtotal: number;
  pricingVersion: number;
}

export interface IPricingSnapshot {
  serviceNameSnapshot: {
    en: string;
    ta: string;
  };
  selectedOptionsSnapshot: Record<string, any>;
  pricingVersion: number;
  baseAmount: number;
  additionalAmount: number;
  totalAmount: number;
  currency: string;
  breakdown: IPricingBreakdownItem[];
  calculatedAt: string;
}

export interface PricingCalculationResult {
  serviceId: string;
  serviceName: { en: string; ta: string };
  pricingVersion: number;
  baseAmount: number;
  additionalAmount: number;
  totalAmount: number;
  currency: string;
  breakdown: IPricingBreakdownItem[];
  selectedOptions: Record<string, any>;
  quantity: number;
  items?: IWorkRequestItem[];
}

export interface IFinalChargeSnapshot {
  baseServiceAmount: number;
  petrolAllowance: number;
  viluthuCharge: number;
  finalAmount: number;
  selectedDate: string;
  submittedBy: string | IUser;
  submittedAt: string;
  version: number;
  approvalDeadline?: string;
  userConfirmedAt?: string;
  notes?: string;
}

export type WorkRequestStatus =
  | 'REQUESTED'
  | 'UNDER_REVIEW'
  | 'QUOTED'
  | 'CONFIRMED'
  | 'MASTER_ACCEPTED'
  | 'FINAL_CHARGES_PENDING_USER'
  | 'USER_FINAL_CONFIRMED'
  | 'USER_CONFIRMATION_EXPIRED'
  | 'SCHEDULED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'REJECTED'
  | 'CANCELLED';

export type PreferredMasterStatus = 'NONE' | 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'RELEASED';

export interface IAssignmentHistoryItem {
  workerId?: string | IUser;
  action: 'PREFERRED_REQUEST' | 'BROADCAST' | 'DECLINED' | 'ACCEPTED' | 'RELEASED_TO_ALL';
  timestamp: string;
  note?: string;
}

export interface IWorkRequest {
  _id: string;
  requestId: string;
  weaverId: IUser;
  assignedWorkerId?: IUser;
  preferredWorkerId?: IUser;
  preferredStatus?: PreferredMasterStatus;
  excludedWorkerIds?: string[];
  assignmentHistory?: IAssignmentHistoryItem[];
  preferredDeclinedReason?: string;
  preferredDeclinedAt?: string;
  serviceId?: IService | string;
  selectedOptions?: Record<string, any>;
  pricingSnapshot?: IPricingSnapshot;
  items: IWorkRequestItem[];
  workTypeId?: IWorkType;
  designFiles: IDesignFile[];
  quantity: number;
  description?: string;
  additionalRequirements?: string;
  requiredDate: string;
  preferredDate1?: string;
  preferredDate2?: string;
  preferredTime?: 'MORNING' | 'AFTERNOON' | 'EVENING' | 'FLEXIBLE';
  location: IUserLocation;
  status: WorkRequestStatus;
  paymentStatus: PaymentStatus;
  paymentMode?: PaymentMode;
  paidAmount?: number;
  paidAt?: string;
  startedAt?: string;
  completedAt?: string;
  completionNotes?: string;
  estimatedAmount?: number;
  quotedAmount?: number;
  finalAmount?: number;
  selectedWorkDate?: string;
  approvalDeadline?: string;
  finalChargeSnapshot?: IFinalChargeSnapshot;
  cancellationReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface IPaymentStatusHistory {
  _id: string;
  requestId: string;
  workerId?: IUser;
  previousStatus: string;
  newStatus: string;
  paymentMode?: PaymentMode;
  amount?: number;
  paidAmount?: number;
  notes?: string;
  recordedBy?: IUser;
  timestamp: string;
  createdAt: string;
}

export interface IUnpaidSummary {
  totalUnpaidCompletedJobs: number;
  totalOutstandingCompletedAmount: number;
  totalAllUnpaidJobs: number;
  totalAllOutstandingAmount: number;
  totalPaidJobs: number;
  totalCollectedAmount: number;
  unpaidByDistrict: Array<{ district: string; count: number; amount: number }>;
  unpaidByWorker: Array<{ workerId: string; workerName: string; count: number; amount: number }>;
}


export type QuoteStatus = 'DRAFT' | 'SENT' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED';

export interface IQuote {
  _id: string;
  quoteId: string;
  requestId: string | IWorkRequest;
  workerId: IUser;
  baseCharge: number;
  additionalCharge: number;
  travelCharge: number;
  totalAmount: number;
  estimatedDays: number;
  notes?: string;
  status: QuoteStatus;
  rejectionReason?: string;
  createdAt: string;
}

export type JobLifecycleStatus =
  | 'CONFIRMED'
  | 'SCHEDULED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';

export interface IJob {
  _id: string;
  jobId: string;
  requestId: IWorkRequest;
  quoteId: IQuote;
  weaverId: IUser;
  workerId: IUser;
  workTypeId: IWorkType;
  status: JobLifecycleStatus;
  scheduledDate: string;
  startTime?: string;
  endTime?: string;
  actualStartTime?: string;
  actualCompletionTime?: string;
  completionNotes?: string;
  rating?: number;
  feedback?: string;
  totalAgreedAmount: number;
  paymentStatus: 'PENDING' | 'PARTIALLY_PAID' | 'PAID';
  createdAt: string;
}

export interface IJobStatusHistory {
  _id: string;
  jobId?: string;
  requestId: string;
  previousStatus: string;
  newStatus: string;
  changedBy: {
    _id: string;
    name: string;
    role: string;
  };
  timestamp: string;
  note?: string;
}

export interface IPayment {
  _id: string;
  paymentId: string;
  jobId: IJob;
  requestId: string;
  weaverId: IUser;
  workerId: IUser;
  amount: number;
  status: 'PENDING' | 'PARTIALLY_PAID' | 'PAID' | 'REFUNDED';
  method: 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'OTHER';
  transactionReference?: string;
  notes?: string;
  paidAt?: string;
  createdAt: string;
}

export interface INotification {
  _id: string;
  userId: string;
  title: {
    en: string;
    ta: string;
  };
  message: {
    en: string;
    ta: string;
  };
  type: string;
  read: boolean;
  link?: string;
  createdAt: string;
}

export interface IAdminUser {
  _id: string;
  userId: IUser;
  permissions: string[];
  department?: string;
  status: 'ACTIVE' | 'DISABLED';
  createdBy?: {
    name: string;
    email: string;
  };
  createdAt: string;
}

export type AvailabilityBadgeStatus = 'AVAILABLE' | 'BUSY' | 'UNAVAILABLE';
export type AnalyticsRangePreset = '7d' | '30d' | '3m' | '6m' | 'year' | 'custom' | 'all';

export interface IMasterPublicMetrics {
  completedWorks: number;
  acceptedRequests: number;
  eligibleRequests: number;
  acceptanceRate: number | null;
  acceptanceRateSufficient: boolean;
  avgCompletionTimeHours: number | null;
  timedCompletionCount: number;
  completionTimeSufficient: boolean;
  verifiedRatingAvg: number | null;
  verifiedRatingCount: number;
}

export interface IMasterPublicProfile {
  _id: string;
  name: string;
  avatar?: string;
  district: string;
  city?: string;
  experienceYears?: number;
  specialization: string[];
  serviceCategories: string[];
  isAvailable: boolean;
  availabilityStatus: AvailabilityBadgeStatus;
  activeWorkloadCount: number;
  dateConflict: boolean;
  selectable: boolean;
  eligible?: boolean;
  ineligibilityReason?: string | null;
  metrics: IMasterPublicMetrics;
}

export interface IMasterKpis {
  totalRequestsReceived: number;
  completedWorks: number;
  pendingWorks: number;
  pendingReviewCount: number;
  activeInPipelineCount: number;
  acceptedRequests: number;
  rejectedRequests: number;
  monthlyEarnings: number;
  totalEarningsInRange: number;
  pendingUnpaidEarnings: number;
  avgCompletionTimeHours: number | null;
  timedCompletionCount: number;
  acceptanceRate: number | null;
  eligibleRequestsForAcceptance: number;
  sufficientData: {
    completionTime: boolean;
    acceptanceRate: boolean;
  };
}

export interface IMasterBriefRequest {
  _id: string;
  requestId: string;
  status: WorkRequestStatus;
  preferredStatus?: PreferredMasterStatus;
  paymentStatus: PaymentStatus;
  district?: string;
  city?: string;
  weaverName: string;
  serviceName: { en: string; ta: string };
  scheduledDate?: string;
  finalAmount: number;
  paidAmount: number;
  startedAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
}

export interface IMasterPerformanceData {
  filter: {
    range: AnalyticsRangePreset;
    startDate: string | null;
    endDate: string | null;
  };
  kpis: IMasterKpis;
  charts: {
    monthlyCompletion: Array<{ monthKey: string; label: string; completedCount: number }>;
    monthlyEarnings: Array<{ monthKey: string; label: string; earnings: number; unpaidAmount: number }>;
    serviceDistribution: Array<{
      category: string;
      name: { en: string; ta: string };
      count: number;
      completedCount: number;
      earnings: number;
    }>;
    statusDistribution: Array<{ status: string; count: number }>;
    monthlyAcceptanceRate: Array<{
      monthKey: string;
      label: string;
      accepted: number;
      eligible: number;
      rate: number | null;
    }>;
  };
  sections: {
    recentRequests: {
      items: IMasterBriefRequest[];
      total: number;
      page: number;
      pages: number;
    };
    upcomingScheduled: IMasterBriefRequest[];
    recentlyCompleted: IMasterBriefRequest[];
    serviceWisePerformance: Array<{
      category: string;
      name: { en: string; ta: string };
      totalRequests: number;
      completedCount: number;
      earnings: number;
      timedCount: number;
      avgCompletionTimeHours: number | null;
    }>;
    monthlySummary: Array<{
      monthKey: string;
      label: string;
      requestsReceived: number;
      accepted: number;
      rejected: number;
      completed: number;
      acceptanceRate: number | null;
      earnings: number;
    }>;
  };
}

export interface IDigitalReceipt {
  receiptId: string;
  paymentRef: string;
  workRequestId: string;
  requestId: string;
  weaverName: string;
  weaverEmail?: string;
  masterName: string;
  masterDistrict?: string;
  serviceType: string;
  serviceOption?: string;
  quantity?: number | null;
  unit?: string;
  confirmedAmount: number;
  amountPaid: number;
  currency: string;
  paymentMethod: 'UPI';
  gateway: string;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  paidAt: string;
  verifiedAt?: string;
  status: 'SUCCESS';
}

export interface IPaymentQrData {
  sessionId: string;
  status: 'ACTIVE' | 'PROCESSING' | 'PAID' | 'EXPIRED' | 'SUPERSEDED';
  paymentUrl: string;
  qrDataUrl: string;
  qrSvg?: string;
  confirmedAmount: number;
  currency: string;
  expiresAt: string;
  createdAt: string;
  reused?: boolean;
  workRequest: {
    _id: string;
    requestId: string;
    weaverName: string;
    masterName: string;
    serviceType: string;
    completedAt?: string;
    paymentStatus: string;
  };
}

export interface IQrSessionDetails {
  alreadyPaid: boolean;
  status: 'PAID' | 'PROCESSING' | 'UNPAID';
  sessionId?: string;
  expiresAt?: string;
  gatewayMode?: 'razorpay' | 'sandbox';
  workRequest: {
    _id: string;
    requestId: string;
    weaverName: string;
    masterName: string;
    serviceType: string;
    serviceOption?: string;
    quantity?: number | null;
    unit?: string;
    completedAt?: string;
    confirmedAmount: number;
    amountPaid: number;
    outstandingAmount: number;
    paymentStatus: string;
  };
  activeTransaction?: {
    paymentRef: string;
    gatewayOrderId?: string;
    status: string;
    amount: number;
  } | null;
  lastFailureReason?: string | null;
  receipt?: IDigitalReceipt;
}

export interface ICreateOrderResponse {
  reusedOrder?: boolean;
  data: {
    paymentRef: string;
    gateway: string;
    gatewayMode: 'razorpay' | 'sandbox';
    orderId: string;
    amountPaise: number;
    confirmedAmount: number;
    currency: string;
    keyId: string;
    prefill: {
      name?: string;
      email?: string;
      contact?: string;
    };
  };
}

