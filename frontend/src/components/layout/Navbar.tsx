import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { LanguageSelector } from '../ui/LanguageSelector';
import { ThemeToggle } from '../ui/ThemeToggle';
import { NotificationDropdown } from '../ui/NotificationDropdown';
import { Button } from '../ui/Button';
import { ThariLogo } from '../ui/ThariLogo';
import { Menu, LogOut, User, ChevronDown } from 'lucide-react';

export const Navbar: React.FC<{ onMobileMenuToggle?: () => void }> = ({ onMobileMenuToggle }) => {
  const { user, isAuthenticated, logout } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [profileOpen, setProfileOpen] = useState(false);

  const getDashboardPath = () => {
    if (!user) return '/login';
    if (user.role === 'WEAVER') return '/weaver/dashboard';
    if (user.role === 'JACQUARD_WORKER') return '/worker/dashboard';
    if (user.role === 'ADMIN' || user.role === 'PRIMARY_ADMIN') return '/admin/dashboard';
    return '/';
  };

  return (
    <header className="sticky top-0 z-40 bg-[#E8D8C4]/95 dark:bg-[#3a1218]/95 backdrop-blur-xl border-b border-[#C7B7A3] dark:border-[#6D2932]/70 shadow-craft-xs transition-colors duration-200">
      <div className="h-[3px] w-full bg-thari-gradient" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Brand Logo with Handloom Emblem */}
          <div className="flex items-center gap-3">
            {isAuthenticated && onMobileMenuToggle && (
              <button
                onClick={onMobileMenuToggle}
                className="lg:hidden p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="Open navigation menu"
              >
                <Menu className="w-5 h-5" />
              </button>
            )}
            <Link to={isAuthenticated ? getDashboardPath() : '/login'} className="group hover:opacity-95 transition-opacity">
              <ThariLogo size="md" />
            </Link>
          </div>

          {/* Right actions: ThemeToggle, Language, Notifications, Auth */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Vibrant Theme Mode Toggle */}
            <ThemeToggle />

            {/* Language Selector */}
            <LanguageSelector />

            {isAuthenticated && user ? (
              <>
                <NotificationDropdown />

                {/* User menu dropdown */}
                <div className="relative">
                  <button
                    onClick={() => setProfileOpen(!profileOpen)}
                    className="flex items-center gap-2 p-1.5 rounded-xl bg-[#f3eadf]/80 dark:bg-[#4b171f]/80 hover:bg-[#C7B7A3]/45 dark:hover:bg-[#561C24] active:bg-[#C7B7A3]/60 dark:active:bg-[#6D2932] transition-colors border border-[#C7B7A3]/60 dark:border-[#6D2932]/60 cursor-pointer"
                  >
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#561C24] to-[#6D2932] text-[#E8D8C4] font-black flex items-center justify-center text-xs shadow-craft-sm">
                      {user.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="hidden sm:block text-left">
                      <p className="text-xs font-black text-[#561C24] dark:text-[#E8D8C4] leading-tight truncate max-w-[120px]">
                        {user.name}
                      </p>
                      <p className="text-[10px] font-bold text-[#6D2932] dark:text-[#C7B7A3] capitalize">
                        {user.role === 'JACQUARD_WORKER' ? 'Jacquard Master' : user.role.toLowerCase()}
                      </p>
                    </div>
                    <ChevronDown className="w-3.5 h-3.5 text-[#561C24]/70 dark:text-[#C7B7A3] hidden sm:block" />
                  </button>

                  {profileOpen && (
                    <div
                      className="absolute right-0 mt-2 w-56 rounded-2xl bg-[#f3eadf] dark:bg-[#41151b] shadow-craft-lg border border-[#C7B7A3] dark:border-[#6D2932] py-1.5 z-50 animate-fade-in overflow-hidden"
                      onClick={() => setProfileOpen(false)}
                    >
                      <div className="px-4 py-2.5 border-b border-[#C7B7A3]/60 dark:border-[#6D2932] bg-[#E8D8C4]/70 dark:bg-[#561C24]/60">
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-100">{user.name}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{user.email}</p>
                      </div>

                      <Link
                        to={
                          user.role === 'WEAVER'
                            ? '/weaver/profile'
                            : user.role === 'JACQUARD_WORKER'
                            ? '/worker/profile'
                            : '/admin/users'
                        }
                        className="flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-stone-50 dark:hover:bg-slate-800/70 transition-colors"
                      >
                        <User className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                        {t('nav.profile', 'Profile & Settings')}
                      </Link>

                      <button
                        onClick={() => {
                          logout();
                          navigate('/login');
                        }}
                        className="w-full flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 border-t border-stone-100 dark:border-slate-800 text-left transition-colors cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        {t('nav.logout', 'Sign Out')}
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    {t('nav.login', 'Sign In')}
                  </Button>
                </Link>
                <Link to="/register">
                  <Button variant="primary" size="sm" withArrow>
                    {t('nav.register', 'Register')}
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
