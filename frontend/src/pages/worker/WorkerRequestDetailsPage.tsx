import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { workRequestApi } from '../../api/workRequestApi';
import { quoteApi } from '../../api/quoteApi';
import { IWorkRequest, IQuote } from '../../types';
import { Card, CardHeader, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { LocationMapViewer } from '../../components/ui/LocationMapViewer';
import { ThariWatermark } from '../../components/ui/ThariWatermark';
import { PaymentQrCard } from '../../components/payment/PaymentQrCard';
import {
  ArrowLeft,
  Layers,
  Calendar,
  Clock,
  MapPin,
  Image as ImageIcon,
  FileText,
  ExternalLink,
  IndianRupee,
  CheckCircle2,
  ShieldCheck,
  Calculator,
  Fuel,
  Wrench,
  AlertCircle,
  Sparkles,
  XCircle,
  PlayCircle
} from 'lucide-react';

export const WorkerRequestDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { t, language } = useLanguage();
  const navigate = useNavigate();

  const [request, setRequest] = useState<IWorkRequest | null>(null);
  const [existingQuote, setExistingQuote] = useState<IQuote | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Master Final Charges State
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [petrolAllowance, setPetrolAllowance] = useState<number>(0);
  const [viluthuCharge, setViluthuCharge] = useState<number>(0);
  const [masterNotes, setMasterNotes] = useState<string>('');
  const [isSubmittingCharges, setIsSubmittingCharges] = useState(false);
  const [chargesSuccess, setChargesSuccess] = useState(false);
  const [chargesError, setChargesError] = useState<string | null>(null);

  // Decline Modal State
  const [declineModalOpen, setDeclineModalOpen] = useState(false);
  const [declineReason, setDeclineReason] = useState('');
  const [isDeclining, setIsDeclining] = useState(false);

  // Start / Complete Work Request State
  const [isStartingWork, setIsStartingWork] = useState(false);
  const [completeModalOpen, setCompleteModalOpen] = useState(false);
  const [completionNotes, setCompletionNotes] = useState('');
  const [isCompletingWork, setIsCompletingWork] = useState(false);

  const fetchRequestDetails = async () => {
    if (!id) return;
    try {
      const res = await workRequestApi.getWorkRequestById(id);
      if (res.success && res.data) {
        const req = res.data.workRequest;
        setRequest(req);

        const defaultDate = req.preferredDate1
          ? new Date(req.preferredDate1).toISOString().split('T')[0]
          : req.requiredDate
          ? new Date(req.requiredDate).toISOString().split('T')[0]
          : '';
        setSelectedDate(req.finalChargeSnapshot?.selectedDate || req.selectedWorkDate || defaultDate);
        setPetrolAllowance(req.finalChargeSnapshot?.petrolAllowance || 0);
        setViluthuCharge(req.finalChargeSnapshot?.viluthuCharge || 0);
        setMasterNotes(req.finalChargeSnapshot?.notes || '');

        if (res.data.quotes && res.data.quotes.length > 0) {
          setExistingQuote(res.data.quotes[0]);
        }
      }
    } catch (err) {
      console.error('Error fetching request details for worker:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchRequestDetails();
  }, [id]);

  const handleMasterSubmitFinalCharges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !selectedDate) {
      setChargesError('Please select one of the preferred work dates.');
      return;
    }
    setIsSubmittingCharges(true);
    setChargesError(null);
    try {
      const res = await workRequestApi.submitMasterCharges(id, {
        selectedDate,
        petrolAllowance: Number(petrolAllowance || 0),
        viluthuCharge: Number(viluthuCharge || 0),
        notes: masterNotes
      });
      if (res.success) {
        setChargesSuccess(true);
        fetchRequestDetails();
      }
    } catch (err: any) {
      setChargesError(err.response?.data?.message || 'Failed to submit final charges.');
    } finally {
      setIsSubmittingCharges(false);
    }
  };

  const handleDeclineRequest = async () => {
    if (!id) return;
    setIsDeclining(true);
    try {
      const res = await workRequestApi.declineWorkRequest(id, declineReason);
      if (res.success) {
        setDeclineModalOpen(false);
        navigate('/worker/available');
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to decline request.');
    } finally {
      setIsDeclining(false);
    }
  };

  const handleStartWork = async () => {
    if (!id) return;
    setIsStartingWork(true);
    try {
      const res = await workRequestApi.startWorkRequest(id);
      if (res.success) {
        fetchRequestDetails();
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to start work.');
    } finally {
      setIsStartingWork(false);
    }
  };

  const handleCompleteWork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setIsCompletingWork(true);
    try {
      const res = await workRequestApi.completeWorkRequest(id, {
        paymentStatus: 'UNPAID',
        paidAmount: 0,
        completionNotes: completionNotes || 'Work completed at loom site.'
      });
      if (res.success) {
        setCompleteModalOpen(false);
        fetchRequestDetails();
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to complete work.');
    } finally {
      setIsCompletingWork(false);
    }
  };

  if (isLoading) {
    return <div className="p-12 text-center text-xs text-slate-500">Loading details...</div>;
  }

  if (!request) {
    return (
      <div className="p-12 text-center space-y-3">
        <h3 className="text-base font-bold text-slate-800">Request not found</h3>
        <Link to="/worker/available">
          <Button size="sm">Back to Available Requests</Button>
        </Link>
      </div>
    );
  }

  const basePrice = request.estimatedAmount || request.pricingSnapshot?.totalAmount || 0;
  const calculatedGrandTotal = Number(basePrice) + Number(petrolAllowance || 0) + Number(viluthuCharge || 0);

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-16 relative">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate('/worker/available')}
          className="p-2.5 rounded-xl bg-white border border-stone-200 hover:bg-stone-50 text-slate-700 shadow-2xs transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-xs font-bold text-slate-900">{request.requestId}</span>
            <Badge status={request.status} />
            {request.preferredStatus === 'PENDING' && (
              <span className="inline-flex items-center gap-1 text-[11px] font-black text-amber-900 bg-amber-100 border border-amber-300 px-2.5 py-0.5 rounded-md shadow-2xs">
                <Sparkles className="w-3 h-3 text-amber-700" />
                {language === 'ta' ? 'விருப்ப ஆசாரி (நேரடி தேர்வு)' : 'Preferred by Weaver'}
              </span>
            )}
          </div>
          <h1 className="text-xl font-black text-slate-900 mt-1">
            {request.workTypeId?.name ? (request.workTypeId.name[language] || request.workTypeId.name.en) : 'Jacquard Service'}
          </h1>
        </div>
      </div>

      {/* Direct Preferred Request Highlight Banner */}
      {request.preferredStatus === 'PENDING' && (
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-amber-500/15 via-amber-500/10 to-transparent border border-amber-300/80 text-amber-950 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-200/80 text-amber-900 flex items-center justify-center shrink-0 shadow-2xs">
              <Sparkles className="w-5 h-5 text-amber-700" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-amber-950">
                {language === 'ta'
                  ? 'நெசவாளர் உங்களை நேரடியாக தேர்வு செய்துள்ளார்'
                  : 'Direct Request: Preferred by Weaver'}
              </h3>
              <p className="text-xs text-amber-900/80 mt-0.5">
                {language === 'ta'
                  ? `நெசவாளர் (${request.weaverId?.name || 'Weaver'}) இந்த வேலைக்காக உங்களை நேரடியாக விரும்பியுள்ளார். நீங்கள் ஏற்கலாம் அல்லது மறுக்கலாம்.`
                  : `A Weaver (${request.weaverId?.name || 'Weaver'}) has specifically requested you for this Jacquard work request. You can accept or decline.`}
              </p>
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setDeclineModalOpen(true)}
            className="border-red-200 text-red-700 hover:bg-red-50 shrink-0"
          >
            <XCircle className="w-4 h-4 mr-1.5" />
            {language === 'ta' ? 'கோரிக்கையை நிராகரி' : 'Decline Request'}
          </Button>
        </div>
      )}

      {/* Main Grid: Request Overview & Quote Builder */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Col: Request Specs & Graph Files */}
        <div className="lg:col-span-7 space-y-6">
          {/* Specs */}
          <Card className="border-stone-200/90 shadow-craft-xs">
            <CardHeader title="Loom Work Requirements" />
            <CardContent className="space-y-4 text-xs sm:text-sm">
              {request.description ? (
                <p className="text-slate-700 leading-relaxed bg-stone-50 p-4 rounded-xl border border-stone-200/70 font-medium">
                  {request.description}
                </p>
              ) : (
                <div className="p-3.5 bg-stone-50 rounded-xl border border-dashed border-stone-200 text-xs text-slate-500 italic">
                  {language === 'ta'
                    ? 'கூடுதல் குறிப்பு எதுவும் வழங்கப்படவில்லை.'
                    : 'No additional work note provided.'}
                </div>
              )}

              {/* Fixed Guaranteed Pricing Snapshot View */}
              {request.pricingSnapshot && (
                <div className="bg-stone-50 rounded-2xl p-5 border border-stone-200 space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-stone-200">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-700" />
                      <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                        {language === 'ta' ? 'நிர்வாக நிர்ணயிக்கப்பட்ட விலை (பூட்டப்பட்டது)' : 'Admin Guaranteed Fixed Rate'}
                      </h4>
                    </div>
                    <span className="text-[10px] font-bold bg-indigo-50 text-indigo-900 px-2 py-0.5 rounded-full border border-indigo-200 font-mono">
                      v{request.pricingSnapshot.pricingVersion} Snapshot
                    </span>
                  </div>

                  {/* Dynamic Options Snapshot */}
                  {request.selectedOptions && Object.keys(request.selectedOptions).length > 0 && (
                    <div className="flex flex-wrap gap-1.5 py-1">
                      {Object.entries(request.selectedOptions).map(([key, val]) => (
                        <span
                          key={key}
                          className="text-[11px] font-medium bg-white text-slate-800 border border-stone-200 px-2.5 py-0.5 rounded-md"
                        >
                          <span className="text-slate-400 uppercase text-[9px] font-bold mr-1">{key}:</span>
                          {String(val)}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Pricing Breakdown Lines */}
                  {request.pricingSnapshot.breakdown && request.pricingSnapshot.breakdown.length > 0 && (
                    <div className="space-y-1 text-xs text-slate-600 pt-1 border-t border-stone-200">
                      {request.pricingSnapshot.breakdown.map((item, idx) => (
                        <div key={idx} className="flex justify-between items-center text-[11px]">
                          <span>{item.label[language] || item.label.en}</span>
                          <span className="font-mono font-bold text-slate-900">₹{item.amount.toLocaleString('en-IN')}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="pt-2 border-t border-stone-200 flex items-baseline justify-between">
                    <span className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">
                      {language === 'ta' ? 'நிர்வாக நிலையான கட்டணம்' : 'Fixed Total Amount'}
                    </span>
                    <span className="text-xl font-black text-indigo-950 font-mono">
                      ₹{request.pricingSnapshot.totalAmount.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 bg-white rounded-xl border border-stone-200">
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Looms</span>
                  <span className="text-sm font-bold text-slate-900 mt-0.5 block">{request.quantity} Loom(s)</span>
                </div>
                <div className="p-3 bg-white rounded-xl border border-stone-200">
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Required Date</span>
                  <span className="text-sm font-bold text-slate-900 mt-0.5 block">
                    {new Date(request.requiredDate).toLocaleDateString()}
                  </span>
                </div>
                <div className="p-3 bg-white rounded-xl border border-stone-200">
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Preferred Slot</span>
                  <span className="text-sm font-bold text-slate-900 mt-0.5 block">{request.preferredTime || 'Standard'}</span>
                </div>
              </div>

              {request.additionalRequirements && (
                <div className="text-xs pt-2">
                  <span className="font-bold text-slate-700">Additional Instructions:</span>
                  <p className="text-slate-600 mt-0.5">{request.additionalRequirements}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Design Files */}
          <Card className="border-stone-200/90 shadow-craft-xs">
            <CardHeader
              title={language === 'ta' ? 'வடிவமைப்பு கோப்புகள் / அட்டை வரைபடங்கள்' : 'Design Graphs & Reference Files'}
              subtitle={`${request.designFiles?.length || 0} file(s) uploaded by weaver`}
            />
            <CardContent>
              {request.designFiles?.length === 0 ? (
                <p className="text-xs text-slate-500 italic">No design files attached.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {request.designFiles.map((file, idx) => (
                    <a
                      key={idx}
                      href={file.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 p-3 rounded-xl border border-stone-200 bg-stone-50/50 hover:bg-amber-50/50 hover:border-amber-300 transition-colors group"
                    >
                      {file.fileType.includes('image') ? (
                        <ImageIcon className="w-6 h-6 text-emerald-600 shrink-0" />
                      ) : (
                        <FileText className="w-6 h-6 text-red-600 shrink-0" />
                      )}
                      <div className="overflow-hidden flex-1">
                        <p className="text-xs font-bold text-slate-800 truncate group-hover:text-amber-950">
                          {file.fileName}
                        </p>
                        <span className="text-[10px] text-slate-400">
                          {(file.fileSize / 1024).toFixed(0)} KB • Click to open
                        </span>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-800 shrink-0" />
                    </a>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Location Details & Map */}
          {request.location && (
            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-2">Weaver Workshop Location</h3>
              <LocationMapViewer
                location={request.location}
                weaverName={request.weaverId?.name}
                businessName={request.weaverId?.businessName}
              />
            </div>
          )}
        </div>

        {/* Right Col: Master Execution OR Acceptance & Final Charges Form */}
        <div className="lg:col-span-5 space-y-6">
          {['SCHEDULED', 'CONFIRMED', 'USER_FINAL_CONFIRMED', 'IN_PROGRESS', 'COMPLETED'].includes(request.status) ? (
            <Card className="border-stone-200/90 shadow-craft-xs">
              <CardHeader
                title={
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                    <span>{language === 'ta' ? 'பணி செயல்பாடு & நிறைவு' : 'Work Execution & Completion'}</span>
                  </div>
                }
                subtitle={
                  language === 'ta'
                    ? 'தறி பணியை தொடங்கி, முடிந்தவுடன் கட்டண நிலையைப் பதிவு செய்யவும்'
                    : 'Track on-site work start and submit verified completion & payment report'
                }
              />
              <CardContent className="space-y-4">
                <div className="p-4 bg-stone-50 rounded-xl border border-stone-200 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-bold">{language === 'ta' ? 'உறுதி செய்த தேதி' : 'Scheduled Date'}</span>
                    <span className="font-bold text-slate-900">
                      {request.finalChargeSnapshot?.selectedDate || request.selectedWorkDate || new Date(request.requiredDate).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-bold">{language === 'ta' ? 'இறுதி தொகை' : 'Final Amount'}</span>
                    <span className="font-mono font-black text-indigo-950">
                      ₹{(request.finalAmount || request.estimatedAmount || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-bold">{language === 'ta' ? 'கட்டண நிலை' : 'Payment Status'}</span>
                    <Badge status={request.paymentStatus} size="sm" />
                  </div>
                  {request.startedAt && (
                    <div className="flex justify-between">
                      <span className="text-slate-500 font-bold">{language === 'ta' ? 'தொடங்கிய நேரம்' : 'Started At'}</span>
                      <span className="font-mono text-slate-800">{new Date(request.startedAt).toLocaleString()}</span>
                    </div>
                  )}
                  {request.completedAt && (
                    <div className="flex justify-between">
                      <span className="text-slate-500 font-bold">{language === 'ta' ? 'முடிந்த நேரம்' : 'Completed At'}</span>
                      <span className="font-mono text-emerald-800 font-bold">{new Date(request.completedAt).toLocaleString()}</span>
                    </div>
                  )}
                </div>

                {['SCHEDULED', 'CONFIRMED', 'USER_FINAL_CONFIRMED'].includes(request.status) && (
                  <Button
                    size="lg"
                    variant="secondary"
                    onClick={handleStartWork}
                    isLoading={isStartingWork}
                    className="w-full"
                    icon={<PlayCircle className="w-4 h-4" />}
                  >
                    <span>{language === 'ta' ? 'தறியில் வேலையை தொடங்கு' : 'Start Work at Loom'}</span>
                  </Button>
                )}

                {['SCHEDULED', 'IN_PROGRESS'].includes(request.status) && (
                  <Button
                    size="lg"
                    variant="success"
                    onClick={() => setCompleteModalOpen(true)}
                    className="w-full"
                    icon={<CheckCircle2 className="w-4 h-4" />}
                  >
                    <span>{language === 'ta' ? 'பணி நிறைவு & QR கட்டணம்' : 'Complete Work & Generate Payment QR'}</span>
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
          <Card className="border-stone-200/90 shadow-craft-xs">
            <CardHeader
              title={
                <div className="flex items-center gap-2">
                  <Wrench className="w-5 h-5 text-amber-700" />
                  <span>{language === 'ta' ? 'பணி ஏற்பு & பயணப்படி விவரங்கள்' : 'Accept Request & Set Charges'}</span>
                </div>
              }
              subtitle="Select preferred work date & submit required allowance"
            />
            <CardContent className="space-y-4">
              {chargesSuccess && (
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-900 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    {language === 'ta'
                      ? 'கட்டண விவரங்கள் வெற்றிகரமாக சமர்ப்பிக்கப்பட்டன! நெசவாளர் ஒப்புதலுக்கு காத்திருக்கிறது.'
                      : 'Charges submitted successfully! Awaiting weaver final approval.'}
                  </span>
                </div>
              )}

              {chargesError && (
                <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs font-medium text-red-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{chargesError}</span>
                </div>
              )}

              <form onSubmit={handleMasterSubmitFinalCharges} className="space-y-4">
                {/* Step 1: Select between Weaver Preferred Dates */}
                <div>
                  <label className="block text-xs font-extrabold text-slate-800 uppercase tracking-wider mb-2">
                    {language === 'ta' ? 'வேலை தேதியை தேர்ந்தெடுக்கவும் *' : 'Select Work Date *'}
                  </label>
                  <div className="space-y-2">
                    {request.preferredDate1 && (
                      <label
                        className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between cursor-pointer transition-all ${
                          selectedDate === new Date(request.preferredDate1).toISOString().split('T')[0]
                            ? 'border-indigo-900 bg-indigo-50/70 shadow-2xs ring-1 ring-indigo-900'
                            : 'border-stone-200 bg-white hover:bg-stone-50'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="workDate"
                            value={new Date(request.preferredDate1).toISOString().split('T')[0]}
                            checked={selectedDate === new Date(request.preferredDate1).toISOString().split('T')[0]}
                            onChange={(e) => setSelectedDate(e.target.value)}
                            className="text-indigo-900 focus:ring-indigo-600"
                          />
                          <span>
                            {new Date(request.preferredDate1).toLocaleDateString('en-IN', {
                              weekday: 'short',
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric'
                            })}
                          </span>
                        </div>
                        <span className="text-[10px] font-extrabold text-indigo-900 bg-indigo-100/70 px-2 py-0.5 rounded">
                          1st Preference
                        </span>
                      </label>
                    )}

                    {request.preferredDate2 && (
                      <label
                        className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between cursor-pointer transition-all ${
                          selectedDate === new Date(request.preferredDate2).toISOString().split('T')[0]
                            ? 'border-indigo-900 bg-indigo-50/70 shadow-2xs ring-1 ring-indigo-900'
                            : 'border-stone-200 bg-white hover:bg-stone-50'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="workDate"
                            value={new Date(request.preferredDate2).toISOString().split('T')[0]}
                            checked={selectedDate === new Date(request.preferredDate2).toISOString().split('T')[0]}
                            onChange={(e) => setSelectedDate(e.target.value)}
                            className="text-indigo-900 focus:ring-indigo-600"
                          />
                          <span>
                            {new Date(request.preferredDate2).toLocaleDateString('en-IN', {
                              weekday: 'short',
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric'
                            })}
                          </span>
                        </div>
                        <span className="text-[10px] font-medium text-slate-500 bg-stone-100 px-2 py-0.5 rounded">
                          2nd Preference
                        </span>
                      </label>
                    )}
                  </div>
                </div>

                {/* Step 2: Commercial Addons */}
                <div className="space-y-3 pt-1">
                  <div className="p-3.5 bg-stone-50 rounded-xl border border-stone-200/80 flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-700">Base Service Rate (Admin Locked):</span>
                    <span className="font-mono font-black text-slate-900 text-sm">₹{basePrice.toLocaleString('en-IN')}</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input
                      label={language === 'ta' ? 'பெட்ரோல் படி (₹)' : 'Petrol Allowance (₹)'}
                      type="number"
                      min={0}
                      value={petrolAllowance}
                      onChange={(e) => setPetrolAllowance(Number(e.target.value))}
                      placeholder="0"
                      leftIcon={<Fuel className="w-4 h-4 text-amber-600" />}
                    />

                    <Input
                      label={language === 'ta' ? 'விழுத்து கட்டணம் (₹)' : 'Viluthu Charge (₹)'}
                      type="number"
                      min={0}
                      value={viluthuCharge}
                      onChange={(e) => setViluthuCharge(Number(e.target.value))}
                      placeholder="0"
                      leftIcon={<Wrench className="w-4 h-4 text-purple-600" />}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      {language === 'ta' ? 'ஆசாரி குறிப்புகள் (Master Notes)' : 'Master Notes / Scope Details'}
                    </label>
                    <textarea
                      rows={2}
                      placeholder={
                        language === 'ta'
                          ? 'எ.கா. தறி பட்டறைக்கு காலை 9 மணிக்குள் வந்து சேருவேன்.'
                          : 'e.g. Will arrive with harness wires and tuning gauges by 9 AM.'
                      }
                      value={masterNotes}
                      onChange={(e) => setMasterNotes(e.target.value)}
                      className="w-full rounded-xl border border-stone-300 p-2.5 text-xs focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-700"
                    />
                  </div>
                </div>

                {/* Grand Total Summary */}
                <div className="p-4 bg-stone-50 rounded-xl border border-stone-200 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                      Total Commercial Amount
                    </span>
                    <span className="text-[10px] text-slate-400">Base + Petrol + Viluthu</span>
                  </div>
                  <span className="text-2xl font-black text-indigo-950 font-mono">
                    ₹{calculatedGrandTotal.toLocaleString('en-IN')}
                  </span>
                </div>

                <div className="space-y-2">
                  <Button
                    type="submit"
                    size="lg"
                    variant="primary"
                    isLoading={isSubmittingCharges}
                    className="w-full shadow-craft-sm"
                    withArrow
                  >
                    <span>
                      {language === 'ta'
                        ? 'கோரிக்கையை ஏற்று கட்டணம் சமர்ப்பி'
                        : 'Accept & Submit Final Charges'}
                    </span>
                  </Button>

                  {['REQUESTED', 'UNDER_REVIEW'].includes(request.status) && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setDeclineModalOpen(true)}
                      className="w-full border-red-200 text-red-700 hover:bg-red-50"
                    >
                      <XCircle className="w-4 h-4 mr-1.5" />
                      <span>{language === 'ta' ? 'கோரிக்கையை நிராகரி' : 'Decline Work Request'}</span>
                    </Button>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>
          )}

          {request.status === 'COMPLETED' && (
            <PaymentQrCard
              workRequestId={request._id}
              requestStatus={request.status}
              paymentStatus={request.paymentStatus}
              confirmedAmount={request.finalAmount || request.estimatedAmount || 0}
              onStatusRefresh={fetchRequestDetails}
            />
          )}
        </div>
      </div>

      {/* Complete Work Modal */}
      <Modal
        isOpen={completeModalOpen}
        onClose={() => setCompleteModalOpen(false)}
        title={language === 'ta' ? 'பணி நிறைவு & QR கட்டணம்' : 'Complete Work & Generate Payment QR'}
      >
        <form onSubmit={handleCompleteWork} className="space-y-4">
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs text-indigo-950 space-y-1.5">
            <div className="flex items-center justify-between font-bold">
              <span>{language === 'ta' ? 'உறுதி செய்யப்பட்ட இறுதித் தொகை' : 'Confirmed Final Amount (Locked)'}</span>
              <span className="font-mono text-base font-black text-indigo-900">
                ₹{(request.finalAmount || request.finalChargeSnapshot?.finalAmount || request.estimatedAmount || 0).toLocaleString('en-IN')}
              </span>
            </div>
            <p className="text-[11px] text-indigo-800">
              {language === 'ta'
                ? 'பணியை முடித்ததாகக் குறிப்பிட்டதும், நெசவாளர் UPI மூலம் முழுத் தொகையையும் செலுத்த பிரத்யேக Thari Payment QR உருவாக்கப்படும்.'
                : 'Marking work complete sets payment status to Pending (UNPAID) and generates a unique Thari Payment QR code for the Weaver to pay the full confirmed amount via UPI.'}
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {language === 'ta' ? 'நிறைவு குறிப்புகள்' : 'Completion Notes'}
            </label>
            <textarea
              rows={2}
              value={completionNotes}
              onChange={(e) => setCompletionNotes(e.target.value)}
              className="w-full rounded-xl border border-stone-300 p-2.5 text-xs"
              placeholder={language === 'ta' ? 'பணி நிறைவு பற்றிய குறிப்பு...' : 'Work completed cleanly...'}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-stone-200">
            <Button type="button" variant="outline" size="sm" onClick={() => setCompleteModalOpen(false)}>
              {language === 'ta' ? 'ரத்து' : 'Cancel'}
            </Button>
            <Button type="submit" variant="success" size="sm" isLoading={isCompletingWork}>
              {language === 'ta' ? 'பணியை முடித்து QR உருவாக்கு' : 'Confirm Completion & Unlock QR'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Master Decline Request Modal */}
      <Modal
        isOpen={declineModalOpen}
        onClose={() => setDeclineModalOpen(false)}
        title={language === 'ta' ? 'கோரிக்கையை நிராகரிக்கவா?' : 'Decline Work Request?'}
      >
        <div className="space-y-4">
          <p className="text-xs sm:text-sm text-slate-600">
            {language === 'ta'
              ? 'இந்த பணி கோரிக்கையை நீங்கள் ஏற்க இயலவில்லை என்றால், நெசவாளருக்கு தெரிவிக்கப்படும். நெசவாளர் ஒப்புதலுக்குப் பிறகு மற்ற தகுதியான ஆசாரிகளுக்கு இந்த வேலை திறக்கப்படும்.'
              : 'If you are unavailable for this work request, declining will inform the Weaver. The Weaver can then release the request to other eligible masters.'}
          </p>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              {language === 'ta' ? 'நிராகரிப்பு காரணம் (விருப்பமானது)' : 'Reason for Declining (Optional)'}
            </label>
            <textarea
              rows={3}
              placeholder={
                language === 'ta'
                  ? 'எ.கா. தற்போதைய வேலை பளு காரணமாக அடுத்த வாரம் வர இயலாது.'
                  : 'e.g. Schedule is currently fully booked for this week.'
              }
              value={declineReason}
              onChange={(e) => setDeclineReason(e.target.value)}
              className="w-full rounded-xl border border-stone-300 p-3 text-xs focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-700"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-stone-200">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDeclineModalOpen(false)}
              disabled={isDeclining}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={handleDeclineRequest}
              isLoading={isDeclining}
            >
              Confirm Decline
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
