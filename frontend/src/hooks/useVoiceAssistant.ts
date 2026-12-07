import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DetectedSpeechLanguage,
  VoiceDraftState,
  VoiceExtractionResult,
  voiceApi
} from '../api/voiceApi';

export type VoiceInteractionState =
  | 'IDLE'
  | 'REQUESTING_MICROPHONE_PERMISSION'
  | 'LISTENING'
  | 'PROCESSING_AUDIO'
  | 'EXTRACTING_FIELDS'
  | 'REVIEW_REQUIRED'
  | 'READY_TO_CONFIRM'
  | 'ERROR';

export type SpeechLangChoice = 'auto' | 'ta' | 'en';

export interface VoiceErrorInfo {
  code:
    | 'PERMISSION_DENIED'
    | 'MICROPHONE_UNAVAILABLE'
    | 'UNSUPPORTED_BROWSER'
    | 'NO_SPEECH'
    | 'NETWORK_ERROR'
    | 'EXTRACTION_FAILED';
  en: string;
  ta: string;
}

const getSpeechRecognitionCtor = (): any => {
  if (typeof window === 'undefined') return null;
  return (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null;
};

export const useVoiceAssistant = (uiLanguage: 'en' | 'ta') => {
  const [state, setState] = useState<VoiceInteractionState>('IDLE');
  const [languageChoice, setLanguageChoice] = useState<SpeechLangChoice>('auto');
  const [liveTranscript, setLiveTranscript] = useState<string>('');
  const [interimTranscript, setInterimTranscript] = useState<string>('');
  const [detectedLanguage, setDetectedLanguage] = useState<DetectedSpeechLanguage>('unknown');
  const [extraction, setExtraction] = useState<VoiceExtractionResult | null>(null);
  const [draft, setDraft] = useState<VoiceDraftState>({});
  const [errorInfo, setErrorInfo] = useState<VoiceErrorInfo | null>(null);
  const [waveformLevels, setWaveformLevels] = useState<number[]>(Array(16).fill(12));
  const [serverSttAvailable, setServerSttAvailable] = useState<boolean>(false);
  const [activeDistricts, setActiveDistricts] = useState<
    Array<{ _id: string; name: { en: string; ta: string }; code: string }>
  >([]);
  const [audioConsent, setAudioConsent] = useState<boolean>(true);

  const isSpeechApiSupported = Boolean(getSpeechRecognitionCtor());
  const isMediaRecorderSupported =
    typeof window !== 'undefined' &&
    Boolean(navigator?.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined';

  const recognitionRef = useRef<any>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const cancelledRef = useRef<boolean>(false);
  const transcriptAccRef = useRef<string>('');
  const interimAccRef = useRef<string>('');
  const draftRef = useRef<VoiceDraftState>({});

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  useEffect(() => {
    const loadVocab = async () => {
      try {
        const res = await voiceApi.getVocabulary();
        if (res.success && res.data) {
          setServerSttAvailable(Boolean(res.data.serverSttAvailable));
          setActiveDistricts(res.data.districts || []);
        }
      } catch {
        // Non-fatal; districts also loaded by LocationMapPicker
      }
    };
    loadVocab();
  }, []);

  const stopAudioMonitoring = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    setWaveformLevels(Array(16).fill(12));
  }, []);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      stopAudioMonitoring();
    };
  }, [stopAudioMonitoring]);

  const extractTranscript = useCallback(
    async (text: string, overridePrevious?: VoiceDraftState) => {
      const clean = text.trim();
      if (!clean) {
        setState('ERROR');
        setErrorInfo({
          code: 'NO_SPEECH',
          en: 'No speech was detected. Please try speaking again or type your request below.',
          ta: 'குரல் எதுவும் கண்டறியப்படவில்லை. மீண்டும் பேசவும் அல்லது கீழே தட்டச்சு செய்யவும்.'
        });
        return;
      }

      setState('EXTRACTING_FIELDS');
      setErrorInfo(null);

      try {
        const res = await voiceApi.extractFromTranscript({
          transcript: clean,
          previousState: overridePrevious !== undefined ? overridePrevious : draftRef.current,
          languageHint: languageChoice
        });

        if (res.success && res.data) {
          setExtraction(res.data);
          setDraft(res.data.extracted);
          setDetectedLanguage(res.data.detectedLanguage);
          setState(res.data.status);
        } else {
          setState('ERROR');
          setErrorInfo({
            code: 'EXTRACTION_FAILED',
            en: 'Could not extract fields from speech. Please edit manually or try again.',
            ta: 'பேச்சிலிருந்து விவரங்களைப் பிரித்தெடுக்க முடியவில்லை. கைமுறையாகத் திருத்தவும்.'
          });
        }
      } catch (err: any) {
        setState('ERROR');
        const isNetwork = !err.response;
        setErrorInfo({
          code: isNetwork ? 'NETWORK_ERROR' : 'EXTRACTION_FAILED',
          en: isNetwork
            ? 'Network interruption while analyzing speech. Your transcript is preserved below.'
            : err.response?.data?.message || 'Unable to process voice extraction.',
          ta: isNetwork
            ? 'இணைய இணைப்பில் இடையூறு. உங்கள் பேச்சு உரை பாதுகாக்கப்பட்டுள்ளது; மீண்டும் முயற்சிக்கவும்.'
            : err.response?.data?.message || 'குரல் பகுப்பாய்வில் பிழை ஏற்பட்டது.'
        });
      }
    },
    [languageChoice]
  );

  const startWaveform = (stream: MediaStream) => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      audioContextRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const updateBars = () => {
        analyser.getByteFrequencyData(dataArray);
        const bars: number[] = [];
        for (let i = 0; i < 16; i++) {
          const val = dataArray[i % dataArray.length] || 0;
          bars.push(Math.max(12, Math.min(100, Math.round((val / 255) * 100))));
        }
        setWaveformLevels(bars);
        rafRef.current = requestAnimationFrame(updateBars);
      };
      updateBars();
    } catch {
      // Waveform is non-critical visual enhancement
    }
  };

  const startListening = useCallback(async () => {
    if (!isSpeechApiSupported && !(isMediaRecorderSupported && serverSttAvailable)) {
      setState('ERROR');
      setErrorInfo({
        code: 'UNSUPPORTED_BROWSER',
        en: 'Live speech recognition is not supported in this browser (try Chrome or Edge), or type your Tamil/English request directly below.',
        ta: 'இந்த உலாவியில் நேரடி குரல் அங்கீகாரம் இல்லை (Chrome/Edge பயன்படுத்தவும்) அல்லது கீழே தட்டச்சு செய்யவும்.'
      });
      return;
    }

    cancelledRef.current = false;
    setErrorInfo(null);
    setInterimTranscript('');
    transcriptAccRef.current = '';
    interimAccRef.current = '';
    setState('REQUESTING_MICROPHONE_PERMISSION');

    let stream: MediaStream | null = null;
    try {
      if (navigator?.mediaDevices?.getUserMedia) {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        startWaveform(stream);
      }
    } catch (permErr: any) {
      stopAudioMonitoring();
      const denied =
        permErr?.name === 'NotAllowedError' || permErr?.name === 'PermissionDeniedError';
      setState('ERROR');
      setErrorInfo({
        code: denied ? 'PERMISSION_DENIED' : 'MICROPHONE_UNAVAILABLE',
        en: denied
          ? 'Microphone permission was denied. Allow microphone access in browser settings or type your request below.'
          : 'No microphone was detected or it is busy in another app. You can type your request below.',
        ta: denied
          ? 'மைக்ரோஃபோன் அனுமதி மறுக்கப்பட்டது. உலாவி அமைப்பில் அனுமதி அளிக்கவும் அல்லது கீழே தட்டச்சு செய்யவும்.'
          : 'மைக்ரோஃபோன் கிடைக்கவில்லை. கீழே தட்டச்சு செய்து தொடரலாம்.'
      });
      return;
    }

    // If browser lacks SpeechRecognition, use MediaRecorder + server STT
    const SpeechRec = getSpeechRecognitionCtor();
    if (!SpeechRec && stream && serverSttAvailable) {
      if (!audioConsent) {
        stopAudioMonitoring();
        setState('ERROR');
        setErrorInfo({
          code: 'PERMISSION_DENIED',
          en: 'Please enable audio processing consent before recording.',
          ta: 'பதிவு செய்வதற்கு முன் குரல் செயலாக்க ஒப்புதலை இயக்கவும்.'
        });
        return;
      }

      audioChunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stopAudioMonitoring();
        if (cancelledRef.current) {
          setState(Object.keys(draftRef.current).length > 0 ? 'REVIEW_REQUIRED' : 'IDLE');
          return;
        }
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        audioChunksRef.current = [];
        setState('PROCESSING_AUDIO');
        try {
          const sttRes = await voiceApi.transcribeAudio({
            audioBlob: blob,
            languageHint: languageChoice,
            previousState: draftRef.current,
            consent: audioConsent
          });
          if (sttRes.success && sttRes.data?.transcript && sttRes.data?.extraction) {
            setLiveTranscript(sttRes.data.transcript);
            setExtraction(sttRes.data.extraction);
            setDraft(sttRes.data.extraction.extracted);
            setDetectedLanguage(sttRes.data.extraction.detectedLanguage);
            setState(sttRes.data.extraction.status);
          } else {
            setState('ERROR');
            setErrorInfo({
              code: 'EXTRACTION_FAILED',
              en: sttRes.data?.reason || 'Could not transcribe audio. Try typing below.',
              ta: 'ஒலியை உரையாக மாற்ற முடியவில்லை. கீழே தட்டச்சு செய்யவும்.'
            });
          }
        } catch {
          setState('ERROR');
          setErrorInfo({
            code: 'NETWORK_ERROR',
            en: 'Failed to send audio to speech service.',
            ta: 'குரல் சேவையுடன் இணைப்பதில் பிழை ஏற்பட்டது.'
          });
        }
      };
      recorder.start();
      setState('LISTENING');
      return;
    }

    // Primary: Browser Web Speech API with Tamil/English support
    try {
      const recognition = new SpeechRec();
      recognitionRef.current = recognition;
      const targetLang =
        languageChoice === 'ta'
          ? 'ta-IN'
          : languageChoice === 'en'
          ? 'en-IN'
          : uiLanguage === 'ta'
          ? 'ta-IN'
          : 'en-IN';

      recognition.lang = targetLang;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setState('LISTENING');
      };

      recognition.onresult = (event: any) => {
        let finalSeg = '';
        let interimSeg = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          if (res.isFinal) {
            finalSeg += `${res[0].transcript} `;
          } else {
            interimSeg += res[0].transcript;
          }
        }
        if (finalSeg) {
          transcriptAccRef.current = `${transcriptAccRef.current} ${finalSeg}`.trim();
          setLiveTranscript(transcriptAccRef.current);
        }
        interimAccRef.current = interimSeg;
        setInterimTranscript(interimSeg);
      };

      recognition.onerror = (event: any) => {
        stopAudioMonitoring();
        if (cancelledRef.current) return;

        const errType = event?.error;
        if (errType === 'not-allowed' || errType === 'service-not-allowed') {
          setState('ERROR');
          setErrorInfo({
            code: 'PERMISSION_DENIED',
            en: 'Microphone permission denied. Allow mic access or type below.',
            ta: 'மைக்ரோஃபோன் அனுமதி மறுக்கப்பட்டது. கீழே தட்டச்சு செய்யலாம்.'
          });
        } else if (errType === 'network') {
          setState('ERROR');
          setErrorInfo({
            code: 'NETWORK_ERROR',
            en: 'Speech service network error. Check connection or type your request below.',
            ta: 'பேச்சு அங்கீகார இணையப் பிழை. இணைப்பைச் சரிபார்க்கவும் அல்லது தட்டச்சு செய்யவும்.'
          });
        } else if (errType === 'no-speech') {
          setState('ERROR');
          setErrorInfo({
            code: 'NO_SPEECH',
            en: 'No speech detected. Speak clearly near the microphone and try again.',
            ta: 'குரல் கேட்கவில்லை. மைக்ரோஃபோனுக்கு அருகில் தெளிவாகப் பேசி மீண்டும் முயலவும்.'
          });
        } else if (errType !== 'aborted') {
          setState('ERROR');
          setErrorInfo({
            code: 'EXTRACTION_FAILED',
            en: `Speech recognition stopped (${errType}). You can edit or type your request below.`,
            ta: `பேச்சு அங்கீகாரம் நிறுத்தப்பட்டது (${errType}). கீழே தட்டச்சு செய்யலாம்.`
          });
        }
      };

      recognition.onend = () => {
        stopAudioMonitoring();
        if (cancelledRef.current) {
          setState(Object.keys(draftRef.current).length > 0 ? 'REVIEW_REQUIRED' : 'IDLE');
          return;
        }
        const combined = `${transcriptAccRef.current} ${interimAccRef.current}`.trim();
        if (combined) {
          setLiveTranscript(combined);
          interimAccRef.current = '';
          setInterimTranscript('');
          setState('PROCESSING_AUDIO');
          extractTranscript(combined);
        } else {
          setState((prev) => (prev === 'ERROR' ? 'ERROR' : 'IDLE'));
        }
      };

      recognition.start();
    } catch {
      stopAudioMonitoring();
      setState('ERROR');
      setErrorInfo({
        code: 'UNSUPPORTED_BROWSER',
        en: 'Could not start browser speech recognition. Type your Tamil/English request below.',
        ta: 'உலாவி குரல் அங்கீகாரத்தைத் தொடங்க முடியவில்லை. கீழே தட்டச்சு செய்யவும்.'
      });
    }
  }, [
    audioConsent,
    extractTranscript,
    interimTranscript,
    isMediaRecorderSupported,
    isSpeechApiSupported,
    languageChoice,
    serverSttAvailable,
    stopAudioMonitoring,
    uiLanguage
  ]);

  const stopAndProcess = useCallback(() => {
    cancelledRef.current = false;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    stopAudioMonitoring();
  }, [stopAudioMonitoring]);

  const cancelRecording = useCallback(() => {
    cancelledRef.current = true;
    setInterimTranscript('');
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    stopAudioMonitoring();
    setState(Object.keys(draftRef.current).length > 0 ? 'REVIEW_REQUIRED' : 'IDLE');
  }, [stopAudioMonitoring]);

  const updateDraftField = useCallback(
    (patch: Partial<VoiceDraftState>) => {
      setDraft((prev) => {
        const next = { ...prev, ...patch };
        const hasCore =
          Boolean(next.serviceCategory) &&
          Boolean(next.optionKey) &&
          Boolean(next.district) &&
          (next.pricingModel === 'FIXED_AMOUNT' || Boolean(next.inputValue && next.inputValue > 0));
        setState(hasCore ? 'READY_TO_CONFIRM' : 'REVIEW_REQUIRED');
        return next;
      });
    },
    []
  );

  const resetAssistant = useCallback(() => {
    cancelRecording();
    setLiveTranscript('');
    setInterimTranscript('');
    setDetectedLanguage('unknown');
    setExtraction(null);
    setDraft({});
    setErrorInfo(null);
    setState('IDLE');
  }, [cancelRecording]);

  return {
    state,
    languageChoice,
    setLanguageChoice,
    liveTranscript,
    setLiveTranscript,
    interimTranscript,
    detectedLanguage,
    extraction,
    draft,
    errorInfo,
    waveformLevels,
    isSpeechApiSupported,
    serverSttAvailable,
    activeDistricts,
    audioConsent,
    setAudioConsent,
    startListening,
    stopAndProcess,
    cancelRecording,
    extractTranscript,
    updateDraftField,
    resetAssistant
  };
};
