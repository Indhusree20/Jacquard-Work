import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import {
  ShieldCheck,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Lock,
  Smartphone,
  Receipt,
  ArrowLeft,
  RefreshCw,
  Loader2,
  XCircle
} from 'lucide-react';
import { qrPaymentApi } from '../../api/qrPaymentApi';
import { IDigitalReceipt, IQrSessionDetails } from '../../types';
import { DigitalReceiptModal } from '../../components/payment/DigitalReceiptModal';

declare global {
  interface Window {
    Razorpay?: any;
  }
}

const loadRazorpayScript = (): Promise<boolean> => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

export const WeaverPayPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { t, language } = useLanguage();
  const isTa = language === 'ta';

  const [session, setSession] = useState<IQrSessionDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<{ code?: string; message: string } | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  const [isInitiating, setIsInitiating] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [sandboxModal, setSandboxModal] = useState<{
    orderId: string;
    confirmedAmount: number;
    paymentRef: string;
  } | null>(null);
  const [sandboxVpa, setSandboxVpa] = useState('weaver@okaxis');

  const [verifiedReceipt, setVerifiedReceipt] = useState<IDigitalReceipt | null>(null);
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);

  const fetchSession = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setLoadError(null);
    try {
      const res = await qrPaymentApi.getSessionByToken(token);
      setSession(res.data);
      if (res.data.receipt) {
        setVerifiedReceipt(res.data.receipt);
      }
    } catch (err: any) {
      const data = err?.response?.data;
      setLoadError({
        code: data?.code,
        message: data?.message || 'Unable to load payment session.'
      });
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchSession();
  }, [fetchSession]);

  const handleCheckStatus = async () => {
    if (!token) return;
    setIsVerifying(true);
    setFeedback(null);
    try {
      const res = await qrPaymentApi.reconcileStatus(token);
      if (res.data.status === 'SUCCESS' && res.data.receipt) {
        setVerifiedReceipt(res.data.receipt);
        setFeedback({
          type: 'success',
          message: isTa ? 'முழு கட்டணம் சரிபார்க்கப்பட்டது!' : 'Full payment verified!'
        });
      } else if (res.data.status === 'FAILED') {
        setFeedback({
          type: 'error',
          message: res.data.failureReason || 'Payment failed. You may retry.'
        });
      } else {
        setFeedback({
          type: 'info',
          message: isTa
            ? 'கட்டணம் இன்னும் செயலாக்கத்தில் உள்ளது.'
            : 'Payment is still awaiting gateway confirmation.'
        });
      }
      await fetchSession();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.response?.data?.message || 'Could not reconcile payment status'
      });
    } finally {
      setIsVerifying(false);
    }
  };

  const handlePayFullAmount = async () => {
    if (!token || !session) return;
    setIsInitiating(true);
    setFeedback(null);
    try {
      const orderResp = await qrPaymentApi.createFullPaymentOrder(token);
      const order = orderResp.data;

      if (order.gatewayMode === 'razorpay') {
        const scriptOk = await loadRazorpayScript();
        if (!scriptOk) {
          setFeedback({
            type: 'error',
            message: 'Unable to load Razorpay Checkout. Check your network connection.'
          });
          setIsInitiating(false);
          return;
        }

        const rzp = new window.Razorpay({
          key: order.keyId,
          amount: order.amountPaise,
          currency: order.currency,
          name: 'THARI Jacquard Work',
          description: `Full payment for ${session.workRequest.requestId}`,
          order_id: order.orderId,
          prefill: order.prefill,
          method: {
            upi: true,
            card: false,
            netbanking: false,
            wallet: false
          },
          theme: { color: '#4338ca' },
          handler: async (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            setIsVerifying(true);
            try {
              const verifyRes = await qrPaymentApi.verifyFullPayment({
                token,
                ...response
              });
              if (verifyRes.data.status === 'SUCCESS' && verifyRes.data.receipt) {
                setVerifiedReceipt(verifyRes.data.receipt);
                setReceiptModalOpen(true);
                setFeedback({
                  type: 'success',
                  message: isTa ? 'கட்டணம் வெற்றிகரமாக முடிந்தது!' : 'Full payment verified!'
                });
              } else {
                setFeedback({
                  type: 'info',
                  message: verifyRes.data.message || 'Payment verification pending...'
                });
              }
              await fetchSession();
            } catch (vErr: any) {
              setFeedback({
                type: 'error',
                message: vErr?.response?.data?.message || 'Verification failed'
              });
              await fetchSession();
            } finally {
              setIsVerifying(false);
            }
          },
          modal: {
            ondismiss: async () => {
              await qrPaymentApi.markSessionPaymentFailed(
                token,
                order.orderId,
                'Checkout closed before completing UPI payment.'
              );
              await fetchSession();
            }
          }
        });

        rzp.on('payment.failed', async (failResp: any) => {
          const reason = failResp?.error?.description || 'UPI payment failed';
          await qrPaymentApi.markSessionPaymentFailed(token, order.orderId, reason);
          setFeedback({ type: 'error', message: reason });
          await fetchSession();
        });

        rzp.open();
      } else {
        setSandboxModal({
          orderId: order.orderId,
          confirmedAmount: order.confirmedAmount,
          paymentRef: order.paymentRef
        });
      }
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.response?.data?.message || 'Unable to start full payment'
      });
      await fetchSession();
    } finally {
      setIsInitiating(false);
    }
  };

  const handleSandboxOutcome = async (outcome: 'SUCCESS' | 'PROCESSING' | 'FAILED') => {
    if (!token || !sandboxModal) return;
    setIsVerifying(true);
    setFeedback(null);
    try {
      const simRes = await qrPaymentApi.sandboxSimulateCheckout({
        token,
        orderId: sandboxModal.orderId,
        outcome,
        vpa: sandboxVpa
      });

      if (outcome === 'FAILED') {
        await qrPaymentApi.markSessionPaymentFailed(
          token,
          sandboxModal.orderId,
          simRes.data.error || 'UPI payment declined in sandbox'
        );
        setSandboxModal(null);
        setFeedback({
          type: 'error',
          message: isTa
            ? 'UPI கட்டணம் தோல்வியடைந்தது. மீண்டும் முயற்சிக்கவும்.'
            : 'UPI payment failed. Work remains UNPAID.'
        });
        await fetchSession();
        return;
      }

      const verifyRes = await qrPaymentApi.verifyFullPayment({
        token,
        razorpay_order_id: simRes.data.razorpay_order_id!,
        razorpay_payment_id: simRes.data.razorpay_payment_id!,
        razorpay_signature: simRes.data.razorpay_signature!
      });

      setSandboxModal(null);
      if (verifyRes.data.status === 'SUCCESS' && verifyRes.data.receipt) {
        setVerifiedReceipt(verifyRes.data.receipt);
        setReceiptModalOpen(true);
        setFeedback({
          type: 'success',
          message: isTa
            ? 'முழு கட்டணம் வெற்றிகரமாக முடிந்தது!'
            : 'Full payment verified & receipt generated!'
        });
      } else {
        setFeedback({
          type: 'info',
          message: verifyRes.data.message || 'Payment is awaiting confirmation.'
        });
      }
      await fetchSession();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.response?.data?.message || 'Payment verification failed'
      });
    } finally {
      setIsVerifying(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col items-center justify-center py-20 text-loom-600">
        <Loader2 className="mb-3 h-10 w-10 animate-spin text-indigo-700" />
        <p className="text-sm font-medium">
          {isTa
            ? 'பாதுகாப்பான கட்டண அமர்வு சரிபார்க்கப்படுகிறது...'
            : 'Verifying Thari secure payment session...'}
        </p>
      </div>
    );
  }

  if (loadError || !session) {
    return (
      <div className="mx-auto max-w-xl py-10">
        <div className="rounded-2xl border border-red-200 bg-white p-6 shadow-craft-sm dark:border-red-900 dark:bg-loom-900">
          <div className="flex items-start gap-3">
            <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-600" />
            <div className="space-y-2">
              <h2 className="text-lg font-bold text-loom-900 dark:text-loom-100">
                {loadError?.code === 'QR_EXPIRED'
                  ? 'Payment QR Expired'
                  : loadError?.code === 'QR_SUPERSEDED'
                    ? 'QR Replaced With Newer Code'
                    : 'Payment QR Unavailable'}
              </h2>
              <p className="text-sm text-loom-600 dark:text-loom-300">
                {loadError?.message || 'This QR payment link is invalid or cannot be accessed by your account.'}
              </p>
              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => navigate('/weaver/payments')}
                  className="rounded-xl bg-indigo-700 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800"
                >
                  {isTa ? 'எனது கட்டணங்கள்' : 'Go to My Payments'}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/weaver/dashboard')}
                  className="rounded-xl border border-loom-300 px-4 py-2 text-xs font-semibold text-loom-700 hover:bg-loom-50 dark:border-loom-700 dark:text-loom-200"
                >
                  {isTa ? 'முகப்பு' : 'Back to Dashboard'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const wr = session.workRequest;
  const isPaid = session.alreadyPaid || wr.paymentStatus === 'PAID';
  const isProcessing = !isPaid && session.status === 'PROCESSING';

  return (
    <div className="mx-auto max-w-2xl space-y-5 pb-12">
      <div className="flex items-center justify-between">
        <Link
          to={`/weaver/requests/${wr._id}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-loom-600 hover:text-indigo-700 dark:text-loom-300"
        >
          <ArrowLeft className="h-4 w-4" />
          {isTa ? 'கோரிக்கை விவரத்திற்குத் திரும்பு' : 'Back to Work Request'}
        </Link>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200">
          <Lock className="h-3.5 w-3.5" />
          {isTa ? 'Thari பாதுகாப்பு கட்டணம்' : 'Verified Server Amount'}
        </span>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-semibold ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : feedback.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-800'
                : 'border-amber-200 bg-amber-50 text-amber-800'
          }`}
        >
          {feedback.message}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-royal-100 bg-white/95 shadow-craft-lg dark:border-royal-700/70 dark:bg-[#191642]/95">
        <div className="border-b border-royal-800/30 bg-thari-gradient px-6 py-5 text-white">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="text-lg font-extrabold tracking-wide">
                {t('qrPayment.securePageTitle', 'THARI – SECURE PAYMENT')}
              </h1>
              <p className="mt-0.5 text-xs text-white/85">
                {isTa
                  ? 'முழு கட்டணத் தொகையையும் ஒரே UPI பரிவர்த்தனையில் செலுத்தவும்'
                  : 'Official Single Full-Amount UPI Payment Portal'}
              </p>
            </div>
            <ShieldCheck className="h-8 w-8 text-white/90" />
          </div>
        </div>

        <div className="space-y-5 p-6">
          {isPaid ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-950/30">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  <div>
                    <div className="text-sm font-extrabold text-emerald-900 dark:text-emerald-200">
                      {t('qrPayment.alreadyCompleted', 'PAYMENT ALREADY COMPLETED')}
                    </div>
                    <p className="mt-1 text-xs text-emerald-800 dark:text-emerald-300">
                      {isTa
                        ? 'இந்தப் பணிக்கான முழுத் தொகையும் ஏற்கனவே செலுத்தப்பட்டு சரிபார்க்கப்பட்டுள்ளது.'
                        : 'This completed work request has already been paid in full. Duplicate payments are blocked.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setReceiptModalOpen(true)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <Receipt className="h-4 w-4" />
                  {t('qrPayment.viewReceipt', 'View Receipt')}
                </button>
              </div>
            </div>
          ) : isProcessing ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/30">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  <div>
                    <div className="text-sm font-bold text-amber-900 dark:text-amber-200">
                      {isTa ? 'கட்டணம் செயலாக்கத்தில் உள்ளது' : 'Payment Processing / Awaiting Confirmation'}
                    </div>
                    <p className="mt-0.5 text-xs text-amber-800 dark:text-amber-300">
                      {isTa
                        ? 'உங்கள் UPI பரிவர்த்தனை நுழைவாயிலில் சரிபார்க்கப்படுகிறது.'
                        : 'An active payment transaction is awaiting confirmation. Check status before retrying.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isVerifying}
                  onClick={handleCheckStatus}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isVerifying ? 'animate-spin' : ''}`} />
                  {isTa ? 'நிலையைச் சரிபார்' : 'Check Status'}
                </button>
              </div>
            </div>
          ) : session.lastFailureReason ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <div>
                <span className="font-bold">Last attempt failed:</span> {session.lastFailureReason}. You may retry full UPI payment below.
              </div>
            </div>
          ) : null}

          <dl className="divide-y divide-loom-100 rounded-xl border border-loom-200 bg-loom-50/40 px-4 text-sm dark:divide-loom-800 dark:border-loom-700 dark:bg-loom-950/40">
            <div className="flex justify-between py-3">
              <dt className="text-loom-500">{isTa ? 'கோரிக்கை எண்' : 'Request ID'}</dt>
              <dd className="font-mono font-bold text-loom-900 dark:text-loom-100">{wr.requestId}</dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-loom-500">{isTa ? 'நெசவாளர்' : 'Weaver'}</dt>
              <dd className="font-semibold text-loom-900 dark:text-loom-100">{wr.weaverName}</dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-loom-500">{isTa ? 'ஆசாரி (Master)' : 'Master Artisan'}</dt>
              <dd className="font-semibold text-loom-900 dark:text-loom-100">{wr.masterName}</dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-loom-500">{isTa ? 'சேவை விவரம்' : 'Service Details'}</dt>
              <dd className="text-right font-medium text-loom-900 dark:text-loom-100">
                {wr.serviceType}
                {wr.serviceOption ? ` · ${wr.serviceOption}` : ''}
                {wr.quantity ? ` (${wr.quantity} ${wr.unit || ''})` : ''}
              </dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-loom-500">{isTa ? 'முடிந்த தேதி' : 'Work Completed Date'}</dt>
              <dd className="font-medium text-loom-900 dark:text-loom-100">
                {wr.completedAt ? new Date(wr.completedAt).toLocaleDateString() : '-'}
              </dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-loom-500">{isTa ? 'உறுதி செய்யப்பட்ட மொத்த தொகை' : 'Confirmed Final Amount'}</dt>
              <dd className="font-bold text-loom-900 dark:text-loom-100">
                ₹{Number(wr.confirmedAmount).toLocaleString('en-IN')}
              </dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-loom-500">{isTa ? 'செலுத்திய தொகை' : 'Amount Paid'}</dt>
              <dd className="font-semibold text-emerald-700 dark:text-emerald-400">
                ₹{Number(wr.amountPaid).toLocaleString('en-IN')}
              </dd>
            </div>
          </dl>

          <div className="rounded-2xl border border-sunset-300/60 bg-gradient-to-br from-royal-50/80 via-white to-sunset-50/70 p-5 dark:border-sunset-500/40 dark:from-royal-900/70 dark:to-sunset-950/35">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-royal-800 dark:text-sunset-300">
                  {t('qrPayment.outstandingFullAmount', 'Outstanding Amount Due (Full Payment Only)')}
                </div>
                <div className="mt-1 text-3xl font-black text-royal-950 dark:text-white">
                  ₹{Number(isPaid ? 0 : wr.outstandingAmount).toLocaleString('en-IN')}
                </div>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-thari-gradient text-white shadow-craft-sm">
                <Smartphone className="h-6 w-6" />
              </div>
            </div>

            <p className="mt-3 text-xs text-slate-600 dark:text-slate-300/85">
              {`Full amount ₹${Number(wr.confirmedAmount).toLocaleString('en-IN')} is retrieved directly from Thari database records. Partial payments, installments, or manual amount edits are not permitted.`}
            </p>

            {!isPaid && (
              <button
                type="button"
                disabled={isInitiating || isVerifying}
                onClick={handlePayFullAmount}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-thari-gradient px-5 py-3.5 text-sm font-bold text-white shadow-thari-glow transition hover:brightness-110 disabled:opacity-60 cursor-pointer"
              >
                {isInitiating || isVerifying ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{isTa ? 'செயலாக்கப்படுகிறது...' : 'Opening Secure UPI Checkout...'}</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" />
                    <span>
                      {isTa
                        ? `முழு தொகையை செலுத்தவும் (₹${Number(wr.confirmedAmount).toLocaleString('en-IN')})`
                        : `PAY FULL AMOUNT (₹${Number(wr.confirmedAmount).toLocaleString('en-IN')})`}
                    </span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {sandboxModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-loom-200 bg-white p-6 shadow-2xl dark:border-loom-700 dark:bg-loom-900">
            <div className="flex items-center justify-between border-b border-loom-200 pb-3 dark:border-loom-700">
              <div>
                <h3 className="text-base font-bold text-loom-900 dark:text-loom-100">
                  Razorpay UPI Checkout (Sandbox Mode)
                </h3>
                <p className="text-xs text-loom-500">Order: {sandboxModal.orderId}</p>
              </div>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                SANDBOX
              </span>
            </div>

            <div className="mt-4 space-y-4">
              <div className="flex items-center justify-between rounded-xl bg-loom-50 p-3.5 dark:bg-loom-800">
                <span className="text-xs font-medium text-loom-600 dark:text-loom-300">
                  Locked UPI Amount
                </span>
                <span className="text-xl font-black text-indigo-900 dark:text-white">
                  ₹{Number(sandboxModal.confirmedAmount).toLocaleString('en-IN')}
                </span>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-loom-700 dark:text-loom-300">
                  Payer UPI ID / VPA
                </label>
                <input
                  type="text"
                  value={sandboxVpa}
                  onChange={(e) => setSandboxVpa(e.target.value)}
                  className="w-full rounded-xl border border-loom-300 px-3 py-2 text-sm dark:border-loom-600 dark:bg-loom-800 dark:text-white"
                  placeholder="weaver@okaxis"
                />
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={isVerifying}
                  onClick={() => handleSandboxOutcome('SUCCESS')}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {isVerifying ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  Complete Full UPI Payment (₹{Number(sandboxModal.confirmedAmount).toLocaleString('en-IN')})
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isVerifying}
                    onClick={() => handleSandboxOutcome('PROCESSING')}
                    className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                  >
                    Simulate Pending
                  </button>
                  <button
                    type="button"
                    disabled={isVerifying}
                    onClick={() => handleSandboxOutcome('FAILED')}
                    className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    Simulate Failure
                  </button>
                </div>
                <button
                  type="button"
                  disabled={isVerifying}
                  onClick={() => setSandboxModal(null)}
                  className="w-full rounded-xl py-2 text-xs font-medium text-loom-500 hover:text-loom-800"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <DigitalReceiptModal
        isOpen={receiptModalOpen}
        onClose={() => setReceiptModalOpen(false)}
        workRequestId={wr._id}
        initialReceipt={verifiedReceipt}
      />
    </div>
  );
};
