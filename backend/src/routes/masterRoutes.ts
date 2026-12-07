import { Router } from 'express';
import {
  getMasterPerformanceSummary,
  getMasterPerformanceAnalytics,
  getEligibleMastersDiscovery,
  getMasterPublicProfile,
  compareMasters
} from '../controllers/masterAnalyticsController';
import { authenticate } from '../middlewares/auth';
import { requireRole } from '../middlewares/role';

const router = Router();

router.use(authenticate);

// Master private analytics (JACQUARD_WORKER sees own only; ADMIN/PRIMARY_ADMIN may pass ?workerId=...)
router.get(
  '/performance/summary',
  requireRole('JACQUARD_WORKER', 'ADMIN', 'PRIMARY_ADMIN'),
  getMasterPerformanceSummary
);
router.get(
  '/performance/analytics',
  requireRole('JACQUARD_WORKER', 'ADMIN', 'PRIMARY_ADMIN'),
  getMasterPerformanceAnalytics
);

// Weaver & Admin Master discovery, comparison, and public profile (strictly no PII)
router.get(
  '/eligible',
  requireRole('WEAVER', 'ADMIN', 'PRIMARY_ADMIN'),
  getEligibleMastersDiscovery
);
router.get(
  '/compare',
  requireRole('WEAVER', 'ADMIN', 'PRIMARY_ADMIN'),
  compareMasters
);
router.get(
  '/:id/public-profile',
  requireRole('WEAVER', 'ADMIN', 'PRIMARY_ADMIN'),
  getMasterPublicProfile
);

export default router;
