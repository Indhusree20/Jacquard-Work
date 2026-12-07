import { apiClient } from './client';

export type DetectedSpeechLanguage = 'ta' | 'en' | 'tanglish' | 'unknown';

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

export const voiceApi = {
  getVocabulary: async () => {
    const res = await apiClient.get<{
      success: boolean;
      data: {
        services: any[];
        districts: Array<{ _id: string; name: { en: string; ta: string }; code: string }>;
        serverSttAvailable: boolean;
      };
    }>('/voice/vocabulary');
    return res.data;
  },

  extractFromTranscript: async (payload: {
    transcript: string;
    previousState?: VoiceDraftState;
    languageHint?: 'auto' | 'ta' | 'en';
  }) => {
    const res = await apiClient.post<{
      success: boolean;
      data: VoiceExtractionResult;
    }>('/voice/extract', payload);
    return res.data;
  },

  transcribeAudio: async (params: {
    audioBlob: Blob;
    languageHint?: 'auto' | 'ta' | 'en';
    previousState?: VoiceDraftState;
    consent: boolean;
  }) => {
    const formData = new FormData();
    formData.append('audio', params.audioBlob, 'voice-recording.webm');
    formData.append('languageHint', params.languageHint || 'auto');
    formData.append('consent', String(params.consent));
    if (params.previousState) {
      formData.append('previousState', JSON.stringify(params.previousState));
    }

    const res = await apiClient.post<{
      success: boolean;
      data: {
        available: boolean;
        provider?: string;
        transcript?: string;
        extraction?: VoiceExtractionResult;
        reason?: string;
      };
    }>('/voice/transcribe', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return res.data;
  }
};
