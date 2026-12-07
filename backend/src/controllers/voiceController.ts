import { Response, NextFunction } from 'express';
import { z } from 'zod';
import { AuthRequest } from '../middlewares/auth';
import { Service } from '../models/Service';
import { District } from '../models/District';
import { ENV } from '../config/env';
import { getDynamicVocabularySummary } from '../services/voice/domainVocabulary';
import {
  extractWorkRequestFromSpeech,
  transcribeAudioBuffer
} from '../services/voice/voiceExtractionService';

const previousStateSchema = z
  .object({
    serviceId: z.string().optional(),
    serviceCode: z.string().optional(),
    serviceCategory: z.string().optional(),
    serviceName: z.object({ en: z.string(), ta: z.string() }).optional(),
    optionKey: z.string().optional(),
    optionName: z.object({ en: z.string(), ta: z.string() }).optional(),
    pricingModel: z.enum(['PER_MONAI', 'PER_SET', 'PER_INCH', 'FIXED_AMOUNT']).optional(),
    inputValue: z.number().optional(),
    unit: z.string().optional(),
    district: z.string().optional(),
    districtTa: z.string().optional(),
    city: z.string().optional(),
    preferredDate1: z.string().optional(),
    preferredDate2: z.string().optional(),
    notes: z.string().optional()
  })
  .optional();

const extractSpeechSchema = z.object({
  transcript: z.string().trim().min(1, 'Transcript text is required.').max(2000, 'Transcript is too long.'),
  previousState: previousStateSchema,
  languageHint: z.enum(['auto', 'ta', 'en']).optional().default('auto')
});

export const getVoiceVocabulary = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const [services, districts] = await Promise.all([
      Service.find({ active: true, category: { $ne: 'M_POST' } }).sort({ category: 1 }).lean(),
      District.find({ active: true }).sort({ displayOrder: 1, 'name.en': 1 }).lean()
    ]);

    res.status(200).json({
      success: true,
      data: {
        services: getDynamicVocabularySummary(services as any),
        districts: districts.map((d) => ({
          _id: d._id,
          name: d.name,
          code: d.code
        })),
        serverSttAvailable: Boolean(ENV.GEMINI_API_KEY || ENV.OPENAI_API_KEY)
      }
    });
  } catch (error) {
    next(error);
  }
};

export const extractVoiceWorkRequest = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const validated = extractSpeechSchema.parse(req.body);
    const result = await extractWorkRequestFromSpeech({
      transcript: validated.transcript,
      previousState: validated.previousState,
      languageHint: validated.languageHint
    });

    res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

export const transcribeAndExtractAudio = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const file = req.file;
    if (!file || !file.buffer || file.buffer.length === 0) {
      res.status(400).json({
        success: false,
        message: 'A valid audio recording file is required.'
      });
      return;
    }

    const consentGiven = req.body.consent === 'true' || req.body.consent === true;
    if (!consentGiven) {
      res.status(400).json({
        success: false,
        message: 'Explicit user consent is required before processing recorded audio.'
      });
      return;
    }

    const languageHint = (['auto', 'ta', 'en'].includes(req.body.languageHint)
      ? req.body.languageHint
      : 'auto') as 'auto' | 'ta' | 'en';

    let previousState: any = undefined;
    if (req.body.previousState) {
      try {
        const parsed =
          typeof req.body.previousState === 'string'
            ? JSON.parse(req.body.previousState)
            : req.body.previousState;
        previousState = previousStateSchema.parse(parsed);
      } catch {
        res.status(400).json({ success: false, message: 'Invalid previousState payload.' });
        return;
      }
    }

    const stt = await transcribeAudioBuffer({
      buffer: file.buffer,
      mimeType: file.mimetype,
      languageHint
    });

    // Clear reference so audio buffer is not retained
    file.buffer = Buffer.alloc(0);

    if (!stt.available) {
      res.status(200).json({
        success: true,
        data: {
          available: false,
          reason: stt.reason
        }
      });
      return;
    }

    if (!stt.transcript) {
      res.status(422).json({
        success: false,
        message: stt.reason || 'Could not recognize speech from the audio recording.'
      });
      return;
    }

    const extraction = await extractWorkRequestFromSpeech({
      transcript: stt.transcript,
      previousState,
      languageHint
    });

    res.status(200).json({
      success: true,
      data: {
        available: true,
        provider: stt.provider,
        transcript: stt.transcript,
        extraction
      }
    });
  } catch (error) {
    next(error);
  }
};
