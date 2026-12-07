import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { authenticate, AuthRequest } from '../middlewares/auth';
import { requireRole } from '../middlewares/role';
import {
  extractVoiceWorkRequest,
  getVoiceVocabulary,
  transcribeAndExtractAudio
} from '../controllers/voiceController';

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/x-m4a',
  'audio/aac',
  'audio/flac'
]);

const audioUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB max audio clip
  },
  fileFilter: (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    const baseMime = (file.mimetype || '').split(';')[0].trim().toLowerCase();
    if (ALLOWED_AUDIO_MIME_TYPES.has(baseMime)) {
      cb(null, true);
    } else {
      const err: any = new Error(
        `Unsupported audio format "${file.mimetype}". Allowed formats: webm, ogg, wav, mp3, mp4/m4a, aac, flac.`
      );
      err.statusCode = 400;
      cb(err);
    }
  }
});

// Sliding-window per-user rate limiter (35 requests per minute)
const VOICE_WINDOW_MS = 60 * 1000;
const VOICE_MAX_REQUESTS = 35;
const rateLimitStore = new Map<string, number[]>();

export const resetVoiceRateLimiter = () => {
  rateLimitStore.clear();
};

const voiceRateLimiter = (req: AuthRequest, res: Response, next: NextFunction): void => {
  const key = req.user?._id?.toString() || req.ip || 'anonymous';
  const now = Date.now();
  const timestamps = (rateLimitStore.get(key) || []).filter((ts) => now - ts < VOICE_WINDOW_MS);

  if (timestamps.length >= VOICE_MAX_REQUESTS) {
    res.status(429).json({
      success: false,
      message: 'Too many voice assistant requests. Please wait a moment and try again.'
    });
    return;
  }

  timestamps.push(now);
  rateLimitStore.set(key, timestamps);
  next();
};

const router = Router();

router.use(authenticate);
router.use(requireRole('WEAVER'));
router.use(voiceRateLimiter);

router.get('/vocabulary', getVoiceVocabulary);
router.post('/extract', extractVoiceWorkRequest);
router.post('/transcribe', audioUpload.single('audio'), transcribeAndExtractAudio);

export default router;
