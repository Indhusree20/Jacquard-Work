import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import {
  CreditCard,
  CheckCircle2,
  Clock,
  Receipt,
  ExternalLink,
  Loader2,
  ShieldCheck
} from 'lucide-react';
import { qrPaymentApi } from '../../api/qrPaymentApi';
import { DigitalReceiptModal } from '../../components/payment/DigitalReceiptModal';

interface WeaverPaymentHistoryItem {
  workRequestId: string;
  requestId: string;
  masterName: string;
  serviceType: string;
  confirmedAmount: number;
  paidAmount: number;
  paymentStatus: string;
  paidAt?: string;
  completedAt?: string;
  receiptId?: string | null;
  gatewayPaymentId?: string | null;
  hasVerifiedReceipt: boolean;
}

export const WeaverPaymentsPage: React.FC = () => {
  const { language } = useLanguage();
  const isTa = language === 'ta';
  const [items, setItems] = useState<WeaverPaymentHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [receiptWorkId, setReceiptWorkId] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await qrPaymentApi.getPaymentHistory();
      setItems(res.data?.items || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const paidItems = items.filter((i) => i.paymentStatus === 'PAID');
  const pendingItems = items.filter((i) => i.paymentStatus !== 'PAID');
  const totalPaid = paidItems.reduce((sum, i) => sum + Number(i.paidAmount || i.confirmedAmount || 0), 0);
  const totalDue = pendingItems.reduce((sum, i) => sum + Number(i.confirmedAmount || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-loom-900 dark:text-loom-100">
            {isTa ? 'கட்டணங்கள் & டிஜிட்டல் ரசீதுகள்' : 'Payments & Digital Receipts'}
          </h1>
          <p className="text-sm text-loom-500 dark:text-loom-400">
            {isTa
              ? 'முழுமையான UPI கட்டண வரலாறு மற்றும் சரிபார்க்கப்பட்ட ரசீதுகள்'
              : 'Full UPI payment obligations for completed works and verified receipts'}
          </p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-800 dark:bg-amber-950/30">
          <div className="flex items-center justify-between text-xs font-semibold text-amber-800 dark:text-amber-300">
            <span>{isTa ? 'நிலுவையில் உள்ள கட்டணங்கள்' : 'Pending Full Payments'}</span>
            <Clock className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-black text-amber-950 dark:text-amber-100">
            ₹{totalDue.toLocaleString('en-IN')}
          </div>
          <div className="mt-0.5 text-xs text-amber-700 dark:text-amber-300">
            {pendingItems.length} {isTa ? 'பணிகள்' : 'completed work(s) awaiting QR UPI scan'}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-800 dark:bg-emerald-950/30">
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <span>{isTa ? 'செலுத்திய மொத்த தொகை' : 'Total Verified Paid'}</span>
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-black text-emerald-950 dark:text-emerald-100">
            ₹{totalPaid.toLocaleString('en-IN')}
          </div>
          <div className="mt-0.5 text-xs text-emerald-700 dark:text-emerald-300">
            {paidItems.length} {isTa ? 'வெற்றிகரமான கட்டணங்கள்' : 'verified full payment(s)'}
          </div>
        </div>

        <div className="rounded-2xl border border-loom-200 bg-white p-4 dark:border-loom-700 dark:bg-loom-900">
          <div className="flex items-center justify-between text-xs font-semibold text-loom-600 dark:text-loom-300">
            <span>{isTa ? 'கட்டண விதி' : 'Thari Payment Policy'}</span>
            <ShieldCheck className="h-4 w-4 text-indigo-700" />
          </div>
          <div className="mt-2 text-sm font-bold text-loom-900 dark:text-loom-100">
            100% Full UPI Only
          </div>
          <div className="mt-0.5 text-xs text-loom-500">
            {isTa
              ? 'ஆசாரியின் QR குறியீட்டை ஸ்கேன் செய்து முழு தொகையைச் செலுத்தவும்.'
              : 'Scan Master’s Thari QR to pay confirmed full amount.'}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-loom-200 bg-white shadow-craft-xs dark:border-loom-700 dark:bg-loom-900">
        <div className="border-b border-loom-200 px-5 py-3.5 dark:border-loom-700">
          <h2 className="flex items-center gap-2 text-sm font-bold text-loom-900 dark:text-loom-100">
            <CreditCard className="h-4 w-4 text-indigo-700" />
            {isTa ? 'பணி கட்டண பதிவுகள்' : 'Completed Work Payment Records'}
          </h2>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12 text-loom-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-700" />
            <span className="text-sm">{isTa ? 'ஏற்றப்படுகிறது...' : 'Loading payment history...'}</span>
          </div>
        ) : items.length === 0 ? (
          <div className="py-12 text-center text-sm text-loom-500">
            {isTa
              ? 'நிறைவுற்ற பணிகளுக்கான கட்டணப் பதிவுகள் எதுவும் இல்லை.'
              : 'No completed work payment records yet.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-loom-50 text-xs uppercase text-loom-500 dark:bg-loom-800/60">
                <tr>
                  <th className="px-4 py-3">Request ID</th>
                  <th className="px-4 py-3">Master</th>
                  <th className="px-4 py-3">Service</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Gateway Ref</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-loom-100 dark:divide-loom-800">
                {items.map((item) => {
                  const isPaid = item.paymentStatus === 'PAID';
                  return (
                    <tr key={item.workRequestId} className="hover:bg-loom-50/50 dark:hover:bg-loom-800/30">
                      <td className="px-4 py-3 font-mono font-semibold text-loom-900 dark:text-loom-100">
                        <Link
                          to={`/weaver/requests/${item.workRequestId}`}
                          className="text-indigo-700 hover:underline dark:text-indigo-300"
                        >
                          {item.requestId}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-loom-800 dark:text-loom-200">{item.masterName}</td>
                      <td className="px-4 py-3 text-loom-600 dark:text-loom-300">{item.serviceType}</td>
                      <td className="px-4 py-3 font-bold text-loom-900 dark:text-loom-100">
                        ₹{Number(item.confirmedAmount).toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            isPaid
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                          }`}
                        >
                          {item.paymentStatus}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-loom-500">
                        {item.gatewayPaymentId || '-'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {isPaid && item.hasVerifiedReceipt ? (
                          <button
                            type="button"
                            onClick={() => setReceiptWorkId(item.workRequestId)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <Receipt className="h-3.5 w-3.5" />
                            Receipt
                          </button>
                        ) : (
                          <Link
                            to={`/weaver/requests/${item.workRequestId}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-loom-300 px-3 py-1.5 text-xs font-semibold text-loom-700 hover:bg-loom-50 dark:border-loom-600 dark:text-loom-200"
                          >
                            Details
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <DigitalReceiptModal
        isOpen={Boolean(receiptWorkId)}
        onClose={() => setReceiptWorkId(null)}
        workRequestId={receiptWorkId || undefined}
      />
    </div>
  );
};
