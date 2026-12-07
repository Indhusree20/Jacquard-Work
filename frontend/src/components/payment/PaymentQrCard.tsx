import React, { useEffect, useState, useCallback } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import {
  QrCode,
  Download,
  Printer,
  Copy,
  RefreshCw,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Loader2,
  Receipt
} from 'lucide-react';
import { qrPaymentApi } from '../../api/qrPaymentApi';
import { IPaymentQrData } from '../../types';
import { DigitalReceiptModal } from './DigitalReceiptModal';

interface PaymentQrCardProps {
  workRequestId: string;
  requestStatus: string;
  paymentStatus?: string;
  confirmedAmount: number;
  allowRegenerate?: boolean;
  onStatusRefresh?: () => void;
}

export const PaymentQrCard: React.FC<PaymentQrCardProps> = ({
  workRequestId,
  requestStatus,
  paymentStatus,
  confirmedAmount,
  allowRegenerate = true,
  onStatusRefresh
}) => {
  const { t, language } = useLanguage();
  const isTa = language === 'ta';
  const [qrData, setQrData] = useState<IPaymentQrData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showReceipt, setShowReceipt] = useState(false);

  const showTempNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  };

  const loadQr = useCallback(
    async (regenerate = false) => {
      if (requestStatus !== 'COMPLETED') return;
      setLoading(true);
      setError(null);
      try {
        const res = await qrPaymentApi.generateOrGetQr(workRequestId, regenerate);
        setQrData(res.data);
        if (regenerate) {
          showTempNotice(isTa ? 'புதிய கட்டண QR குறியீடு உருவாக்கப்பட்டது' : 'Fresh Payment QR generated');
        }
      } catch (err: any) {
        const msg = err?.response?.data?.message || 'Unable to load Payment QR code';
        setError(msg);
      } finally {
        setLoading(false);
      }
    },
    [workRequestId, requestStatus, isTa]
  );

  useEffect(() => {
    loadQr(false);
  }, [loadQr]);

  if (requestStatus !== 'COMPLETED') return null;

  const effectivePaymentStatus = qrData?.workRequest?.paymentStatus || paymentStatus || 'UNPAID';
  const isPaid = effectivePaymentStatus === 'PAID' || qrData?.status === 'PAID';

  const handleDownloadQr = () => {
    if (!qrData?.qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrData.qrDataUrl;
    link.download = `THARI-QR-${qrData.workRequest.requestId}.png`;
    link.click();
  };

  const handleCopyLink = async () => {
    if (!qrData?.paymentUrl) return;
    try {
      await navigator.clipboard.writeText(qrData.paymentUrl);
      showTempNotice(isTa ? 'கட்டண இணைப்பு நகலெடுக்கப்பட்டது' : 'Payment link copied to clipboard');
    } catch {
      setError('Copy failed');
    }
  };

  const handlePrintQr = () => {
    if (!qrData) return;
    const win = window.open('', '_blank', 'width=540,height=680');
    if (!win) {
      window.print();
      return;
    }
    win.document.open();
    win.document.write(`<!doctype html>
<html>
<head><title>THARI Payment QR - ${qrData.workRequest.requestId}</title>
<style>
  body { font-family: system-ui, sans-serif; text-align: center; padding: 32px; color: #1f1b16; }
  .box { border: 2px solid #8c2f2f; border-radius: 14px; padding: 24px; max-width: 380px; margin: 0 auto; }
  img { width: 240px; height: 240px; }
  .amt { font-size: 28px; font-weight: 800; color: #8c2f2f; margin: 12px 0 4px; }
  .meta { font-size: 13px; color: #57534e; margin: 4px 0; }
</style>
</head>
<body>
  <div class="box">
    <h2 style="margin:0 0 6px;color:#8c2f2f;">THARI JACQUARD WORK</h2>
    <div class="meta">Official Full-Amount UPI Payment QR</div>
    <img src="${qrData.qrDataUrl}" alt="Thari Payment QR" />
    <div class="amt">₹${Number(qrData.confirmedAmount).toLocaleString('en-IN')}</div>
    <div class="meta"><strong>Request:</strong> ${qrData.workRequest.requestId}</div>
    <div class="meta"><strong>Weaver:</strong> ${qrData.workRequest.weaverName}</div>
    <div class="meta"><strong>Service:</strong> ${qrData.workRequest.serviceType}</div>
    <p style="font-size:11px;color:#78716c;margin-top:14px;">Scan with Thari / Phone camera to open Thari Secure UPI Payment page. Full amount only.</p>
  </div>
</body>
</html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  };

  return (
    <div className="rounded-2xl border border-royal-100/90 bg-white/95 p-5 shadow-craft-xs dark:border-royal-700/70 dark:bg-[#191642]/92 relative overflow-hidden">
      <div className="absolute top-0 inset-x-0 h-[3px] bg-thari-gradient" />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-royal-100/80 pb-3 dark:border-royal-800">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-thari-gradient text-white shadow-craft-sm">
            <QrCode className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-royal-950 dark:text-white">
              {t('qrPayment.cardTitle', 'Official Thari Payment QR')}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-300/80">
              {isTa
                ? 'முழு கட்டணத் தொகையை UPI மூலம் பெற இந்த QR குறியீட்டை பகிரவும்'
                : 'Weaver scans this QR to pay the full confirmed amount via UPI inside Thari'}
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
            isPaid
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
              : effectivePaymentStatus === 'PROCESSING'
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                : 'bg-ochre-100 text-ochre-800 dark:bg-ochre-950/50 dark:text-ochre-300'
          }`}
        >
          {isPaid ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
          {isPaid ? 'PAID' : effectivePaymentStatus}
        </span>
      </div>

      {notice && (
        <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
          {notice}
        </div>
      )}

      {isPaid ? (
        <div className="space-y-4">
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 sm:flex-row sm:items-center dark:border-emerald-800 dark:bg-emerald-950/30">
            <div>
              <div className="text-sm font-bold text-emerald-800 dark:text-emerald-200">
                {t('qrPayment.paidInFull', 'Full Amount Paid & Verified via Thari UPI')}
              </div>
              <div className="mt-1 text-xs text-emerald-700 dark:text-emerald-300">
                {isTa ? 'பெறப்பட்ட தொகை' : 'Verified Amount'}: ₹
                {Number(qrData?.confirmedAmount || confirmedAmount).toLocaleString('en-IN')}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowReceipt(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700"
            >
              <Receipt className="h-4 w-4" />
              {t('qrPayment.viewReceipt', 'View Digital Receipt')}
            </button>
          </div>
        </div>
      ) : loading && !qrData ? (
        <div className="flex items-center justify-center py-10 text-loom-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-madder-600" />
          <span className="text-sm">
            {isTa ? 'கட்டண QR உருவாக்கப்படுகிறது...' : 'Generating secure Payment QR...'}
          </span>
        </div>
      ) : error ? (
        <div className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => loadQr(false)}
            className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
          >
            {isTa ? 'மீண்டும் முயற்சிக்கவும்' : 'Retry QR Generation'}
          </button>
        </div>
      ) : qrData ? (
        <div className="grid gap-5 md:grid-cols-[220px_1fr]">
          <div className="flex flex-col items-center justify-center rounded-xl border border-loom-200 bg-loom-50/60 p-4 dark:border-loom-700 dark:bg-loom-950/60">
            <img
              src={qrData.qrDataUrl}
              alt={`Thari Payment QR for ${qrData.workRequest.requestId}`}
              className="h-44 w-44 rounded-lg border border-loom-200 bg-white p-1.5 shadow-sm"
            />
            <span className="mt-2 font-mono text-[11px] font-semibold text-loom-500">
              {qrData.workRequest.requestId}
            </span>
          </div>

          <div className="flex flex-col justify-between space-y-4">
            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between rounded-xl bg-gradient-to-r from-royal-50/80 to-sunset-50/70 px-3.5 py-2.5 dark:from-royal-900/60 dark:to-sunset-950/35 border border-royal-100 dark:border-royal-800">
                <span className="text-slate-700 dark:text-slate-300 font-medium">
                  {t('qrPayment.fullAmountDue', 'Confirmed Full Amount Due')}
                </span>
                <span className="text-lg font-extrabold text-sunset-600 dark:text-sunset-400">
                  ₹{Number(qrData.confirmedAmount).toLocaleString('en-IN')}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg border border-loom-100 p-2.5 dark:border-loom-800">
                  <div className="text-loom-500">{isTa ? 'நெசவாளர்' : 'Weaver'}</div>
                  <div className="mt-0.5 font-semibold text-loom-900 dark:text-loom-100">
                    {qrData.workRequest.weaverName}
                  </div>
                </div>
                <div className="rounded-lg border border-loom-100 p-2.5 dark:border-loom-800">
                  <div className="text-loom-500">{isTa ? 'காலாவதி தேதி' : 'QR Valid Until'}</div>
                  <div className="mt-0.5 font-semibold text-loom-900 dark:text-loom-100">
                    {new Date(qrData.expiresAt).toLocaleDateString()}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  {t(
                    'qrPayment.lockedNotice',
                    'Amount is locked to the backend-confirmed total. Partial payments or manual status edits are disabled.'
                  )}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDownloadQr}
                className="inline-flex items-center gap-1.5 rounded-lg border border-loom-300 bg-white px-3 py-1.5 text-xs font-semibold text-loom-800 hover:bg-loom-50 dark:border-loom-600 dark:bg-loom-800 dark:text-loom-100"
              >
                <Download className="h-3.5 w-3.5" />
                {t('qrPayment.downloadQr', 'Download QR')}
              </button>
              <button
                type="button"
                onClick={handlePrintQr}
                className="inline-flex items-center gap-1.5 rounded-lg border border-loom-300 bg-white px-3 py-1.5 text-xs font-semibold text-loom-800 hover:bg-loom-50 dark:border-loom-600 dark:bg-loom-800 dark:text-loom-100"
              >
                <Printer className="h-3.5 w-3.5" />
                {t('qrPayment.printQr', 'Print QR')}
              </button>
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 rounded-lg border border-loom-300 bg-white px-3 py-1.5 text-xs font-semibold text-loom-800 hover:bg-loom-50 dark:border-loom-600 dark:bg-loom-800 dark:text-loom-100"
              >
                <Copy className="h-3.5 w-3.5" />
                {t('qrPayment.copyLink', 'Copy Payment Link')}
              </button>
              {allowRegenerate && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => loadQr(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-madder-300 bg-madder-50 px-3 py-1.5 text-xs font-semibold text-madder-700 hover:bg-madder-100 disabled:opacity-50 dark:border-madder-800 dark:bg-madder-950/40 dark:text-madder-300"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                  {t('qrPayment.regenerateQr', 'Regenerate QR')}
                </button>
              )}
              {onStatusRefresh && (
                <button
                  type="button"
                  onClick={() => {
                    loadQr(false);
                    onStatusRefresh();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-loom-600 hover:bg-loom-100 dark:text-loom-300 dark:hover:bg-loom-800"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {isTa ? 'நிலை புதுப்பிக்கவும்' : 'Refresh Status'}
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null}

      <DigitalReceiptModal
        isOpen={showReceipt}
        onClose={() => setShowReceipt(false)}
        workRequestId={workRequestId}
      />
    </div>
  );
};
