import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { jobApi } from '../../api/jobApi';
import { qrPaymentApi } from '../../api/qrPaymentApi';
import { IPayment } from '../../types';
import { Card, CardHeader, CardContent } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { ThariWatermark } from '../../components/ui/ThariWatermark';
import { PaymentQrCard } from '../../components/payment/PaymentQrCard';
import { DigitalReceiptModal } from '../../components/payment/DigitalReceiptModal';
import { Receipt, QrCode, CheckCircle2, Clock } from 'lucide-react';

interface MasterQrItem {
  workRequestId: string;
  requestId: string;
  weaverName: string;
  serviceType: string;
  confirmedAmount: number;
  paidAmount?: number;
  paymentStatus: string;
  completedAt?: string;
  paidAt?: string;
  gatewayPaymentId?: string | null;
  receiptId?: string | null;
  hasActiveQr?: boolean;
}

export const WorkerChargesPage: React.FC = () => {
  const { language } = useLanguage();
  const isTa = language === 'ta';
  const [payments, setPayments] = useState<IPayment[]>([]);
  const [awaitingPayment, setAwaitingPayment] = useState<MasterQrItem[]>([]);
  const [paidWorks, setPaidWorks] = useState<MasterQrItem[]>([]);
  const [totalVerifiedEarnings, setTotalVerifiedEarnings] = useState(0);
  const [monthlySummary, setMonthlySummary] = useState<
    Array<{ month: string; paidCount: number; earnings: number }>
  >([]);
  const [isLoading, setIsLoading] = useState(true);

  const [selectedQrItem, setSelectedQrItem] = useState<MasterQrItem | null>(null);
  const [receiptWorkId, setReceiptWorkId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [legacyRes, qrRes] = await Promise.all([
        jobApi.getPayments().catch(() => ({ success: false, data: { payments: [] } })),
        qrPaymentApi.getPaymentHistory().catch(() => ({ success: false, data: null }))
      ]);
      if (legacyRes?.success) {
        setPayments(legacyRes.data.payments || []);
      }
      if (qrRes?.success && qrRes.data) {
        setAwaitingPayment(qrRes.data.awaitingPayment || []);
        setPaidWorks(qrRes.data.paidWorks || []);
        setTotalVerifiedEarnings(Number(qrRes.data.totalVerifiedEarnings || 0));
        setMonthlySummary(qrRes.data.monthlySummary || []);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const legacyCollected = payments
    .filter((p) => p.status === 'PAID')
    .reduce((sum, p) => sum + p.amount, 0);

  const totalPendingAmount = awaitingPayment.reduce(
    (sum, item) => sum + Number(item.confirmedAmount || 0),
    0
  );

  return (
    <div className="relative space-y-6 max-w-5xl mx-auto pb-12">
      <ThariWatermark variant="loom-watermark" position="top-right" opacity="opacity-[0.03]" />

      <PageHeader
        badge="EARNINGS & QR • கட்டண பதிவேடு"
        title={isTa ? 'கட்டணம், QR & வருவாய் பதிவேடு' : 'Charges, QR Collections & Earnings'}
        subtitle={
          isTa
            ? 'முடிக்கப்பட்ட தறி பணிகளுக்கான QR கட்டண நிலை மற்றும் சரிபார்க்கப்பட்ட வருவாய்'
            : 'Track verified UPI QR payouts, awaiting collections, and monthly earnings.'
        }
      />

      {/* Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-5 border-stone-200/90 bg-emerald-50/50">
          <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider block">
            {isTa ? 'சரிபார்க்கப்பட்ட UPI வருவாய்' : 'Verified QR Earnings'}
          </span>
          <p className="text-3xl font-black text-emerald-950 mt-1 font-mono">
            ₹{(totalVerifiedEarnings + legacyCollected).toLocaleString('en-IN')}
          </p>
          <span className="text-[11px] text-emerald-700 mt-1 block font-medium">
            {paidWorks.length} {isTa ? 'முழு கட்டணங்கள்' : 'verified paid works'}
          </span>
        </Card>

        <Card className="p-5 border-stone-200/90 bg-amber-50/50">
          <span className="text-xs font-bold text-amber-800 uppercase tracking-wider block">
            {isTa ? 'கட்டணம் நிலுவையில்' : 'Awaiting Weaver Scan'}
          </span>
          <p className="text-3xl font-black text-amber-950 mt-1 font-mono">
            ₹{totalPendingAmount.toLocaleString('en-IN')}
          </p>
          <span className="text-[11px] text-amber-700 mt-1 block font-medium">
            {awaitingPayment.length} {isTa ? 'முடிந்த பணிகள்' : 'completed work(s) awaiting QR UPI'}
          </span>
        </Card>

        <Card className="p-5 border-stone-200/90">
          <span className="text-xs font-bold text-stone-600 uppercase tracking-wider block">
            {isTa ? 'மாதாந்திர சுருக்கம்' : 'Months With Verified Payouts'}
          </span>
          <p className="text-3xl font-black text-stone-900 mt-1 font-mono">
            {monthlySummary.length}
          </p>
          <span className="text-[11px] text-stone-500 mt-1 block">
            {monthlySummary[0]
              ? `Latest (${monthlySummary[0].month}): ₹${monthlySummary[0].earnings.toLocaleString('en-IN')}`
              : 'No monthly payouts yet'}
          </span>
        </Card>
      </div>

      {/* Completed Works Awaiting Payment */}
      <Card>
        <CardHeader
          title={isTa ? 'கட்டணம் நிலுவையில் உள்ள பணிகள் (QR காட்டவும்)' : 'Completed Works Awaiting Payment'}
          subtitle={
            isTa
              ? 'நெசவாளர் ஸ்கேன் செய்ய அதிகாரப்பூர்வ Thari Payment QR ஐத் திறக்கவும்'
              : 'Show or print the official Payment QR code for Weaver full UPI payment'
          }
        />
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-xs text-stone-500">Loading...</div>
          ) : awaitingPayment.length === 0 ? (
            <div className="p-6 text-center text-xs text-stone-500">
              {isTa ? 'நிலுவையில் உள்ள கட்டணப் பணிகள் இல்லை.' : 'No completed works awaiting QR payment.'}
            </div>
          ) : (
            <div className="divide-y divide-stone-100">
              {awaitingPayment.map((item) => (
                <div key={item.workRequestId} className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/worker/requests/${item.workRequestId}`}
                        className="font-mono text-xs font-bold text-indigo-700 hover:underline"
                      >
                        {item.requestId}
                      </Link>
                      <Badge status={item.paymentStatus} size="sm" />
                    </div>
                    <p className="text-xs font-semibold text-stone-800">
                      {item.weaverName} · {item.serviceType}
                    </p>
                    <span className="text-[11px] text-stone-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Completed {item.completedAt ? new Date(item.completedAt).toLocaleDateString() : '-'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-base font-black text-amber-900 font-mono">
                      ₹{Number(item.confirmedAmount).toLocaleString('en-IN')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedQrItem(item)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-thari-gradient px-3.5 py-2 text-xs font-bold text-white shadow-craft-sm hover:brightness-110 cursor-pointer"
                    >
                      <QrCode className="w-4 h-4" />
                      {isTa ? 'Payment QR காட்டு' : 'View Payment QR'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Verified Paid Works */}
      <Card>
        <CardHeader
          title={isTa ? 'வெற்றிகரமாகப் பெறப்பட்ட UPI கட்டணங்கள்' : 'Successfully Paid Works (Verified UPI)'}
          subtitle={isTa ? 'நுழைவாயில் பரிவர்த்தனை எண் மற்றும் டிஜிட்டல் ரசீதுகள்' : 'Verified full payments with gateway references and digital receipts'}
        />
        <CardContent className="p-0">
          {paidWorks.length === 0 && payments.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={Receipt}
                variant="seal"
                title={isTa ? 'பரிவர்த்தனைகள் ஏதுமில்லை' : 'No verified payment records yet'}
                description={
                  isTa
                    ? 'முடிக்கப்பட்ட தறி பணிகளுக்கான கட்டண ரசீதுகள் இங்கு காண்பிக்கப்படும்.'
                    : 'Verified receipts for completed handloom jobs will appear here.'
                }
              />
            </div>
          ) : (
            <div className="divide-y divide-stone-100">
              {paidWorks.map((item) => (
                <div key={item.workRequestId} className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-stone-900">{item.requestId}</span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                        <CheckCircle2 className="w-3 h-3" /> PAID
                      </span>
                    </div>
                    <p className="text-xs text-stone-700 font-medium">
                      Weaver: {item.weaverName} · {item.serviceType}
                    </p>
                    <span className="text-[11px] text-stone-400 block font-mono">
                      Gateway Ref: {item.gatewayPaymentId || item.receiptId || '-'} ·{' '}
                      {item.paidAt ? new Date(item.paidAt).toLocaleDateString() : '-'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-base font-black text-emerald-900 font-mono">
                      ₹{Number(item.paidAmount || item.confirmedAmount).toLocaleString('en-IN')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setReceiptWorkId(item.workRequestId)}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                      {isTa ? 'ரசீது' : 'Receipt'}
                    </button>
                  </div>
                </div>
              ))}
              {payments.map((p) => (
                <div key={p._id} className="p-4 sm:p-5 flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-stone-900">{p.paymentId}</span>
                      <Badge status={p.status} size="sm" />
                    </div>
                    <p className="text-xs text-stone-700 font-medium">
                      Weaver: {p.weaverId?.businessName || p.weaverId?.name}
                    </p>
                    <span className="text-[11px] text-stone-400 block">
                      Method: {p.method} {p.transactionReference && `• Ref: ${p.transactionReference}`} •{' '}
                      {new Date(p.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-base font-black text-emerald-900 block font-mono">₹{p.amount}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Modal
        isOpen={Boolean(selectedQrItem)}
        onClose={() => setSelectedQrItem(null)}
        title={selectedQrItem ? `Payment QR · ${selectedQrItem.requestId}` : 'Payment QR'}
      >
        {selectedQrItem && (
          <PaymentQrCard
            workRequestId={selectedQrItem.workRequestId}
            requestStatus="COMPLETED"
            paymentStatus={selectedQrItem.paymentStatus}
            confirmedAmount={selectedQrItem.confirmedAmount}
            onStatusRefresh={loadData}
          />
        )}
      </Modal>

      <DigitalReceiptModal
        isOpen={Boolean(receiptWorkId)}
        onClose={() => setReceiptWorkId(null)}
        workRequestId={receiptWorkId || undefined}
      />
    </div>
  );
};
