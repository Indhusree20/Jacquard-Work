import React, { useEffect, useState, useCallback } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { jobApi } from '../../api/jobApi';
import { qrPaymentApi } from '../../api/qrPaymentApi';
import { IPayment } from '../../types';
import { Card, CardHeader, CardContent } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState } from '../../components/ui/EmptyState';
import { ThariWatermark } from '../../components/ui/ThariWatermark';
import { DigitalReceiptModal } from '../../components/payment/DigitalReceiptModal';
import { Receipt, Search } from 'lucide-react';

export const AdminPaymentsPage: React.FC = () => {
  const { language } = useLanguage();
  const isTa = language === 'ta';
  const [payments, setPayments] = useState<IPayment[]>([]);
  const [gatewaySummary, setGatewaySummary] = useState({
    totalSuccessfulPayments: 0,
    totalPendingPayments: 0,
    failedTransactions: 0,
    refundedTransactions: 0,
    totalVerifiedVolume: 0
  });
  const [gatewayTxs, setGatewayTxs] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [receiptWorkId, setReceiptWorkId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    try {
      const [legacyRes, gwRes] = await Promise.all([
        jobApi.getPayments({ limit: 100 }).catch(() => ({ success: false, data: { payments: [] } })),
        qrPaymentApi
          .getPaymentHistory({
            status: statusFilter !== 'ALL' ? statusFilter : undefined,
            search: searchTerm.trim() || undefined,
            startDate: startDate || undefined,
            endDate: endDate || undefined,
            limit: 50
          })
          .catch(() => ({ success: false, data: null }))
      ]);
      if (legacyRes?.success) {
        setPayments(legacyRes.data.payments || []);
      }
      if (gwRes?.success && gwRes.data) {
        setGatewaySummary(gwRes.data.summary);
        setGatewayTxs(gwRes.data.transactions || []);
      }
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, searchTerm, startDate, endDate]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const legacyVolume = payments
    .filter((p) => p.status === 'PAID')
    .reduce((sum, p) => sum + p.amount, 0);

  return (
    <div className="relative space-y-6 max-w-6xl mx-auto pb-12">
      <ThariWatermark variant="loom-watermark" position="top-right" opacity="opacity-[0.03]" />

      <PageHeader
        badge="RECONCILIATION • பணப்பரிவர்த்தனைகள்"
        title={isTa ? 'கட்டணங்கள் & பணப்பரிவர்த்தனைகள்' : 'Payments & Gateway Monitoring'}
        subtitle={
          isTa
            ? 'QR UPI நுழைவாயில் பரிவர்த்தனைகள் மற்றும் கைவினைஞர் கட்டணப் பதிவேடுகள்'
            : 'Monitor verified QR UPI full payments, pending attempts, failures, refunds, and receipts.'
        }
      />

      {/* Gateway Monitoring Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <Card className="p-4 bg-emerald-50/50 border-stone-200">
          <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider block">
            Verified Volume
          </span>
          <p className="text-2xl font-black text-emerald-950 mt-1 font-mono">
            ₹{(gatewaySummary.totalVerifiedVolume + legacyVolume).toLocaleString('en-IN')}
          </p>
        </Card>
        <Card className="p-4 border-stone-200">
          <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider block">
            Successful
          </span>
          <p className="text-2xl font-black text-stone-900 mt-1 font-mono">
            {gatewaySummary.totalSuccessfulPayments}
          </p>
        </Card>
        <Card className="p-4 border-stone-200">
          <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider block">
            Pending
          </span>
          <p className="text-2xl font-black text-amber-900 mt-1 font-mono">
            {gatewaySummary.totalPendingPayments}
          </p>
        </Card>
        <Card className="p-4 border-stone-200">
          <span className="text-[11px] font-bold text-red-700 uppercase tracking-wider block">
            Failed
          </span>
          <p className="text-2xl font-black text-red-800 mt-1 font-mono">
            {gatewaySummary.failedTransactions}
          </p>
        </Card>
        <Card className="p-4 border-stone-200">
          <span className="text-[11px] font-bold text-indigo-700 uppercase tracking-wider block">
            Refunds / Reversals
          </span>
          <p className="text-2xl font-black text-indigo-950 mt-1 font-mono">
            {gatewaySummary.refundedTransactions}
          </p>
        </Card>
      </div>

      {/* Filters */}
      <Card className="p-4 border-stone-200">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search Request ID, Weaver, Master, Ref..."
              className="w-full rounded-xl border border-stone-300 pl-9 pr-3 py-2 text-xs"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-stone-300 px-3 py-2 text-xs bg-white"
          >
            <option value="ALL">All Statuses</option>
            <option value="SUCCESS">Success (Verified Paid)</option>
            <option value="PROCESSING">Processing</option>
            <option value="PENDING">Pending</option>
            <option value="FAILED">Failed</option>
            <option value="REFUNDED">Refunded / Refund Pending</option>
          </select>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
          />
        </div>
      </Card>

      {/* QR UPI Gateway Transactions */}
      <Card>
        <CardHeader
          title="Thari QR UPI Transactions"
          subtitle="Cryptographically verified full-amount payment audit ledger"
        />
        <CardContent className="p-0 overflow-x-auto">
          {isLoading ? (
            <div className="p-10 text-center text-xs text-stone-500">Loading gateway transactions...</div>
          ) : gatewayTxs.length === 0 ? (
            <div className="p-8 text-center text-xs text-stone-500">
              No QR UPI gateway transactions match the current filters.
            </div>
          ) : (
            <table className="w-full text-left text-xs text-stone-600">
              <thead className="bg-stone-50/80 border-b border-stone-200 text-[11px] font-bold text-stone-700 uppercase tracking-wider">
                <tr>
                  <th className="p-3.5">Payment Ref / Request</th>
                  <th className="p-3.5">Weaver</th>
                  <th className="p-3.5">Master</th>
                  <th className="p-3.5">Gateway / Ref</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Amount</th>
                  <th className="p-3.5 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {gatewayTxs.map((tx) => (
                  <tr key={tx._id} className="hover:bg-stone-50/80">
                    <td className="p-3.5">
                      <div className="font-mono font-bold text-stone-900">{tx.paymentRef}</div>
                      <div className="text-[11px] text-indigo-700 font-mono">
                        {tx.workRequestId?.requestId || '-'}
                      </div>
                    </td>
                    <td className="p-3.5 font-semibold text-stone-800">
                      {tx.weaverId?.businessName || tx.weaverId?.name || '-'}
                    </td>
                    <td className="p-3.5 text-amber-900 font-medium">{tx.workerId?.name || '-'}</td>
                    <td className="p-3.5">
                      <span className="font-semibold">{tx.gateway} · UPI</span>
                      <span className="block font-mono text-[10px] text-stone-400">
                        {tx.gatewayPaymentId || tx.gatewayOrderId || '-'}
                      </span>
                      {tx.failureReason && (
                        <span className="block text-[10px] text-red-600">{tx.failureReason}</span>
                      )}
                    </td>
                    <td className="p-3.5">
                      <Badge status={tx.status} size="sm" />
                    </td>
                    <td className="p-3.5 text-right font-black text-stone-900 font-mono">
                      ₹{Number(tx.confirmedAmountSnapshot || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="p-3.5 text-right">
                      {tx.status === 'SUCCESS' && tx.workRequestId?._id ? (
                        <button
                          type="button"
                          onClick={() => setReceiptWorkId(tx.workRequestId._id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                        >
                          <Receipt className="w-3 h-3" />
                          View
                        </button>
                      ) : (
                        <span className="text-stone-400">-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* Legacy Job Payment Records */}
      {payments.length > 0 && (
        <Card>
          <CardHeader title="Legacy Job Payment Records" />
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-left text-xs text-stone-600">
              <thead className="bg-stone-50/80 border-b border-stone-200 text-[11px] font-bold text-stone-700 uppercase tracking-wider">
                <tr>
                  <th className="p-4">Payment ID</th>
                  <th className="p-4">Weaver Payer</th>
                  <th className="p-4">Recipient Master</th>
                  <th className="p-4">Method & Ref</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {payments.map((p) => (
                  <tr key={p._id} className="hover:bg-stone-50/80">
                    <td className="p-4 font-mono font-bold text-stone-900">{p.paymentId}</td>
                    <td className="p-4 font-semibold text-stone-800">
                      {p.weaverId?.businessName || p.weaverId?.name}
                    </td>
                    <td className="p-4 text-amber-900 font-medium">{p.workerId?.name}</td>
                    <td className="p-4">
                      <span className="font-semibold text-stone-700">{p.method}</span>
                      {p.transactionReference && (
                        <span className="block text-[10px] text-stone-400">{p.transactionReference}</span>
                      )}
                    </td>
                    <td className="p-4">
                      <Badge status={p.status} size="sm" />
                    </td>
                    <td className="p-4 text-right font-black text-emerald-900 text-sm font-mono">
                      ₹{p.amount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {gatewayTxs.length === 0 && payments.length === 0 && !isLoading && (
        <Card className="p-8">
          <EmptyState
            icon={Receipt}
            variant="seal"
            title="No payment records found"
            description="Recorded transactions will appear here for administrative oversight."
          />
        </Card>
      )}

      <DigitalReceiptModal
        isOpen={Boolean(receiptWorkId)}
        onClose={() => setReceiptWorkId(null)}
        workRequestId={receiptWorkId || undefined}
      />
    </div>
  );
};
