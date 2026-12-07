import { Response, NextFunction } from 'express';
import { z } from 'zod';
import { WorkRequest, IDesignFile } from '../models/WorkRequest';
import { WorkType } from '../models/WorkType';
import { Service } from '../models/Service';
import { PricingService } from '../services/pricing/pricing.service';
import { PaymentStatusHistory } from '../models/PaymentStatusHistory';
import { Quote } from '../models/Quote';
import { Job } from '../models/Job';
import { JobStatusHistory } from '../models/JobStatusHistory';
import { Notification } from '../models/Notification';
import { User } from '../models/User';
import { AuthRequest } from '../middlewares/auth';
import { recordAuditLog } from '../middlewares/audit';
import { SocketService } from '../services/SocketService';
import { StorageService } from '../services/StorageService';
import { EmailService } from '../services/EmailService';
import { ENV } from '../config/env';
import {
  resolveRequiredServiceCategories,
  validatePreferredMasterEligibility
} from '../services/masterAnalyticsService';
import { getEligibleMastersDiscovery } from './masterAnalyticsController';

const requestItemSchema = z.object({
  serviceId: z.string().min(1),
  optionKey: z.string().min(1),
  inputValue: z.preprocess((val) => Number(val), z.number().min(0).default(1))
});

const createWorkRequestSchema = z.object({
  serviceId: z.string().optional(),
  workTypeId: z.string().optional(),
  preferredMasterId: z.string().optional(),
  selectedOptions: z.record(z.any()).default({}),
  items: z.array(requestItemSchema).optional(),
  quantity: z.preprocess(
    (val) => (val === undefined || val === null || val === '' ? 1 : Number(val)),
    z.number().min(1).default(1)
  ),
  description: z.preprocess((val) => (val === undefined || val === null ? '' : String(val)), z.string()).optional().default(''),
  additionalRequirements: z.string().optional(),
  requiredDate: z.string().optional(),
  preferredDate1: z.string().optional(),
  preferredDate2: z.string().optional(),
  preferredTime: z.enum(['MORNING', 'AFTERNOON', 'EVENING', 'FLEXIBLE']).default('FLEXIBLE'),
  location: z.object({
    address: z.string().min(3),
    landmark: z.string().optional(),
    city: z.string().min(2),
    district: z.string().min(2),
    pincode: z.string().min(6),
    state: z.string().default('Tamil Nadu'),
    lat: z.preprocess((val) => Number(val), z.number()),
    lng: z.preprocess((val) => Number(val), z.number())
  })
});

const completeWorkRequestSchema = z.object({
  paymentStatus: z.enum(['PAID', 'UNPAID']),
  paymentMode: z.enum(['CASH', 'ONLINE', 'OTHER']).optional(),
  paidAmount: z.preprocess((val) => (val !== undefined && val !== '' ? Number(val) : undefined), z.number().min(0).optional()),
  paymentDate: z.string().optional(),
  completionNotes: z.string().optional()
});

const updatePaymentStatusSchema = z.object({
  paymentStatus: z.enum(['PAID', 'UNPAID', 'PARTIALLY_PAID']),
  paymentMode: z.enum(['CASH', 'ONLINE', 'OTHER']).optional(),
  paidAmount: z.preprocess((val) => (val !== undefined && val !== '' ? Number(val) : undefined), z.number().min(0).optional()),
  notes: z.string().optional()
});

const generateRequestId = async (): Promise<string> => {
  const currentYear = new Date().getFullYear();
  const count = await WorkRequest.countDocuments();
  const sequence = String(count + 1).padStart(4, '0');
  return `JWR-${currentYear}-${sequence}`;
};

export const createWorkRequest = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user || req.user.role !== 'WEAVER') {
      res.status(403).json({ success: false, message: 'Only weavers can create work requests.' });
      return;
    }

    let parsedBody = req.body;
    if (typeof req.body.location === 'string') {
      try {
        parsedBody.location = JSON.parse(req.body.location);
      } catch (e) {
        // keep as is
      }
    }
    if (typeof req.body.selectedOptions === 'string') {
      try {
        parsedBody.selectedOptions = JSON.parse(req.body.selectedOptions);
      } catch (e) {
        // keep as is
      }
    }
    if (typeof req.body.items === 'string') {
      try {
        parsedBody.items = JSON.parse(req.body.items);
      } catch (e) {
        // keep as is
      }
    }

    const validated = createWorkRequestSchema.parse(parsedBody);

    let calculatedAmount = 0;
    let pricingSnapshot: any = undefined;
    let calculatedItems: any[] = [];
    let serviceRef: any = undefined;
    let workTypeRef: any = undefined;

    // 1. If items array is provided (Prompt 2.3 multi-service dynamic bill)
    if (validated.items && validated.items.length > 0) {
      const multiCalc = await PricingService.generateMultiItemSnapshot(validated.items);
      pricingSnapshot = multiCalc.snapshot;
      calculatedItems = multiCalc.items;
      calculatedAmount = multiCalc.totalAmount;
      if (calculatedItems.length > 0) {
        serviceRef = calculatedItems[0].serviceId;
      }
    } else if (validated.serviceId) {
      // Single service pricing
      const service = await Service.findById(validated.serviceId);
      if (!service) {
        res.status(404).json({ success: false, message: 'Selected service does not exist in catalogue.' });
        return;
      }
      serviceRef = service._id;

      pricingSnapshot = await PricingService.generateSnapshot(
        validated.serviceId,
        validated.selectedOptions,
        validated.quantity
      );

      calculatedAmount = pricingSnapshot.totalAmount;
      
      // If modern option is selected, store as item
      if (validated.selectedOptions?.optionKey) {
        const itemResult = await PricingService.calculateItems([
          {
            serviceId: validated.serviceId,
            optionKey: validated.selectedOptions.optionKey,
            inputValue: validated.selectedOptions.inputValue !== undefined ? Number(validated.selectedOptions.inputValue) : validated.quantity
          }
        ]);
        calculatedItems = itemResult.items;
      }
    } else if (validated.workTypeId) {
      // Legacy WorkType fallback
      const workType = await WorkType.findById(validated.workTypeId);
      if (!workType) {
        res.status(404).json({ success: false, message: 'Selected work type does not exist.' });
        return;
      }
      workTypeRef = workType._id;
      calculatedAmount = workType.basePrice * validated.quantity;
      pricingSnapshot = {
        serviceNameSnapshot: workType.name,
        selectedOptionsSnapshot: validated.selectedOptions || {},
        pricingVersion: 1,
        baseAmount: calculatedAmount,
        additionalAmount: 0,
        totalAmount: calculatedAmount,
        currency: 'INR',
        breakdown: [
          {
            label: {
              en: `Base Charge (${workType.name.en})`,
              ta: `அடிப்படை கட்டணம் (${workType.name.ta})`
            },
            amount: calculatedAmount
          }
        ],
        calculatedAt: new Date()
      };
    } else {
      res.status(400).json({ success: false, message: 'Please select at least one Jacquard service for the work request.' });
      return;
    }

    // 2. Process uploaded design files if any
    const designFiles: IDesignFile[] = [];
    const files = req.files as Express.Multer.File[];
    const storageService = StorageService.getInstance();

    if (files && files.length > 0) {
      for (const file of files) {
        const stored = await storageService.uploadFile(file);
        designFiles.push({
          fileName: stored.fileName,
          fileUrl: stored.fileUrl,
          fileType: stored.fileType,
          fileSize: stored.fileSize,
          uploadedBy: req.user._id,
          uploadedAt: new Date()
        });
      }
    }

    let preferredMasterDoc: any = null;
    if (validated.preferredMasterId) {
      const requiredCategories = await resolveRequiredServiceCategories({
        serviceId: validated.serviceId,
        items: validated.items
      });

      const eligibility = await validatePreferredMasterEligibility({
        masterId: validated.preferredMasterId,
        district: validated.location?.district,
        requiredCategories
      });

      if (!eligibility.eligible || !eligibility.master) {
        res.status(400).json({
          success: false,
          message: eligibility.reason || 'Selected Preferred Master is not eligible for this work request.'
        });
        return;
      }

      preferredMasterDoc = eligibility.master;
    }

    const requestId = await generateRequestId();
    const primaryDateStr = validated.preferredDate1 || validated.requiredDate || new Date().toISOString();
    const primaryDate = new Date(primaryDateStr);

    const workRequest = await WorkRequest.create({
      requestId,
      weaverId: req.user._id,
      workTypeId: workTypeRef,
      serviceId: serviceRef,
      selectedOptions: validated.selectedOptions,
      pricingSnapshot,
      items: calculatedItems,
      designFiles,
      quantity: validated.quantity,
      description: validated.description,
      additionalRequirements: validated.additionalRequirements,
      requiredDate: primaryDate,
      preferredDate1: validated.preferredDate1 || (validated.requiredDate ? new Date(validated.requiredDate).toISOString().split('T')[0] : undefined),
      preferredDate2: validated.preferredDate2 || undefined,
      preferredTime: validated.preferredTime,
      location: validated.location,
      status: 'REQUESTED',
      preferredWorkerId: preferredMasterDoc ? preferredMasterDoc._id : undefined,
      preferredStatus: preferredMasterDoc ? 'PENDING' : 'NONE',
      assignmentHistory: preferredMasterDoc ? [
        {
          workerId: preferredMasterDoc._id,
          action: 'PREFERRED_REQUEST',
          timestamp: new Date(),
          note: `Weaver preferred Master ${preferredMasterDoc.name} on submission`
        }
      ] : [],
      paymentStatus: 'UNPAID',
      paidAmount: 0,
      estimatedAmount: calculatedAmount,
      finalAmount: calculatedAmount
    });

    // Record initial status history
    await JobStatusHistory.create({
      requestId: workRequest._id,
      previousStatus: 'NONE',
      newStatus: 'REQUESTED',
      changedBy: req.user._id,
      note: preferredMasterDoc
        ? `Work request submitted with Preferred Master request directed to ${preferredMasterDoc.name}.`
        : 'Work request submitted with fixed admin-configured price snapshot.'
    });

    await recordAuditLog(req, 'CREATE_WORK_REQUEST', 'WorkRequest', workRequest._id.toString(), {
      requestId,
      totalAmount: calculatedAmount,
      pricingVersion: pricingSnapshot?.pricingVersion,
      itemsCount: calculatedItems.length,
      preferredMasterId: preferredMasterDoc?._id
    });

    // Notifications & Socket events
    try {
      if (preferredMasterDoc) {
        // Direct notification ONLY to the preferred Master
        await Notification.create({
          userId: preferredMasterDoc._id,
          title: {
            en: 'Direct Work Request from Weaver',
            ta: 'நெசவாளர் உங்களை நேரடியாக தேர்வு செய்துள்ளார்'
          },
          message: {
            en: `A Weaver has specifically requested you for Work Request ${workRequest.requestId} in ${workRequest.location.district}. Base amount: ₹${calculatedAmount}.`,
            ta: `நெசவாளர் உங்களை நேரடியாக பணி கோரிக்கை ${workRequest.requestId}-க்கு (${workRequest.location.district}) தேர்வு செய்துள்ளார். அடிப்படை தொகை: ₹${calculatedAmount}.`
          },
          type: 'WORK_REQUEST_SUBMITTED',
          read: false,
          link: `/worker/requests/${workRequest._id}`,
          metadata: { requestId: workRequest.requestId, district: workRequest.location.district, isPreferred: true }
        });

        // Direct realtime event to preferred Master
        SocketService.emitToUser(preferredMasterDoc._id.toString(), 'NEW_WORK_REQUEST', {
          requestId: workRequest.requestId,
          district: workRequest.location.district,
          quantity: workRequest.quantity,
          totalAmount: calculatedAmount,
          isPreferred: true
        });
      } else {
        // General broadcast to all eligible Jacquard Masters in the district
        const eligibleMasters = await User.find({
          role: 'JACQUARD_WORKER',
          status: 'ACTIVE',
          $or: [
            { 'location.district': workRequest.location.district },
            { 'location.district': { $exists: false } },
            { 'location.district': '' }
          ]
        }).select('_id');

        const masterNotifications = eligibleMasters.map((master) => ({
          userId: master._id,
          title: {
            en: 'New Jacquard Work Request',
            ta: 'புதிய ஜாக்கார்ட் பணி கோரிக்கை'
          },
          message: {
            en: `New work request ${workRequest.requestId} submitted for ${workRequest.location.district}. Base amount ₹${calculatedAmount}.`,
            ta: `${workRequest.location.district} மாவட்டத்திற்கு புதிய பணி கோரிக்கை ${workRequest.requestId} வந்துள்ளது. அடிப்படை தொகை ₹${calculatedAmount}.`
          },
          type: 'WORK_REQUEST_SUBMITTED' as const,
          read: false,
          link: `/worker/requests/${workRequest._id}`,
          metadata: { requestId: workRequest.requestId, district: workRequest.location.district }
        }));

        if (masterNotifications.length > 0) {
          await Notification.insertMany(masterNotifications);
        }

        // Broadcast realtime event to all Jacquard workers
        SocketService.emitToRole('JACQUARD_WORKER', 'NEW_WORK_REQUEST', {
          requestId: workRequest.requestId,
          district: workRequest.location.district,
          quantity: workRequest.quantity,
          totalAmount: calculatedAmount
        });
      }

      // In-app notifications for Admins
      const adminUsers = await User.find({
        role: { $in: ['ADMIN', 'PRIMARY_ADMIN'] },
        status: 'ACTIVE'
      }).select('_id');

      const adminNotifications = adminUsers.map((admin) => ({
        userId: admin._id,
        title: {
          en: preferredMasterDoc ? 'Preferred Work Request Submitted' : 'New Work Request Received',
          ta: preferredMasterDoc ? 'விருப்ப ஆசாரி பணி கோரிக்கை பதிவு செய்யப்பட்டது' : 'புதிய வேலை கோரிக்கை பெறப்பட்டது'
        },
        message: {
          en: preferredMasterDoc
            ? `${workRequest.requestId} submitted by Weaver specifically requesting Master ${preferredMasterDoc.name}.`
            : `${workRequest.requestId} has been submitted by a Weaver and is awaiting Master review.`,
          ta: preferredMasterDoc
            ? `நெசவாளர் பணி கோரிக்கை ${workRequest.requestId}-ஐ ஆசாரி ${preferredMasterDoc.name}-க்கு நேரடியாக அனுப்பியுள்ளார்.`
            : `நெசவாளர் புதிய பணி கோரிக்கை ${workRequest.requestId} சமர்ப்பித்துள்ளார். ஆசாரி ஆய்வில் உள்ளது.`
        },
        type: 'WORK_REQUEST_SUBMITTED' as const,
        read: false,
        link: `/admin/jobs-quotes`,
        metadata: { requestId: workRequest.requestId, district: workRequest.location.district, preferredMaster: preferredMasterDoc?.name }
      }));

      if (adminNotifications.length > 0) {
        await Notification.insertMany(adminNotifications);
      }
    } catch (notifErr) {
      console.error('Non-blocking error creating work request notifications:', notifErr);
    }

    SocketService.emitToRole('ADMIN', 'NEW_WORK_REQUEST', {
      requestId: workRequest.requestId,
      district: workRequest.location.district,
      quantity: workRequest.quantity,
      totalAmount: calculatedAmount
    });
    SocketService.emitToRole('PRIMARY_ADMIN', 'NEW_WORK_REQUEST', {
      requestId: workRequest.requestId,
      district: workRequest.location.district,
      quantity: workRequest.quantity,
      totalAmount: calculatedAmount
    });

    res.status(201).json({
      success: true,
      message: 'Work request created successfully with dynamic input-calculated price.',
      data: { workRequest }
    });
  } catch (error) {
    next(error);
  }
};


export const getWorkRequests = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }

    const { status, district, serviceId, search, page = 1, limit = 20 } = req.query;
    const query: any = {};

    if (req.user.role === 'WEAVER') {
      query.weaverId = req.user._id;
    } else if (req.user.role === 'JACQUARD_WORKER') {
      if (req.query.scope === 'assigned') {
        query.assignedWorkerId = req.user._id;
      } else if (req.query.scope === 'available') {
        query.status = { $in: ['REQUESTED', 'UNDER_REVIEW', 'QUOTED'] };
        // Master must not be in excludedWorkerIds
        query.excludedWorkerIds = { $ne: req.user._id };
        // Available only if:
        // 1. Regular request (preferredStatus is NONE or unset)
        // 2. Released request (weaver allowed all masters after decline)
        // 3. Pending direct request for THIS specific worker
        query.$and = query.$and || [];
        query.$and.push({
          $or: [
            { preferredStatus: { $in: ['NONE', undefined, null] } },
            { preferredStatus: 'RELEASED' },
            { preferredStatus: 'PENDING', preferredWorkerId: req.user._id }
          ]
        });
      }
    }

    if (status) query.status = status;
    if (district) query['location.district'] = district;
    if (serviceId) query.serviceId = serviceId;

    if (search) {
      query.$or = [
        { requestId: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { 'location.city': { $regex: search, $options: 'i' } },
        { 'location.district': { $regex: search, $options: 'i' } }
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const [requests, total] = await Promise.all([
      WorkRequest.find(query)
        .populate('weaverId', 'name email phone businessName location avatar')
        .populate('assignedWorkerId', 'name experienceYears avatar specialization serviceCategories location.district location.city')
        .populate('preferredWorkerId', 'name experienceYears avatar specialization serviceCategories location.district location.city isAvailable')
        .populate('serviceId')
        .populate('workTypeId')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      WorkRequest.countDocuments(query)
    ]);

    res.status(200).json({
      success: true,
      data: {
        requests,
        total,
        page: Number(page),
        pages: Math.ceil(total / Number(limit))
      }
    });
  } catch (error) {
    next(error);
  }
};

export const getWorkRequestById = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;

    const workRequest = await WorkRequest.findById(id)
      .populate('weaverId', 'name email phone businessName location avatar')
      .populate('assignedWorkerId', 'name email phone experienceYears avatar specialization serviceCategories location.district location.city')
      .populate('preferredWorkerId', 'name experienceYears avatar specialization serviceCategories location.district location.city isAvailable')
      .populate('assignmentHistory.workerId', 'name avatar role')
      .populate('serviceId')
      .populate('workTypeId');

    if (!workRequest) {
      res.status(404).json({ success: false, message: 'Work request not found.' });
      return;
    }

    if (
      req.user?.role === 'WEAVER' &&
      workRequest.weaverId._id.toString() !== req.user._id.toString()
    ) {
      res.status(403).json({ success: false, message: 'Unauthorized access to this work request.' });
      return;
    }

    // Jacquard Worker Security:
    if (req.user?.role === 'JACQUARD_WORKER') {
      const isAssigned = workRequest.assignedWorkerId && workRequest.assignedWorkerId._id.toString() === req.user._id.toString();
      const isPreferred = workRequest.preferredWorkerId && workRequest.preferredWorkerId._id.toString() === req.user._id.toString();
      const isExcluded = workRequest.excludedWorkerIds?.some((wId) => wId.toString() === req.user!._id.toString());

      if (workRequest.preferredStatus === 'PENDING' && !isPreferred) {
        res.status(403).json({
          success: false,
          message: 'This work request is exclusively reserved for the preferred master.'
        });
        return;
      }

      if (isExcluded && !isAssigned) {
        res.status(403).json({
          success: false,
          message: 'You have previously declined this work request.'
        });
        return;
      }
    }

    let quotes: any[] = [];
    if (req.user?.role === 'WEAVER' || req.user?.role === 'ADMIN' || req.user?.role === 'PRIMARY_ADMIN') {
      quotes = await Quote.find({ requestId: workRequest._id })
        .populate('workerId', 'name email phone experienceYears specialization avatar')
        .sort({ createdAt: -1 });
    } else if (req.user?.role === 'JACQUARD_WORKER') {
      quotes = await Quote.find({ requestId: workRequest._id, workerId: req.user._id })
        .populate('workerId', 'name email phone experienceYears specialization avatar')
        .sort({ createdAt: -1 });
    }

    const history = await JobStatusHistory.find({ requestId: workRequest._id })
      .populate('changedBy', 'name role')
      .sort({ timestamp: 1 });

    const job = await Job.findOne({ requestId: workRequest._id })
      .populate('workerId', 'name email phone')
      .populate('weaverId', 'name email phone');

    res.status(200).json({
      success: true,
      data: {
        workRequest,
        quotes,
        history,
        job
      }
    });
  } catch (error) {
    next(error);
  }
};

export const cancelWorkRequest = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const workRequest = await WorkRequest.findById(id);
    if (!workRequest) {
      res.status(404).json({ success: false, message: 'Work request not found.' });
      return;
    }

    if (
      req.user?.role === 'WEAVER' &&
      workRequest.weaverId.toString() !== req.user._id.toString()
    ) {
      res.status(403).json({ success: false, message: 'Only the requesting weaver can cancel.' });
      return;
    }

    if (workRequest.status === 'IN_PROGRESS' || workRequest.status === 'COMPLETED') {
      res.status(400).json({
        success: false,
        message: 'Cannot cancel a request that is already in progress or completed.'
      });
      return;
    }

    const previousStatus = workRequest.status;
    workRequest.status = 'CANCELLED';
    workRequest.cancellationReason = reason || 'Cancelled by user';
    await workRequest.save();

    await JobStatusHistory.create({
      requestId: workRequest._id,
      previousStatus,
      newStatus: 'CANCELLED',
      changedBy: req.user!._id,
      note: reason || 'Cancelled by user'
    });

    await recordAuditLog(req, 'CANCEL_WORK_REQUEST', 'WorkRequest', id, { reason });

    res.status(200).json({
      success: true,
      message: 'Work request cancelled.',
      data: { workRequest }
    });
  } catch (error) {
    next(error);
  }
};

export const completeWorkRequest = async (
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
    const validated = completeWorkRequestSchema.parse(req.body);

    const workRequest = await WorkRequest.findById(id)
      .populate('weaverId', 'name email phone')
      .populate('assignedWorkerId', 'name email phone');

    if (!workRequest) {
      res.status(404).json({ success: false, message: 'Work request not found.' });
      return;
    }

    // Role check: Worker assigned, or Admin
    const isWorker = req.user.role === 'JACQUARD_WORKER';
    const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'PRIMARY_ADMIN';

    if (isWorker && workRequest.assignedWorkerId && workRequest.assignedWorkerId._id.toString() !== req.user._id.toString()) {
      res.status(403).json({ success: false, message: 'You are not assigned to this work request.' });
      return;
    }

    if (!isWorker && !isAdmin) {
      res.status(403).json({ success: false, message: 'Only assigned Jacquard workers or admins can submit completion reports.' });
      return;
    }

    const previousStatus = workRequest.status;
    const previousPaymentStatus = workRequest.paymentStatus || 'UNPAID';

    workRequest.status = 'COMPLETED';
    workRequest.completedAt = new Date();
    workRequest.paymentStatus = validated.paymentStatus;
    if (validated.completionNotes) {
      workRequest.completionNotes = validated.completionNotes;
    }

    if (validated.paymentStatus === 'PAID') {
      workRequest.paymentMode = validated.paymentMode || 'CASH';
      workRequest.paidAmount = validated.paidAmount !== undefined
        ? validated.paidAmount
        : (workRequest.finalAmount || workRequest.estimatedAmount || 0);
      workRequest.paidAt = validated.paymentDate ? new Date(validated.paymentDate) : new Date();
    } else {
      workRequest.paymentMode = undefined;
      workRequest.paidAmount = 0;
      workRequest.paidAt = undefined;
    }

    await workRequest.save();

    // Log in JobStatusHistory
    await JobStatusHistory.create({
      requestId: workRequest._id,
      previousStatus,
      newStatus: 'COMPLETED',
      changedBy: req.user._id,
      note: `Work completed. Payment status reported as ${validated.paymentStatus}. ${validated.completionNotes || ''}`
    });

    // Log in PaymentStatusHistory
    await PaymentStatusHistory.create({
      requestId: workRequest._id,
      workerId: isWorker ? req.user._id : workRequest.assignedWorkerId?._id,
      previousStatus: previousPaymentStatus,
      newStatus: validated.paymentStatus,
      paymentMode: validated.paymentStatus === 'PAID' ? workRequest.paymentMode : undefined,
      amount: validated.paymentStatus === 'PAID' ? workRequest.paidAmount : workRequest.finalAmount || 0,
      notes: validated.completionNotes || `Work marked as completed with payment status ${validated.paymentStatus}`,
      recordedBy: req.user._id
    });

    // Synchronize associated Job if exists
    const job = await Job.findOne({ requestId: workRequest._id });
    if (job) {
      job.status = 'COMPLETED';
      job.actualCompletionTime = new Date();
      if (validated.completionNotes) {
        job.completionNotes = validated.completionNotes;
      }
      await job.save();
    }

    await recordAuditLog(req, 'COMPLETE_WORK_REQUEST', 'WorkRequest', id, {
      requestId: workRequest.requestId,
      paymentStatus: validated.paymentStatus,
      paymentMode: workRequest.paymentMode,
      paidAmount: workRequest.paidAmount
    });

    // Real-time broadcast
    if (workRequest.weaverId) {
      SocketService.emitToUser(workRequest.weaverId._id.toString(), 'WORK_REQUEST_COMPLETED', {
        requestId: workRequest.requestId,
        paymentStatus: validated.paymentStatus,
        completedBy: req.user.name
      });
    }

    res.status(200).json({
      success: true,
      message: `Work completed successfully. Payment recorded as ${validated.paymentStatus}.`,
      data: { workRequest }
    });
  } catch (error) {
    next(error);
  }
};

export const updatePaymentStatus = async (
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
    const validated = updatePaymentStatusSchema.parse(req.body);

    const workRequest = await WorkRequest.findById(id);
    if (!workRequest) {
      res.status(404).json({ success: false, message: 'Work request not found.' });
      return;
    }

    const previousStatus = workRequest.paymentStatus || 'UNPAID';
    workRequest.paymentStatus = validated.paymentStatus;

    if (validated.paymentStatus === 'PAID') {
      workRequest.paymentMode = validated.paymentMode || 'CASH';
      workRequest.paidAmount = validated.paidAmount !== undefined
        ? validated.paidAmount
        : (workRequest.finalAmount || workRequest.estimatedAmount || 0);
      workRequest.paidAt = new Date();
    } else if (validated.paymentStatus === 'PARTIALLY_PAID') {
      workRequest.paymentMode = validated.paymentMode || 'CASH';
      workRequest.paidAmount = validated.paidAmount || 0;
    } else {
      workRequest.paymentMode = undefined;
      workRequest.paidAmount = 0;
      workRequest.paidAt = undefined;
    }

    await workRequest.save();

    await PaymentStatusHistory.create({
      requestId: workRequest._id,
      workerId: workRequest.assignedWorkerId,
      previousStatus,
      newStatus: validated.paymentStatus,
      paymentMode: validated.paymentMode,
      amount: validated.paidAmount || workRequest.paidAmount || workRequest.finalAmount || 0,
      notes: validated.notes || `Payment status manually updated to ${validated.paymentStatus}`,
      recordedBy: req.user._id
    });

    await recordAuditLog(req, 'UPDATE_PAYMENT_STATUS', 'WorkRequest', id, {
      requestId: workRequest.requestId,
      previousStatus,
      newStatus: validated.paymentStatus
    });

    res.status(200).json({
      success: true,
      message: `Payment status updated to ${validated.paymentStatus}.`,
      data: { workRequest }
    });
  } catch (error) {
    next(error);
  }
};

const masterFinalChargesSchema = z.object({
  selectedDate: z.string().min(1, 'Please select one of the preferred work dates'),
  petrolAllowance: z.preprocess((val) => Number(val !== undefined && val !== '' ? val : 0), z.number().min(0).default(0)),
  viluthuCharge: z.preprocess((val) => Number(val !== undefined && val !== '' ? val : 0), z.number().min(0).default(0)),
  notes: z.string().optional(),
  confirmationBufferDays: z.preprocess((val) => Number(val !== undefined && val !== '' ? val : 1), z.number().min(1).default(1))
});

/**
 * Prompt 2.6: Master Accepts Request, Selects ONE Preferred Date, and Sets Petrol & Viluthu Charges
 */
export const masterAcceptAndSetFinalCharges = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user || req.user.role !== 'JACQUARD_WORKER') {
      res.status(403).json({ success: false, message: 'Only Jacquard Masters can submit final charges.' });
      return;
    }

    const { id } = req.params;
    const validated = masterFinalChargesSchema.parse(req.body);

    const workRequest = await WorkRequest.findById(id).populate('weaverId', 'name email phone preferredLanguage');
    if (!workRequest) {
      res.status(404).json({ success: false, message: 'Work request not found.' });
      return;
    }

    const allowedStatuses = ['REQUESTED', 'UNDER_REVIEW', 'QUOTED', 'MASTER_ACCEPTED', 'FINAL_CHARGES_PENDING_USER'];
    if (!allowedStatuses.includes(workRequest.status)) {
      res.status(400).json({
        success: false,
        message: `Cannot submit final charges for request currently in ${workRequest.status} status.`
      });
      return;
    }

    // Validate that selectedDate matches one of the user's preferred dates
    const date1 = workRequest.preferredDate1
      ? new Date(workRequest.preferredDate1).toISOString().split('T')[0]
      : (workRequest.requiredDate ? new Date(workRequest.requiredDate).toISOString().split('T')[0] : null);
    const date2 = workRequest.preferredDate2
      ? new Date(workRequest.preferredDate2).toISOString().split('T')[0]
      : null;

    const normalizedSelected = new Date(validated.selectedDate).toISOString().split('T')[0];

    const validOptions = [date1, date2].filter(Boolean);
    if (!validOptions.includes(normalizedSelected)) {
      res.status(400).json({
        success: false,
        message: `Selected date (${normalizedSelected}) must be one of the Weaver's preferred dates: ${validOptions.join(' or ')}.`
      });
      return;
    }

    // Security check: If request has preferred master in pending state, only that master can accept
    if (
      workRequest.preferredStatus === 'PENDING' &&
      workRequest.preferredWorkerId &&
      workRequest.preferredWorkerId.toString() !== req.user._id.toString()
    ) {
      res.status(403).json({
        success: false,
        message: 'This work request was specifically directed to a preferred master.'
      });
      return;
    }

    if (workRequest.excludedWorkerIds?.some((wId) => wId.toString() === req.user!._id.toString())) {
      res.status(403).json({
        success: false,
        message: 'You have previously declined this work request and cannot accept it.'
      });
      return;
    }

    // Authoritative backend calculation
    const baseServiceAmount = workRequest.estimatedAmount || workRequest.pricingSnapshot?.totalAmount || 0;
    const petrolAllowance = Math.max(0, validated.petrolAllowance);
    const viluthuCharge = Math.max(0, validated.viluthuCharge);
    const calculatedFinalAmount = Math.round((baseServiceAmount + petrolAllowance + viluthuCharge) * 100) / 100;

    // Compute approval deadline
    const selectedDateObj = new Date(validated.selectedDate);
    const bufferMs = validated.confirmationBufferDays * 24 * 60 * 60 * 1000;
    let approvalDeadline = new Date(selectedDateObj.getTime() - bufferMs);

    // If deadline is already in the past, provide at least a 12 hour window or end of today
    if (approvalDeadline.getTime() <= Date.now()) {
      approvalDeadline = new Date(Date.now() + 12 * 60 * 60 * 1000);
    }

    const prevVersion = workRequest.finalChargeSnapshot?.version || 0;
    const newVersion = prevVersion + 1;

    const previousStatus = workRequest.status;
    workRequest.assignedWorkerId = req.user._id;
    workRequest.selectedWorkDate = normalizedSelected;
    workRequest.requiredDate = selectedDateObj;
    workRequest.approvalDeadline = approvalDeadline;
    workRequest.finalAmount = calculatedFinalAmount;
    workRequest.status = 'FINAL_CHARGES_PENDING_USER';

    if (workRequest.preferredStatus === 'PENDING') {
      workRequest.preferredStatus = 'ACCEPTED';
    }

    workRequest.assignmentHistory = workRequest.assignmentHistory || [];
    workRequest.assignmentHistory.push({
      workerId: req.user._id,
      action: 'ACCEPTED',
      timestamp: new Date(),
      note: `Master ${req.user.name} accepted request and configured charges (Petrol: ₹${petrolAllowance}, Viluthu: ₹${viluthuCharge})`
    });

    workRequest.finalChargeSnapshot = {
      baseServiceAmount,
      petrolAllowance,
      viluthuCharge,
      finalAmount: calculatedFinalAmount,
      selectedDate: normalizedSelected,
      submittedBy: req.user._id,
      submittedAt: new Date(),
      version: newVersion,
      approvalDeadline,
      notes: validated.notes
    };

    await workRequest.save();

    // Log status history
    await JobStatusHistory.create({
      requestId: workRequest._id,
      previousStatus,
      newStatus: 'FINAL_CHARGES_PENDING_USER',
      changedBy: req.user._id,
      note: `Master configured Petrol (₹${petrolAllowance}) + Viluthu (₹${viluthuCharge}) -> Final Amount: ₹${calculatedFinalAmount} for date ${normalizedSelected} (v${newVersion})`
    });

    // Send notification and email to Weaver
    const weaver = workRequest.weaverId as any;
    if (weaver && weaver.email) {
      const emailService = EmailService.getInstance();
      const clientBaseUrl = ENV.CLIENT_URL || 'http://localhost:3000';
      const confirmationUrl = `${clientBaseUrl}/weaver/requests/${workRequest._id}/confirm-final`;
      const serviceName = workRequest.pricingSnapshot?.serviceNameSnapshot?.en || 'Jacquard Loom Work';

      await emailService.sendFinalChargesForApproval({
        toEmail: weaver.email,
        userName: weaver.name || 'Weaver',
        requestId: workRequest.requestId,
        serviceName,
        selectedDate: normalizedSelected,
        baseAmount: baseServiceAmount,
        petrolAllowance,
        viluthuCharge,
        finalAmount: calculatedFinalAmount,
        approvalDeadline,
        confirmationUrl
      });
    }

    // In-app notification
    await Notification.create({
      userId: workRequest.weaverId,
      title: {
        en: `Master Sent Final Charges for Request ${workRequest.requestId}`,
        ta: `பணி கோரிக்கை ${workRequest.requestId} - ஆசாரி இறுதி கட்டணத்தை அனுப்பியுள்ளார்`
      },
      message: {
        en: `Selected Date: ${normalizedSelected} • Final Amount: ₹${calculatedFinalAmount} (Petrol: ₹${petrolAllowance}, Viluthu: ₹${viluthuCharge}). Please review and approve.`,
        ta: `தேர்வு செய்யப்பட்ட தேதி: ${normalizedSelected} • இறுதி தொகை: ₹${calculatedFinalAmount}. தயவுசெய்து சரிபார்த்து உறுதிப்படுத்தவும்.`
      },
      type: 'WORK_REQUEST',
      referenceId: workRequest._id
    });

    await recordAuditLog(req, 'MASTER_SET_FINAL_CHARGES', 'WorkRequest', id, {
      requestId: workRequest.requestId,
      selectedDate: normalizedSelected,
      baseServiceAmount,
      petrolAllowance,
      viluthuCharge,
      finalAmount: calculatedFinalAmount,
      version: newVersion
    });

    res.status(200).json({
      success: true,
      message: 'Final charges and work date successfully submitted for Weaver approval.',
      data: { workRequest }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Prompt 2.6: Weaver Reviews and Confirms Final Amount and Work Date
 */
export const userConfirmFinalCharges = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user || req.user.role !== 'WEAVER') {
      res.status(403).json({ success: false, message: 'Only Weavers can approve final work charges.' });
      return;
    }

    const { id } = req.params;
    const workRequest = await WorkRequest.findById(id)
      .populate('weaverId', 'name email phone')
      .populate('assignedWorkerId', 'name email phone');

    if (!workRequest) {
      res.status(404).json({ success: false, message: 'Work request not found.' });
      return;
    }

    if (workRequest.weaverId._id.toString() !== req.user._id.toString()) {
      res.status(403).json({ success: false, message: 'You are not authorized to confirm this work request.' });
      return;
    }

    if (workRequest.status !== 'FINAL_CHARGES_PENDING_USER' && workRequest.status !== 'MASTER_ACCEPTED') {
      res.status(400).json({
        success: false,
        message: `Work request is currently in ${workRequest.status} status and cannot be confirmed.`
      });
      return;
    }

    if (!workRequest.finalChargeSnapshot) {
      res.status(400).json({
        success: false,
        message: 'Master has not yet submitted final charges for this request.'
      });
      return;
    }

    // Check approval deadline
    const now = new Date();
    if (workRequest.finalChargeSnapshot.approvalDeadline && now > workRequest.finalChargeSnapshot.approvalDeadline) {
      // Expired! Release assignment
      const previousWorker = workRequest.assignedWorkerId;
      workRequest.status = 'USER_CONFIRMATION_EXPIRED';
      workRequest.assignedWorkerId = undefined;
      await workRequest.save();

      await JobStatusHistory.create({
        requestId: workRequest._id,
        previousStatus: 'FINAL_CHARGES_PENDING_USER',
        newStatus: 'USER_CONFIRMATION_EXPIRED',
        changedBy: req.user._id,
        note: `User confirmation window expired on ${workRequest.finalChargeSnapshot.approvalDeadline.toISOString()}. Request released for reassignment.`
      });

      // Notify previous master
      if (previousWorker && (previousWorker as any).email) {
        const emailService = EmailService.getInstance();
        await emailService.sendConfirmationExpiredNotice({
          toEmail: (previousWorker as any).email,
          recipientName: (previousWorker as any).name || 'Master',
          requestId: workRequest.requestId,
          scheduledDate: workRequest.finalChargeSnapshot.selectedDate,
          finalAmount: workRequest.finalChargeSnapshot.finalAmount
        });
      }

      res.status(400).json({
        success: false,
        message: 'The confirmation deadline for this request has expired. The request has been released for reassignment.',
        data: { workRequest }
      });
      return;
    }

    // Confirm charges and schedule
    const previousStatus = workRequest.status;
    workRequest.status = 'SCHEDULED';
    workRequest.finalAmount = workRequest.finalChargeSnapshot.finalAmount;
    workRequest.finalChargeSnapshot.userConfirmedAt = new Date();
    await workRequest.save();

    await JobStatusHistory.create({
      requestId: workRequest._id,
      previousStatus,
      newStatus: 'SCHEDULED',
      changedBy: req.user._id,
      note: `Weaver approved final amount ₹${workRequest.finalAmount}. Job scheduled for ${workRequest.finalChargeSnapshot.selectedDate}.`
    });

    // Send confirmation emails
    const weaver = workRequest.weaverId as any;
    const worker = workRequest.assignedWorkerId as any;
    const emailService = EmailService.getInstance();
    const serviceName = workRequest.pricingSnapshot?.serviceNameSnapshot?.en || 'Jacquard Loom Work';

    if (weaver && weaver.email) {
      await emailService.sendFinalConfirmationSuccess({
        toEmail: weaver.email,
        userName: weaver.name || 'Weaver',
        workerName: worker?.name || 'Assigned Master',
        requestId: workRequest.requestId,
        serviceName,
        scheduledDate: workRequest.finalChargeSnapshot.selectedDate,
        finalAmount: workRequest.finalAmount
      });
    }

    if (worker && worker.email) {
      await emailService.sendFinalConfirmationSuccess({
        toEmail: worker.email,
        userName: worker.name || 'Master',
        workerName: worker.name || 'Master',
        requestId: workRequest.requestId,
        serviceName,
        scheduledDate: workRequest.finalChargeSnapshot.selectedDate,
        finalAmount: workRequest.finalAmount
      });
    }

    // Notifications
    await Notification.create({
      userId: worker?._id || workRequest.assignedWorkerId,
      title: {
        en: `Weaver Approved Final Amount — Work Scheduled for ${workRequest.finalChargeSnapshot.selectedDate}`,
        ta: `நெசவாளர் இறுதி தொகையை உறுதிப்படுத்தியுள்ளார் — பணி அட்டவணை ${workRequest.finalChargeSnapshot.selectedDate}`
      },
      message: {
        en: `Work Request ${workRequest.requestId} is confirmed for ₹${workRequest.finalAmount}.`,
        ta: `பணி கோரிக்கை ${workRequest.requestId} ₹${workRequest.finalAmount} தொகைக்கு உறுதிப்படுத்தப்பட்டது.`
      },
      type: 'WORK_REQUEST',
      referenceId: workRequest._id
    });

    await recordAuditLog(req, 'USER_CONFIRMED_FINAL_CHARGES', 'WorkRequest', id, {
      requestId: workRequest.requestId,
      finalAmount: workRequest.finalAmount,
      selectedDate: workRequest.finalChargeSnapshot.selectedDate,
      version: workRequest.finalChargeSnapshot.version
    });

    res.status(200).json({
      success: true,
      message: 'Work request and final charges confirmed! The job is now scheduled.',
      data: { workRequest }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Background / Admin processor to expire overdue pending confirmations
 */
export const checkAndExpirePendingConfirmations = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const now = new Date();
    const expiredRequests = await WorkRequest.find({
      status: 'FINAL_CHARGES_PENDING_USER',
      approvalDeadline: { $lt: now }
    }).populate('assignedWorkerId', 'name email');

    let expiredCount = 0;
    const emailService = EmailService.getInstance();

    for (const reqDoc of expiredRequests) {
      const prevWorker = reqDoc.assignedWorkerId as any;
      reqDoc.status = 'USER_CONFIRMATION_EXPIRED';
      reqDoc.assignedWorkerId = undefined;
      await reqDoc.save();

      await JobStatusHistory.create({
        requestId: reqDoc._id,
        previousStatus: 'FINAL_CHARGES_PENDING_USER',
        newStatus: 'USER_CONFIRMATION_EXPIRED',
        changedBy: req.user?._id || reqDoc.weaverId,
        note: `Confirmation deadline expired. Released for reassignment.`
      });

      if (prevWorker && prevWorker.email) {
        await emailService.sendConfirmationExpiredNotice({
          toEmail: prevWorker.email,
          recipientName: prevWorker.name || 'Master',
          requestId: reqDoc.requestId,
          scheduledDate: reqDoc.finalChargeSnapshot?.selectedDate || 'Scheduled Date',
          finalAmount: reqDoc.finalAmount || 0
        });
      }
      expiredCount++;
    }

    res.status(200).json({
      success: true,
      message: `Processed ${expiredCount} expired work request confirmations.`,
      data: { expiredCount }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Start Work on a SCHEDULED / CONFIRMED Work Request and record startedAt timestamp
 */
export const startWorkRequest = async (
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
    const workRequest = await WorkRequest.findById(id)
      .populate('weaverId', 'name email phone')
      .populate('assignedWorkerId', 'name experienceYears avatar');

    if (!workRequest) {
      res.status(404).json({ success: false, message: 'Work request not found.' });
      return;
    }

    const isWorker = req.user.role === 'JACQUARD_WORKER';
    const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'PRIMARY_ADMIN';

    if (
      isWorker &&
      (!workRequest.assignedWorkerId ||
        workRequest.assignedWorkerId._id.toString() !== req.user._id.toString())
    ) {
      res.status(403).json({ success: false, message: 'You are not assigned to this work request.' });
      return;
    }

    if (!isWorker && !isAdmin) {
      res.status(403).json({ success: false, message: 'Only the assigned Jacquard Master or Admin can start work.' });
      return;
    }

    if (!['SCHEDULED', 'CONFIRMED', 'USER_FINAL_CONFIRMED'].includes(workRequest.status)) {
      res.status(400).json({
        success: false,
        message: `Cannot start work for request in ${workRequest.status} status.`
      });
      return;
    }

    const previousStatus = workRequest.status;
    workRequest.status = 'IN_PROGRESS';
    if (!workRequest.startedAt) {
      workRequest.startedAt = new Date();
    }
    await workRequest.save();

    await JobStatusHistory.create({
      requestId: workRequest._id,
      previousStatus,
      newStatus: 'IN_PROGRESS',
      changedBy: req.user._id,
      note: `Work started at loom site by ${req.user.name}.`
    });

    const job = await Job.findOne({ requestId: workRequest._id });
    if (job) {
      job.status = 'IN_PROGRESS';
      if (!job.actualStartTime) {
        job.actualStartTime = workRequest.startedAt;
      }
      await job.save();
    }

    await recordAuditLog(req, 'START_WORK_REQUEST', 'WorkRequest', id, {
      requestId: workRequest.requestId,
      startedAt: workRequest.startedAt
    });

    if (workRequest.weaverId) {
      SocketService.emitToUser(workRequest.weaverId._id.toString(), 'WORK_REQUEST_STARTED', {
        requestId: workRequest.requestId,
        startedBy: req.user.name
      });
    }

    res.status(200).json({
      success: true,
      message: 'Work started and marked as IN_PROGRESS.',
      data: { workRequest }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Industry-grade: Get list of eligible Masters for a work request based on district, service & availability
 */
export const getEligibleMasters = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  await getEligibleMastersDiscovery(req, res, next);
};

/**
 * Industry-grade: Master Declines a Work Request (Preferred or Open)
 */
export const masterDeclineWorkRequest = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user || req.user.role !== 'JACQUARD_WORKER') {
      res.status(403).json({ success: false, message: 'Only Jacquard Masters can decline work requests.' });
      return;
    }

    const { id } = req.params;
    const { reason } = req.body;

    const workRequest = await WorkRequest.findById(id).populate('weaverId', 'name email phone preferredLanguage');
    if (!workRequest) {
      res.status(404).json({ success: false, message: 'Work request not found.' });
      return;
    }

    if (workRequest.status !== 'REQUESTED' && workRequest.status !== 'UNDER_REVIEW') {
      res.status(400).json({
        success: false,
        message: `Cannot decline a request that is currently in ${workRequest.status} status.`
      });
      return;
    }

    if (
      workRequest.preferredWorkerId &&
      workRequest.preferredWorkerId.toString() !== req.user._id.toString()
    ) {
      res.status(403).json({
        success: false,
        message: 'You are not the designated preferred master for this request.'
      });
      return;
    }

    workRequest.preferredStatus = 'DECLINED';
    workRequest.preferredDeclinedAt = new Date();
    workRequest.preferredDeclinedReason = reason || 'Master is unable to accept the request at this time.';

    // Add worker to excludedWorkerIds to prevent receiving broadcast notifications
    workRequest.excludedWorkerIds = workRequest.excludedWorkerIds || [];
    if (!workRequest.excludedWorkerIds.some((wId) => wId.toString() === req.user!._id.toString())) {
      workRequest.excludedWorkerIds.push(req.user._id);
    }

    // Add to assignment history
    workRequest.assignmentHistory = workRequest.assignmentHistory || [];
    workRequest.assignmentHistory.push({
      workerId: req.user._id,
      action: 'DECLINED',
      timestamp: new Date(),
      note: reason || `Master ${req.user.name} declined the preferred request.`
    });

    await workRequest.save();

    // Log status history
    await JobStatusHistory.create({
      requestId: workRequest._id,
      previousStatus: workRequest.status,
      newStatus: workRequest.status,
      changedBy: req.user._id,
      note: `Preferred Master ${req.user.name} declined request: "${reason || 'Unavailable'}". Request awaiting Weaver action to release to other masters.`
    });

    await recordAuditLog(req, 'PREFERRED_MASTER_DECLINED', 'WorkRequest', id, {
      requestId: workRequest.requestId,
      masterId: req.user._id,
      reason
    });

    // Notify Weaver
    const weaver = workRequest.weaverId as any;
    if (weaver) {
      await Notification.create({
        userId: weaver._id,
        title: {
          en: 'Preferred Master Declined Work Request',
          ta: 'விருப்ப ஆசாரி கோரிக்கையை ஏற்க இயலவில்லை'
        },
        message: {
          en: `Your preferred Master, ${req.user.name}, is unable to accept Work Request ${workRequest.requestId}. You can now allow other eligible Masters to accept.`,
          ta: `உங்கள் விருப்ப ஆசாரி (${req.user.name}) பணி கோரிக்கை ${workRequest.requestId}-ஐ ஏற்க இயலவில்லை. மற்ற ஆசாரிகள் ஏற்க நீங்கள் அனுமதிக்கலாம்.`
        },
        type: 'WORK_REQUEST',
        link: `/weaver/requests/${workRequest._id}`,
        metadata: {
          requestId: workRequest.requestId,
          preferredMasterId: req.user._id,
          preferredMasterName: req.user.name,
          reason
        }
      });

      SocketService.emitToUser(weaver._id.toString(), 'PREFERRED_MASTER_DECLINED', {
        requestId: workRequest.requestId,
        workRequestId: workRequest._id,
        masterName: req.user.name,
        reason
      });
    }

    res.status(200).json({
      success: true,
      message: 'Work request declined successfully. Weaver has been notified.',
      data: { workRequest }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Industry-grade: Weaver releases declined preferred request to all eligible masters in district
 */
export const allowOtherMasters = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user || req.user.role !== 'WEAVER') {
      res.status(403).json({ success: false, message: 'Only weavers can release work requests to other masters.' });
      return;
    }

    const { id } = req.params;
    const workRequest = await WorkRequest.findById(id).populate('preferredWorkerId', 'name email');
    if (!workRequest) {
      res.status(404).json({ success: false, message: 'Work request not found.' });
      return;
    }

    if (workRequest.weaverId.toString() !== req.user._id.toString()) {
      res.status(403).json({ success: false, message: 'Unauthorized. You do not own this work request.' });
      return;
    }

    if (workRequest.status !== 'REQUESTED' && workRequest.status !== 'UNDER_REVIEW') {
      res.status(400).json({
        success: false,
        message: `Cannot release request in ${workRequest.status} status.`
      });
      return;
    }

    if (workRequest.preferredStatus !== 'DECLINED') {
      res.status(400).json({
        success: false,
        message: 'This work request has not been declined by a preferred master.'
      });
      return;
    }

    workRequest.preferredStatus = 'RELEASED';
    workRequest.assignmentHistory = workRequest.assignmentHistory || [];
    workRequest.assignmentHistory.push({
      action: 'RELEASED_TO_ALL',
      timestamp: new Date(),
      note: 'Weaver released request to all eligible masters after preferred master declined.'
    });

    await workRequest.save();

    // Log status history
    await JobStatusHistory.create({
      requestId: workRequest._id,
      previousStatus: workRequest.status,
      newStatus: workRequest.status,
      changedBy: req.user._id,
      note: `Weaver acknowledged rejection and allowed other eligible masters in ${workRequest.location.district} to accept request.`
    });

    await recordAuditLog(req, 'RELEASE_TO_OTHER_MASTERS', 'WorkRequest', id, {
      requestId: workRequest.requestId
    });

    // Notify all eligible masters in district EXCLUDING excludedWorkerIds
    try {
      const eligibleMasters = await User.find({
        role: 'JACQUARD_WORKER',
        status: 'ACTIVE',
        isAvailable: { $ne: false },
        _id: { $nin: workRequest.excludedWorkerIds || [] },
        $or: [
          { 'location.district': workRequest.location.district },
          { 'location.district': { $exists: false } },
          { 'location.district': '' }
        ]
      }).select('_id');

      const masterNotifications = eligibleMasters.map((master) => ({
        userId: master._id,
        title: {
          en: 'New Jacquard Work Request Available',
          ta: 'புதிய ஜாக்கார்ட் பணி கோரிக்கை உள்ளது'
        },
        message: {
          en: `New work request ${workRequest.requestId} is now available in ${workRequest.location.district}. Base amount: ₹${workRequest.estimatedAmount || 0}.`,
          ta: `${workRequest.location.district} மாவட்டத்தில் பணி கோரிக்கை ${workRequest.requestId} ஏற்க தயாராக உள்ளது. அடிப்படை தொகை: ₹${workRequest.estimatedAmount || 0}.`
        },
        type: 'WORK_REQUEST_SUBMITTED' as const,
        read: false,
        link: `/worker/requests/${workRequest._id}`,
        metadata: { requestId: workRequest.requestId, district: workRequest.location.district }
      }));

      if (masterNotifications.length > 0) {
        await Notification.insertMany(masterNotifications);
      }

      // Broadcast realtime event to all Jacquard workers
      SocketService.emitToRole('JACQUARD_WORKER', 'NEW_WORK_REQUEST', {
        requestId: workRequest.requestId,
        district: workRequest.location.district,
        quantity: workRequest.quantity,
        totalAmount: workRequest.estimatedAmount || 0
      });
    } catch (notifErr) {
      console.error('Non-blocking error creating broadcast notifications:', notifErr);
    }

    res.status(200).json({
      success: true,
      message: 'Work request is now available for all eligible masters.',
      data: { workRequest }
    });
  } catch (error) {
    next(error);
  }
};


