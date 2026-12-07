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
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-[#f3eadf]/95 dark:bg-[#3a1218]/95 backdrop-blur-md border-r border-[#C7B7A3] dark:border-[#6D2932]/80 flex flex-col transition-transform duration-200 ease-in-out lg:translate-x-0 lg:static lg:z-auto ${
          isOpen ? 'translate-x-0 shadow-craft-lg dark:shadow-2xl' : '-translate-x-full'
        }`}
      >
        {/* Sidebar Header (Mobile close) */}
        <div className="flex items-center justify-between p-4 border-b border-[#C7B7A3] dark:border-[#6D2932] lg:hidden bg-[#E8D8C4] dark:bg-[#561C24]">
          <span className="font-extrabold text-xs text-[#561C24] dark:text-[#E8D8C4] uppercase tracking-wider">
            {language === 'ta' ? 'வழிசெலுத்தல் பட்டி' : 'Navigation Menu'}
          </span>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#561C24] dark:text-[#E8D8C4] hover:bg-[#C7B7A3]/45 dark:hover:bg-[#6D2932] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Role Card — Coffee Burgundy Layered Card (#561C24, #6D2932, #C7B7A3, #E8D8C4) */}
        <div className="p-4 bg-gradient-to-br from-[#561C24] to-[#6D2932] text-[#E8D8C4] border-b border-[#6D2932] relative overflow-hidden">
          <div className="flex items-center justify-between gap-2 relative z-10 mb-2.5">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#561C24] border border-[#E8D8C4]/40 shadow-sm" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#6D2932] border border-[#E8D8C4]/40 shadow-sm" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#C7B7A3] shadow-sm" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#E8D8C4] shadow-sm" />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#E8D8C4]/85">THARI</span>
          </div>
          <div className="flex items-center gap-3 relative z-10">
            <div className="w-10 h-10 rounded-xl bg-[#E8D8C4] text-[#561C24] font-black flex items-center justify-center text-sm shadow-sm shrink-0">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div className="overflow-hidden">
              <p className="text-xs font-black text-[#E8D8C4] truncate leading-snug">{user.name}</p>
              <span className="inline-block text-[10px] font-extrabold text-[#561C24] bg-[#C7B7A3] px-2 py-0.5 rounded-full mt-0.5">
                {t(`roles.${user.role}`, user.role)}
              </span>
            </div>
          </div>
          {user.businessName && (
            <p className="text-[11px] text-[#E8D8C4]/85 mt-2 truncate font-medium relative z-10">🏛️ {user.businessName}</p>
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
                  <h4 className="px-3 text-[10px] font-black uppercase tracking-wider text-[#561C24]/65 dark:text-[#C7B7A3]">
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
                        `flex items-center gap-2.5 px-3 py-2.5 rounded-full text-xs font-bold transition-colors duration-150 ${
                          isActive
                            ? 'bg-gradient-to-r from-[#561C24] to-[#6D2932] text-[#E8D8C4] shadow-thari-glow'
                            : 'text-[#561C24] dark:text-[#E8D8C4] hover:bg-[#C7B7A3]/40 dark:hover:bg-[#561C24] active:bg-[#C7B7A3]/65 dark:active:bg-[#6D2932]'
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
        <div className="p-3.5 border-t border-[#C7B7A3] dark:border-[#6D2932] bg-[#E8D8C4]/80 dark:bg-[#2e0d12] relative overflow-hidden">
          <div className="flex items-center justify-between text-[11px]">
            <div className="flex items-center gap-2 font-bold text-[#561C24] dark:text-[#E8D8C4]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#6D2932] dark:bg-[#C7B7A3] animate-pulse shadow-sm" />
              <span className="truncate">
                {language === 'ta' ? 'தமிழ்நாடு தறி நெட்வொர்க்' : 'TN Loom Network'}
              </span>
            </div>
            <span className="text-[10px] font-mono text-[#6D2932] dark:text-[#C7B7A3] font-bold">Active</span>
          </div>
        </div>
      </aside>
    </>
  );
};
