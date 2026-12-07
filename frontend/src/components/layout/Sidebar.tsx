import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { ThariWatermark } from '../ui/ThariWatermark';
import {
  LayoutDashboard,
  PlusCircle,
  FileSpreadsheet,
  Briefcase,
  Calendar,
  IndianRupee,
  History,
  Users,
  ShieldCheck,
  Layers,
  MapPin,
  BarChart3,
  CreditCard,
  X,
  User
} from 'lucide-react';

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen = false, onClose }) => {
  const { user, hasPermission } = useAuth();
  const { t, language } = useLanguage();

  if (!user) return null;

  // Weaver Navigation: Focused strictly on Work Requests and Account
  const weaverSections = [
    {
      title: language === 'ta' ? 'தறி கோரிக்கைகள்' : 'Work Requests',
      links: [
        { to: '/weaver/dashboard', label: t('nav.dashboard', 'Dashboard'), icon: LayoutDashboard },
        { to: '/weaver/requests/new', label: t('nav.newRequest', 'New Work Request'), icon: PlusCircle },
        { to: '/weaver/requests', label: t('nav.myRequests', 'My Work Requests'), icon: FileSpreadsheet },
        { to: '/weaver/payments', label: language === 'ta' ? 'கட்டணங்கள் & ரசீதுகள்' : 'Payments & Receipts', icon: CreditCard },
        { to: '/weaver/requests/new#choose-master', label: t('nav.chooseMaster', 'Choose Preferred Master'), icon: Users },
        { to: '/weaver/profile', label: language === 'ta' ? 'சுயவிவரம்' : 'Profile & Workshop', icon: User }
      ]
    }
  ];

  const workerSections = [
    {
      title: language === 'ta' ? 'ஆசாரி பணிகள்' : 'Master Operations',
      links: [
        { to: '/worker/dashboard', label: t('nav.dashboard', 'Dashboard'), icon: LayoutDashboard },
        { to: '/worker/available', label: t('nav.workRequests', 'Work Requests'), icon: PlusCircle },
        { to: '/worker/schedule', label: t('nav.schedule', 'Schedule'), icon: Calendar },
        { to: '/worker/performance', label: t('nav.performance', 'Performance'), icon: BarChart3 },
        { to: '/worker/jobs', label: t('nav.myJobs', 'My Jobs'), icon: Briefcase },
        { to: '/worker/charges', label: t('nav.charges', 'Charges & Earnings'), icon: IndianRupee },
        { to: '/worker/profile', label: t('nav.profile', 'Profile'), icon: User }
      ]
    }
  ];

  const adminSections = [
    {
      title: language === 'ta' ? 'முதன்மை' : 'Overview',
      links: [
        { to: '/admin/dashboard', label: t('nav.dashboard', 'Command Center'), icon: LayoutDashboard }
      ]
    },
    {
      title: language === 'ta' ? 'வேலை மேலாண்மை' : 'Work Management',
      links: [
        { to: '/admin/jobs-quotes', label: language === 'ta' ? 'வேலைகள் & ஒப்பந்தங்கள்' : 'Work Requests & Jobs', icon: Briefcase, perm: 'MANAGE_JOBS' },
        { to: '/admin/services', label: language === 'ta' ? 'ஜாக்கார்ட் சேவைகள்' : 'Jacquard Services', icon: Layers, perm: 'MANAGE_WORK_TYPES' },
        { to: '/admin/payment-reports', label: language === 'ta' ? 'கட்டணங்கள் & நிலுவை' : 'Payments & Unpaid', icon: IndianRupee }
      ]
    },
    {
      title: language === 'ta' ? 'மண்டலங்கள்' : 'Location Clusters',
      links: [
        { to: '/admin/districts', label: language === 'ta' ? 'மாவட்டங்கள் & தறி மையங்கள்' : 'Districts & Clusters', icon: MapPin, perm: 'MANAGE_DISTRICTS' }
      ]
    },
    {
      title: language === 'ta' ? 'பயனர்கள்' : 'Users & Access',
      links: [
        { to: '/admin/users', label: t('nav.users', 'Weavers & Artisans'), icon: Users, perm: 'MANAGE_USERS' },
        { to: '/admin/admins', label: t('nav.admins', 'Admins & RBAC'), icon: ShieldCheck, perm: 'MANAGE_ADMINS' }
      ]
    },
    {
      title: language === 'ta' ? 'அறிக்கைகள்' : 'System',
      links: [
        { to: '/admin/reports', label: t('nav.reports', 'Platform Reports'), icon: BarChart3, perm: 'VIEW_REPORTS' }
      ]
    }
  ];

  const currentSections =
    user.role === 'WEAVER'
      ? weaverSections
      : user.role === 'JACQUARD_WORKER'
      ? workerSections
      : adminSections;

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 dark:bg-slate-950/70 backdrop-blur-xs z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-white/95 dark:bg-[#141136]/95 backdrop-blur-md border-r border-royal-100/90 dark:border-royal-800/80 flex flex-col transition-transform duration-200 ease-in-out lg:translate-x-0 lg:static lg:z-auto ${
          isOpen ? 'translate-x-0 shadow-craft-lg dark:shadow-2xl' : '-translate-x-full'
        }`}
      >
        {/* Sidebar Header (Mobile close) */}
        <div className="flex items-center justify-between p-4 border-b border-royal-100 dark:border-royal-800 lg:hidden bg-royal-50/60 dark:bg-royal-950/60">
          <span className="font-extrabold text-xs text-royal-900 dark:text-slate-100 uppercase tracking-wider">
            {language === 'ta' ? 'வழிசெலுத்தல் பட்டி' : 'Navigation Menu'}
          </span>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:bg-royal-100/70 dark:hover:bg-royal-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Role Card — Signature #262262 <-> #f16623 Showcase */}
        <div className="p-4 bg-gradient-to-br from-royal-900 via-[#4e2d5a] to-sunset-500 text-white border-b border-royal-800/40 relative overflow-hidden">
          <div className="flex items-center justify-between gap-2 relative z-10 mb-2">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-sunset-400 shadow-sm" />
              <span className="w-2.5 h-2.5 rounded-full bg-white/80 shadow-sm" />
              <span className="w-2.5 h-2.5 rounded-full bg-royal-900 border border-white/40 shadow-sm" />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-white/80">THARI</span>
          </div>
          <div className="flex items-center gap-3 relative z-10">
            <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-sm border border-white/25 text-white font-black flex items-center justify-center text-sm shadow-sm shrink-0">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div className="overflow-hidden">
              <p className="text-xs font-black text-white truncate leading-snug">{user.name}</p>
              <span className="inline-block text-[10px] font-extrabold text-white bg-white/15 border border-white/25 px-2 py-0.5 rounded-full mt-0.5">
                {t(`roles.${user.role}`, user.role)}
              </span>
            </div>
          </div>
          {user.businessName && (
            <p className="text-[11px] text-white/85 mt-2 truncate font-medium relative z-10">🏛️ {user.businessName}</p>
          )}
        </div>

        {/* Navigation Sections */}
        <div className="flex-1 overflow-y-auto py-3 px-3 space-y-4">
          {currentSections.map((section, sIdx) => {
            const visibleLinks = section.links.filter(
              (link: any) => !link.perm || hasPermission(link.perm)
            );
            if (visibleLinks.length === 0) return null;

            return (
              <div key={sIdx} className="space-y-1">
                {section.title && (
                  <h4 className="px-3 text-[10px] font-black uppercase tracking-wider text-royal-600/70 dark:text-royal-300/70">
                    {section.title}
                  </h4>
                )}
                {visibleLinks.map((link) => {
                  const Icon = link.icon;
                  return (
                    <NavLink
                      key={link.to}
                      to={link.to}
                      onClick={onClose}
                      end={link.to.endsWith('/dashboard')}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all duration-200 ${
                          isActive
                            ? 'bg-thari-gradient text-white shadow-thari-glow'
                            : 'text-slate-700 dark:text-slate-300 hover:text-royal-900 dark:hover:text-white hover:bg-gradient-to-r hover:from-royal-50/90 hover:to-sunset-50/70 dark:hover:from-royal-900/70 dark:hover:to-sunset-950/30'
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{link.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Footer District Hub Status */}
        <div className="p-3.5 border-t border-royal-100/80 dark:border-royal-800/80 bg-royal-50/50 dark:bg-royal-950/60 relative overflow-hidden">
          <div className="flex items-center justify-between text-[11px]">
            <div className="flex items-center gap-2 font-bold text-royal-900 dark:text-slate-200">
              <span className="w-2.5 h-2.5 rounded-full bg-sunset-500 animate-pulse shadow-sm" />
              <span className="truncate">
                {language === 'ta' ? 'தமிழ்நாடு தறி நெட்வொர்க்' : 'TN Loom Network'}
              </span>
            </div>
            <span className="text-[10px] font-mono text-sunset-600 dark:text-sunset-400 font-bold">Active</span>
          </div>
        </div>
      </aside>
    </>
  );
};
