import mongoose, { Types } from 'mongoose';
import { User, IUser } from '../models/User';
import { WorkRequest, IWorkRequest } from '../models/WorkRequest';
import { Service } from '../models/Service';
import { Job } from '../models/Job';
import { JobStatusHistory } from '../models/JobStatusHistory';
import { Quote } from '../models/Quote';
import { Payment } from '../models/Payment';

export type AnalyticsRangePreset = '7d' | '30d' | '3m' | '6m' | 'year' | 'custom' | 'all';
export type AvailabilityBadgeStatus = 'AVAILABLE' | 'BUSY' | 'UNAVAILABLE';

export const MIN_PUBLIC_ACCEPTANCE_SAMPLES = 2;
export const MIN_PUBLIC_COMPLETION_SAMPLES = 2;

export const SERVICE_CATEGORY_LABELS: Record<string, { en: string; ta: string }> = {
  BORDER: { en: 'Border Service', ta: 'பார்டர் சேவை' },
  SELF: { en: 'Self (Kambi Set)', ta: 'செல்ப் (கம்பி செட்)' },
  TURNING: { en: 'Turning Service', ta: 'டர்னிங் சேவை' },
  STAND: { en: 'Stand Fitting', ta: 'ஸ்டாண்ட் பொருத்துதல்' },
  BOX: { en: 'Box Fitting', ta: 'பாக்ஸ் பொருத்துதல்' },
  EMBOSS: { en: 'MBO Service', ta: 'MBO சேவை' },
  M_POST: { en: 'M Post', ta: 'M போஸ்ட்' },
  OTHER: { en: 'Other Jacquard Work', ta: 'பிற ஜாக்கார்ட் பணிகள்' }
};

const SPECIALIZATION_CATEGORY_RULES: Array<{ category: string; keywords: string[] }> = [
  { category: 'BORDER', keywords: ['border', 'பார்டர்', 'harness', 'card punching', 'card', 'monai'] },
  { category: 'SELF', keywords: ['self', 'kambi', 'செல்ப்', 'கம்பி'] },
  { category: 'TURNING', keywords: ['turning', 'டர்னிங்'] },
  { category: 'STAND', keywords: ['stand', 'ஸ்டாண்ட்'] },
  { category: 'BOX', keywords: ['box', 'பாக்ஸ்', 'jacquard box'] },
  { category: 'EMBOSS', keywords: ['emboss', 'mbo'] }
];

export const extractMasterServiceCategories = (master: {
  serviceCategories?: string[];
  specialization?: string[];
}): string[] => {
  const explicit = Array.isArray(master.serviceCategories)
    ? master.serviceCategories.map((c) => String(c).trim().toUpperCase()).filter(Boolean)
    : [];

  if (explicit.length > 0) {
    return Array.from(new Set(explicit));
  }

  const specs = Array.isArray(master.specialization)
    ? master.specialization.map((s) => String(s).trim().toLowerCase()).filter(Boolean)
    : [];

  if (specs.length === 0) {
    return [];
  }

  const inferred = new Set<string>();
  for (const spec of specs) {
    for (const rule of SPECIALIZATION_CATEGORY_RULES) {
      if (rule.keywords.some((kw) => spec.includes(kw))) {
        inferred.add(rule.category);
      }
    }
  }
  return Array.from(inferred);
};

export const resolveRequiredServiceCategories = async (params: {
  serviceId?: string;
  serviceIds?: string[];
  serviceCategories?: string[];
  items?: Array<{ serviceId?: string }>;
}): Promise<string[]> => {
  const categories = new Set<string>();

  if (Array.isArray(params.serviceCategories)) {
    for (const cat of params.serviceCategories) {
      const clean = String(cat).trim().toUpperCase();
      if (clean) categories.add(clean);
    }
  }

  const idsToLookup = new Set<string>();
  if (params.serviceId && mongoose.Types.ObjectId.isValid(params.serviceId)) {
    idsToLookup.add(params.serviceId);
  }
  if (Array.isArray(params.serviceIds)) {
    for (const sid of params.serviceIds) {
      if (sid && mongoose.Types.ObjectId.isValid(sid)) {
        idsToLookup.add(sid);
      }
    }
  }
  if (Array.isArray(params.items)) {
    for (const item of params.items) {
      if (item?.serviceId && mongoose.Types.ObjectId.isValid(String(item.serviceId))) {
        idsToLookup.add(String(item.serviceId));
      }
    }
  }

  if (idsToLookup.size > 0) {
    const services = await Service.find({ _id: { $in: Array.from(idsToLookup) } })
      .select('category')
      .lean();
    for (const svc of services) {
      if (svc.category) {
        categories.add(String(svc.category).trim().toUpperCase());
      }
    }
  }

  return Array.from(categories);
};

export const masterSupportsCategories = (
  master: { serviceCategories?: string[]; specialization?: string[] },
  requiredCategories: string[]
): boolean => {
  if (!requiredCategories || requiredCategories.length === 0) {
    return true;
  }
  const caps = extractMasterServiceCategories(master);
  if (caps.length === 0) {
    return false;
  }
  return requiredCategories.every((cat) => caps.includes(cat));
};

export interface MasterEligibilityValidationResult {
  eligible: boolean;
  reason?: string;
  master?: IUser;
}

export const validatePreferredMasterEligibility = async (params: {
  masterId: string;
  district?: string;
  requiredCategories?: string[];
}): Promise<MasterEligibilityValidationResult> => {
  if (!mongoose.Types.ObjectId.isValid(params.masterId)) {
    return { eligible: false, reason: 'Invalid Preferred Master ID.' };
  }

  const master = await User.findOne({
    _id: params.masterId,
    role: 'JACQUARD_WORKER'
  });

  if (!master || master.status !== 'ACTIVE') {
    return {
      eligible: false,
      reason: 'The selected Preferred Master is inactive or does not exist.'
    };
  }

  if (master.isAvailable === false) {
    return {
      eligible: false,
      reason: `Master ${master.name} is currently unavailable and cannot be selected.`
    };
  }

  if (params.district && params.district.trim()) {
    const reqDistrict = params.district.trim().toLowerCase();
    const masterDistrict = master.location?.district?.trim().toLowerCase();
    if (!masterDistrict || masterDistrict !== reqDistrict) {
      return {
        eligible: false,
        reason: `Selected Preferred Master serves ${master.location?.district || 'another district'} and is not eligible for ${params.district}.`
      };
    }
  }

  if (params.requiredCategories && params.requiredCategories.length > 0) {
    const supports = masterSupportsCategories(master, params.requiredCategories);
    if (!supports) {
      return {
        eligible: false,
        reason: `Selected Preferred Master ${master.name} does not support the required service category (${params.requiredCategories.join(', ')}).`
      };
    }
  }

  return { eligible: true, master };
};

export interface MasterPublicProfile {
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
  metrics: {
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
  };
}

const ACTIVE_WORKLOAD_STATUSES = [
  'MASTER_ACCEPTED',
  'FINAL_CHARGES_PENDING_USER',
  'USER_FINAL_CONFIRMED',
  'CONFIRMED',
  'SCHEDULED',
  'IN_PROGRESS'
];

const ACCEPTED_STATUSES = new Set([
  'MASTER_ACCEPTED',
  'FINAL_CHARGES_PENDING_USER',
  'USER_FINAL_CONFIRMED',
  'USER_CONFIRMATION_EXPIRED',
  'CONFIRMED',
  'SCHEDULED',
  'IN_PROGRESS',
  'COMPLETED'
]);

const PENDING_INBOX_STATUSES = new Set(['REQUESTED', 'UNDER_REVIEW']);

const toDateKey = (val?: string | Date | null): string | null => {
  if (!val) return null;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().split('T')[0];
};

const getRequestStartTimestamp = (
  reqDoc: any,
  jobByReqId: Map<string, any>,
  historyStartByReqId: Map<string, Date>
): Date | null => {
  if (reqDoc.startedAt) return new Date(reqDoc.startedAt);
  const job = jobByReqId.get(String(reqDoc._id));
  if (job?.actualStartTime) return new Date(job.actualStartTime);
  const histStart = historyStartByReqId.get(String(reqDoc._id));
  if (histStart) return new Date(histStart);
  return null;
};

const getRequestCompletedTimestamp = (
  reqDoc: any,
  jobByReqId: Map<string, any>
): Date | null => {
  if (reqDoc.completedAt) return new Date(reqDoc.completedAt);
  const job = jobByReqId.get(String(reqDoc._id));
  if (job?.actualCompletionTime) return new Date(job.actualCompletionTime);
  return null;
};

export const computeMasterPublicProfiles = async (
  masters: Array<IUser | any>,
  preferredDates: string[] = []
): Promise<MasterPublicProfile[]> => {
  if (masters.length === 0) return [];

  const masterIds = masters.map((m) => new Types.ObjectId(String(m._id)));
  const masterIdStrings = new Set(masterIds.map((id) => id.toString()));
  const normalizedPrefDates = new Set(
    preferredDates.map((d) => toDateKey(d)).filter((d): d is string => Boolean(d))
  );

  const [relatedRequests, relatedJobs, ratingAgg] = await Promise.all([
    WorkRequest.find({
      $or: [
        { assignedWorkerId: { $in: masterIds } },
        { preferredWorkerId: { $in: masterIds } },
        { excludedWorkerIds: { $in: masterIds } },
        { 'assignmentHistory.workerId': { $in: masterIds } }
      ]
    })
      .select(
        '_id status assignedWorkerId preferredWorkerId preferredStatus excludedWorkerIds assignmentHistory startedAt completedAt selectedWorkDate finalChargeSnapshot.selectedDate requiredDate'
      )
      .lean(),
    Job.find({ workerId: { $in: masterIds } })
      .select('requestId workerId status actualStartTime actualCompletionTime')
      .lean(),
    Job.aggregate([
      {
        $match: {
          workerId: { $in: masterIds },
          rating: { $gte: 1, $lte: 5 }
        }
      },
      {
        $group: {
          _id: '$workerId',
          avgRating: { $avg: '$rating' },
          count: { $sum: 1 }
        }
      }
    ])
  ]);

  const requestIds = relatedRequests.map((r) => r._id);
  const inProgressHistories =
    requestIds.length > 0
      ? await JobStatusHistory.find({
          requestId: { $in: requestIds },
          newStatus: 'IN_PROGRESS'
        })
          .select('requestId timestamp')
          .sort({ timestamp: 1 })
          .lean()
      : [];

  const jobByReqId = new Map<string, any>();
  for (const job of relatedJobs) {
    if (job.requestId) {
      jobByReqId.set(String(job.requestId), job);
    }
  }

  const historyStartByReqId = new Map<string, Date>();
  for (const hist of inProgressHistories) {
    const rid = String(hist.requestId);
    if (!historyStartByReqId.has(rid) && hist.timestamp) {
      historyStartByReqId.set(rid, new Date(hist.timestamp));
    }
  }

  const ratingByMaster = new Map<string, { avg: number; count: number }>();
  for (const r of ratingAgg) {
    ratingByMaster.set(String(r._id), {
      avg: Math.round(r.avgRating * 10) / 10,
      count: r.count
    });
  }

  const statsMap = new Map<
    string,
    {
      completedWorks: number;
      acceptedRequests: number;
      eligibleRequests: number;
      activeWorkloadCount: number;
      dateConflict: boolean;
      completionDurationsHrs: number[];
    }
  >();

  for (const id of masterIdStrings) {
    statsMap.set(id, {
      completedWorks: 0,
      acceptedRequests: 0,
      eligibleRequests: 0,
      activeWorkloadCount: 0,
      dateConflict: false,
      completionDurationsHrs: []
    });
  }

  for (const reqDoc of relatedRequests) {
    const assignedId = reqDoc.assignedWorkerId ? String(reqDoc.assignedWorkerId) : null;
    const preferredId = reqDoc.preferredWorkerId ? String(reqDoc.preferredWorkerId) : null;
    const excludedIds = new Set((reqDoc.excludedWorkerIds || []).map((x: any) => String(x)));
    const historyWorkers = new Map<string, Set<string>>();

    for (const h of reqDoc.assignmentHistory || []) {
      if (h.workerId && h.action) {
        const wid = String(h.workerId);
        if (!historyWorkers.has(wid)) historyWorkers.set(wid, new Set());
        historyWorkers.get(wid)!.add(h.action);
      }
    }

    const involvedIds = new Set<string>();
    if (assignedId && masterIdStrings.has(assignedId)) involvedIds.add(assignedId);
    if (preferredId && masterIdStrings.has(preferredId)) involvedIds.add(preferredId);
    for (const eid of excludedIds) {
      if (masterIdStrings.has(eid)) involvedIds.add(eid);
    }
    for (const hwid of historyWorkers.keys()) {
      if (masterIdStrings.has(hwid)) involvedIds.add(hwid);
    }

    for (const masterId of involvedIds) {
      const st = statsMap.get(masterId)!;
      const actions = historyWorkers.get(masterId);

      const isAssigned = assignedId === masterId;
      const isPreferred = preferredId === masterId;

      if (isAssigned && reqDoc.status === 'COMPLETED') {
        st.completedWorks += 1;
        const startTs = getRequestStartTimestamp(reqDoc, jobByReqId, historyStartByReqId);
        const endTs = getRequestCompletedTimestamp(reqDoc, jobByReqId);
        if (startTs && endTs && endTs.getTime() > startTs.getTime()) {
          const hrs = (endTs.getTime() - startTs.getTime()) / (1000 * 60 * 60);
          st.completionDurationsHrs.push(hrs);
        }
      }

      if (isAssigned && ACTIVE_WORKLOAD_STATUSES.includes(reqDoc.status)) {
        st.activeWorkloadCount += 1;
        const bookedKey = toDateKey(
          reqDoc.finalChargeSnapshot?.selectedDate || reqDoc.selectedWorkDate || reqDoc.requiredDate
        );
        if (bookedKey && normalizedPrefDates.has(bookedKey)) {
          st.dateConflict = true;
        }
      }

      const masterAccepted =
        (isAssigned && ACCEPTED_STATUSES.has(reqDoc.status)) ||
        Boolean(actions?.has('ACCEPTED')) ||
        (isPreferred && reqDoc.preferredStatus === 'ACCEPTED');

      const masterDeclined =
        excludedIds.has(masterId) ||
        Boolean(actions?.has('DECLINED')) ||
        (isPreferred && reqDoc.preferredStatus === 'DECLINED') ||
        (isAssigned && reqDoc.status === 'REJECTED');

      const masterPendingDirect =
        isPreferred &&
        reqDoc.preferredStatus === 'PENDING' &&
        PENDING_INBOX_STATUSES.has(reqDoc.status);

      if (masterAccepted) {
        st.acceptedRequests += 1;
        st.eligibleRequests += 1;
      } else if (masterDeclined || masterPendingDirect) {
        st.eligibleRequests += 1;
      }
    }
  }

  return masters.map((m) => {
    const id = String(m._id);
    const st = statsMap.get(id)!;
    const ratingInfo = ratingByMaster.get(id);

    const isAvailableFlag = m.isAvailable !== false;
    let availabilityStatus: AvailabilityBadgeStatus = 'AVAILABLE';
    if (!isAvailableFlag) {
      availabilityStatus = 'UNAVAILABLE';
    } else if (st.dateConflict || st.activeWorkloadCount >= 2) {
      availabilityStatus = 'BUSY';
    }

    const acceptanceRateSufficient = st.eligibleRequests >= MIN_PUBLIC_ACCEPTANCE_SAMPLES;
    const acceptanceRate = acceptanceRateSufficient
      ? Math.round((st.acceptedRequests / st.eligibleRequests) * 1000) / 10
      : null;

    const timedCount = st.completionDurationsHrs.length;
    const completionTimeSufficient = timedCount >= MIN_PUBLIC_COMPLETION_SAMPLES;
    const avgCompletionTimeHours = completionTimeSufficient
      ? Math.round(
          (st.completionDurationsHrs.reduce((a, b) => a + b, 0) / timedCount) * 10
        ) / 10
      : null;

    const serviceCategories = extractMasterServiceCategories(m);

    return {
      _id: id,
      name: m.name,
      avatar: m.avatar,
      district: m.location?.district || '',
      city: m.location?.city || '',
      experienceYears: m.experienceYears,
      specialization: Array.isArray(m.specialization) ? m.specialization : [],
      serviceCategories,
      isAvailable: isAvailableFlag,
      availabilityStatus,
      activeWorkloadCount: st.activeWorkloadCount,
      dateConflict: st.dateConflict,
      selectable: m.status === 'ACTIVE' && isAvailableFlag,
      metrics: {
        completedWorks: st.completedWorks,
        acceptedRequests: st.acceptedRequests,
        eligibleRequests: st.eligibleRequests,
        acceptanceRate,
        acceptanceRateSufficient,
        avgCompletionTimeHours,
        timedCompletionCount: timedCount,
        completionTimeSufficient,
        verifiedRatingAvg: ratingInfo ? ratingInfo.avg : null,
        verifiedRatingCount: ratingInfo ? ratingInfo.count : 0
      }
    };
  });
};

export interface DateFilterWindow {
  range: AnalyticsRangePreset;
  startDate: Date | null;
  endDate: Date | null;
}

export const resolveDateFilterWindow = (
  rangeParam?: string,
  customStart?: string,
  customEnd?: string
): { valid: boolean; error?: string; window?: DateFilterWindow } => {
  const allowed: AnalyticsRangePreset[] = ['7d', '30d', '3m', '6m', 'year', 'custom', 'all'];
  const range = (rangeParam || '6m') as AnalyticsRangePreset;

  if (!allowed.includes(range)) {
    return {
      valid: false,
      error: `Invalid date range filter "${rangeParam}". Allowed values: ${allowed.join(', ')}.`
    };
  }

  const now = new Date();
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);

  if (range === 'all') {
    return { valid: true, window: { range, startDate: null, endDate: null } };
  }

  if (range === 'custom') {
    if (!customStart || !customEnd) {
      return { valid: false, error: 'Custom date range requires both startDate and endDate.' };
    }
    const start = new Date(customStart);
    const end = new Date(customEnd);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return { valid: false, error: 'Invalid custom startDate or endDate format.' };
    }
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
    if (start.getTime() > end.getTime()) {
      return { valid: false, error: 'startDate cannot be after endDate.' };
    }
    return { valid: true, window: { range, startDate: start, endDate: end } };
  }

  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  if (range === '7d') {
    start.setDate(start.getDate() - 6);
  } else if (range === '30d') {
    start.setDate(start.getDate() - 29);
  } else if (range === '3m') {
    start.setMonth(start.getMonth() - 3);
  } else if (range === '6m') {
    start.setMonth(start.getMonth() - 6);
  } else if (range === 'year') {
    start.setMonth(0, 1);
  }

  return { valid: true, window: { range, startDate: start, endDate: endOfToday } };
};

const isWithinWindow = (dateVal: Date | string | undefined | null, win: DateFilterWindow): boolean => {
  if (!win.startDate && !win.endDate) return true;
  if (!dateVal) return false;
  const ts = new Date(dateVal).getTime();
  if (Number.isNaN(ts)) return false;
  if (win.startDate && ts < win.startDate.getTime()) return false;
  if (win.endDate && ts > win.endDate.getTime()) return false;
  return true;
};

const toMonthKey = (dateVal: Date): string => {
  const y = dateVal.getFullYear();
  const m = String(dateVal.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
};

const formatMonthLabel = (monthKey: string): string => {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1, 1);
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
};

const getRealizedPaidAmount = (reqDoc: any): number => {
  if (reqDoc.status !== 'COMPLETED') return 0;
  if (reqDoc.paymentStatus === 'PAID') {
    return Number(reqDoc.paidAmount ?? reqDoc.finalAmount ?? reqDoc.estimatedAmount ?? 0);
  }
  if (reqDoc.paymentStatus === 'PARTIALLY_PAID') {
    return Number(reqDoc.paidAmount || 0);
  }
  return 0;
};

const getUnpaidCompletedAmount = (reqDoc: any): number => {
  if (reqDoc.status !== 'COMPLETED') return 0;
  if (reqDoc.paymentStatus === 'UNPAID' || reqDoc.paymentStatus === 'PENDING') {
    return Number(reqDoc.finalAmount || reqDoc.estimatedAmount || 0);
  }
  if (reqDoc.paymentStatus === 'PARTIALLY_PAID') {
    const total = Number(reqDoc.finalAmount || reqDoc.estimatedAmount || 0);
    const paid = Number(reqDoc.paidAmount || 0);
    return Math.max(0, total - paid);
  }
  return 0;
};

const extractRequestServiceInfo = (
  reqDoc: any
): Array<{ category: string; name: { en: string; ta: string } }> => {
  const results: Array<{ category: string; name: { en: string; ta: string } }> = [];
  const seen = new Set<string>();

  if (Array.isArray(reqDoc.items) && reqDoc.items.length > 0) {
    for (const item of reqDoc.items) {
      const cat =
        (item.serviceId && typeof item.serviceId === 'object' && item.serviceId.category) ||
        (item.serviceCode ? String(item.serviceCode).replace(/^SERVICE_/, '') : 'OTHER');
      const normalizedCat = String(cat).toUpperCase();
      if (!seen.has(normalizedCat)) {
        seen.add(normalizedCat);
        results.push({
          category: normalizedCat,
          name: item.serviceName || SERVICE_CATEGORY_LABELS[normalizedCat] || { en: normalizedCat, ta: normalizedCat }
        });
      }
    }
  } else if (reqDoc.serviceId && typeof reqDoc.serviceId === 'object') {
    const normalizedCat = String(reqDoc.serviceId.category || 'OTHER').toUpperCase();
    results.push({
      category: normalizedCat,
      name: reqDoc.serviceId.name || SERVICE_CATEGORY_LABELS[normalizedCat] || { en: normalizedCat, ta: normalizedCat }
    });
  } else if (reqDoc.workTypeId && typeof reqDoc.workTypeId === 'object') {
    results.push({
      category: 'OTHER',
      name: reqDoc.workTypeId.name || SERVICE_CATEGORY_LABELS.OTHER
    });
  } else if (reqDoc.pricingSnapshot?.serviceNameSnapshot) {
    results.push({
      category: 'OTHER',
      name: reqDoc.pricingSnapshot.serviceNameSnapshot
    });
  }

  return results;
};

export const getMasterPerformanceData = async (
  workerId: string | Types.ObjectId,
  win: DateFilterWindow,
  pagination: { page?: number; limit?: number } = {}
) => {
  const workerObjectId = new Types.ObjectId(String(workerId));
  const masterIdStr = workerObjectId.toString();

  const quotedReqIds = await Quote.find({ workerId: workerObjectId }).distinct('requestId');

  const [requests, jobs, payments] = await Promise.all([
    WorkRequest.find({
      $or: [
        { assignedWorkerId: workerObjectId },
        { preferredWorkerId: workerObjectId },
        { excludedWorkerIds: workerObjectId },
        { 'assignmentHistory.workerId': workerObjectId },
        ...(quotedReqIds.length > 0 ? [{ _id: { $in: quotedReqIds } }] : [])
      ]
    })
      .populate('weaverId', 'name businessName location.city location.district')
      .populate('serviceId', 'name category code')
      .populate('items.serviceId', 'name category code')
      .populate('workTypeId', 'name code')
      .sort({ createdAt: -1 })
      .lean(),
    Job.find({ workerId: workerObjectId })
      .select('requestId status actualStartTime actualCompletionTime rating totalAgreedAmount')
      .lean(),
    Payment.find({
      workerId: workerObjectId,
      status: { $in: ['PAID', 'PARTIALLY_PAID'] }
    })
      .select('requestId amount status paidAt createdAt')
      .lean()
  ]);

  const requestIds = requests.map((r) => r._id);
  const inProgressHistories =
    requestIds.length > 0
      ? await JobStatusHistory.find({
          requestId: { $in: requestIds },
          newStatus: 'IN_PROGRESS'
        })
          .select('requestId timestamp')
          .sort({ timestamp: 1 })
          .lean()
      : [];

  const jobByReqId = new Map<string, any>();
  for (const j of jobs) {
    if (j.requestId) jobByReqId.set(String(j.requestId), j);
  }

  const historyStartByReqId = new Map<string, Date>();
  for (const h of inProgressHistories) {
    const rid = String(h.requestId);
    if (!historyStartByReqId.has(rid) && h.timestamp) {
      historyStartByReqId.set(rid, new Date(h.timestamp));
    }
  }

  const quotedReqIdSet = new Set(quotedReqIds.map((id) => String(id)));

  // Current calendar month bounds for "Monthly Earnings" KPI card
  const now = new Date();
  const currentMonthKey = toMonthKey(now);

  let totalRequestsReceived = 0;
  let completedWorks = 0;
  let pendingWorks = 0;
  let pendingReviewCount = 0;
  let activeInPipelineCount = 0;
  let acceptedRequests = 0;
  let rejectedRequests = 0;
  let eligibleRequestsForAcceptance = 0;
  let monthlyEarnings = 0;
  let totalEarningsInRange = 0;
  let pendingUnpaidEarnings = 0;

  const completionDurationsHrs: number[] = [];

  const monthlyMap = new Map<
    string,
    {
      monthKey: string;
      label: string;
      requestsReceived: number;
      accepted: number;
      rejected: number;
      eligible: number;
      completed: number;
      earnings: number;
      unpaidAmount: number;
    }
  >();

  const ensureMonthBucket = (monthKey: string) => {
    if (!monthlyMap.has(monthKey)) {
      monthlyMap.set(monthKey, {
        monthKey,
        label: formatMonthLabel(monthKey),
        requestsReceived: 0,
        accepted: 0,
        rejected: 0,
        eligible: 0,
        completed: 0,
        earnings: 0,
        unpaidAmount: 0
      });
    }
    return monthlyMap.get(monthKey)!;
  };

  const servicePerfMap = new Map<
    string,
    {
      category: string;
      name: { en: string; ta: string };
      totalRequests: number;
      completedCount: number;
      earnings: number;
      durationsHrs: number[];
    }
  >();

  const statusDistMap = new Map<string, number>();

  const upcomingScheduled: any[] = [];
  const recentlyCompleted: any[] = [];
  const filteredRequestsForList: any[] = [];

  const countedWorkRequestIdsForPayment = new Set<string>();

  for (const reqDoc of requests) {
    const reqIdStr = String(reqDoc._id);
    const assignedId = reqDoc.assignedWorkerId ? String(reqDoc.assignedWorkerId) : null;
    const preferredId = reqDoc.preferredWorkerId ? String(reqDoc.preferredWorkerId) : null;
    const excludedIds = new Set((reqDoc.excludedWorkerIds || []).map((x: any) => String(x)));

    const masterActions = new Set<string>();
    for (const h of reqDoc.assignmentHistory || []) {
      if (h.workerId && String(h.workerId) === masterIdStr && h.action) {
        masterActions.add(h.action);
      }
    }

    const isAssigned = assignedId === masterIdStr;
    const isPreferred = preferredId === masterIdStr;
    const isQuoted = quotedReqIdSet.has(reqIdStr);

    const masterAccepted =
      (isAssigned && ACCEPTED_STATUSES.has(reqDoc.status)) ||
      masterActions.has('ACCEPTED') ||
      (isPreferred && reqDoc.preferredStatus === 'ACCEPTED');

    const masterDeclined =
      excludedIds.has(masterIdStr) ||
      masterActions.has('DECLINED') ||
      (isPreferred && reqDoc.preferredStatus === 'DECLINED') ||
      (isAssigned && reqDoc.status === 'REJECTED');

    const isPendingReview =
      isPreferred &&
      reqDoc.preferredStatus === 'PENDING' &&
      PENDING_INBOX_STATUSES.has(reqDoc.status);

    const isActiveInPipeline =
      isAssigned &&
      [
        'QUOTED',
        'MASTER_ACCEPTED',
        'FINAL_CHARGES_PENDING_USER',
        'USER_FINAL_CONFIRMED',
        'CONFIRMED',
        'SCHEDULED',
        'IN_PROGRESS'
      ].includes(reqDoc.status);

    // Live operational backlog (always reflects actual current pending works)
    if (isPendingReview) {
      pendingWorks += 1;
      pendingReviewCount += 1;
    } else if (isActiveInPipeline) {
      pendingWorks += 1;
      activeInPipelineCount += 1;
    }

    // Live upcoming scheduled works
    if (isAssigned && ['CONFIRMED', 'SCHEDULED', 'IN_PROGRESS'].includes(reqDoc.status)) {
      upcomingScheduled.push(reqDoc);
    }

    const receivedInWindow = isWithinWindow(reqDoc.createdAt, win);
    const completedTs = getRequestCompletedTimestamp(reqDoc, jobByReqId);
    const completedInWindow =
      isAssigned && reqDoc.status === 'COMPLETED' && isWithinWindow(completedTs || reqDoc.updatedAt, win);

    const earningDate = reqDoc.paidAt || completedTs || reqDoc.updatedAt;
    const paidAmount = isAssigned ? getRealizedPaidAmount(reqDoc) : 0;
    const unpaidAmount = isAssigned ? getUnpaidCompletedAmount(reqDoc) : 0;

    if (paidAmount > 0) {
      countedWorkRequestIdsForPayment.add(reqIdStr);
      if (toMonthKey(new Date(earningDate)) === currentMonthKey) {
        monthlyEarnings += paidAmount;
      }
    }

    const earnedInWindow = paidAmount > 0 && isWithinWindow(earningDate, win);

    // Funnel metrics for requests received in filter window
    if (receivedInWindow) {
      const countsAsReceived =
        isPreferred || isAssigned || masterDeclined || isQuoted;

      if (countsAsReceived) {
        totalRequestsReceived += 1;
        const mKey = toMonthKey(new Date(reqDoc.createdAt));
        const mBucket = ensureMonthBucket(mKey);
        mBucket.requestsReceived += 1;

        if (masterAccepted) {
          acceptedRequests += 1;
          eligibleRequestsForAcceptance += 1;
          mBucket.accepted += 1;
          mBucket.eligible += 1;
        } else if (masterDeclined) {
          rejectedRequests += 1;
          eligibleRequestsForAcceptance += 1;
          mBucket.rejected += 1;
          mBucket.eligible += 1;
        } else if (isPendingReview) {
          eligibleRequestsForAcceptance += 1;
          mBucket.eligible += 1;
        }

        // Status distribution for involved requests in window
        const effectiveStatus =
          masterDeclined && reqDoc.status === 'REQUESTED' ? 'REJECTED' : reqDoc.status;
        statusDistMap.set(effectiveStatus, (statusDistMap.get(effectiveStatus) || 0) + 1);

        filteredRequestsForList.push(reqDoc);
      }
    }

    // Completed works & duration metrics (based on completion window)
    let completionHrsForReq: number | null = null;
    if (completedInWindow) {
      completedWorks += 1;
      recentlyCompleted.push(reqDoc);

      const compDateObj = new Date(completedTs || reqDoc.updatedAt);
      const compMonthBucket = ensureMonthBucket(toMonthKey(compDateObj));
      compMonthBucket.completed += 1;
      compMonthBucket.unpaidAmount += unpaidAmount;

      pendingUnpaidEarnings += unpaidAmount;

      const startTs = getRequestStartTimestamp(reqDoc, jobByReqId, historyStartByReqId);
      if (startTs && completedTs && completedTs.getTime() > startTs.getTime()) {
        completionHrsForReq = (completedTs.getTime() - startTs.getTime()) / (1000 * 60 * 60);
        completionDurationsHrs.push(completionHrsForReq);
      }
    }

    if (earnedInWindow) {
      totalEarningsInRange += paidAmount;
      const earnMonthBucket = ensureMonthBucket(toMonthKey(new Date(earningDate)));
      earnMonthBucket.earnings += paidAmount;
    }

    // Service-wise performance (if received or completed in window)
    if (receivedInWindow || completedInWindow) {
      const servicesInfo = extractRequestServiceInfo(reqDoc);
      for (const sInfo of servicesInfo) {
        if (!servicePerfMap.has(sInfo.category)) {
          servicePerfMap.set(sInfo.category, {
            category: sInfo.category,
            name: sInfo.name,
            totalRequests: 0,
            completedCount: 0,
            earnings: 0,
            durationsHrs: []
          });
        }
        const sp = servicePerfMap.get(sInfo.category)!;
        if (receivedInWindow) {
          sp.totalRequests += 1;
        }
        if (completedInWindow) {
          sp.completedCount += 1;
          if (completionHrsForReq !== null) {
            sp.durationsHrs.push(completionHrsForReq);
          }
        }
        if (earnedInWindow) {
          sp.earnings += paidAmount / servicesInfo.length;
        }
      }
    }
  }

  // Include standalone Payment records not already accounted for via WorkRequest.paidAmount
  for (const pay of payments) {
    const reqIdStr = pay.requestId ? String(pay.requestId) : '';
    if (reqIdStr && countedWorkRequestIdsForPayment.has(reqIdStr)) continue;
    const pDate = pay.paidAt || pay.createdAt;
    if (pDate && toMonthKey(new Date(pDate)) === currentMonthKey) {
      monthlyEarnings += Number(pay.amount || 0);
    }
    if (isWithinWindow(pDate, win)) {
      const amt = Number(pay.amount || 0);
      totalEarningsInRange += amt;
      if (pDate) {
        const mb = ensureMonthBucket(toMonthKey(new Date(pDate)));
        mb.earnings += amt;
      }
    }
  }

  const avgCompletionTimeHours =
    completionDurationsHrs.length > 0
      ? Math.round(
          (completionDurationsHrs.reduce((a, b) => a + b, 0) / completionDurationsHrs.length) * 10
        ) / 10
      : null;

  const acceptanceRate =
    eligibleRequestsForAcceptance > 0
      ? Math.round((acceptedRequests / eligibleRequestsForAcceptance) * 1000) / 10
      : null;

  const sortedMonths = Array.from(monthlyMap.values()).sort((a, b) =>
    a.monthKey.localeCompare(b.monthKey)
  );

  const monthlyCompletion = sortedMonths.map((m) => ({
    monthKey: m.monthKey,
    label: m.label,
    completedCount: m.completed
  }));

  const monthlyEarningsChart = sortedMonths.map((m) => ({
    monthKey: m.monthKey,
    label: m.label,
    earnings: Math.round(m.earnings * 100) / 100,
    unpaidAmount: Math.round(m.unpaidAmount * 100) / 100
  }));

  const monthlyAcceptanceRate = sortedMonths.map((m) => ({
    monthKey: m.monthKey,
    label: m.label,
    accepted: m.accepted,
    eligible: m.eligible,
    rate: m.eligible > 0 ? Math.round((m.accepted / m.eligible) * 1000) / 10 : null
  }));

  const serviceDistribution = Array.from(servicePerfMap.values()).map((sp) => ({
    category: sp.category,
    name: sp.name,
    count: sp.totalRequests,
    completedCount: sp.completedCount,
    earnings: Math.round(sp.earnings * 100) / 100
  }));

  const serviceWisePerformance = Array.from(servicePerfMap.values()).map((sp) => ({
    category: sp.category,
    name: sp.name,
    totalRequests: sp.totalRequests,
    completedCount: sp.completedCount,
    earnings: Math.round(sp.earnings * 100) / 100,
    timedCount: sp.durationsHrs.length,
    avgCompletionTimeHours:
      sp.durationsHrs.length > 0
        ? Math.round((sp.durationsHrs.reduce((a, b) => a + b, 0) / sp.durationsHrs.length) * 10) / 10
        : null
  }));

  const statusDistribution = Array.from(statusDistMap.entries()).map(([status, count]) => ({
    status,
    count
  }));

  const monthlySummary = sortedMonths.map((m) => ({
    monthKey: m.monthKey,
    label: m.label,
    requestsReceived: m.requestsReceived,
    accepted: m.accepted,
    rejected: m.rejected,
    completed: m.completed,
    acceptanceRate: m.eligible > 0 ? Math.round((m.accepted / m.eligible) * 1000) / 10 : null,
    earnings: Math.round(m.earnings * 100) / 100
  }));

  // Sort operational lists
  upcomingScheduled.sort((a, b) => {
    const dA = a.finalChargeSnapshot?.selectedDate || a.selectedWorkDate || a.requiredDate || '';
    const dB = b.finalChargeSnapshot?.selectedDate || b.selectedWorkDate || b.requiredDate || '';
    return String(dA).localeCompare(String(dB));
  });

  recentlyCompleted.sort((a, b) => {
    const tA = new Date(a.completedAt || a.updatedAt).getTime();
    const tB = new Date(b.completedAt || b.updatedAt).getTime();
    return tB - tA;
  });

  const page = Math.max(1, Number(pagination.page || 1));
  const limit = Math.min(50, Math.max(1, Number(pagination.limit || 10)));
  const totalRecent = filteredRequestsForList.length;
  const paginatedRecent = filteredRequestsForList.slice((page - 1) * limit, page * limit);

  const mapBriefRequest = (r: any) => ({
    _id: r._id,
    requestId: r.requestId,
    status: r.status,
    preferredStatus: r.preferredStatus,
    paymentStatus: r.paymentStatus,
    district: r.location?.district,
    city: r.location?.city,
    weaverName: r.weaverId?.businessName || r.weaverId?.name || 'Weaver',
    serviceName:
      extractRequestServiceInfo(r)[0]?.name || { en: 'Jacquard Service', ta: 'ஜாக்கார்ட் சேவை' },
    scheduledDate: r.finalChargeSnapshot?.selectedDate || r.selectedWorkDate || r.requiredDate,
    finalAmount: r.finalAmount || r.estimatedAmount || 0,
    paidAmount: r.paidAmount || 0,
    startedAt: r.startedAt || null,
    completedAt: r.completedAt || null,
    createdAt: r.createdAt
  });

  return {
    filter: {
      range: win.range,
      startDate: win.startDate ? win.startDate.toISOString() : null,
      endDate: win.endDate ? win.endDate.toISOString() : null
    },
    kpis: {
      totalRequestsReceived,
      completedWorks,
      pendingWorks,
      pendingReviewCount,
      activeInPipelineCount,
      acceptedRequests,
      rejectedRequests,
      monthlyEarnings: Math.round(monthlyEarnings * 100) / 100,
      totalEarningsInRange: Math.round(totalEarningsInRange * 100) / 100,
      pendingUnpaidEarnings: Math.round(pendingUnpaidEarnings * 100) / 100,
      avgCompletionTimeHours,
      timedCompletionCount: completionDurationsHrs.length,
      acceptanceRate,
      eligibleRequestsForAcceptance,
      sufficientData: {
        completionTime: completionDurationsHrs.length >= 1,
        acceptanceRate: eligibleRequestsForAcceptance >= 1
      }
    },
    charts: {
      monthlyCompletion,
      monthlyEarnings: monthlyEarningsChart,
      serviceDistribution,
      statusDistribution,
      monthlyAcceptanceRate
    },
    sections: {
      recentRequests: {
        items: paginatedRecent.map(mapBriefRequest),
        total: totalRecent,
        page,
        pages: Math.max(1, Math.ceil(totalRecent / limit))
      },
      upcomingScheduled: upcomingScheduled.slice(0, 8).map(mapBriefRequest),
      recentlyCompleted: recentlyCompleted.slice(0, 8).map(mapBriefRequest),
      serviceWisePerformance,
      monthlySummary
    }
  };
};
