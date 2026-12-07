import React, { useEffect, useMemo, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { masterApi } from '../../api/masterApi';
import { AvailabilityBadgeStatus, IMasterPublicProfile } from '../../types';
import { Card, CardContent, CardHeader } from '../ui/Card';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import {
  AlertCircle,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  GitCompare,
  Info,
  MapPin,
  Search,
  Sparkles,
  Star,
  UserCheck,
  Wrench,
  X
} from 'lucide-react';

const SERVICE_LABEL_MAP: Record<string, { en: string; ta: string }> = {
  BORDER: { en: 'Border', ta: 'பார்டர்' },
  SELF: { en: 'Self', ta: 'செல்ப்' },
  TURNING: { en: 'Turning', ta: 'டர்னிங்' },
  STAND: { en: 'Stand Fitting', ta: 'ஸ்டாண்ட்' },
  BOX: { en: 'Box Fitting', ta: 'பாக்ஸ்' },
  EMBOSS: { en: 'MBO Service', ta: 'MBO' },
  OTHER: { en: 'Other', ta: 'பிற' }
};

interface MasterDiscoverySectionProps {
  district: string;
  serviceIds: string[];
  preferredDate1: string;
  preferredDate2?: string;
  preferredMasterId: string;
  onSelectMaster: (masterId: string) => void;
}

export const MasterDiscoverySection: React.FC<MasterDiscoverySectionProps> = ({
  district,
  serviceIds,
  preferredDate1,
  preferredDate2,
  preferredMasterId,
  onSelectMaster
}) => {
  const { language } = useLanguage();

  const [masters, setMasters] = useState<IMasterPublicProfile[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<string>('availability');
  const [includeUnavailable, setIncludeUnavailable] = useState<boolean>(false);

  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState<boolean>(false);
  const [comparedMasters, setComparedMasters] = useState<IMasterPublicProfile[]>([]);
  const [isComparing, setIsComparing] = useState<boolean>(false);

  const [detailMaster, setDetailMaster] = useState<IMasterPublicProfile | null>(null);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);

  const serviceIdsCsv = useMemo(() => Array.from(new Set(serviceIds.filter(Boolean))).join(','), [serviceIds]);

  useEffect(() => {
    const fetchMasters = async () => {
      if (!district) {
        setMasters([]);
        return;
      }
      setIsLoading(true);
      try {
        const res = await masterApi.getEligibleMasters({
          district,
          serviceIds: serviceIdsCsv || undefined,
          preferredDate1: preferredDate1 || undefined,
          preferredDate2: preferredDate2 || undefined,
          includeUnavailable,
          search: searchQuery.trim() || undefined,
          sortBy,
          limit: 30
        });
        if (res.success && res.data?.masters) {
          const list = res.data.masters;
          setMasters(list);
          if (
            preferredMasterId &&
            !list.some((m) => m._id === preferredMasterId && m.selectable)
          ) {
            onSelectMaster('');
          }
          setCompareIds((prev) => prev.filter((id) => list.some((m) => m._id === id)));
        }
      } catch (err) {
        console.error('Error fetching eligible masters:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchMasters();
  }, [district, serviceIdsCsv, preferredDate1, preferredDate2, includeUnavailable, searchQuery, sortBy]);

  const selectedMasterObj = useMemo(
    () => masters.find((m) => m._id === preferredMasterId) || null,
    [masters, preferredMasterId]
  );

  const toggleCompare = (masterId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(masterId)) {
        return prev.filter((id) => id !== masterId);
      }
      if (prev.length >= 3) {
        return prev;
      }
      return [...prev, masterId];
    });
  };

  const handleOpenCompare = async () => {
    if (compareIds.length < 2) return;
    setIsComparing(true);
    setCompareModalOpen(true);
    try {
      const res = await masterApi.compareMasters(compareIds, {
        preferredDate1: preferredDate1 || undefined,
        preferredDate2: preferredDate2 || undefined
      });
      if (res.success && res.data?.masters) {
        setComparedMasters(res.data.masters);
      }
    } catch (err) {
      console.error('Error comparing masters:', err);
      setComparedMasters(masters.filter((m) => compareIds.includes(m._id)));
    } finally {
      setIsComparing(false);
    }
  };

  const handleOpenProfile = async (master: IMasterPublicProfile) => {
    setDetailMaster(master);
    setDetailLoading(true);
    try {
      const res = await masterApi.getMasterPublicProfile(master._id, {
        district,
        serviceIds: serviceIdsCsv || undefined,
        preferredDate1: preferredDate1 || undefined,
        preferredDate2: preferredDate2 || undefined
      });
      if (res.success && res.data?.master) {
        setDetailMaster(res.data.master);
      }
    } catch (err) {
      console.error('Error fetching master public profile:', err);
    } finally {
      setDetailLoading(false);
    }
  };

  const renderAvailabilityBadge = (status: AvailabilityBadgeStatus, workloadCount: number, dateConflict: boolean) => {
    if (status === 'AVAILABLE') {
      return (
        <span className="inline-flex items-center gap-1.5 text-[11px] font-black px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          {language === 'ta' ? 'கிடைக்கிறார்' : 'Available'}
        </span>
      );
    }
    if (status === 'BUSY') {
      return (
        <span
          className="inline-flex items-center gap-1.5 text-[11px] font-black px-2.5 py-0.5 rounded-full bg-ochre-50 dark:bg-amber-950/60 text-ochre-900 dark:text-amber-300 border border-ochre-300 dark:border-amber-700"
          title={
            dateConflict
              ? 'Has a scheduled work on one of your preferred dates'
              : `${workloadCount} active works`
          }
        >
          <span className="w-2 h-2 rounded-full bg-amber-500" />
          {language === 'ta'
            ? `பணியில் (${workloadCount})`
            : `Busy (${workloadCount} active)`}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-black px-2.5 py-0.5 rounded-full bg-stone-100 dark:bg-slate-800 text-stone-700 dark:text-slate-400 border border-stone-300 dark:border-slate-700">
        <span className="w-2 h-2 rounded-full bg-stone-400" />
        {language === 'ta' ? 'தற்போது கிடைக்கவில்லை' : 'Currently Unavailable'}
      </span>
    );
  };

  const formatServiceBadges = (master: IMasterPublicProfile) => {
    if (master.serviceCategories && master.serviceCategories.length > 0) {
      return master.serviceCategories.map((cat) => {
        const lbl = SERVICE_LABEL_MAP[cat];
        return lbl ? (language === 'ta' ? lbl.ta : lbl.en) : cat;
      });
    }
    return master.specialization || [];
  };

  const formatAvgTime = (master: IMasterPublicProfile) => {
    if (!master.metrics.completionTimeSufficient || master.metrics.avgCompletionTimeHours === null) {
      return language === 'ta' ? 'போதுமான தரவு இல்லை' : 'Insufficient Data';
    }
    return `${master.metrics.avgCompletionTimeHours} ${language === 'ta' ? 'மணி' : 'hrs'}`;
  };

  const formatAcceptanceRate = (master: IMasterPublicProfile) => {
    if (!master.metrics.acceptanceRateSufficient || master.metrics.acceptanceRate === null) {
      return language === 'ta' ? 'போதுமான தரவு இல்லை' : 'Insufficient Data';
    }
    return `${master.metrics.acceptanceRate}%`;
  };

  return (
    <Card id="choose-master" className="border-loom-200 dark:border-slate-800 shadow-craft-xs scroll-mt-20">
      <CardHeader
        title={
          <div className="flex flex-wrap items-center justify-between gap-2 w-full">
            <div className="flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-madder-800 dark:text-amber-400" />
              <span>
                {language === 'ta'
                  ? '5. விருப்ப ஆசாரியைத் தேர்வு செய்யவும் (விருப்பமானது)'
                  : '5. Choose Your Preferred Master (Optional)'}
              </span>
            </div>
            <span className="text-[10px] font-black text-ochre-900 dark:text-amber-300 bg-ochre-100 dark:bg-amber-950/60 border border-ochre-300 dark:border-amber-700 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
              {language === 'ta' ? 'விருப்பத் தேர்வு' : 'Optional'}
            </span>
          </div>
        }
        subtitle={
          language === 'ta'
            ? 'உங்கள் மாவட்டம் மற்றும் சேவைக்குத் தகுதியான ஆசாரிகளின் செயல்திறனை ஒப்பிட்டுத் தேர்வு செய்யலாம் அல்லது பொது ஒளிபரப்பைத் தொடரலாம்.'
            : 'Explore and compare eligible Masters for your district & services, or continue without selecting a preferred Master.'
        }
      />

      <CardContent className="space-y-5">
        {/* Policy Banner */}
        <div className="p-3.5 bg-thari-warm dark:bg-slate-800/70 border border-loom-200 dark:border-slate-700 rounded-2xl text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2.5">
          <Info className="w-4 h-4 text-madder-800 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-bold text-slate-900 dark:text-white block">
              {language === 'ta' ? 'விருப்ப ஆசாரி பணி ஒதுக்கீடு விதி:' : 'Preferred Master Assignment Rule:'}
            </span>
            <p className="leading-relaxed">
              {language === 'ta'
                ? 'நீங்கள் ஒரு ஆசாரியைத் தேர்வு செய்தால், கோரிக்கை முதலில் அவருக்கு மட்டுமே அனுப்பப்படும். அவர் மறுத்தால் உங்களுக்குத் தெரிவிக்கப்படும்; உங்கள் ஒப்புதலுக்குப் பிறகே மற்ற தகுதியான ஆசாரிகளுக்கு திறக்கப்படும்.'
                : 'If you choose a Master, only that Master receives the initial request. If declined, we notify you and wait for your permission before releasing to other eligible Masters.'}
            </p>
          </div>
        </div>

        {/* Selected Master Confirmation Banner */}
        {selectedMasterObj && (
          <div className="p-4 rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-300 block">
                  {language === 'ta' ? 'தேர்வு செய்யப்பட்ட விருப்ப ஆசாரி' : 'Preferred Master Selected'}
                </span>
                <p className="text-sm font-black text-slate-900 dark:text-white">
                  {selectedMasterObj.name} ({selectedMasterObj.district})
                </p>
              </div>
            </div>
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => onSelectMaster('')}
              className="border-emerald-400 text-emerald-900 dark:text-emerald-200 self-start sm:self-center"
            >
              {language === 'ta' ? 'தேர்வை மாற்று / நீக்கு' : 'Clear Selection'}
            </Button>
          </div>
        )}

        {/* Option: Continue without selecting a preferred Master */}
        <label
          className={`p-4 rounded-2xl border text-xs flex items-start justify-between gap-3 cursor-pointer transition-all ${
            preferredMasterId === ''
              ? 'border-madder-800 dark:border-amber-500 bg-thari-warm dark:bg-slate-800/80 shadow-craft-xs ring-1 ring-madder-800/20'
              : 'border-loom-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-loom-50 dark:hover:bg-slate-800/40'
          }`}
        >
          <div className="flex items-start gap-3">
            <input
              type="radio"
              name="preferredMaster"
              value=""
              checked={preferredMasterId === ''}
              onChange={() => onSelectMaster('')}
              className="mt-0.5 text-madder-800 focus:ring-madder-700"
            />
            <div>
              <span className="font-black text-slate-900 dark:text-white text-sm block">
                {language === 'ta'
                  ? 'விருப்பம் ஏதுமில்லை (தானியங்கி ஒதுக்கீடு மூலம் தொடரவும்)'
                  : 'Continue Without Selecting a Preferred Master (Auto-Broadcast)'}
              </span>
              <p className="text-loom-700 dark:text-slate-400 mt-0.5">
                {language === 'ta'
                  ? 'உங்கள் மாவட்டத்தில் உள்ள அனைத்து தகுதியான ஆசாரிகளுக்கும் கோரிக்கை உடனடியாகச் செல்லும்.'
                  : 'Preserves the standard workflow: all eligible active Masters in your district receive the request.'}
              </p>
            </div>
          </div>
          <span className="text-[10px] font-black text-emerald-800 dark:text-emerald-300 bg-emerald-100/80 dark:bg-emerald-950/60 px-2.5 py-0.5 rounded-full shrink-0">
            {language === 'ta' ? 'விரைவான பதில்' : 'Fastest Response'}
          </span>
        </label>

        {/* Search, Sort & Comparison Toolbar */}
        {district && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-2xl bg-loom-50 dark:bg-slate-800/60 border border-loom-200 dark:border-slate-700">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-loom-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    language === 'ta' ? 'ஆசாரி பெயர் அல்லது நகரம் தேடுக...' : 'Search Master name or city...'
                  }
                  className="w-full rounded-xl border border-loom-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-8 pr-3 py-1.5 text-xs text-slate-800 dark:text-slate-100"
                />
              </div>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="rounded-xl border border-loom-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                <option value="availability">
                  {language === 'ta' ? 'வரிசை: கிடைக்கும் நிலை' : 'Sort: Availability'}
                </option>
                <option value="completedWorks">
                  {language === 'ta' ? 'வரிசை: முடித்த பணிகள்' : 'Sort: Completed Works'}
                </option>
                <option value="acceptanceRate">
                  {language === 'ta' ? 'வரிசை: ஏற்பு விகிதம்' : 'Sort: Acceptance Rate'}
                </option>
                <option value="completionTime">
                  {language === 'ta' ? 'வரிசை: விரைவான நிறைவு' : 'Sort: Avg Completion Time'}
                </option>
                <option value="experience">
                  {language === 'ta' ? 'வரிசை: அனுபவம்' : 'Sort: Experience'}
                </option>
              </select>

              <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-loom-800 dark:text-slate-300 cursor-pointer px-2">
                <input
                  type="checkbox"
                  checked={includeUnavailable}
                  onChange={(e) => setIncludeUnavailable(e.target.checked)}
                  className="rounded text-madder-800"
                />
                <span>{language === 'ta' ? 'கிடைக்காதவர்களையும் காட்டு' : 'Show unavailable'}</span>
              </label>
            </div>

            {compareIds.length >= 2 && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={handleOpenCompare}
                icon={<GitCompare className="w-3.5 h-3.5" />}
                className="shrink-0"
              >
                {language === 'ta'
                  ? `ஒப்பிடுக (${compareIds.length}/3)`
                  : `Compare Masters (${compareIds.length}/3)`}
              </Button>
            )}
          </div>
        )}

        {/* Comparison Selection Hint */}
        {compareIds.length === 1 && (
          <div className="text-[11px] font-semibold text-ochre-900 dark:text-amber-300 bg-ochre-50 dark:bg-amber-950/30 border border-ochre-200 dark:border-amber-800 px-3.5 py-2 rounded-xl flex items-center justify-between">
            <span>
              {language === 'ta'
                ? 'ஒப்பிடுவதற்கு மேலும் 1 அல்லது 2 ஆசாரிகளைத் தேர்வு செய்யவும் (அதிகபட்சம் 3).'
                : 'Select 1 or 2 more Masters to compare side-by-side (up to 3).'}
            </span>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-xs underline font-bold cursor-pointer"
            >
              {language === 'ta' ? 'நீக்கு' : 'Reset'}
            </button>
          </div>
        )}

        {/* Master Discovery Grid */}
        {!district ? (
          <div className="p-6 rounded-2xl border border-dashed border-loom-300 dark:border-slate-700 text-center text-xs text-loom-700 dark:text-slate-400">
            {language === 'ta'
              ? 'தகுதியான ஆசாரிகளைக் காண மேலே உங்கள் பட்டறை மாவட்டத்தைத் தேர்வு செய்யவும்.'
              : 'Select your loom workshop district above to discover eligible Masters.'}
          </div>
        ) : isLoading ? (
          <div className="p-8 text-center text-xs font-bold text-loom-600 dark:text-slate-400 animate-pulse">
            {language === 'ta'
              ? 'உங்கள் மாவட்ட & சேவைக்குத் தகுதியான ஆசாரிகள் தேடப்படுகிறார்கள்...'
              : 'Loading eligible Masters for your district & services...'}
          </div>
        ) : masters.length === 0 ? (
          <div className="p-6 rounded-2xl bg-loom-50 dark:bg-slate-800/50 border border-dashed border-loom-300 dark:border-slate-700 text-center space-y-1.5">
            <AlertCircle className="w-6 h-6 text-ochre-700 dark:text-amber-400 mx-auto" />
            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
              {language === 'ta'
                ? `${district} மாவட்டத்தில் இந்த சேவைக்குத் தகுதியான ஆசாரிகள் தற்போது கிடைக்கவில்லை.`
                : `No eligible Masters matched ${district} and your selected service(s).`}
            </p>
            <p className="text-[11px] text-loom-700 dark:text-slate-400">
              {language === 'ta'
                ? '"விருப்பம் ஏதுமில்லை" என்பதைத் தேர்வு செய்து கோரிக்கையைச் சமர்ப்பிக்கலாம்.'
                : 'You can continue with "No Preference" above to broadcast across the cluster.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {masters.map((master) => {
              const isSelected = preferredMasterId === master._id;
              const isCompared = compareIds.includes(master._id);
              const serviceBadges = formatServiceBadges(master);

              return (
                <div
                  key={master._id}
                  className={`rounded-2xl border p-4 sm:p-5 transition-all flex flex-col justify-between gap-4 ${
                    isSelected
                      ? 'border-madder-800 dark:border-amber-500 bg-thari-warm dark:bg-slate-800/90 ring-2 ring-madder-800/15 shadow-craft-sm'
                      : 'border-loom-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-loom-300 dark:hover:border-slate-600'
                  }`}
                >
                  <div className="space-y-3">
                    {/* Card Header: Avatar + Name + Availability */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {master.avatar ? (
                          <img
                            src={master.avatar}
                            alt={master.name}
                            className="w-11 h-11 rounded-xl object-cover border border-loom-200 dark:border-slate-700 shrink-0"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-madder-800 to-loom-800 text-amber-200 font-black flex items-center justify-center text-sm shrink-0">
                            {master.name.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <h4 className="text-sm font-black text-slate-900 dark:text-white truncate">
                            {master.name}
                          </h4>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-loom-700 dark:text-slate-400 mt-0.5">
                            <span className="inline-flex items-center gap-1 font-semibold">
                              <MapPin className="w-3 h-3 text-madder-700 dark:text-amber-400" />
                              {master.city ? `${master.city}, ` : ''}
                              {master.district}
                            </span>
                            {master.experienceYears ? (
                              <span className="font-semibold text-ochre-800 dark:text-amber-300">
                                • {master.experienceYears} {language === 'ta' ? 'ஆண்டுகள்' : 'yrs exp'}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      {renderAvailabilityBadge(
                        master.availabilityStatus,
                        master.activeWorkloadCount,
                        master.dateConflict
                      )}
                    </div>

                    {/* Supported Services */}
                    {serviceBadges.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {serviceBadges.map((label, idx) => (
                          <span
                            key={`${master._id}-svc-${idx}`}
                            className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-loom-50 dark:bg-slate-800 text-loom-800 dark:text-slate-200 border border-loom-200 dark:border-slate-700"
                          >
                            {label}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Verified Performance Metrics Grid */}
                    <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-loom-50/70 dark:bg-slate-800/50 border border-loom-200/70 dark:border-slate-700/70 text-center">
                      <div>
                        <span className="text-[10px] font-bold text-loom-600 dark:text-slate-400 block">
                          {language === 'ta' ? 'முடித்தவை' : 'Completed'}
                        </span>
                        <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-white font-mono">
                          {master.metrics.completedWorks}
                        </span>
                      </div>
                      <div className="border-x border-loom-200 dark:border-slate-700 px-1">
                        <span className="text-[10px] font-bold text-loom-600 dark:text-slate-400 block">
                          {language === 'ta' ? 'ஏற்பு விகிதம்' : 'Acceptance'}
                        </span>
                        <span className="text-xs font-black text-slate-900 dark:text-white font-mono">
                          {formatAcceptanceRate(master)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-loom-600 dark:text-slate-400 block">
                          {language === 'ta' ? 'சராசரி நேரம்' : 'Avg Time'}
                        </span>
                        <span className="text-xs font-black text-slate-900 dark:text-white font-mono">
                          {formatAvgTime(master)}
                        </span>
                      </div>
                    </div>

                    {/* Verified Rating ONLY if genuine Job.rating data exists */}
                    {master.metrics.verifiedRatingCount > 0 && master.metrics.verifiedRatingAvg !== null && (
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-ochre-900 dark:text-amber-300 bg-ochre-50 dark:bg-amber-950/40 px-2.5 py-1 rounded-lg border border-ochre-200 dark:border-amber-800">
                        <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                        <span>
                          {master.metrics.verifiedRatingAvg} / 5 ({master.metrics.verifiedRatingCount}{' '}
                          {language === 'ta' ? 'சரிபார்க்கப்பட்ட மதிப்பீடு' : 'verified'})
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Card Footer Actions */}
                  <div className="pt-3 border-t border-loom-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isCompared}
                          disabled={!isCompared && compareIds.length >= 3}
                          onChange={() => toggleCompare(master._id)}
                          className="rounded text-madder-800"
                        />
                        <span>{language === 'ta' ? 'ஒப்பிடு' : 'Compare'}</span>
                      </label>

                      <button
                        type="button"
                        onClick={() => handleOpenProfile(master)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-800 dark:text-indigo-300 hover:underline cursor-pointer px-1.5 py-0.5"
                      >
                        <Eye className="w-3 h-3" />
                        <span>{language === 'ta' ? 'விவரம்' : 'Profile'}</span>
                      </button>
                    </div>

                    <Button
                      type="button"
                      size="xs"
                      variant={isSelected ? 'secondary' : 'primary'}
                      disabled={!master.selectable}
                      onClick={() => onSelectMaster(isSelected ? '' : master._id)}
                      icon={isSelected ? <Check className="w-3.5 h-3.5" /> : undefined}
                    >
                      {isSelected
                        ? language === 'ta'
                          ? 'தேர்வு செய்யப்பட்டது'
                          : 'Selected Master'
                        : !master.selectable
                        ? language === 'ta'
                          ? 'கிடைக்கவில்லை'
                          : 'Unavailable'
                        : language === 'ta'
                        ? 'இந்த ஆசாரியைத் தேர்ந்தெடு'
                        : 'Choose This Master'}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>

      {/* Master Comparison Modal (Desktop Table + Mobile Cards) */}
      <Modal
        isOpen={compareModalOpen}
        onClose={() => setCompareModalOpen(false)}
        title={language === 'ta' ? 'ஆசாரிகள் செயல்திறன் ஒப்பீடு' : 'Compare Eligible Masters'}
        maxWidth="3xl"
      >
        {isComparing ? (
          <div className="p-8 text-center text-xs text-loom-600 dark:text-slate-400">
            {language === 'ta' ? 'ஒப்பீட்டுத் தகவல் ஏற்றப்படுகிறது...' : 'Loading Master comparison...'}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Desktop Side-by-Side Table */}
            <div className="hidden md:block overflow-x-auto border border-loom-200 dark:border-slate-700 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-loom-50 dark:bg-slate-800 border-b border-loom-200 dark:border-slate-700">
                  <tr>
                    <th className="p-3 font-black text-loom-800 dark:text-slate-300 uppercase text-[10px]">
                      {language === 'ta' ? 'விவரம்' : 'Attribute'}
                    </th>
                    {comparedMasters.map((m) => (
                      <th key={m._id} className="p-3 font-black text-slate-900 dark:text-white">
                        {m.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-loom-100 dark:divide-slate-800">
                  <tr>
                    <td className="p-3 font-bold text-loom-700 dark:text-slate-400">
                      {language === 'ta' ? 'முடித்த பணிகள்' : 'Completed Works'}
                    </td>
                    {comparedMasters.map((m) => (
                      <td key={m._id} className="p-3 font-mono font-black text-slate-900 dark:text-white">
                        {m.metrics.completedWorks}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-loom-700 dark:text-slate-400">
                      {language === 'ta' ? 'ஏற்பு விகிதம்' : 'Acceptance Rate'}
                    </td>
                    {comparedMasters.map((m) => (
                      <td key={m._id} className="p-3 font-mono font-bold text-slate-900 dark:text-white">
                        {formatAcceptanceRate(m)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-loom-700 dark:text-slate-400">
                      {language === 'ta' ? 'சராசரி நிறைவு நேரம்' : 'Average Completion Time'}
                    </td>
                    {comparedMasters.map((m) => (
                      <td key={m._id} className="p-3 font-mono font-bold text-slate-900 dark:text-white">
                        {formatAvgTime(m)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-loom-700 dark:text-slate-400">
                      {language === 'ta' ? 'ஆதரிக்கப்படும் சேவைகள்' : 'Service Capability'}
                    </td>
                    {comparedMasters.map((m) => (
                      <td key={m._id} className="p-3 text-slate-800 dark:text-slate-200">
                        {formatServiceBadges(m).join(', ') || '—'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-loom-700 dark:text-slate-400">
                      {language === 'ta' ? 'மாவட்ட சேவை' : 'District Coverage'}
                    </td>
                    {comparedMasters.map((m) => (
                      <td key={m._id} className="p-3 text-slate-800 dark:text-slate-200">
                        {m.city ? `${m.city}, ` : ''}{m.district}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-loom-700 dark:text-slate-400">
                      {language === 'ta' ? 'தற்போதைய நிலை' : 'Current Availability'}
                    </td>
                    {comparedMasters.map((m) => (
                      <td key={m._id} className="p-3">
                        {renderAvailabilityBadge(m.availabilityStatus, m.activeWorkloadCount, m.dateConflict)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3" />
                    {comparedMasters.map((m) => (
                      <td key={m._id} className="p-3">
                        <Button
                          type="button"
                          size="xs"
                          variant={preferredMasterId === m._id ? 'secondary' : 'primary'}
                          disabled={!m.selectable}
                          onClick={() => {
                            onSelectMaster(m._id);
                            setCompareModalOpen(false);
                          }}
                        >
                          {preferredMasterId === m._id
                            ? language === 'ta'
                              ? 'தேர்வு செய்யப்பட்டது'
                              : 'Selected'
                            : language === 'ta'
                            ? 'இந்த ஆசாரியைத் தேர்ந்தெடு'
                            : 'Choose This Master'}
                        </Button>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Comparison Cards */}
            <div className="grid grid-cols-1 gap-3 md:hidden">
              {comparedMasters.map((m) => (
                <div
                  key={m._id}
                  className="p-4 rounded-xl border border-loom-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-sm text-slate-900 dark:text-white">{m.name}</span>
                    {renderAvailabilityBadge(m.availabilityStatus, m.activeWorkloadCount, m.dateConflict)}
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                    <div>
                      <span className="text-loom-600 dark:text-slate-400 block">Completed Works</span>
                      <strong className="font-mono">{m.metrics.completedWorks}</strong>
                    </div>
                    <div>
                      <span className="text-loom-600 dark:text-slate-400 block">Acceptance Rate</span>
                      <strong className="font-mono">{formatAcceptanceRate(m)}</strong>
                    </div>
                    <div>
                      <span className="text-loom-600 dark:text-slate-400 block">Avg Completion</span>
                      <strong className="font-mono">{formatAvgTime(m)}</strong>
                    </div>
                    <div>
                      <span className="text-loom-600 dark:text-slate-400 block">District</span>
                      <strong>{m.district}</strong>
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-700 dark:text-slate-300">
                    <span className="text-loom-600 dark:text-slate-400">Services: </span>
                    {formatServiceBadges(m).join(', ') || '—'}
                  </div>
                  <Button
                    type="button"
                    size="xs"
                    className="w-full mt-2"
                    disabled={!m.selectable}
                    onClick={() => {
                      onSelectMaster(m._id);
                      setCompareModalOpen(false);
                    }}
                  >
                    {language === 'ta' ? 'இந்த ஆசாரியைத் தேர்ந்தெடு' : 'Choose This Master'}
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>

      {/* Master Public Profile Modal (Strict No-PII) */}
      <Modal
        isOpen={Boolean(detailMaster)}
        onClose={() => setDetailMaster(null)}
        title={detailMaster?.name || 'Master Profile'}
      >
        {detailMaster && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {detailMaster.avatar ? (
                  <img
                    src={detailMaster.avatar}
                    alt={detailMaster.name}
                    className="w-12 h-12 rounded-xl object-cover border border-loom-200"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-madder-800 text-amber-200 font-black flex items-center justify-center text-base">
                    {detailMaster.name.charAt(0).toUpperCase()}
                  </div>
                )}
                <div>
                  <h4 className="text-base font-black text-slate-900 dark:text-white">{detailMaster.name}</h4>
                  <p className="text-loom-700 dark:text-slate-400">
                    {detailMaster.city ? `${detailMaster.city}, ` : ''}{detailMaster.district}
                    {detailMaster.experienceYears ? ` • ${detailMaster.experienceYears} yrs experience` : ''}
                  </p>
                </div>
              </div>
              {renderAvailabilityBadge(
                detailMaster.availabilityStatus,
                detailMaster.activeWorkloadCount,
                detailMaster.dateConflict
              )}
            </div>

            {detailLoading && (
              <p className="text-[11px] text-loom-600 dark:text-slate-400 animate-pulse">
                {language === 'ta' ? 'சுயவிவரம் புதுப்பிக்கப்படுகிறது...' : 'Refreshing verified statistics...'}
              </p>
            )}

            <div className="grid grid-cols-3 gap-3 p-3 rounded-xl bg-loom-50 dark:bg-slate-800 border border-loom-200 dark:border-slate-700 text-center">
              <div>
                <span className="text-[10px] text-loom-600 dark:text-slate-400 block font-bold">
                  {language === 'ta' ? 'முடித்த பணிகள்' : 'Completed'}
                </span>
                <span className="text-base font-black font-mono text-slate-900 dark:text-white">
                  {detailMaster.metrics.completedWorks}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-loom-600 dark:text-slate-400 block font-bold">
                  {language === 'ta' ? 'ஏற்பு விகிதம்' : 'Acceptance'}
                </span>
                <span className="text-base font-black font-mono text-slate-900 dark:text-white">
                  {formatAcceptanceRate(detailMaster)}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-loom-600 dark:text-slate-400 block font-bold">
                  {language === 'ta' ? 'சராசரி நேரம்' : 'Avg Time'}
                </span>
                <span className="text-sm font-black font-mono text-slate-900 dark:text-white">
                  {formatAvgTime(detailMaster)}
                </span>
              </div>
            </div>

            <div>
              <span className="text-[11px] font-black uppercase tracking-wider text-loom-700 dark:text-slate-400 block mb-1.5">
                {language === 'ta' ? 'ஆதரிக்கப்படும் சேவைகள்' : 'Supported Services'}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {formatServiceBadges(detailMaster).map((s, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-loom-200 dark:border-slate-700 font-bold text-slate-800 dark:text-slate-200"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>

            {detailMaster.ineligibilityReason && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 font-bold">
                {detailMaster.ineligibilityReason}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-loom-200 dark:border-slate-700">
              <Button type="button" size="sm" variant="outline" onClick={() => setDetailMaster(null)}>
                {language === 'ta' ? 'மூடு' : 'Close'}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="primary"
                disabled={!detailMaster.selectable || detailMaster.eligible === false}
                onClick={() => {
                  onSelectMaster(detailMaster._id);
                  setDetailMaster(null);
                }}
              >
                {language === 'ta' ? 'இந்த ஆசாரியைத் தேர்ந்தெடு' : 'Choose This Master'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </Card>
  );
};
