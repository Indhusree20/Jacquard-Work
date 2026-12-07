import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { IService } from '../../types';
import { VoiceDraftState } from '../../api/voiceApi';
import { SpeechLangChoice, useVoiceAssistant } from '../../hooks/useVoiceAssistant';
import { Card, CardContent } from '../ui/Card';
import { Button } from '../ui/Button';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Globe,
  Loader2,
  Mic,
  MicOff,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Square,
  Volume2,
  X
} from 'lucide-react';

interface VoiceAssistantPanelProps {
  services: IService[];
  onConfirmExtracted: (extracted: VoiceDraftState, rawTranscript: string) => void;
  onSwitchToManual: () => void;
}

export const VoiceAssistantPanel: React.FC<VoiceAssistantPanelProps> = ({
  services,
  onConfirmExtracted,
  onSwitchToManual
}) => {
  const { language, t } = useLanguage();
  const {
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
  } = useVoiceAssistant(language);

  const selectedService = services.find(
    (s) => s._id === draft.serviceId || s.category === draft.serviceCategory
  );
  const selectedOptions = (selectedService?.options || []).filter((o) => o.active);
  const selectedOption = selectedOptions.find((o) => o.optionKey === draft.optionKey);

  const stateLabels: Record<string, { en: string; ta: string }> = {
    IDLE: { en: 'Ready to listen', ta: 'பேசத் தயார்' },
    REQUESTING_MICROPHONE_PERMISSION: {
      en: 'Requesting microphone permission...',
      ta: 'மைக்ரோஃபோன் அனுமதி கோரப்படுகிறது...'
    },
    LISTENING: { en: 'Listening... Speak naturally', ta: 'கேட்டுக்கொண்டிருக்கிறது... பேசவும்' },
    PROCESSING_AUDIO: { en: 'Processing your audio...', ta: 'குரல் செயலாக்கப்படுகிறது...' },
    EXTRACTING_FIELDS: {
      en: 'Extracting Jacquard work details...',
      ta: 'வேலை விவரங்கள் பிரித்தெடுக்கப்படுகின்றன...'
    },
    REVIEW_REQUIRED: {
      en: 'Clarification or review needed',
      ta: 'தெளிவுபடுத்தல் / சரிபார்ப்பு தேவை'
    },
    READY_TO_CONFIRM: {
      en: 'Ready to review & apply to form',
      ta: 'படிவத்தில் சேர்க்கத் தயார்'
    },
    ERROR: { en: 'Attention needed', ta: 'கவனம் தேவை' }
  };

  const detectedLangLabel = () => {
    if (detectedLanguage === 'ta') return language === 'ta' ? 'தமிழ் (Tamil)' : 'Tamil (தமிழ்)';
    if (detectedLanguage === 'en') return 'English';
    if (detectedLanguage === 'tanglish')
      return language === 'ta' ? 'தமிழ் + ஆங்கிலம் (Tanglish)' : 'Tanglish (Tamil + English)';
    return language === 'ta' ? 'தானியங்கி' : 'Auto Detect';
  };

  const handleManualServiceSelect = (serviceId: string) => {
    const svc = services.find((s) => s._id === serviceId);
    if (!svc) return;
    const activeOpts = (svc.options || []).filter((o) => o.active);
    const singleOpt = activeOpts.length === 1 ? activeOpts[0] : undefined;
    updateDraftField({
      serviceId: svc._id,
      serviceCode: svc.code,
      serviceCategory: svc.category,
      serviceName: svc.name,
      optionKey: singleOpt?.optionKey,
      optionName: singleOpt?.name,
      pricingModel: singleOpt?.pricingModel,
      unit: singleOpt
        ? singleOpt.pricingModel === 'FIXED_AMOUNT'
          ? 'Loom'
          : singleOpt.unit.toUpperCase()
        : undefined,
      inputValue: singleOpt?.pricingModel === 'FIXED_AMOUNT' ? 1 : undefined
    });
  };

  const handleManualOptionSelect = (optionKey: string) => {
    const opt = selectedOptions.find((o) => o.optionKey === optionKey);
    if (!opt) return;
    updateDraftField({
      optionKey: opt.optionKey,
      optionName: opt.name,
      pricingModel: opt.pricingModel,
      unit: opt.pricingModel === 'FIXED_AMOUNT' ? 'Loom' : opt.unit.toUpperCase(),
      inputValue: opt.pricingModel === 'FIXED_AMOUNT' ? 1 : draft.inputValue
    });
  };

  const handleClarificationChoice = (value: string) => {
    if (!extraction?.clarification) return;
    if (extraction.clarification.field === 'service') {
      const svc = services.find((s) => s.category === value);
      if (svc) handleManualServiceSelect(svc._id);
    } else if (extraction.clarification.field === 'option') {
      handleManualOptionSelect(value);
    }
  };

  const isListening = state === 'LISTENING';
  const isBusy =
    state === 'REQUESTING_MICROPHONE_PERMISSION' ||
    state === 'PROCESSING_AUDIO' ||
    state === 'EXTRACTING_FIELDS';

  const canConfirm = Boolean(
    draft.serviceId &&
      draft.optionKey &&
      draft.district &&
      (draft.pricingModel === 'FIXED_AMOUNT' || (draft.inputValue && draft.inputValue > 0))
  );

  return (
    <Card className="border-ochre-300/90 dark:border-amber-500/30 bg-gradient-to-br from-thari-silk via-white to-ochre-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/30 shadow-craft overflow-hidden">
      <CardContent className="p-5 sm:p-7 space-y-6">
        {/* Top Bar: Language Mode & Status Pill */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-loom-200/80 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-madder-800 text-white text-[11px] font-black shadow-2xs">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>{t('voice.badge', language === 'ta' ? 'தறி குரல் உதவியாளர்' : 'Thari Voice Assistant')}</span>
            </span>
            <span
              data-testid="voice-state-indicator"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                isListening
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                  : state === 'ERROR'
                  ? 'bg-red-50 dark:bg-red-950/50 text-red-800 dark:text-red-300 border-red-200 dark:border-red-800'
                  : 'bg-loom-50 dark:bg-slate-800 text-loom-800 dark:text-slate-300 border-loom-200 dark:border-slate-700'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isListening
                    ? 'bg-emerald-500 animate-ping'
                    : isBusy
                    ? 'bg-amber-500 animate-pulse'
                    : state === 'ERROR'
                    ? 'bg-red-500'
                    : 'bg-loom-500'
                }`}
              />
              <span>{stateLabels[state]?.[language] || stateLabels[state]?.en}</span>
            </span>
          </div>

          {/* Speech Language Selector */}
          <div className="flex items-center gap-1.5 bg-loom-50 dark:bg-slate-800 p-1 rounded-xl border border-loom-200 dark:border-slate-700 self-start sm:self-auto">
            <Globe className="w-3.5 h-3.5 text-loom-600 dark:text-slate-400 ml-1.5" />
            {(
              [
                { key: 'auto', en: 'Auto', ta: 'தானியங்கி' },
                { key: 'ta', en: 'தமிழ்', ta: 'தமிழ்' },
                { key: 'en', en: 'English', ta: 'ஆங்கிலம்' }
              ] as Array<{ key: SpeechLangChoice; en: string; ta: string }>
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setLanguageChoice(opt.key)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  languageChoice === opt.key
                    ? 'bg-[#561C24] text-[#E8D8C4] shadow-2xs'
                    : 'text-[#561C24] dark:text-[#E8D8C4] hover:bg-[#E8D8C4]/80 dark:hover:bg-[#561C24]'
                }`}
              >
                {language === 'ta' ? opt.ta : opt.en}
              </button>
            ))}
          </div>
        </div>

        {/* Central Heritage Microphone Stage */}
        <div className="rounded-2xl border border-loom-200 dark:border-slate-700 bg-white/90 dark:bg-slate-950/60 p-6 sm:p-8 text-center space-y-5 relative overflow-hidden">
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
              {isListening
                ? language === 'ta'
                  ? 'கேட்டுக்கொண்டிருக்கிறது... தமிழ் அல்லது ஆங்கிலத்தில் பேசுங்கள்'
                  : 'Listening... Speak in Tamil, English, or Tanglish'
                : isBusy
                ? language === 'ta'
                  ? 'உங்கள் கோரிக்கை செயலாக்கப்படுகிறது...'
                  : 'Processing Your Request...'
                : language === 'ta'
                ? 'உங்கள் தறி வேலை கோரிக்கையைப் பேசுங்கள்'
                : 'Speak Your Jacquard Work Request'}
            </h3>
            <p className="text-xs text-loom-700 dark:text-slate-400 max-w-xl mx-auto">
              {language === 'ta'
                ? 'உதாரணம்: "எனக்கு டபுள் சைடு பார்டர் வேலை வேண்டும், 500 மோனை, கோயம்புத்தூர் மாவட்டம்"'
                : 'Example: "Enakku double side border work venum, 500 Monai, Coimbatore district"'}
            </p>
          </div>

          {/* Mic Orb + Waveform */}
          <div className="flex flex-col items-center justify-center gap-4">
            <div className="relative flex items-center justify-center">
              {isListening && (
                <span className="absolute w-28 h-28 rounded-full bg-madder-500/15 animate-ping pointer-events-none" />
              )}
              <button
                type="button"
                disabled={isBusy}
                onClick={isListening ? stopAndProcess : startListening}
                aria-label={isListening ? 'Stop recording' : 'Start speaking'}
                className={`relative z-10 w-20 h-20 rounded-full flex items-center justify-center shadow-craft-md transition-all cursor-pointer ${
                  isListening
                    ? 'bg-madder-700 hover:bg-madder-800 text-white ring-4 ring-madder-200 dark:ring-red-900/50'
                    : isBusy
                    ? 'bg-ochre-600 text-white cursor-wait'
                    : 'bg-gradient-to-br from-madder-800 to-loom-800 hover:from-madder-900 hover:to-loom-900 text-amber-200 ring-4 ring-ochre-100 dark:ring-amber-950/50'
                }`}
              >
                {isBusy ? (
                  <Loader2 className="w-8 h-8 animate-spin" />
                ) : isListening ? (
                  <Square className="w-7 h-7 fill-white" />
                ) : (
                  <Mic className="w-8 h-8" />
                )}
              </button>
            </div>

            {/* Audio Activity Waveform Bars */}
            <div className="flex items-end justify-center gap-1 h-9 px-4" aria-hidden="true">
              {waveformLevels.map((lvl, idx) => (
                <span
                  key={idx}
                  style={{ height: `${isListening ? lvl : 14}%` }}
                  className={`w-1.5 rounded-full transition-all duration-100 ${
                    isListening
                      ? 'bg-gradient-to-t from-madder-700 to-ochre-500'
                      : 'bg-loom-200 dark:bg-slate-700'
                  }`}
                />
              ))}
            </div>

            {/* Action Buttons under Mic */}
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {!isListening ? (
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  disabled={isBusy}
                  onClick={startListening}
                  icon={<Mic className="w-4 h-4" />}
                >
                  {language === 'ta' ? 'பேசத் தொடங்குங்கள்' : 'Start Speaking'}
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    onClick={stopAndProcess}
                    icon={<CheckCircle2 className="w-4 h-4" />}
                  >
                    {language === 'ta' ? 'நிறுத்தி பகுப்பாய்வு செய்' : 'Done Speaking'}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={cancelRecording}
                    icon={<X className="w-4 h-4" />}
                  >
                    {language === 'ta' ? 'பதிவை ரத்து செய்' : 'Cancel Recording'}
                  </Button>
                </>
              )}
            </div>
          </div>

          {/* Browser support & consent notice */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2 text-[11px] text-loom-700 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              {language === 'ta'
                ? 'பதிவு நிறுத்தப்பட்டதும் மைக்ரோஃபோன் உடனடியாக மூடப்படும்.'
                : 'Microphone stops immediately after recording; audio is not stored permanently.'}
            </span>
            {serverSttAvailable && (
              <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold">
                <input
                  type="checkbox"
                  checked={audioConsent}
                  onChange={(e) => setAudioConsent(e.target.checked)}
                  className="rounded text-madder-800"
                />
                <span>
                  {language === 'ta'
                    ? 'குரல் செயலாக்கத்திற்கு ஒப்புதல்'
                    : 'Allow cloud speech fallback'}
                </span>
              </label>
            )}
          </div>

          {!isSpeechApiSupported && !serverSttAvailable && (
            <div className="p-3 rounded-xl bg-ochre-50 dark:bg-amber-950/30 border border-ochre-200 dark:border-amber-800 text-xs text-ochre-900 dark:text-amber-300 flex items-center justify-center gap-2">
              <MicOff className="w-4 h-4 shrink-0" />
              <span>
                {language === 'ta'
                  ? 'இந்த உலாவியில் நேரடி மைக் அங்கீகாரம் இல்லை. கீழே உள்ள பெட்டியில் தமிழ்/ஆங்கிலத்தில் தட்டச்சு செய்து பிரித்தெடுக்கலாம்.'
                  : 'Browser Web Speech is unavailable here. You can type your Tamil/English/Tanglish request below to extract fields.'}
              </span>
            </div>
          )}
        </div>

        {/* Error Recovery Banner */}
        {errorInfo && (
          <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-800 dark:text-red-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">{errorInfo[language] || errorInfo.en}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={startListening}
                icon={<RefreshCw className="w-3.5 h-3.5" />}
              >
                {language === 'ta' ? 'மீண்டும் முயற்சிக்கவும்' : 'Try Again'}
              </Button>
              <Button type="button" size="xs" variant="secondary" onClick={onSwitchToManual}>
                {language === 'ta' ? 'கைமுறை படிவம்' : 'Manual Entry'}
              </Button>
            </div>
          </div>
        )}

        {/* Live & Editable Transcription */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-extrabold uppercase tracking-wider text-loom-800 dark:text-slate-300 flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5 text-madder-800 dark:text-amber-400" />
              <span>
                {language === 'ta' ? 'நேரலை பேச்சு உரை (திருத்தலாம்)' : 'Live Transcription (Editable)'}
              </span>
            </label>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-loom-100 dark:bg-slate-800 text-loom-800 dark:text-amber-300 border border-loom-200 dark:border-slate-700">
              {detectedLangLabel()}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <textarea
              rows={2}
              value={isListening && interimTranscript ? `${liveTranscript} ${interimTranscript}`.trim() : liveTranscript}
              onChange={(e) => setLiveTranscript(e.target.value)}
              placeholder={
                language === 'ta'
                  ? 'பேசிய உரை இங்கு தோன்றும் (அல்லது தமிழ் / ஆங்கிலத்தில் தட்டச்சு செய்யவும்)...'
                  : 'Your spoken Tamil, English, or Tanglish text appears here (or type/correct directly)...'
              }
              className="flex-1 rounded-xl border border-loom-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-madder-600/20"
            />
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={isBusy || !liveTranscript.trim()}
              onClick={() => extractTranscript(liveTranscript)}
              className="sm:self-end shrink-0"
              icon={<Sparkles className="w-3.5 h-3.5" />}
            >
              {language === 'ta' ? 'விவரங்களைப் பிரித்தெடு' : 'Extract Details'}
            </Button>
          </div>
        </div>

        {/* Conversational Clarification Prompt */}
        {extraction?.clarification && (
          <div className="p-4 rounded-2xl bg-ochre-50/90 dark:bg-amber-950/30 border border-ochre-300 dark:border-amber-700 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-ochre-900 dark:text-amber-300 block">
                  {language === 'ta' ? 'கூடுதல் தகவல் தேவை' : 'Clarification Question'}
                </span>
                <p className="text-sm font-black text-slate-900 dark:text-white mt-0.5">
                  {extraction.clarification[language] || extraction.clarification.en}
                </p>
              </div>
              <Button
                type="button"
                size="xs"
                variant="primary"
                onClick={startListening}
                disabled={isBusy || isListening}
                icon={<Mic className="w-3.5 h-3.5" />}
              >
                {language === 'ta' ? 'குரலில் பதில்' : 'Reply by Voice'}
              </Button>
            </div>

            {extraction.clarification.choices && extraction.clarification.choices.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {extraction.clarification.choices.map((ch) => (
                  <button
                    key={ch.value}
                    type="button"
                    onClick={() => handleClarificationChoice(ch.value)}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 border border-ochre-300 dark:border-amber-700 text-slate-900 dark:text-slate-100 hover:bg-madder-800 hover:text-white hover:border-madder-800 transition-colors cursor-pointer"
                  >
                    {language === 'ta' ? ch.labelTa : ch.labelEn}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Warnings (Unit mismatch, inactive district, etc.) */}
        {extraction?.warnings && extraction.warnings.length > 0 && (
          <div className="space-y-2">
            {extraction.warnings.map((w, idx) => (
              <div
                key={`${w.code}-${idx}`}
                className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs font-semibold text-amber-900 dark:text-amber-200 flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{w[language] || w.en}</span>
              </div>
            ))}
          </div>
        )}

        {/* Extracted Details Preview & Inline Correction Controls */}
        {(draft.serviceCategory || draft.district || draft.inputValue || extraction) && (
          <div className="p-4 sm:p-5 rounded-2xl border border-loom-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-4">
            <div className="flex items-center justify-between border-b border-loom-100 dark:border-slate-800 pb-2.5">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                <Edit3 className="w-3.5 h-3.5 text-madder-800 dark:text-amber-400" />
                <span>
                  {language === 'ta'
                    ? 'பிரித்தெடுக்கப்பட்ட விவரங்கள் (சரிபார்த்து திருத்தலாம்)'
                    : 'Extracted Details (Review & Correct)'}
                </span>
              </h4>
              {canConfirm && (
                <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {language === 'ta' ? 'தயார்' : 'Ready'}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {/* Service */}
              <div>
                <label className="block font-bold text-loom-700 dark:text-slate-400 mb-1">
                  {language === 'ta' ? 'சேவை' : 'Service'} *
                </label>
                <select
                  value={selectedService?._id || ''}
                  onChange={(e) => handleManualServiceSelect(e.target.value)}
                  className="w-full rounded-xl border border-loom-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-bold text-slate-900 dark:text-slate-100"
                >
                  <option value="">{language === 'ta' ? '-- தேர்வு செய்க --' : '-- Select Service --'}</option>
                  {services.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name[language] || s.name.en}
                    </option>
                  ))}
                </select>
              </div>

              {/* Service Option */}
              <div>
                <label className="block font-bold text-loom-700 dark:text-slate-400 mb-1">
                  {language === 'ta' ? 'சேவை வகை' : 'Service Option'} *
                </label>
                <select
                  value={draft.optionKey || ''}
                  disabled={!selectedService}
                  onChange={(e) => handleManualOptionSelect(e.target.value)}
                  className="w-full rounded-xl border border-loom-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-bold text-slate-900 dark:text-slate-100 disabled:opacity-50"
                >
                  <option value="">{language === 'ta' ? '-- வகை தேர்வு --' : '-- Select Option --'}</option>
                  {selectedOptions.map((o) => (
                    <option key={o.optionKey} value={o.optionKey}>
                      {o.name[language] || o.name.en}
                    </option>
                  ))}
                </select>
              </div>

              {/* Quantity & Unit */}
              <div>
                <label className="block font-bold text-loom-700 dark:text-slate-400 mb-1">
                  {language === 'ta' ? 'அளவு & அலகு' : 'Quantity & Unit'} *
                </label>
                {selectedOption?.pricingModel === 'FIXED_AMOUNT' || draft.pricingModel === 'FIXED_AMOUNT' ? (
                  <div className="rounded-xl border border-loom-200 dark:border-slate-700 bg-loom-50 dark:bg-slate-800 px-3 py-2 font-bold text-emerald-800 dark:text-emerald-300">
                    {language === 'ta' ? 'நிலையான கட்டணம் (1 தறி)' : 'Fixed (1 Loom)'}
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      value={draft.inputValue || ''}
                      onChange={(e) =>
                        updateDraftField({
                          inputValue: e.target.value ? Math.max(1, Number(e.target.value)) : undefined
                        })
                      }
                      placeholder="0"
                      className="w-full rounded-xl border border-loom-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono font-bold text-slate-900 dark:text-slate-100"
                    />
                    <span className="px-2.5 py-2 rounded-xl bg-loom-100 dark:bg-slate-800 text-[11px] font-black text-loom-800 dark:text-amber-300 shrink-0">
                      {selectedOption?.unit || draft.unit || 'UNIT'}
                    </span>
                  </div>
                )}
              </div>

              {/* District (Active DB Districts only) */}
              <div>
                <label className="block font-bold text-loom-700 dark:text-slate-400 mb-1">
                  {language === 'ta' ? 'மாவட்டம்' : 'District'} *
                </label>
                <select
                  value={draft.district || ''}
                  onChange={(e) => {
                    const dist = activeDistricts.find((d) => d.name.en === e.target.value);
                    updateDraftField({
                      district: e.target.value,
                      districtTa: dist?.name.ta,
                      city: e.target.value
                    });
                  }}
                  className="w-full rounded-xl border border-loom-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-bold text-slate-900 dark:text-slate-100"
                >
                  <option value="">{language === 'ta' ? '-- மாவட்டம் --' : '-- Select District --'}</option>
                  {activeDistricts.map((d) => (
                    <option key={d._id} value={d.name.en}>
                      {d.name[language] || d.name.en} ({d.name.en})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Footer Controls: Never Auto-Submits */}
            <div className="pt-3 border-t border-loom-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <Button type="button" size="xs" variant="outline" onClick={resetAssistant}>
                {language === 'ta' ? 'மீண்டும் தொடங்கு' : 'Reset Voice Draft'}
              </Button>

              <div className="flex items-center gap-2">
                <Button type="button" size="sm" variant="outline" onClick={onSwitchToManual}>
                  {language === 'ta' ? 'படிவத்தில் திருத்து' : 'Edit in Form'}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  disabled={!canConfirm}
                  onClick={() => onConfirmExtracted(draft, liveTranscript)}
                  withArrow
                >
                  {language === 'ta' ? 'விவரங்களைச் சரிபார்த்து தொடரவும்' : 'Confirm & Continue'}
                </Button>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
