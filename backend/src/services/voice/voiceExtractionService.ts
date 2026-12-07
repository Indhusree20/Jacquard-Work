import { z } from 'zod';
import { Service, IService } from '../../models/Service';
import { District } from '../../models/District';
import { ENV } from '../../config/env';
import {
  DetectedSpeechLanguage,
  REMOVED_SERVICE_KEYWORDS,
  THARI_DOMAIN_VOCABULARY,
  detectSpeechLanguage,
  detectSpokenUnits,
  matchDistrictAgainstDatabase,
  normalizeTranscriptForMatching
} from './domainVocabulary';

export interface VoiceDraftState {
  serviceId?: string;
  serviceCode?: string;
  serviceCategory?: string;
  serviceName?: { en: string; ta: string };
  optionKey?: string;
  optionName?: { en: string; ta: string };
  pricingModel?: 'PER_MONAI' | 'PER_SET' | 'PER_INCH' | 'FIXED_AMOUNT';
  inputValue?: number;
  unit?: string;
  district?: string;
  districtTa?: string;
  city?: string;
  preferredDate1?: string;
  preferredDate2?: string;
  notes?: string;
}

export interface VoiceClarificationPrompt {
  field: 'service' | 'option' | 'quantity' | 'district';
  en: string;
  ta: string;
  choices?: Array<{ value: string; labelEn: string; labelTa: string }>;
}

export interface VoiceExtractionResult {
  status: 'READY_TO_CONFIRM' | 'REVIEW_REQUIRED';
  rawTranscript: string;
  normalizedTranscript: string;
  detectedLanguage: DetectedSpeechLanguage;
  extracted: VoiceDraftState;
  missingFields: Array<'service' | 'option' | 'quantity' | 'district'>;
  uncertainFields: string[];
  warnings: Array<{ code: string; en: string; ta: string }>;
  clarification: VoiceClarificationPrompt | null;
  summaryMessage: { en: string; ta: string };
}

const optionalAiCandidateSchema = z.object({
  serviceCategory: z.enum(['BORDER', 'SELF', 'TURNING', 'STAND', 'BOX', 'EMBOSS']).nullable().optional(),
  optionKey: z.string().nullable().optional(),
  quantity: z.number().positive().nullable().optional(),
  unit: z.enum(['MONAI', 'SET', 'INCH', 'FIXED']).nullable().optional(),
  district: z.string().nullable().optional(),
  preferredDate1: z.string().nullable().optional()
});

const escapeWordRegex = (kw: string): boolean | RegExp => {
  if (/^[a-z0-9\s-]+$/i.test(kw)) {
    return new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
  }
  return false;
};

const textMatchesKeyword = (text: string, lowerText: string, kw: string): boolean => {
  const rx = escapeWordRegex(kw);
  if (rx instanceof RegExp) {
    return rx.test(lowerText);
  }
  return text.includes(kw) || lowerText.includes(kw.toLowerCase());
};

const extractQuantityNumbers = (
  normalizedText: string,
  excludeNumbers: number[] = []
): { value: number | null; ambiguous: boolean; invalidNegativeOrZero: boolean } => {
  if (/(?:^|\s)-\d+/.test(normalizedText)) {
    return { value: null, ambiguous: false, invalidNegativeOrZero: true };
  }

  const matches = Array.from(normalizedText.matchAll(/\b(\d+(?:\.\d+)?)\b/g)).map((m) =>
    Number(m[1])
  );

  // Filter out numbers that are clearly option identifiers (120/240 for SELF) or date years (2025-2030)
  const filtered = matches.filter((num) => {
    if (excludeNumbers.includes(num)) return false;
    if (num >= 2024 && num <= 2035) return false;
    return true;
  });

  if (filtered.length === 0) {
    const hadZero = matches.some((n) => n === 0);
    return { value: null, ambiguous: false, invalidNegativeOrZero: hadZero };
  }

  if (filtered.some((n) => n <= 0)) {
    return { value: null, ambiguous: false, invalidNegativeOrZero: true };
  }

  const unique = Array.from(new Set(filtered));
  if (unique.length > 1) {
    return { value: unique[0], ambiguous: true, invalidNegativeOrZero: false };
  }

  return { value: unique[0], ambiguous: false, invalidNegativeOrZero: false };
};

const extractExplicitDate = (normalizedText: string): string | undefined => {
  const isoMatch = normalizedText.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoMatch) return isoMatch[1];

  const lower = normalizedText.toLowerCase();
  if (/\btomorrow\b/.test(lower) || normalizedText.includes('நாளை')) {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  }
  if (/\btoday\b/.test(lower) || normalizedText.includes('இன்று')) {
    return new Date().toISOString().split('T')[0];
  }
  return undefined;
};

const callOptionalAiAssist = async (
  rawTranscript: string,
  activeDistrictNames: string[]
): Promise<z.infer<typeof optionalAiCandidateSchema> | null> => {
  const prompt = `Extract ONLY explicitly stated fields from this Tamil/English/Tanglish Jacquard loom work request.
Never guess missing numbers, never invent a district, never suggest prices, never choose a Master.
Allowed serviceCategory: BORDER, SELF, TURNING, STAND, BOX, EMBOSS.
Allowed optionKey: ONE_SIDE_BORDER, DOUBLE_SIDE_BORDER, 120_KAMBI_SET, 240_KAMBI_SET, ONE_SIDE_TURNING, DOUBLE_SIDE_TURNING, FULL_STAND_FITTING, BOX_ONLY_FITTING, MBO_DESIGN_SETUP.
Allowed unit: MONAI, SET, INCH, FIXED.
Active districts: ${activeDistrictNames.join(', ')}.
Transcript: "${rawTranscript}"
Return strict JSON only with keys: serviceCategory, optionKey, quantity, unit, district, preferredDate1 (null if not explicitly mentioned).`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ENV.VOICE_PROVIDER_TIMEOUT_MS);

  try {
    if (ENV.GEMINI_API_KEY) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
        ENV.GEMINI_API_KEY
      )}`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0,
            responseMimeType: 'application/json'
          }
        })
      });
      if (!resp.ok) return null;
      const json: any = await resp.json();
      const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) return null;
      return optionalAiCandidateSchema.parse(JSON.parse(text));
    }

    if (ENV.OPENAI_API_KEY) {
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ENV.OPENAI_API_KEY}`
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0,
          response_format: { type: 'json_object' },
          messages: [{ role: 'user', content: prompt }]
        })
      });
      if (!resp.ok) return null;
      const json: any = await resp.json();
      const text = json?.choices?.[0]?.message?.content;
      if (!text) return null;
      return optionalAiCandidateSchema.parse(JSON.parse(text));
    }
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }

  return null;
};

export const transcribeAudioBuffer = async (params: {
  buffer: Buffer;
  mimeType: string;
  languageHint?: 'auto' | 'ta' | 'en';
}): Promise<{ available: boolean; transcript?: string; provider?: string; reason?: string }> => {
  if (!ENV.GEMINI_API_KEY && !ENV.OPENAI_API_KEY) {
    return {
      available: false,
      reason: 'Server-side STT API key is not configured. Use browser speech recognition or typed fallback.'
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ENV.VOICE_PROVIDER_TIMEOUT_MS);

  try {
    if (ENV.GEMINI_API_KEY) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
        ENV.GEMINI_API_KEY
      )}`;
      const hintInstruction =
        params.languageHint === 'ta'
          ? 'The speaker is speaking Tamil (possibly with English Jacquard terms).'
          : params.languageHint === 'en'
          ? 'The speaker is speaking English (possibly with Tamil place names).'
          : 'The speaker may speak Tamil, English, or Tamil-English mixed (Tanglish).';

      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `Transcribe this audio verbatim without translating. ${hintInstruction} Preserve Jacquard terms like Border, Monai, Self, Kambi, Set, Turning, Inch, Stand Fitting, Box Fitting, MBO, and Tamil district names. Return ONLY the transcription text.`
                },
                {
                  inlineData: {
                    mimeType: params.mimeType.split(';')[0],
                    data: params.buffer.toString('base64')
                  }
                }
              ]
            }
          ],
          generationConfig: { temperature: 0 }
        })
      });

      if (!resp.ok) {
        return { available: true, reason: `Speech provider returned status ${resp.status}` };
      }
      const json: any = await resp.json();
      const text = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (!text) {
        return { available: true, reason: 'No speech recognized in audio.' };
      }
      return { available: true, transcript: text, provider: 'gemini' };
    }

    if (ENV.OPENAI_API_KEY) {
      const form = new FormData();
      const blob = new Blob([new Uint8Array(params.buffer)], { type: params.mimeType });
      form.append('file', blob, 'voice-input.webm');
      form.append('model', 'whisper-1');
      if (params.languageHint === 'ta') form.append('language', 'ta');
      if (params.languageHint === 'en') form.append('language', 'en');

      const resp = await fetch('https://api.openai.com/v1/audio/transcriptions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${ENV.OPENAI_API_KEY}`
        },
        signal: controller.signal,
        body: form
      });
      if (!resp.ok) {
        return { available: true, reason: `Speech provider returned status ${resp.status}` };
      }
      const json: any = await resp.json();
      const text = json?.text?.trim();
      if (!text) {
        return { available: true, reason: 'No speech recognized in audio.' };
      }
      return { available: true, transcript: text, provider: 'openai' };
    }

    return { available: false, reason: 'No STT provider available.' };
  } catch (err: any) {
    return {
      available: true,
      reason: err?.name === 'AbortError' ? 'Speech recognition timed out.' : 'Speech recognition failed.'
    };
  } finally {
    clearTimeout(timer);
  }
};

export const extractWorkRequestFromSpeech = async (params: {
  transcript: string;
  previousState?: VoiceDraftState;
  languageHint?: 'auto' | 'ta' | 'en';
}): Promise<VoiceExtractionResult> => {
  const rawTranscript = params.transcript.trim();
  const normalizedTranscript = normalizeTranscriptForMatching(rawTranscript);
  const lower = normalizedTranscript.toLowerCase();
  const detectedLanguage = detectSpeechLanguage(rawTranscript);

  const warnings: Array<{ code: string; en: string; ta: string }> = [];
  const uncertainFields = new Set<string>();

  // Start by preserving valid fields from previous conversational turn
  const state: VoiceDraftState = { ...(params.previousState || {}) };

  // Fetch live active services from MongoDB (never invent or include M_POST)
  const activeServices = await Service.find({
    active: true,
    category: { $ne: 'M_POST' }
  }).lean();

  const serviceByCategory = new Map<string, IService>();
  for (const svc of activeServices) {
    serviceByCategory.set(String(svc.category).toUpperCase(), svc as unknown as IService);
  }

  // 0. Guard against removed/discontinued M Post mentions
  const mentionsRemovedMPost = REMOVED_SERVICE_KEYWORDS.some((kw) =>
    textMatchesKeyword(normalizedTranscript, lower, kw)
  );
  if (mentionsRemovedMPost) {
    warnings.push({
      code: 'UNSUPPORTED_SERVICE_M_POST',
      en: 'M Post Service is no longer offered. Please choose Border, Self, Turning, Stand Fitting, Box Fitting, or MBO Service.',
      ta: 'M போஸ்ட் சேவை தற்போது இல்லை. பார்டர், செல்ப், டர்னிங், ஸ்டாண்ட், பாக்ஸ் அல்லது MBO சேவையைத் தேர்வு செய்யவும்.'
    });
  }

  // 1. Match Service Category from Domain Vocabulary
  const matchedCategories: string[] = [];
  for (const vocab of THARI_DOMAIN_VOCABULARY) {
    const hit = vocab.serviceKeywords.some((kw) =>
      textMatchesKeyword(normalizedTranscript, lower, kw)
    );
    if (hit && serviceByCategory.has(vocab.category)) {
      matchedCategories.push(vocab.category);
    }
  }

  let activeCategory = state.serviceCategory;
  if (matchedCategories.length === 1) {
    const newCat = matchedCategories[0];
    if (activeCategory && activeCategory !== newCat) {
      // User explicitly switched service -> reset service-specific option/quantity
      delete state.optionKey;
      delete state.optionName;
      delete state.inputValue;
      delete state.unit;
    }
    activeCategory = newCat;
  } else if (matchedCategories.length > 1) {
    warnings.push({
      code: 'MULTIPLE_SERVICES_DETECTED',
      en: `Multiple services detected (${matchedCategories.join(', ')}). Please clarify or add one service at a time.`,
      ta: `ஒன்றுக்கு மேற்பட்ட சேவைகள் கண்டறியப்பட்டன (${matchedCategories.join(', ')}). ஒரு சேவையாகத் தெளிவுபடுத்தவும்.`
    });
    uncertainFields.add('service');
  }

  if (activeCategory && serviceByCategory.has(activeCategory)) {
    const svc = serviceByCategory.get(activeCategory)!;
    state.serviceId = String(svc._id);
    state.serviceCode = svc.code;
    state.serviceCategory = svc.category;
    state.serviceName = svc.name;
  }

  // 2. Match Service Option within the active Service Category (never across categories!)
  if (state.serviceCategory && serviceByCategory.has(state.serviceCategory)) {
    const svc = serviceByCategory.get(state.serviceCategory)!;
    const vocab = THARI_DOMAIN_VOCABULARY.find((v) => v.category === state.serviceCategory);
    const activeOptions = (svc.options || []).filter((o) => o.active);

    if (activeOptions.length === 1) {
      // Single-option services like Stand Fitting, Box Fitting, MBO Service
      const singleOpt = activeOptions[0];
      state.optionKey = singleOpt.optionKey;
      state.optionName = singleOpt.name;
      state.pricingModel = singleOpt.pricingModel;
      state.unit = singleOpt.pricingModel === 'FIXED_AMOUNT' ? 'Loom' : singleOpt.unit.toUpperCase();
      if (singleOpt.pricingModel === 'FIXED_AMOUNT') {
        state.inputValue = 1;
      }
    } else if (vocab) {
      const hasKambiHint = /\bkambi\b|கம்பி/i.test(normalizedTranscript);
      const shouldCheckOptionMatch = !state.optionKey || hasKambiHint || /[a-zA-Z\u0B80-\u0BFF]/.test(normalizedTranscript);

      if (shouldCheckOptionMatch) {
        const matchedOpts: string[] = [];
        for (const optAlias of vocab.optionAliases) {
          // If SELF option is already selected and user didn't say kambi, skip bare "120"/"240" number re-matching
          const keywordsToTest =
            state.serviceCategory === 'SELF' && state.optionKey && !hasKambiHint
              ? optAlias.keywords.filter((kw) => kw !== '120' && kw !== '240')
              : optAlias.keywords;

          const hit = keywordsToTest.some((kw) =>
            textMatchesKeyword(normalizedTranscript, lower, kw)
          );
          if (hit && activeOptions.some((o) => o.optionKey === optAlias.optionKey)) {
            matchedOpts.push(optAlias.optionKey);
          }
        }

        if (matchedOpts.length === 1) {
          const chosenOpt = activeOptions.find((o) => o.optionKey === matchedOpts[0])!;
          state.optionKey = chosenOpt.optionKey;
          state.optionName = chosenOpt.name;
          state.pricingModel = chosenOpt.pricingModel;
          state.unit = chosenOpt.unit.toUpperCase();
        } else if (matchedOpts.length > 1) {
          uncertainFields.add('option');
          warnings.push({
            code: 'AMBIGUOUS_OPTION',
            en: 'Both options were mentioned. Please confirm which option you prefer.',
            ta: 'இரண்டு வகைகளும் குறிப்பிடப்பட்டுள்ளன. சரியான வகையைத் தேர்வு செய்யவும்.'
          });
        }
      }
    }
  }

  // 3. Match Spoken Units & Quantity with Strict Unit Guardrails
  const spokenUnits = detectSpokenUnits(normalizedTranscript);
  const excludeOptionNumbers =
    state.serviceCategory === 'SELF' ? [120, 240] : [];

  const qtyExtract = extractQuantityNumbers(normalizedTranscript, excludeOptionNumbers);

  if (qtyExtract.invalidNegativeOrZero) {
    uncertainFields.add('quantity');
    warnings.push({
      code: 'INVALID_QUANTITY',
      en: 'Quantity must be a positive number greater than 0.',
      ta: 'அளவு 0-க்கு அதிகமான எண்ணாக இருக்க வேண்டும்.'
    });
  } else if (state.pricingModel !== 'FIXED_AMOUNT') {
    const expectedUnit =
      state.serviceCategory === 'BORDER'
        ? 'MONAI'
        : state.serviceCategory === 'SELF' || state.serviceCategory === 'EMBOSS'
        ? 'SET'
        : state.serviceCategory === 'TURNING'
        ? 'INCH'
        : null;

    if (expectedUnit && spokenUnits.length > 0 && !spokenUnits.includes(expectedUnit)) {
      // Mismatched unit like "Border 500 inches" or "Turning 120 monai"
      uncertainFields.add('quantity');
      warnings.push({
        code: 'UNIT_MISMATCH',
        en: `${state.serviceName?.en || state.serviceCategory} uses ${expectedUnit}, not ${spokenUnits.join('/')}. Please confirm the ${expectedUnit} quantity.`,
        ta: `${state.serviceName?.ta || state.serviceCategory} சேவைக்கு ${expectedUnit} அலகு மட்டுமே பொருந்தும் (${spokenUnits.join('/')} அல்ல). சரியான அளவை உறுதிப்படுத்தவும்.`
      });
    } else if (qtyExtract.value !== null) {
      if (qtyExtract.ambiguous) {
        uncertainFields.add('quantity');
        warnings.push({
          code: 'AMBIGUOUS_QUANTITY',
          en: `Multiple quantities detected. Confirming ${qtyExtract.value} — please edit if needed.`,
          ta: `பல எண்கள் கண்டறியப்பட்டன. ${qtyExtract.value} என எடுக்கப்பட்டுள்ளது — தேவைப்பட்டால் திருத்தவும்.`
        });
      }
      if (state.serviceCategory) {
        state.inputValue = qtyExtract.value;
        if (expectedUnit) {
          state.unit = expectedUnit;
        }
      }
    }
  }

  // 4. Match Active District from MongoDB
  const districtResult = await matchDistrictAgainstDatabase(normalizedTranscript);
  if (districtResult.matchedDistrict) {
    state.district = districtResult.matchedDistrict.name.en;
    state.districtTa = districtResult.matchedDistrict.name.ta;
    if (!state.city) {
      state.city = districtResult.matchedDistrict.name.en;
    }
  } else if (districtResult.inactiveDistrictMatched) {
    uncertainFields.add('district');
    warnings.push({
      code: 'INACTIVE_DISTRICT',
      en: `District "${districtResult.inactiveDistrictMatched.name.en}" is currently inactive. Please choose an active district.`,
      ta: `"${districtResult.inactiveDistrictMatched.name.ta}" மாவட்டம் தற்போது செயலில் இல்லை. செயலில் உள்ள மாவட்டத்தைத் தேர்வு செய்யவும்.`
    });
  } else if (districtResult.ambiguousDistricts.length > 1) {
    uncertainFields.add('district');
    warnings.push({
      code: 'AMBIGUOUS_DISTRICT',
      en: `District is ambiguous (${districtResult.ambiguousDistricts.map((d) => d.name.en).join(', ')}). Please select manually.`,
      ta: 'மாவட்டம் தெளிவாக இல்லை. தயவுசெய்து பட்டியலிலிருந்து தேர்வு செய்யவும்.'
    });
  }

  // 5. Optional explicitly spoken date (never fabricated)
  const explicitDate = extractExplicitDate(normalizedTranscript);
  if (explicitDate) {
    state.preferredDate1 = explicitDate;
  }

  // 6. Optional LLM assist ONLY if configured AND any core field is still missing, then strictly re-validate
  if (
    (ENV.GEMINI_API_KEY || ENV.OPENAI_API_KEY) &&
    (!state.serviceCategory || !state.optionKey || !state.district)
  ) {
    const activeDistrictDocs = await District.find({ active: true }).select('name.en').lean();
    const activeDistricts = activeDistrictDocs.map((d) => d.name.en);
    const aiCandidate = await callOptionalAiAssist(rawTranscript, activeDistricts);
    if (aiCandidate) {
      if (!state.serviceCategory && aiCandidate.serviceCategory && serviceByCategory.has(aiCandidate.serviceCategory)) {
        const svc = serviceByCategory.get(aiCandidate.serviceCategory)!;
        state.serviceId = String(svc._id);
        state.serviceCode = svc.code;
        state.serviceCategory = svc.category;
        state.serviceName = svc.name;
      }
      if (state.serviceCategory && !state.optionKey && aiCandidate.optionKey) {
        const svc = serviceByCategory.get(state.serviceCategory);
        const opt = svc?.options?.find((o) => o.active && o.optionKey === aiCandidate.optionKey);
        if (opt) {
          state.optionKey = opt.optionKey;
          state.optionName = opt.name;
          state.pricingModel = opt.pricingModel;
          state.unit = opt.pricingModel === 'FIXED_AMOUNT' ? 'Loom' : opt.unit.toUpperCase();
          if (opt.pricingModel === 'FIXED_AMOUNT') state.inputValue = 1;
        }
      }
      if (!state.district && aiCandidate.district) {
        const recheck = await matchDistrictAgainstDatabase(aiCandidate.district, aiCandidate.district);
        if (recheck.matchedDistrict) {
          state.district = recheck.matchedDistrict.name.en;
          state.districtTa = recheck.matchedDistrict.name.ta;
          if (!state.city) state.city = recheck.matchedDistrict.name.en;
        }
      }
    }
  }

  // 7. Determine Missing Fields & Conversational Clarification Prompt
  const missingFields: Array<'service' | 'option' | 'quantity' | 'district'> = [];

  if (!state.serviceCategory || !state.serviceId) {
    missingFields.push('service');
  } else {
    if (!state.optionKey) {
      missingFields.push('option');
    }
    if (
      state.pricingModel !== 'FIXED_AMOUNT' &&
      (!state.inputValue || state.inputValue <= 0)
    ) {
      missingFields.push('quantity');
    }
  }

  if (!state.district) {
    missingFields.push('district');
  }

  let clarification: VoiceClarificationPrompt | null = null;
  if (missingFields.includes('service')) {
    clarification = {
      field: 'service',
      en: 'Which Jacquard service do you need? (Border, Self, Turning, Stand Fitting, Box Fitting, or MBO)',
      ta: 'உங்களுக்கு எந்த ஜாக்கார்ட் சேவை வேண்டும்? (பார்டர், செல்ப், டர்னிங், ஸ்டாண்ட், பாக்ஸ் அல்லது MBO)',
      choices: activeServices.map((s) => ({
        value: s.category,
        labelEn: s.name.en,
        labelTa: s.name.ta
      }))
    };
  } else if (missingFields.includes('option')) {
    const svc = serviceByCategory.get(state.serviceCategory!);
    const opts = (svc?.options || []).filter((o) => o.active);
    clarification = {
      field: 'option',
      en:
        opts.length === 2
          ? `Would you like ${opts[0].name.en} or ${opts[1].name.en}?`
          : `Which ${state.serviceName?.en || 'service'} option would you like?`,
      ta:
        opts.length === 2
          ? `உங்களுக்கு ${opts[0].name.ta} வேண்டுமா அல்லது ${opts[1].name.ta} வேண்டுமா?`
          : `எந்த ${state.serviceName?.ta || 'சேவை'} வகை வேண்டும்?`,
      choices: opts.map((o) => ({
        value: o.optionKey,
        labelEn: o.name.en,
        labelTa: o.name.ta
      }))
    };
  } else if (missingFields.includes('quantity')) {
    const unitEn = state.unit || 'units';
    const unitTa =
      unitEn === 'MONAI'
        ? 'மோனை'
        : unitEn === 'SET'
        ? 'செட்'
        : unitEn === 'INCH'
        ? 'இன்ச்'
        : 'அலகுகள்';
    clarification = {
      field: 'quantity',
      en: `How many ${unitEn === 'MONAI' ? 'Monai' : unitEn === 'SET' ? 'Sets' : unitEn === 'INCH' ? 'Inches' : unitEn}?`,
      ta: `எத்தனை ${unitTa} வேண்டும்?`
    };
  } else if (missingFields.includes('district')) {
    clarification = {
      field: 'district',
      en: 'Which district?',
      ta: 'எந்த மாவட்டம்?'
    };
  }

  const ready = missingFields.length === 0 && uncertainFields.size === 0;

  const summaryMessage = ready
    ? {
        en: `Your ${state.optionName?.en || state.serviceName?.en} request${
          state.pricingModel !== 'FIXED_AMOUNT' && state.inputValue
            ? ` with ${state.inputValue} ${state.unit}`
            : ''
        } in ${state.district} is ready for review.`,
        ta: `${state.districtTa || state.district} மாவட்டத்தில் உங்கள் ${
          state.optionName?.ta || state.serviceName?.ta
        }${
          state.pricingModel !== 'FIXED_AMOUNT' && state.inputValue
            ? ` (${state.inputValue} ${state.unit})`
            : ''
        } கோரிக்கை சரிபார்ப்பிற்குத் தயாராக உள்ளது.`
      }
    : {
        en: clarification?.en || 'Please review the extracted details below.',
        ta: clarification?.ta || 'கீழே பிரித்தெடுக்கப்பட்ட விவரங்களைச் சரிபார்க்கவும்.'
      };

  return {
    status: ready ? 'READY_TO_CONFIRM' : 'REVIEW_REQUIRED',
    rawTranscript,
    normalizedTranscript,
    detectedLanguage,
    extracted: state,
    missingFields,
    uncertainFields: Array.from(uncertainFields),
    warnings,
    clarification,
    summaryMessage
  };
};
