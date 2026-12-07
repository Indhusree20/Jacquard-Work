import { Router } from 'express';
import {
  createWorkRequest,
  getWorkRequests,
  getWorkRequestById,
  getEligibleMasters,
  masterDeclineWorkRequest,
  allowOtherMasters,
  cancelWorkRequest,
  startWorkRequest,
  completeWorkRequest,
  updatePaymentStatus,
  masterAcceptAndSetFinalCharges,
  userConfirmFinalCharges,
  checkAndExpirePendingConfirmations
} from '../controllers/workRequestController';
import { authenticate } from '../middlewares/auth';
import { requireRole } from '../middlewares/role';
import { uploadDesignFiles } from '../middlewares/upload';

const router = Router();

router.use(authenticate);

router.post('/', uploadDesignFiles.array('designFiles', 5), createWorkRequest);
router.get('/', getWorkRequests);
router.get('/eligible-masters', getEligibleMasters);
router.post('/check-expirations', checkAndExpirePendingConfirmations);
router.get('/:id', getWorkRequestById);
router.patch('/:id/cancel', cancelWorkRequest);
router.post('/:id/start', startWorkRequest);
router.post('/:id/complete', completeWorkRequest);
router.patch('/:id/payment-status', requireRole('ADMIN', 'PRIMARY_ADMIN'), updatePaymentStatus);
router.post('/:id/master-charges', masterAcceptAndSetFinalCharges);
router.post('/:id/decline', masterDeclineWorkRequest);
router.post('/:id/allow-other-masters', allowOtherMasters);
router.post('/:id/user-confirm-final', userConfirmFinalCharges);

export default router;

