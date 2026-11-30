import { Router } from 'express';
import { register, login, googleAuth, getMe, updateProfile } from '../controllers/authController';
import { authenticate } from '../middlewares/auth';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.post('/google', googleAuth);
router.get('/me', authenticate, getMe);
router.patch('/profile', authenticate, updateProfile);

export default router;

