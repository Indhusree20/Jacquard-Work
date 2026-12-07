import { Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { User } from '../models/User';
import { AuthRequest } from '../middlewares/auth';
import {
  computeMasterPublicProfiles,
  getMasterPerformanceData,
  masterSupportsCategories,
  resolveDateFilterWindow,
  resolveRequiredServiceCategories
} from '../services/masterAnalyticsService';

const escapeRegex = (str: string): string => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const resolveTargetWorkerId = (req: AuthRequest): { workerId?: string; errorStatus?: number; errorMessage?: string } => {
  if (!req.user) {
    return { errorStatus: 401, errorMessage: 'Authentication required.' };
  }

  const requestedWorkerId = typeof req.query.workerId === 'string' ? req.query.workerId.trim() : undefined;

  if (req.user.role === 'JACQUARD_WORKER') {
    if (requestedWorkerId && requestedWorkerId !== req.user._id.toString()) {
      return {
        errorStatus: 403,
        errorMessage: 'Forbidden. Masters can only access their own private performance analytics.'
      };
    }
    return { workerId: req.user._id.toString() };
  }

  if (req.user.role === 'ADMIN' || req.user.role === 'PRIMARY_ADMIN') {
    if (!requestedWorkerId) {
      return { errorStatus: 400, errorMessage: 'workerId query parameter is required for Admin requests.' };
    }
    if (!mongoose.Types.ObjectId.isValid(requestedWorkerId)) {
      return { errorStatus: 400, errorMessage: 'Invalid workerId format.' };
    }
    return { workerId: requestedWorkerId };
  }

  return {
    errorStatus: 403,
    errorMessage: 'Forbidden. Only Jacquard Masters and authorized Admins can access private Master analytics.'
  };
};

export const getMasterPerformanceSummary = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const resolved = resolveTargetWorkerId(req);
    if (!resolved.workerId) {
      res.status(resolved.errorStatus || 403).json({ success: false, message: resolved.errorMessage });
      return;
    }

    const rangeCheck = resolveDateFilterWindow(
      req.query.range as string | undefined,
      req.query.startDate as string | undefined,
      req.query.endDate as string | undefined
    );
    if (!rangeCheck.valid || !rangeCheck.window) {
      res.status(400).json({ success: false, message: rangeCheck.error });
      return;
    }

    const data = await getMasterPerformanceData(resolved.workerId, rangeCheck.window, { page: 1, limit: 5 });

    res.status(200).json({
      success: true,
      data: {
        filter: data.filter,
        kpis: data.kpis
      }
    });
  } catch (error) {
    next(error);
  }
};

export const getMasterPerformanceAnalytics = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const resolved = resolveTargetWorkerId(req);
    if (!resolved.workerId) {
      res.status(resolved.errorStatus || 403).json({ success: false, message: resolved.errorMessage });
      return;
    }

    const rangeCheck = resolveDateFilterWindow(
      req.query.range as string | undefined,
      req.query.startDate as string | undefined,
      req.query.endDate as string | undefined
    );
    if (!rangeCheck.valid || !rangeCheck.window) {
      res.status(400).json({ success: false, message: rangeCheck.error });
      return;
    }

    const page = Math.max(1, Number(req.query.page || 1) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 10) || 10));

    const data = await getMasterPerformanceData(resolved.workerId, rangeCheck.window, { page, limit });

    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    next(error);
  }
};

export const getEligibleMastersDiscovery = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }

    const {
      district,
      serviceId,
      serviceIds,
      serviceCategories,
      preferredDate1,
      preferredDate2,
      includeUnavailable,
      availability,
      search,
      sortBy = 'availability',
      page = '1',
      limit = '20'
    } = req.query;

    const query: any = {
      role: 'JACQUARD_WORKER',
      status: 'ACTIVE'
    };

    const showUnavailable = includeUnavailable === 'true' || availability === 'ALL_INCLUDING_UNAVAILABLE';
    if (!showUnavailable) {
      query.isAvailable = { $ne: false };
    }

    if (district && typeof district === 'string' && district.trim()) {
      const cleanDistrict = district.trim();
      query['location.district'] = {
        $regex: new RegExp(`^${escapeRegex(cleanDistrict)}$`, 'i')
      };
    }

    if (search && typeof search === 'string' && search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      query.$or = [
        { name: rx },
        { 'location.city': rx },
        { specialization: rx }
      ];
    }

    const parseCsvOrArray = (val: unknown): string[] => {
      if (Array.isArray(val)) {
        return val.flatMap((v) => String(v).split(',')).map((s) => s.trim()).filter(Boolean);
      }
      if (typeof val === 'string') {
        return val.split(',').map((s) => s.trim()).filter(Boolean);
      }
      return [];
    };

    const requiredCategories = await resolveRequiredServiceCategories({
      serviceId: typeof serviceId === 'string' ? serviceId : undefined,
      serviceIds: parseCsvOrArray(serviceIds),
      serviceCategories: parseCsvOrArray(serviceCategories)
    });

    // Select ONLY non-sensitive fields (never phone, email, address, pincode, passwordHash)
    const candidateMasters = await User.find(query)
      .select('_id name avatar location.district location.city experienceYears specialization serviceCategories isAvailable status')
      .sort({ experienceYears: -1, name: 1 })
      .lean();

    const serviceEligibleMasters = candidateMasters.filter((m) =>
      masterSupportsCategories(m, requiredCategories)
    );

    const prefDates = [
      typeof preferredDate1 === 'string' ? preferredDate1 : '',
      typeof preferredDate2 === 'string' ? preferredDate2 : ''
    ].filter(Boolean);

    let enrichedProfiles = await computeMasterPublicProfiles(serviceEligibleMasters, prefDates);

    if (availability === 'AVAILABLE' || availability === 'BUSY' || availability === 'UNAVAILABLE') {
      enrichedProfiles = enrichedProfiles.filter((m) => m.availabilityStatus === availability);
    }

    const availabilityRank: Record<string, number> = {
      AVAILABLE: 0,
      BUSY: 1,
      UNAVAILABLE: 2
    };

    enrichedProfiles.sort((a, b) => {
      if (sortBy === 'completedWorks') {
        return b.metrics.completedWorks - a.metrics.completedWorks || a.name.localeCompare(b.name);
      }
      if (sortBy === 'acceptanceRate') {
        return (b.metrics.acceptanceRate ?? -1) - (a.metrics.acceptanceRate ?? -1) || b.metrics.completedWorks - a.metrics.completedWorks;
      }
      if (sortBy === 'completionTime') {
        const aTime = a.metrics.avgCompletionTimeHours ?? Number.MAX_SAFE_INTEGER;
        const bTime = b.metrics.avgCompletionTimeHours ?? Number.MAX_SAFE_INTEGER;
        return aTime - bTime || b.metrics.completedWorks - a.metrics.completedWorks;
      }
      if (sortBy === 'experience') {
        return (b.experienceYears || 0) - (a.experienceYears || 0) || a.name.localeCompare(b.name);
      }
      // Default: Available first, then Busy, then Unavailable, then completedWorks desc
      const rankDiff = availabilityRank[a.availabilityStatus] - availabilityRank[b.availabilityStatus];
      if (rankDiff !== 0) return rankDiff;
      return b.metrics.completedWorks - a.metrics.completedWorks || (b.experienceYears || 0) - (a.experienceYears || 0);
    });

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(50, Math.max(1, Number(limit) || 20));
    const total = enrichedProfiles.length;
    const paginatedMasters = enrichedProfiles.slice((pageNum - 1) * limitNum, pageNum * limitNum);

    res.status(200).json({
      success: true,
      data: {
        masters: paginatedMasters,
        total,
        page: pageNum,
        pages: Math.max(1, Math.ceil(total / limitNum)),
        filtersApplied: {
          district: typeof district === 'string' ? district.trim() : null,
          requiredCategories
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

export const getMasterPublicProfile = async (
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
    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: 'Invalid Master ID.' });
      return;
    }

    const master = await User.findOne({
      _id: id,
      role: 'JACQUARD_WORKER',
      status: 'ACTIVE'
    })
      .select('_id name avatar location.district location.city experienceYears specialization serviceCategories isAvailable status')
      .lean();

    if (!master) {
      res.status(404).json({ success: false, message: 'Active Jacquard Master not found.' });
      return;
    }

    const { district, serviceId, serviceIds, preferredDate1, preferredDate2 } = req.query;
    const parseCsvOrArray = (val: unknown): string[] => {
      if (Array.isArray(val)) return val.flatMap((v) => String(v).split(',')).map((s) => s.trim()).filter(Boolean);
      if (typeof val === 'string') return val.split(',').map((s) => s.trim()).filter(Boolean);
      return [];
    };

    const requiredCategories = await resolveRequiredServiceCategories({
      serviceId: typeof serviceId === 'string' ? serviceId : undefined,
      serviceIds: parseCsvOrArray(serviceIds)
    });

    const prefDates = [
      typeof preferredDate1 === 'string' ? preferredDate1 : '',
      typeof preferredDate2 === 'string' ? preferredDate2 : ''
    ].filter(Boolean);

    const [profile] = await computeMasterPublicProfiles([master], prefDates);

    let eligible = profile.selectable;
    let ineligibilityReason: string | null = !profile.selectable ? 'Currently unavailable' : null;

    if (district && typeof district === 'string' && district.trim()) {
      if (profile.district.trim().toLowerCase() !== district.trim().toLowerCase()) {
        eligible = false;
        ineligibilityReason = `Serves ${profile.district || 'another district'}, not ${district.trim()}.`;
      }
    }

    if (requiredCategories.length > 0 && !masterSupportsCategories(master, requiredCategories)) {
      eligible = false;
      ineligibilityReason = `Does not support required service (${requiredCategories.join(', ')}).`;
    }

    res.status(200).json({
      success: true,
      data: {
        master: {
          ...profile,
          eligible,
          ineligibilityReason
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

export const compareMasters = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }

    const idsParam = req.query.ids;
    const rawIds = Array.isArray(idsParam)
      ? idsParam.flatMap((v) => String(v).split(','))
      : typeof idsParam === 'string'
      ? idsParam.split(',')
      : [];

    const uniqueIds = Array.from(new Set(rawIds.map((s) => s.trim()).filter(Boolean)));

    if (uniqueIds.length === 0) {
      res.status(400).json({ success: false, message: 'Provide 1 to 3 Master IDs to compare.' });
      return;
    }

    if (uniqueIds.length > 3) {
      res.status(400).json({ success: false, message: 'You can compare up to 3 Masters at a time.' });
      return;
    }

    if (uniqueIds.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
      res.status(400).json({ success: false, message: 'One or more Master IDs are invalid.' });
      return;
    }

    const masters = await User.find({
      _id: { $in: uniqueIds },
      role: 'JACQUARD_WORKER',
      status: 'ACTIVE'
    })
      .select('_id name avatar location.district location.city experienceYears specialization serviceCategories isAvailable status')
      .lean();

    if (masters.length === 0) {
      res.status(404).json({ success: false, message: 'No active Jacquard Masters found for comparison.' });
      return;
    }

    const prefDates = [
      typeof req.query.preferredDate1 === 'string' ? req.query.preferredDate1 : '',
      typeof req.query.preferredDate2 === 'string' ? req.query.preferredDate2 : ''
    ].filter(Boolean);

    const profiles = await computeMasterPublicProfiles(masters, prefDates);
    const byId = new Map(profiles.map((p) => [p._id, p]));
    const orderedProfiles = uniqueIds.map((id) => byId.get(id)).filter(Boolean);

    res.status(200).json({
      success: true,
      data: {
        masters: orderedProfiles
      }
    });
  } catch (error) {
    next(error);
  }
};
