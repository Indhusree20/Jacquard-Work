import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { workRequestApi } from '../../api/workRequestApi';
import { quoteApi } from '../../api/quoteApi';
import { IWorkRequest, IQuote, IJob, IJobStatusHistory } from '../../types';
import { Card, CardHeader, CardContent } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { StatusTimeline } from '../../components/ui/StatusTimeline';
import { LocationMapViewer } from '../../components/ui/LocationMapViewer';
import { ThariWatermark } from '../../components/ui/ThariWatermark';
import { DigitalReceiptModal } from '../../components/payment/DigitalReceiptModal';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Layers,
  MapPin,
  FileText,
  Image as ImageIcon,
  CheckCircle2,
  XCircle,
  ExternalLink,
  ShieldCheck,
  Briefcase,
  AlertCircle,
  UserCheck,
  Sparkles,
  Receipt
} from 'lucide-react';

export const RequestDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { t, language } = useLanguage();
  const navigate = useNavigate();

  const [request, setRequest] = useState<IWorkRequest | null>(null);
  const [quotes, setQuotes] = useState<IQuote[]>([]);
  const [history, setHistory] = useState<IJobStatusHistory[]>([]);
  const [job, setJob] = useState<IJob | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isReleasingToOthers, setIsReleasingToOthers] = useState(false);

  // Quote Action Modal
  const [selectedQuote, setSelectedQuote] = useState<IQuote | null>(null);
  const [actionType, setActionType] = useState<'ACCEPT' | 'REJECT' | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);

  // Cancel Request Modal
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);

  const fetchDetails = async () => {
    if (!id) return;
    try {
      const res = await workRequestApi.getWorkRequestById(id);
      if (res.success && res.data) {
        setRequest(res.data.workRequest);
        setQuotes(res.data.quotes || []);
        setHistory(res.data.history || []);
        if (res.data.job) setJob(res.data.job);
      }
    } catch (err) {
      console.error('Error fetching request details:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDetails();
  }, [id]);

  const handleQuoteResponse = async () => {
    if (!selectedQuote || !actionType) return;
    setIsSubmittingAction(true);
    try {
      const res = await quoteApi.respondToQuote(
        selectedQuote._id,
        actionType,
        actionType === 'REJECT' ? rejectionReason : undefined
      );
      if (res.success) {
        setSelectedQuote(null);
        setActionType(null);
        fetchDetails();
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Action failed.');
    } finally {
      setIsSubmittingAction(false);
    }
  };

  const handleCancelRequest = async () => {
    if (!id) return;
    setIsSubmittingAction(true);
    try {
      const res = await workRequestApi.cancelWorkRequest(id, cancelReason);
      if (res.success) {
        setCancelModalOpen(false);
        fetchDetails();
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Cancellation failed.');
    } finally {
      setIsSubmittingAction(false);
    }
  };

  const handleAllowOtherMasters = async () => {
    if (!id) return;
    setIsReleasingToOthers(true);
    try {
      const res = await workRequestApi.allowOtherMasters(id);
      if (res.success) {
        fetchDetails();
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to release request to other masters.');
    } finally {
      setIsReleasingToOthers(false);
    }
  };

  if (isLoading) {
    return <div className="p-12 text-center text-xs text-slate-500">Loading details...</div>;
  }

  if (!request) {
    return (
      <div className="p-12 text-center space-y-3">
        <h3 className="text-base font-bold text-slate-800">Work request not found</h3>
        <Link to="/weaver/requests">
          <Button size="sm">Back to Requests</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-16 relative">
      {/* Back & Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/weaver/requests')}
            className="p-2.5 rounded-xl bg-white border border-stone-200 hover:bg-stone-50 text-slate-700 shadow-2xs transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-xs font-bold text-slate-900">{request.requestId}</span>
              <Badge status={request.status} />
              {request.preferredWorkerId && request.preferredStatus === 'PENDING' && (
                <span className="inline-flex items-center gap-1 text-[11px] font-black text-indigo-900 bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 rounded-md">
                  <UserCheck className="w-3 h-3 text-indigo-700" />
                  {language === 'ta' ? 'விருப்ப ஆசாரி ஆய்வு' : 'Preferred Master Review'}
                </span>
              )}
              {request.preferredStatus === 'DECLINED' && (
                <span className="inline-flex items-center gap-1 text-[11px] font-black text-rose-900 bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-md">
                  <AlertCircle className="w-3 h-3 text-rose-700" />
                  {language === 'ta' ? 'விருப்ப ஆசாரி மறுப்பு' : 'Preferred Master Declined'}
                </span>
              )}
            </div>
            <h1 className="text-xl font-black text-slate-900 mt-1">
              {request.workTypeId?.name ? (request.workTypeId.name[language] || request.workTypeId.name.en) : 'Jacquard Service'}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {['REQUESTED', 'UNDER_REVIEW', 'QUOTED'].includes(request.status) && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCancelModalOpen(true)}
              className="text-red-700 hover:bg-red-50 hover:border-red-300"
            >
              Cancel Request
            </Button>
          )}
        </div>
      </div>

      {/* Status Progress Lifecycle */}
      <Card className="border-stone-200/90 shadow-craft-xs">
        <CardContent className="p-6">
          <StatusTimeline currentStatus={request.status} history={history} />
        </CardContent>
      </Card>

      {/* Case A: Preferred Master Declined Action Banner */}
      {request.preferredStatus === 'DECLINED' && request.status === 'REQUESTED' && (
        <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-r from-amber-500/20 via-rose-500/10 to-amber-50/30 border border-amber-300 text-amber-950 shadow-craft flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
          <div className="space-y-2 flex-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-rose-900 bg-rose-100 border border-rose-200 px-3 py-0.5 rounded-full">
                <AlertCircle className="w-3.5 h-3.5 text-rose-700" />
                {language === 'ta' ? 'விருப்ப ஆசாரி ஏற்க இயலவில்லை' : 'Preferred Master Unavailable'}
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-black text-slate-900">
              {language === 'ta'
                ? `உங்கள் விருப்ப ஆசாரி (${request.preferredWorkerId?.name || 'ஆசாரி'}) இந்த வேலையை ஏற்க இயலவில்லை.`
                : `Your preferred Master (${request.preferredWorkerId?.name || 'Master'}) is unable to accept this work request.`}
            </h3>
            {request.preferredDeclinedReason && (
              <p className="text-xs text-slate-700 italic bg-white/80 p-2.5 rounded-xl border border-amber-200/80 max-w-xl font-medium">
                <span className="font-bold not-italic text-slate-900 mr-1.5">{language === 'ta' ? 'காரணம்:' : 'Reason:'}</span>
                "{request.preferredDeclinedReason}"
              </p>
            )}
            <p className="text-xs text-slate-600 leading-relaxed">
              {language === 'ta'
                ? 'உங்கள் மாவட்டத்தில் உள்ள மற்ற தகுதியான ஆசாரிகள் இந்த வேலையை பார்க்க மற்றும் ஏற்க நீங்கள் இப்போது அனுமதிக்கலாம்.'
                : 'You can now allow other eligible Jacquard masters in your district cluster to review and accept this work request.'}
            </p>
          </div>

          <Button
            size="md"
            variant="primary"
            onClick={handleAllowOtherMasters}
            isLoading={isReleasingToOthers}
            withArrow
            className="shrink-0 w-full sm:w-auto shadow-craft-sm"
          >
            <span>{language === 'ta' ? 'மற்ற ஆசாரிகளை அனுமதிக்கவும்' : 'Allow Other Masters'}</span>
          </Button>
        </div>
      )}

      {/* Case B: Preferred Master Pending Review Notice */}
      {request.preferredStatus === 'PENDING' && request.status === 'REQUESTED' && (
        <div className="p-4 sm:p-5 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-950 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-900 flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5 text-indigo-700" />
            </div>
            <div>
              <span className="text-xs font-bold text-indigo-900 uppercase tracking-wider block">
                {language === 'ta' ? 'விருப்ப ஆசாரிக்கு பிரத்யேகமாக அனுப்பப்பட்டது' : 'Exclusively Directed to Preferred Master'}
              </span>
              <h4 className="text-sm font-extrabold text-slate-900 mt-0.5">
                {request.preferredWorkerId?.name || 'Preferred Master'}
              </h4>
              <p className="text-xs text-slate-600 mt-0.5">
                {language === 'ta'
                  ? 'ஆசாரியின் பதிலுக்காக காத்திருக்கிறது. அவர் ஏற்றதும் இறுதி கட்டணம் மற்றும் தேதி உங்களுக்கு அறிவிக்கப்படும்.'
                  : 'Awaiting response from your preferred master. Once accepted, they will propose the work date and charges.'}
              </p>
            </div>
          </div>
          <span className="text-xs font-bold text-indigo-900 bg-indigo-100/90 border border-indigo-200 px-3 py-1 rounded-full shrink-0 self-start sm:self-auto">
            Waiting for Master
          </span>
        </div>
      )}

      {/* Case C: Released to All Notice */}
      {request.preferredStatus === 'RELEASED' && request.status === 'REQUESTED' && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 shadow-2xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <span className="text-xs font-extrabold text-emerald-900 block">
                {language === 'ta' ? 'அனைத்து ஆசாரிகளுக்கும் திறக்கப்பட்டுள்ளது' : 'Open to All Cluster Masters'}
              </span>
              <span className="text-xs text-slate-600">
                {language === 'ta'
                  ? `${request.location?.district} மாவட்டத்தில் உள்ள தகுதியான ஆசாரிகள் இந்த வேலையை ஏற்கலாம்.`
                  : `Work request is now active and available to all eligible masters in ${request.location?.district}.`}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Final Charges Action Banner */}
      {request.status === 'FINAL_CHARGES_PENDING_USER' && (
        <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 shadow-craft flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs font-extrabold uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-amber-700" />
              Action Required: Master Accepted & Submitted Final Charges
            </span>
            <h3 className="text-lg font-black text-slate-900">
              Scheduled Date: {request.finalChargeSnapshot?.selectedDate || 'Pending'} • Total: ₹{(request.finalAmount || request.finalChargeSnapshot?.finalAmount || 0).toLocaleString('en-IN')}
            </h3>
            <p className="text-xs text-slate-600">
              The assigned Jacquard Master has accepted your request and submitted final charges (Petrol & Viluthu). Please review and approve to schedule the work.
            </p>
          </div>

          <Link to={`/weaver/requests/${request._id}/confirm-final`} className="shrink-0 w-full sm:w-auto">
            <Button size="md" variant="primary" withArrow className="w-full sm:w-auto">
              <span>Review & Confirm Work</span>
            </Button>
          </Link>
        </div>
      )}

      {/* Main Grid: Request Specs & Quotations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Specs, Designs & Location */}
        <div className="lg:col-span-7 space-y-6">
          {/* Work Specs */}
          <Card className="border-stone-200/90 shadow-craft-xs">
            <CardHeader title="Work Specifications" />
            <CardContent className="space-y-4">
              {request.description ? (
                <p className="text-sm text-slate-700 leading-relaxed bg-stone-50 p-4 rounded-xl border border-stone-200/70 font-medium">
                  {request.description}
                </p>
              ) : (
                <div className="p-3.5 bg-stone-50 rounded-xl border border-dashed border-stone-200 text-xs text-slate-500 italic">
                  {language === 'ta'
                    ? 'கூடுதல் குறிப்பு எதுவும் வழங்கப்படவில்லை.'
                    : 'No additional work note provided.'}
                </div>
              )}

              {/* Dynamic Selected Options & Locked Pricing Snapshot Display */}
              {request.pricingSnapshot && (
                <div className="bg-stone-50 rounded-2xl p-5 border border-stone-200 space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-stone-200">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-700" />
                      <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                        {language === 'ta' ? 'பூட்டப்பட்ட நிலையான விலை (கட்டண விவரம்)' : 'Locked Fixed Price Snapshot'}
                      </h4>
                    </div>
                    <span className="text-[10px] font-bold bg-indigo-50 text-indigo-900 px-2 py-0.5 rounded-full border border-indigo-200 font-mono">
                      v{request.pricingSnapshot.pricingVersion} Fixed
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
                      {language === 'ta' ? 'மொத்த கட்டணம்' : 'Total Fixed Amount'}
                    </span>
                    <span className="text-xl font-black text-indigo-950 font-mono">
                      ₹{request.pricingSnapshot.totalAmount.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              )}

              {request.preferredWorkerId && (
                <div className="p-3.5 bg-indigo-50/70 rounded-xl border border-indigo-200/80 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-[10px] font-bold text-indigo-900 uppercase tracking-wider block">
                      {language === 'ta' ? 'தேர்வு செய்யப்பட்ட விருப்ப ஆசாரி' : 'Selected Preferred Master'}
                    </span>
                    <span className="font-extrabold text-slate-900 text-sm">
                      {request.preferredWorkerId.name}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                      Preference Status
                    </span>
                    <span className="font-bold text-indigo-950">
                      {request.preferredStatus === 'PENDING'
                        ? 'Pending Response'
                        : request.preferredStatus === 'DECLINED'
                        ? 'Declined by Master'
                        : request.preferredStatus === 'ACCEPTED'
                        ? 'Accepted by Master'
                        : request.preferredStatus === 'RELEASED'
                        ? 'Released to All'
                        : request.preferredStatus}
                    </span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs pt-1">
                <div className="p-3 bg-white rounded-xl border border-stone-200">
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Looms Count</span>
                  <span className="text-sm font-bold text-slate-900 mt-0.5 block">{request.quantity} Looms</span>
                </div>
                <div className="p-3 bg-white rounded-xl border border-stone-200">
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Preferred Date</span>
                  <span className="text-sm font-bold text-slate-900 mt-0.5 block">
                    {new Date(request.requiredDate).toLocaleDateString()}
                  </span>
                </div>
                <div className="p-3 bg-white rounded-xl border border-stone-200">
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Time Slot</span>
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
              title={language === 'ta' ? 'வடிவமைப்பு கோப்புகள் / வரைபடங்கள்' : 'Design Graphs & Motif Files'}
              subtitle={`${request.designFiles.length} file(s) attached`}
            />
            <CardContent>
              {request.designFiles.length === 0 ? (
                <p className="text-xs text-slate-500 italic">No design files attached.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {request.designFiles.map((file, idx) => (
                    <a
                      key={idx}
                      href={file.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 p-3 rounded-xl border border-stone-200 bg-stone-50/50 hover:bg-indigo-50/50 hover:border-indigo-200 transition-colors group"
                    >
                      {file.fileType.includes('image') ? (
                        <ImageIcon className="w-6 h-6 text-emerald-600 shrink-0" />
                      ) : (
                        <FileText className="w-6 h-6 text-red-600 shrink-0" />
                      )}
                      <div className="overflow-hidden flex-1">
                        <p className="text-xs font-bold text-slate-800 truncate group-hover:text-indigo-900">
                          {file.fileName}
                        </p>
                        <span className="text-[10px] text-slate-400">
                          {(file.fileSize / 1024).toFixed(0)} KB • Click to open
                        </span>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-900 shrink-0" />
                    </a>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Assignment Audit History */}
          {request.assignmentHistory && request.assignmentHistory.length > 0 && (
            <Card className="border-stone-200/90 shadow-craft-xs">
              <CardHeader
                title={language === 'ta' ? 'ஆசாரி ஒதுக்கீடு வரலாறு' : 'Master Assignment & Audit Trail'}
                subtitle="Timeline of preferred requests, declines & cluster notifications"
              />
              <CardContent className="space-y-3">
                <div className="space-y-2 text-xs">
                  {request.assignmentHistory.map((item, idx) => (
                    <div key={idx} className="flex items-start gap-3 p-3 rounded-xl bg-stone-50 border border-stone-200/70">
                      <div className={`w-2.5 h-2.5 rounded-full mt-1 shrink-0 ${
                        item.action === 'ACCEPTED' ? 'bg-emerald-500' : item.action === 'DECLINED' ? 'bg-rose-500' : 'bg-indigo-500'
                      }`} />
                      <div className="flex-1 space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">
                            {item.action === 'PREFERRED_REQUEST'
                              ? 'Preferred Master Requested'
                              : item.action === 'DECLINED'
                              ? 'Preferred Master Declined'
                              : item.action === 'RELEASED_TO_ALL'
                              ? 'Released to All District Masters'
                              : item.action === 'ACCEPTED'
                              ? 'Master Accepted Request'
                              : item.action}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {new Date(item.timestamp).toLocaleString()}
                          </span>
                        </div>
                        {item.note && <p className="text-slate-600">{item.note}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Geolocation Map */}
          {request.location && (
            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-2">Loom Workshop Location</h3>
              <LocationMapViewer
                location={request.location}
                weaverName={request.weaverId?.name}
                businessName={request.weaverId?.businessName}
              />
            </div>
          )}
        </div>

        {/* Right Column: Artisan Quotations */}
        <div className="lg:col-span-5 space-y-6">
          {request.status === 'COMPLETED' && (
            <Card className="border-stone-200/90 shadow-craft-xs">
              <CardHeader
                title={
                  <div className="flex items-center justify-between gap-2">
                    <span>{language === 'ta' ? 'கட்டணம் & டிஜிட்டல் ரசீது' : 'Payment & Verified Receipt'}</span>
                    <Badge status={request.paymentStatus || 'UNPAID'} size="sm" />
                  </div>
                }
                subtitle={
                  request.paymentStatus === 'PAID'
                    ? language === 'ta'
                      ? 'முழு தொகையும் UPI மூலம் சரிபார்க்கப்பட்டது'
                      : 'Full confirmed amount verified via Thari UPI'
                    : language === 'ta'
                      ? 'ஆசாரியின் QR குறியீட்டை ஸ்கேன் செய்து முழுத் தொகையைச் செலுத்தவும்'
                      : 'Scan Master’s official Thari Payment QR to complete full UPI payment'
                }
              />
              <CardContent className="space-y-3 text-xs sm:text-sm">
                <div className="flex items-center justify-between rounded-xl bg-stone-50 p-3 border border-stone-200">
                  <span className="text-slate-600 font-semibold">
                    {language === 'ta' ? 'இறுதித் தொகை' : 'Confirmed Full Amount'}
                  </span>
                  <span className="font-mono font-black text-indigo-950 text-base">
                    ₹{Number(request.finalAmount ?? request.estimatedAmount ?? 0).toLocaleString('en-IN')}
                  </span>
                </div>
                {request.paymentStatus === 'PAID' ? (
                  <Button
                    variant="success"
                    size="sm"
                    onClick={() => setReceiptModalOpen(true)}
                    className="w-full"
                    icon={<Receipt className="w-4 h-4" />}
                  >
                    <span>{language === 'ta' ? 'டிஜிட்டல் ரசீதைப் பார்க்கவும்' : 'View Verified Digital Receipt'}</span>
                  </Button>
                ) : (
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
                    {language === 'ta'
                      ? 'இந்தப் பணிக்கு ஆசாரி வழங்கும் Thari QR குறியீட்டை ஸ்கேன் செய்து முழுத் தொகையையும் ஒரே UPI பரிவர்த்தனையில் செலுத்தவும்.'
                      : 'Ask the Master to display their Thari Payment QR code. Scanning opens Thari Secure UPI Checkout locked to the exact confirmed amount.'}
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          <Card className="border-stone-200/90 shadow-craft-xs">
            <CardHeader
              title={
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-indigo-700" />
                  <span>{language === 'ta' ? 'வரப்பெற்ற விலைப்பட்டியல்கள்' : 'Received Quotations'}</span>
                </div>
              }
              subtitle={`${quotes.length} Jacquard Master quotation(s)`}
            />
            <CardContent className="space-y-4">
              {quotes.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500 bg-stone-50 rounded-xl border border-stone-100">
                  <Clock className="w-6 h-6 text-slate-400 mx-auto mb-2 animate-spin" />
                  <p className="font-semibold text-slate-700">Awaiting Jacquard Master Quotes</p>
                  <p className="mt-1 text-slate-500">
                    Nearby masters in {request.location?.district} have been notified and will submit quotes shortly.
                  </p>
                </div>
              ) : (
                quotes.map((q) => (
                  <div
                    key={q._id}
                    className={`p-4 rounded-xl border transition-all ${
                      q.status === 'ACCEPTED'
                        ? 'border-emerald-500 bg-emerald-50/40 ring-2 ring-emerald-100'
                        : q.status === 'REJECTED'
                        ? 'border-stone-200 bg-stone-50 opacity-60'
                        : 'border-amber-300 bg-white shadow-2xs'
                    }`}
                  >
                    {/* Worker Info */}
                    <div className="flex items-start justify-between gap-2 border-b border-stone-100 pb-3">
                      <div>
                        <h4 className="text-xs font-black text-slate-900">
                          {q.workerId?.name || 'Jacquard Master'}
                        </h4>
                        <p className="text-[11px] text-slate-500 font-medium">
                          Experience: {q.workerId?.experienceYears || '15+'} years • Phone: {q.workerId?.phone}
                        </p>
                      </div>
                      <Badge status={q.status} />
                    </div>

                    {/* Pricing Breakdown */}
                    <div className="py-3 space-y-1.5 text-xs text-slate-600">
                      <div className="flex justify-between">
                        <span>Base Work Charge:</span>
                        <span className="font-medium text-slate-900">₹{q.baseCharge}</span>
                      </div>
                      {q.additionalCharge > 0 && (
                        <div className="flex justify-between">
                          <span>Fitting / Extra Materials:</span>
                          <span className="font-medium text-slate-900">₹{q.additionalCharge}</span>
                        </div>
                      )}
                      {q.travelCharge > 0 && (
                        <div className="flex justify-between">
                          <span>Travel / Conveyance:</span>
                          <span className="font-medium text-slate-900">₹{q.travelCharge}</span>
                        </div>
                      )}
                      <div className="flex justify-between font-bold text-sm text-indigo-950 pt-2 border-t border-stone-100">
                        <span>Total Quoted:</span>
                        <span className="text-base text-indigo-900 font-mono">₹{q.totalAmount}</span>
                      </div>
                    </div>

                    {q.notes && (
                      <p className="text-[11px] bg-stone-50 p-2 rounded-lg text-slate-600 mb-3 italic">
                        "{q.notes}"
                      </p>
                    )}

                    {/* Action buttons */}
                    {q.status === 'SENT' && request.status !== 'CONFIRMED' && (
                      <div className="flex items-center gap-2 pt-2">
                        <Button
                          size="sm"
                          variant="success"
                          className="flex-1 text-xs"
                          onClick={() => {
                            setSelectedQuote(q);
                            setActionType('ACCEPT');
                          }}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                          <span>Accept & Confirm</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-red-600 hover:bg-red-50 text-xs"
                          onClick={() => {
                            setSelectedQuote(q);
                            setActionType('REJECT');
                          }}
                        >
                          <XCircle className="w-3.5 h-3.5 mr-1" />
                          <span>Decline</span>
                        </Button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Accept / Reject Quote Modal */}
      <Modal
        isOpen={!!selectedQuote && !!actionType}
        onClose={() => {
          setSelectedQuote(null);
          setActionType(null);
        }}
        title={actionType === 'ACCEPT' ? 'Confirm & Accept Quotation' : 'Decline Quotation'}
      >
        {selectedQuote && (
          <div className="space-y-4 text-xs sm:text-sm">
            {actionType === 'ACCEPT' ? (
              <>
                <p className="text-slate-600">
                  You are confirming the Jacquard work with{' '}
                  <strong>{selectedQuote.workerId?.name}</strong> for a total agreed charge of{' '}
                  <strong className="text-indigo-950 text-base font-mono">₹{selectedQuote.totalAmount}</strong>.
                </p>
                <div className="p-3 bg-indigo-50 border border-indigo-100 rounded-xl text-xs text-indigo-900">
                  ✓ This will automatically book Master Artisan {selectedQuote.workerId?.name} and create
                  a confirmed Job ticket.
                </div>
              </>
            ) : (
              <>
                <p className="text-slate-600">
                  Please specify a reason for declining the quote from {selectedQuote.workerId?.name}:
                </p>
                <textarea
                  rows={2}
                  placeholder="e.g. Rate higher than budget / schedule mismatch"
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 p-2.5 text-xs focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-700"
                />
              </>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-stone-100">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedQuote(null);
                  setActionType(null);
                }}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                variant={actionType === 'ACCEPT' ? 'success' : 'danger'}
                onClick={handleQuoteResponse}
                isLoading={isSubmittingAction}
              >
                {actionType === 'ACCEPT' ? 'Confirm Acceptance' : 'Decline Quote'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Cancel Request Modal */}
      <Modal
        isOpen={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        title="Cancel Work Request"
      >
        <div className="space-y-4 text-xs sm:text-sm">
          <p className="text-slate-600">
            Are you sure you want to cancel this work request? This will close all discussions with
            artisans.
          </p>
          <textarea
            rows={2}
            placeholder="Reason for cancellation (optional)"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            className="w-full rounded-xl border border-stone-300 p-2.5 text-xs focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-700"
          />
          <div className="flex justify-end gap-2 pt-2 border-t border-stone-100">
            <Button variant="outline" size="sm" onClick={() => setCancelModalOpen(false)}>
              Keep Request
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={handleCancelRequest}
              isLoading={isSubmittingAction}
            >
              Confirm Cancellation
            </Button>
          </div>
        </div>
      </Modal>

      <DigitalReceiptModal
        isOpen={receiptModalOpen}
        onClose={() => setReceiptModalOpen(false)}
        workRequestId={request._id}
      />
    </div>
  );
};
