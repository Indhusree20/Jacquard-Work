import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { masterApi } from '../../api/masterApi';
import {
  AnalyticsRangePreset,
  IMasterPerformanceData
} from '../../types';
import { Card, CardContent, CardHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState } from '../../components/ui/EmptyState';
import {
  DistributionDonutChart,
  MonthlyBarChart,
  MonthlyRateLineChart,
  ServiceBreakdownBars
} from '../../components/charts/ThariCharts';
import {
  Award,
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Filter,
  IndianRupee,
  Layers,
  Percent,
  RefreshCw,
  ThumbsUp,
  TrendingUp,
  XCircle
} from 'lucide-react';

const RANGE_OPTIONS: Array<{ key: AnalyticsRangePreset; en: string; ta: string }> = [
  { key: '7d', en: 'Last 7 days', ta: 'கடந்த 7 நாட்கள்' },
  { key: '30d', en: 'Last 30 days', ta: 'கடந்த 30 நாட்கள்' },
  { key: '3m', en: 'Last 3 months', ta: 'கடந்த 3 மாதங்கள்' },
  { key: '6m', en: 'Last 6 months', ta: 'கடந்த 6 மாதங்கள்' },
  { key: 'year', en: 'This year', ta: 'இந்த ஆண்டு' },
  { key: 'custom', en: 'Custom range', ta: 'தனிப்பயன் தேதி' }
];

const SERVICE_COLORS: Record<string, string> = {
  BORDER: '#771d1d',
  SELF: '#1e1b4b',
  TURNING: '#b45309',
  STAND: '#0f766e',
  BOX: '#6d28d9',
  EMBOSS: '#9a3412',
  M_POST: '#475569',
  OTHER: '#8c775d'
};

const STATUS_COLORS: Record<string, string> = {
  COMPLETED: '#059669',
  SCHEDULED: '#0284c7',
  IN_PROGRESS: '#d97706',
  FINAL_CHARGES_PENDING_USER: '#b45309',
  MASTER_ACCEPTED: '#4f46e5',
  CONFIRMED: '#1e1b4b',
  REQUESTED: '#6366f1',
  UNDER_REVIEW: '#64748b',
  QUOTED: '#f59e0b',
  REJECTED: '#9b1c1c',
  CANCELLED: '#78716c',
  USER_CONFIRMATION_EXPIRED: '#a8a29e'
};

export const MasterPerformancePage: React.FC = () => {
  const { language, t } = useLanguage();
  const { user } = useAuth();

  const [range, setRange] = useState<AnalyticsRangePreset>('6m');
  const [customStart, setCustomStart] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().split('T')[0];
  });
  const [customEnd, setCustomEnd] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [page, setPage] = useState<number>(1);

  const [data, setData] = useState<IMasterPerformanceData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchAnalytics = async (
    targetRange: AnalyticsRangePreset = range,
    targetPage: number = page
  ) => {
    if (targetRange === 'custom' && (!customStart || !customEnd)) {
      setErrorMsg(
        language === 'ta'
          ? 'தொடக்க மற்றும் முடிவு தேதிகளைத் தேர்வு செய்யவும்.'
          : 'Please select both start and end dates.'
      );
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await masterApi.getPerformanceAnalytics({
        range: targetRange,
        ...(targetRange === 'custom' ? { startDate: customStart, endDate: customEnd } : {}),
        page: targetPage,
        limit: 8
      });
      if (res.success && res.data) {
        setData(res.data);
      }
    } catch (err: any) {
      setErrorMsg(
        err.response?.data?.message ||
          (language === 'ta'
            ? 'செயல்திறன் தகவல்களை ஏற்ற முடியவில்லை.'
            : 'Unable to load performance analytics.')
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (range !== 'custom') {
      fetchAnalytics(range, page);
    }
  }, [range, page]);

  const handleRangeChange = (nextRange: AnalyticsRangePreset) => {
    setPage(1);
    setRange(nextRange);
  };

  const kpis = data?.kpis;
  const charts = data?.charts;
  const sections = data?.sections;

  const formatHours = (hrs: number | null) => {
    if (hrs === null || hrs === undefined) {
      return language === 'ta' ? 'போதுமான தரவு இல்லை' : 'Insufficient Data';
    }
    if (hrs < 1) {
      return `${Math.round(hrs * 60)} ${language === 'ta' ? 'நிமி' : 'mins'}`;
    }
    return `${hrs} ${language === 'ta' ? 'மணி' : 'hrs'}`;
  };

  return (
    <div className="space-y-6 pb-16 max-w-7xl mx-auto">
      <PageHeader
        badge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-ochre-100/80 dark:bg-amber-500/15 border border-ochre-300 dark:border-amber-400/30 text-ochre-900 dark:text-amber-300 text-xs font-black">
            <Award className="w-3.5 h-3.5" />
            <span>{t('performance.badge', language === 'ta' ? 'ஆசாரி செயல்திறன்' : 'MASTER PERFORMANCE')}</span>
          </span>
        }
        title={t('performance.title', language === 'ta' ? 'ஆசாரி செயல்திறன் & பகுப்பாய்வு' : 'Master Performance Dashboard')}
        subtitle={
          language === 'ta'
            ? `${user?.name || 'ஆசாரி'} — உண்மையான பணி பதிவுகள், வருவாய், ஏற்பு விகிதம் மற்றும் சேவை புள்ளிவிவரங்கள்.`
            : `${user?.name || 'Master'} — Database-verified work history, eligible earnings, acceptance rate, and service analytics.`
        }
        actions={
          <Button
            size="sm"
            variant="outline"
            onClick={() => fetchAnalytics(range, page)}
            icon={<RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />}
          >
            {language === 'ta' ? 'புதுப்பி' : 'Refresh'}
          </Button>
        }
      />

      {/* Filter Bar */}
      <Card className="border-loom-200 dark:border-slate-800 bg-thari-silk dark:bg-slate-900/90">
        <CardContent className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-loom-800 dark:text-slate-300 mr-1">
              <Filter className="w-3.5 h-3.5 text-madder-700 dark:text-amber-400" />
              {language === 'ta' ? 'கால அளவு:' : 'Period:'}
            </span>
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => handleRangeChange(opt.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  range === opt.key
                    ? 'bg-madder-800 dark:bg-amber-600 text-white shadow-craft-xs'
                    : 'bg-white dark:bg-slate-800 text-loom-800 dark:text-slate-300 border border-loom-200 dark:border-slate-700 hover:bg-loom-100 dark:hover:bg-slate-700'
                }`}
              >
                {language === 'ta' ? opt.ta : opt.en}
              </button>
            ))}
          </div>

          {range === 'custom' && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="rounded-xl border border-loom-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100"
              />
              <span className="text-xs font-bold text-loom-600 dark:text-slate-400">–</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="rounded-xl border border-loom-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100"
              />
              <Button size="xs" variant="primary" onClick={() => fetchAnalytics('custom', 1)}>
                {language === 'ta' ? 'பயன்படுத்து' : 'Apply'}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs font-bold text-red-700 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {isLoading && !data ? (
        <div className="p-16 text-center text-xs font-bold text-loom-600 dark:text-slate-400 bg-white dark:bg-slate-900 rounded-2xl border border-loom-200 dark:border-slate-800">
          {language === 'ta' ? 'செயல்திறன் அறிக்கை கணக்கிடப்படுகிறது...' : 'Calculating live performance metrics from database...'}
        </div>
      ) : (
        <>
          {/* 8 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* 1. Total Requests Received */}
            <Card className="p-5 border-loom-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase tracking-wider text-loom-700 dark:text-slate-400">
                  {language === 'ta' ? 'பெறப்பட்ட கோரிக்கைகள்' : 'Total Requests Received'}
                </span>
                <div className="w-9 h-9 rounded-xl bg-loom-100 dark:bg-slate-800 text-loom-800 dark:text-amber-300 flex items-center justify-center">
                  <FileSpreadsheet className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-2 font-mono">
                {kpis?.totalRequestsReceived ?? 0}
              </p>
              <span className="text-[11px] text-loom-600 dark:text-slate-400 mt-1 block">
                {language === 'ta' ? 'தேர்வு செய்த கால அளவில்' : 'Directed & handled in selected period'}
              </span>
            </Card>

            {/* 2. Completed Works */}
            <Card className="p-5 border-emerald-200/80 dark:border-emerald-500/25 bg-gradient-to-br from-white to-emerald-50/40 dark:from-slate-900 dark:to-emerald-950/20">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-400">
                  {language === 'ta' ? 'முடிக்கப்பட்ட பணிகள்' : 'Completed Works'}
                </span>
                <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl sm:text-3xl font-black text-emerald-950 dark:text-emerald-200 mt-2 font-mono">
                {kpis?.completedWorks ?? 0}
              </p>
              <span className="text-[11px] text-emerald-700/90 dark:text-emerald-400/80 mt-1 block">
                {language === 'ta' ? 'உறுதியாக முடிக்கப்பட்டவை' : 'Verified completed requests'}
              </span>
            </Card>

            {/* 3. Pending Works */}
            <Card className="p-5 border-ochre-200/80 dark:border-amber-500/25 bg-gradient-to-br from-white to-ochre-50/50 dark:from-slate-900 dark:to-amber-950/20">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase tracking-wider text-ochre-800 dark:text-amber-400">
                  {language === 'ta' ? 'நிலுவையில் உள்ள பணிகள்' : 'Pending Works'}
                </span>
                <div className="w-9 h-9 rounded-xl bg-ochre-100 dark:bg-amber-500/15 text-ochre-800 dark:text-amber-300 flex items-center justify-center">
                  <Clock className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl sm:text-3xl font-black text-ochre-900 dark:text-amber-200 mt-2 font-mono">
                {kpis?.pendingWorks ?? 0}
              </p>
              <span className="text-[11px] text-ochre-800/80 dark:text-amber-400/80 mt-1 block">
                {language === 'ta'
                  ? `${kpis?.pendingReviewCount ?? 0} ஆய்வு • ${kpis?.activeInPipelineCount ?? 0} செயல்பாட்டில்`
                  : `${kpis?.pendingReviewCount ?? 0} awaiting review • ${kpis?.activeInPipelineCount ?? 0} active`}
              </span>
            </Card>

            {/* 4. Accepted Requests */}
            <Card className="p-5 border-indigo-200/80 dark:border-indigo-500/25 bg-gradient-to-br from-white to-indigo-50/40 dark:from-slate-900 dark:to-indigo-950/20">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase tracking-wider text-indigo-900 dark:text-indigo-300">
                  {language === 'ta' ? 'ஏற்கப்பட்ட கோரிக்கைகள்' : 'Accepted Requests'}
                </span>
                <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-500/15 text-indigo-800 dark:text-indigo-300 flex items-center justify-center">
                  <ThumbsUp className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl sm:text-3xl font-black text-indigo-950 dark:text-indigo-200 mt-2 font-mono">
                {kpis?.acceptedRequests ?? 0}
              </p>
              <span className="text-[11px] text-indigo-700/90 dark:text-indigo-400/80 mt-1 block">
                {language === 'ta' ? 'நீங்கள் ஏற்ற கோரிக்கைகள்' : 'Confirmed & accepted by you'}
              </span>
            </Card>

            {/* 5. Rejected Requests */}
            <Card className="p-5 border-madder-200/80 dark:border-red-500/25 bg-gradient-to-br from-white to-madder-50/40 dark:from-slate-900 dark:to-red-950/20">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase tracking-wider text-madder-800 dark:text-red-400">
                  {language === 'ta' ? 'மறுக்கப்பட்ட கோரிக்கைகள்' : 'Rejected Requests'}
                </span>
                <div className="w-9 h-9 rounded-xl bg-madder-100 dark:bg-red-500/15 text-madder-700 dark:text-red-300 flex items-center justify-center">
                  <XCircle className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl sm:text-3xl font-black text-madder-900 dark:text-red-200 mt-2 font-mono">
                {kpis?.rejectedRequests ?? 0}
              </p>
              <span className="text-[11px] text-madder-700/90 dark:text-red-400/80 mt-1 block">
                {language === 'ta' ? 'ஆசாரியால் மறுக்கப்பட்டவை மட்டும்' : 'Declined by Master (excludes pending)'}
              </span>
            </Card>

            {/* 6. Monthly Earnings */}
            <Card className="p-5 border-ochre-300/80 dark:border-amber-500/30 bg-gradient-to-br from-thari-warm to-ochre-50/70 dark:from-slate-900 dark:to-amber-950/25">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase tracking-wider text-ochre-900 dark:text-amber-300">
                  {language === 'ta' ? 'மாதாந்திர வருவாய்' : 'Monthly Earnings'}
                </span>
                <div className="w-9 h-9 rounded-xl bg-ochre-200/70 dark:bg-amber-500/20 text-ochre-900 dark:text-amber-300 flex items-center justify-center">
                  <IndianRupee className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl sm:text-3xl font-black text-ochre-900 dark:text-amber-200 mt-2 font-mono">
                ₹{(kpis?.monthlyEarnings ?? 0).toLocaleString('en-IN')}
              </p>
              <span className="text-[11px] text-loom-700 dark:text-slate-400 mt-1 block">
                {language === 'ta'
                  ? `கால அளவு மொத்தம்: ₹${(kpis?.totalEarningsInRange ?? 0).toLocaleString('en-IN')}`
                  : `Period paid: ₹${(kpis?.totalEarningsInRange ?? 0).toLocaleString('en-IN')}${
                      (kpis?.pendingUnpaidEarnings ?? 0) > 0
                        ? ` • Unpaid: ₹${kpis!.pendingUnpaidEarnings.toLocaleString('en-IN')}`
                        : ''
                    }`}
              </span>
            </Card>

            {/* 7. Average Completion Time */}
            <Card className="p-5 border-loom-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase tracking-wider text-loom-700 dark:text-slate-400">
                  {language === 'ta' ? 'சராசரி பணி நேரம்' : 'Avg Completion Time'}
                </span>
                <div className="w-9 h-9 rounded-xl bg-loom-100 dark:bg-slate-800 text-loom-800 dark:text-slate-300 flex items-center justify-center">
                  <Clock className="w-4 h-4" />
                </div>
              </div>
              <p className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-2 font-mono">
                {formatHours(kpis?.avgCompletionTimeHours ?? null)}
              </p>
              <span className="text-[11px] text-loom-600 dark:text-slate-400 mt-1 block">
                {kpis && kpis.timedCompletionCount > 0
                  ? language === 'ta'
                    ? `${kpis.timedCompletionCount} நேரப் பதிவு பணிகளின் அடிப்படையில்`
                    : `Based on ${kpis.timedCompletionCount} timed completion(s)`
                  : language === 'ta'
                  ? 'தொடக்க & முடிவு நேரங்கள் தேவை'
                  : 'Needs start & completion timestamps'}
              </span>
            </Card>

            {/* 8. Acceptance Rate */}
            <Card className="p-5 border-loom-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase tracking-wider text-loom-700 dark:text-slate-400">
                  {language === 'ta' ? 'ஏற்பு விகிதம்' : 'Acceptance Rate'}
                </span>
                <div className="w-9 h-9 rounded-xl bg-loom-100 dark:bg-slate-800 text-madder-800 dark:text-amber-300 flex items-center justify-center">
                  <Percent className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-2 font-mono">
                {kpis?.acceptanceRate !== null && kpis?.acceptanceRate !== undefined
                  ? `${kpis.acceptanceRate}%`
                  : language === 'ta'
                  ? 'தரவு இல்லை'
                  : 'Insufficient Data'}
              </p>
              <span className="text-[11px] text-loom-600 dark:text-slate-400 mt-1 block">
                {kpis && kpis.eligibleRequestsForAcceptance > 0
                  ? `${kpis.acceptedRequests} / ${kpis.eligibleRequestsForAcceptance} ${
                      language === 'ta' ? 'தகுதியான கோரிக்கைகள்' : 'eligible requests'
                    }`
                  : language === 'ta'
                  ? 'தகுதியான கோரிக்கைகள் இல்லை'
                  : 'No eligible requests in period'}
              </span>
            </Card>
          </div>

          {/* 5 Performance Analytics Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 1. Monthly Work Completion */}
            <Card>
              <CardHeader
                title={language === 'ta' ? 'மாதாந்திர பணி நிறைவு' : 'Monthly Work Completion'}
                subtitle={language === 'ta' ? 'மாதம் வாரியாக முடிக்கப்பட்ட பணிகள்' : 'Completed works per month'}
              />
              <CardContent>
                <MonthlyBarChart
                  data={(charts?.monthlyCompletion || []).map((m) => ({
                    label: m.label,
                    value: m.completedCount
                  }))}
                  barColor="#262262"
                  emptyMessage={
                    language === 'ta'
                      ? 'தேர்ந்தெடுத்த காலத்தில் முடிக்கப்பட்ட பணிகள் இல்லை.'
                      : 'Insufficient historical data for monthly work completion.'
                  }
                />
              </CardContent>
            </Card>

            {/* 2. Monthly Earnings */}
            <Card>
              <CardHeader
                title={language === 'ta' ? 'மாதாந்திர வருவாய்' : 'Monthly Earnings'}
                subtitle={language === 'ta' ? 'செலுத்தப்பட்ட தகுதியான வருவாய் (₹)' : 'Verified paid earnings by month (₹)'}
              />
              <CardContent>
                <MonthlyBarChart
                  data={(charts?.monthlyEarnings || []).map((m) => ({
                    label: m.label,
                    value: m.earnings,
                    hint:
                      m.unpaidAmount > 0
                        ? `Unpaid dues: ₹${m.unpaidAmount.toLocaleString('en-IN')}`
                        : undefined
                  }))}
                  barColor="#f16623"
                  formatValue={(v) => `₹${v.toLocaleString('en-IN')}`}
                  emptyMessage={
                    language === 'ta'
                      ? 'தேர்ந்தெடுத்த காலத்தில் பதிவு செய்யப்பட்ட வருவாய் இல்லை.'
                      : 'No realized paid earnings recorded in this period.'
                  }
                />
              </CardContent>
            </Card>

            {/* 3. Service Distribution */}
            <Card>
              <CardHeader
                title={language === 'ta' ? 'சேவை வகை விநியோகம்' : 'Service Distribution'}
                subtitle={
                  language === 'ta'
                    ? 'பார்டர், செல்ப், டர்னிங், ஸ்டாண்ட், பாக்ஸ், MBO'
                    : 'Breakdown across actual Jacquard service categories'
                }
              />
              <CardContent>
                <ServiceBreakdownBars
                  items={(charts?.serviceDistribution || []).map((s) => ({
                    key: s.category,
                    label: s.name[language] || s.name.en,
                    count: s.count,
                    completedCount: s.completedCount,
                    earnings: s.earnings,
                    color: SERVICE_COLORS[s.category] || '#8c775d'
                  }))}
                  completedLabel={language === 'ta' ? 'முடிந்தது' : 'done'}
                  emptyMessage={
                    language === 'ta'
                      ? 'சேவை விநியோகத் தரவு இன்னும் இல்லை.'
                      : 'No service activity recorded in this period.'
                  }
                />
              </CardContent>
            </Card>

            {/* 4. Work Status Distribution */}
            <Card>
              <CardHeader
                title={language === 'ta' ? 'பணி நிலை விநியோகம்' : 'Work Status Distribution'}
                subtitle={language === 'ta' ? 'கோரிக்கைகளின் தற்போதைய நிலைகள்' : 'Lifecycle status breakdown across requests'}
              />
              <CardContent>
                <DistributionDonutChart
                  segments={(charts?.statusDistribution || []).map((st) => ({
                    key: st.status,
                    label: t(`statuses.${st.status}`, st.status.replace(/_/g, ' ')),
                    count: st.count,
                    color: STATUS_COLORS[st.status] || '#64748b'
                  }))}
                  centerLabel={language === 'ta' ? 'மொத்தம்' : 'Total'}
                  emptyMessage={
                    language === 'ta'
                      ? 'நிலை விநியோகத் தரவு இல்லை.'
                      : 'No work requests found in this period.'
                  }
                />
              </CardContent>
            </Card>

            {/* 5. Monthly Acceptance Rate */}
            <Card className="lg:col-span-2">
              <CardHeader
                title={language === 'ta' ? 'மாதாந்திர ஏற்பு விகிதம் (%)' : 'Monthly Acceptance Rate (%)'}
                subtitle={
                  language === 'ta'
                    ? 'பெறப்பட்ட தகுதியான கோரிக்கைகளில் ஏற்கப்பட்டவை'
                    : 'Accepted requests compared with eligible requests received each month'
                }
              />
              <CardContent>
                <MonthlyRateLineChart
                  data={(charts?.monthlyAcceptanceRate || []).map((m) => ({
                    label: m.label,
                    rate: m.rate,
                    detail: `${m.accepted}/${m.eligible}`
                  }))}
                  strokeColor="#f16623"
                  emptyMessage={
                    language === 'ta'
                      ? 'மாதாந்திர ஏற்பு விகிதத்தை கணக்கிட போதுமான தரவு இல்லை.'
                      : 'Insufficient historical requests to chart monthly acceptance rate.'
                  }
                />
              </CardContent>
            </Card>
          </div>

          {/* Upcoming Scheduled & Recently Completed */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Upcoming Scheduled Works */}
            <Card>
              <CardHeader
                title={language === 'ta' ? 'வரவிருக்கும் திட்டமிட்ட பணிகள்' : 'Upcoming Scheduled Works'}
                subtitle={language === 'ta' ? 'உறுதிப்படுத்தப்பட்ட தறி வருகைகள்' : 'Confirmed and in-progress loom assignments'}
                action={
                  <Link
                    to="/worker/schedule"
                    className="text-xs font-bold text-madder-800 dark:text-amber-400 hover:underline"
                  >
                    {language === 'ta' ? 'அனைத்தும் காண்க' : 'Open Schedule'}
                  </Link>
                }
              />
              <CardContent className="p-0">
                {!sections?.upcomingScheduled || sections.upcomingScheduled.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      icon={Calendar}
                      title={language === 'ta' ? 'திட்டமிட்ட பணிகள் இல்லை' : 'No Upcoming Scheduled Works'}
                      description={
                        language === 'ta'
                          ? 'நெசவாளர் இறுதி கட்டணத்தை உறுதிசெய்தவுடன் பணிகள் இங்கு தோன்றும்.'
                          : 'Confirmed jobs will appear here once finalized by the Weaver.'
                      }
                    />
                  </div>
                ) : (
                  <div className="divide-y divide-loom-100 dark:divide-slate-800">
                    {sections.upcomingScheduled.map((req) => (
                      <Link
                        key={req._id}
                        to={`/worker/requests/${req._id}`}
                        className="p-4 flex items-center justify-between gap-3 hover:bg-loom-50 dark:hover:bg-slate-800/50 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                              {req.requestId}
                            </span>
                            <Badge status={req.status} size="sm" />
                          </div>
                          <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate mt-1">
                            {req.serviceName[language] || req.serviceName.en} • {req.weaverName}
                          </p>
                          <span className="text-[11px] text-loom-600 dark:text-slate-400">
                            {req.scheduledDate
                              ? new Date(req.scheduledDate).toLocaleDateString()
                              : '-'}{' '}
                            • {req.district}
                          </span>
                        </div>
                        <span className="font-mono text-sm font-black text-madder-800 dark:text-amber-300 shrink-0">
                          ₹{req.finalAmount.toLocaleString('en-IN')}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Recently Completed Works */}
            <Card>
              <CardHeader
                title={language === 'ta' ? 'சமீபத்தில் முடித்த பணிகள்' : 'Recently Completed Works'}
                subtitle={language === 'ta' ? 'கட்டண நிலையுடன் கூடிய நிறைவு பதிவுகள்' : 'Verified completions and payment state'}
              />
              <CardContent className="p-0">
                {!sections?.recentlyCompleted || sections.recentlyCompleted.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      icon={CheckCircle2}
                      title={language === 'ta' ? 'முடித்த பணிகள் இல்லை' : 'No Completed Works in Period'}
                      description={
                        language === 'ta'
                          ? 'தேர்ந்தெடுத்த கால அளவில் முடிக்கப்பட்ட பணிகள் எதுவும் இல்லை.'
                          : 'Completed loom works for this timeframe will appear here.'
                      }
                    />
                  </div>
                ) : (
                  <div className="divide-y divide-loom-100 dark:divide-slate-800">
                    {sections.recentlyCompleted.map((req) => (
                      <Link
                        key={req._id}
                        to={`/worker/requests/${req._id}`}
                        className="p-4 flex items-center justify-between gap-3 hover:bg-loom-50 dark:hover:bg-slate-800/50 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                              {req.requestId}
                            </span>
                            <Badge status={req.paymentStatus} size="sm" />
                          </div>
                          <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate mt-1">
                            {req.serviceName[language] || req.serviceName.en} • {req.weaverName}
                          </p>
                          <span className="text-[11px] text-loom-600 dark:text-slate-400">
                            {req.completedAt
                              ? new Date(req.completedAt).toLocaleDateString()
                              : '-'}{' '}
                            • {req.district}
                          </span>
                        </div>
                        <span className="font-mono text-sm font-black text-emerald-800 dark:text-emerald-300 shrink-0">
                          ₹{(req.paidAmount || req.finalAmount).toLocaleString('en-IN')}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Service-wise Performance & Monthly Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Service-wise Performance */}
            <Card>
              <CardHeader
                title={language === 'ta' ? 'சேவை வாரியான செயல்திறன்' : 'Service-wise Performance'}
                subtitle={language === 'ta' ? 'ஒவ்வொரு சேவை வகையிலும் பணிகள் மற்றும் வருவாய்' : 'Volume, completion, speed, and earnings per service'}
              />
              <CardContent className="p-0 overflow-x-auto">
                {!sections?.serviceWisePerformance || sections.serviceWisePerformance.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      icon={Layers}
                      title={language === 'ta' ? 'சேவை தரவு இல்லை' : 'Insufficient Service Data'}
                    />
                  </div>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead className="bg-loom-50 dark:bg-slate-800/80 border-b border-loom-200 dark:border-slate-700 text-[10px] font-black uppercase text-loom-700 dark:text-slate-300">
                      <tr>
                        <th className="p-3.5">{language === 'ta' ? 'சேவை' : 'Service'}</th>
                        <th className="p-3.5 text-right">{language === 'ta' ? 'கோரிக்கைகள்' : 'Requests'}</th>
                        <th className="p-3.5 text-right">{language === 'ta' ? 'முடிந்தவை' : 'Done'}</th>
                        <th className="p-3.5 text-right">{language === 'ta' ? 'சராசரி நேரம்' : 'Avg Time'}</th>
                        <th className="p-3.5 text-right">{language === 'ta' ? 'வருவாய்' : 'Earnings'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-loom-100 dark:divide-slate-800">
                      {sections.serviceWisePerformance.map((sp) => (
                        <tr key={sp.category}>
                          <td className="p-3.5 font-bold text-slate-900 dark:text-slate-100">
                            {sp.name[language] || sp.name.en}
                          </td>
                          <td className="p-3.5 text-right font-mono">{sp.totalRequests}</td>
                          <td className="p-3.5 text-right font-mono font-bold text-emerald-700 dark:text-emerald-400">
                            {sp.completedCount}
                          </td>
                          <td className="p-3.5 text-right font-mono text-loom-700 dark:text-slate-300">
                            {formatHours(sp.avgCompletionTimeHours)}
                          </td>
                          <td className="p-3.5 text-right font-mono font-black text-slate-900 dark:text-amber-300">
                            ₹{sp.earnings.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>

            {/* Monthly Performance Summary */}
            <Card>
              <CardHeader
                title={language === 'ta' ? 'மாதாந்திர செயல்திறன் சுருக்கம்' : 'Monthly Performance Summary'}
                subtitle={language === 'ta' ? 'மாதம் வாரியான விரிவான கணக்கு' : 'Month-by-month breakdown of requests & payouts'}
              />
              <CardContent className="p-0 overflow-x-auto">
                {!sections?.monthlySummary || sections.monthlySummary.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      icon={TrendingUp}
                      title={language === 'ta' ? 'மாதாந்திர தரவு இல்லை' : 'No Monthly History Yet'}
                    />
                  </div>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead className="bg-loom-50 dark:bg-slate-800/80 border-b border-loom-200 dark:border-slate-700 text-[10px] font-black uppercase text-loom-700 dark:text-slate-300">
                      <tr>
                        <th className="p-3.5">{language === 'ta' ? 'மாதம்' : 'Month'}</th>
                        <th className="p-3.5 text-right">{language === 'ta' ? 'பெற்றவை' : 'Rec.'}</th>
                        <th className="p-3.5 text-right">{language === 'ta' ? 'ஏற்பு' : 'Acc.'}</th>
                        <th className="p-3.5 text-right">{language === 'ta' ? 'மறுப்பு' : 'Rej.'}</th>
                        <th className="p-3.5 text-right">{language === 'ta' ? 'முடிவு' : 'Done'}</th>
                        <th className="p-3.5 text-right">{language === 'ta' ? 'விகிதம்' : 'Rate'}</th>
                        <th className="p-3.5 text-right">{language === 'ta' ? 'வருவாய்' : 'Earnings'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-loom-100 dark:divide-slate-800">
                      {sections.monthlySummary.map((ms) => (
                        <tr key={ms.monthKey}>
                          <td className="p-3.5 font-bold text-slate-900 dark:text-slate-100">
                            {ms.label}
                          </td>
                          <td className="p-3.5 text-right font-mono">{ms.requestsReceived}</td>
                          <td className="p-3.5 text-right font-mono text-indigo-800 dark:text-indigo-300">
                            {ms.accepted}
                          </td>
                          <td className="p-3.5 text-right font-mono text-madder-700 dark:text-red-400">
                            {ms.rejected}
                          </td>
                          <td className="p-3.5 text-right font-mono text-emerald-700 dark:text-emerald-400 font-bold">
                            {ms.completed}
                          </td>
                          <td className="p-3.5 text-right font-mono">
                            {ms.acceptanceRate !== null ? `${ms.acceptanceRate}%` : '—'}
                          </td>
                          <td className="p-3.5 text-right font-mono font-black text-slate-900 dark:text-amber-300">
                            ₹{ms.earnings.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Recent Work Requests (Paginated) */}
          <Card>
            <CardHeader
              title={language === 'ta' ? 'சமீபத்திய பணி கோரிக்கைகள்' : 'Recent Work Requests'}
              subtitle={
                language === 'ta'
                  ? 'தேர்ந்தெடுத்த கால அளவில் உங்களுடன் தொடர்புடைய கோரிக்கைகள்'
                  : 'Requests directed to or handled by you in this period'
              }
            />
            <CardContent className="p-0 overflow-x-auto">
              {!sections?.recentRequests?.items || sections.recentRequests.items.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={BarChart3}
                    title={language === 'ta' ? 'கோரிக்கைகள் எதுவும் இல்லை' : 'No Recent Requests in Period'}
                    description={
                      language === 'ta'
                        ? 'மற்றொரு கால அளவைத் தேர்ந்தெடுத்து பார்க்கவும்.'
                        : 'Try selecting a wider date range filter above.'
                    }
                  />
                </div>
              ) : (
                <>
                  <table className="w-full text-left text-xs">
                    <thead className="bg-loom-50 dark:bg-slate-800/80 border-b border-loom-200 dark:border-slate-700 text-[10px] font-black uppercase text-loom-700 dark:text-slate-300">
                      <tr>
                        <th className="p-3.5">{language === 'ta' ? 'கோரிக்கை எண்' : 'Request ID'}</th>
                        <th className="p-3.5">{language === 'ta' ? 'சேவை' : 'Service'}</th>
                        <th className="p-3.5">{language === 'ta' ? 'நெசவாளர் / மாவட்டம்' : 'Weaver / District'}</th>
                        <th className="p-3.5">{language === 'ta' ? 'நிலை' : 'Status'}</th>
                        <th className="p-3.5">{language === 'ta' ? 'தேதி' : 'Date'}</th>
                        <th className="p-3.5 text-right">{language === 'ta' ? 'தொகை' : 'Amount'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-loom-100 dark:divide-slate-800">
                      {sections.recentRequests.items.map((req) => (
                        <tr
                          key={req._id}
                          className="hover:bg-loom-50/70 dark:hover:bg-slate-800/50 transition-colors"
                        >
                          <td className="p-3.5 font-mono font-bold">
                            <Link
                              to={`/worker/requests/${req._id}`}
                              className="text-madder-800 dark:text-amber-300 hover:underline"
                            >
                              {req.requestId}
                            </Link>
                          </td>
                          <td className="p-3.5 font-semibold text-slate-900 dark:text-slate-100">
                            {req.serviceName[language] || req.serviceName.en}
                          </td>
                          <td className="p-3.5 text-slate-600 dark:text-slate-300">
                            {req.weaverName} • {req.district || '—'}
                          </td>
                          <td className="p-3.5">
                            <Badge status={req.status} size="sm" />
                          </td>
                          <td className="p-3.5 text-loom-600 dark:text-slate-400">
                            {new Date(req.createdAt).toLocaleDateString()}
                          </td>
                          <td className="p-3.5 text-right font-mono font-black text-slate-900 dark:text-white">
                            ₹{req.finalAmount.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {sections.recentRequests.pages > 1 && (
                    <div className="p-3.5 border-t border-loom-100 dark:border-slate-800 flex items-center justify-between text-xs">
                      <span className="text-loom-600 dark:text-slate-400 font-medium">
                        {language === 'ta'
                          ? `பக்கம் ${sections.recentRequests.page} / ${sections.recentRequests.pages}`
                          : `Page ${sections.recentRequests.page} of ${sections.recentRequests.pages} (${sections.recentRequests.total} total)`}
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          size="xs"
                          variant="outline"
                          disabled={page <= 1}
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                        >
                          {language === 'ta' ? 'முந்தையது' : 'Prev'}
                        </Button>
                        <Button
                          size="xs"
                          variant="outline"
                          disabled={page >= sections.recentRequests.pages}
                          onClick={() => setPage((p) => p + 1)}
                        >
                          {language === 'ta' ? 'அடுத்தது' : 'Next'}
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
};
