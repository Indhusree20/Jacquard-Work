import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { authApi } from '../../api/authApi';
import { Navbar } from '../../components/layout/Navbar';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Card, CardContent } from '../../components/ui/Card';
import { ThariLogo } from '../../components/ui/ThariLogo';
import { Lock, Mail, ShieldAlert, Sparkles, UserCheck, Wrench, Building2, CheckCircle2 } from 'lucide-react';

import { GoogleAuthButton } from '../../components/ui/GoogleAuthButton';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const stateObj = (location.state as any) || {};
  const [email, setEmail] = useState(stateObj.registeredEmail || stateObj.email || '');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState(stateObj.successMessage || '');

  const handleAuthSuccess = (token: string, user: any) => {
    login(token, user);
    const fromObj = (location.state as any)?.from;
    const from = fromObj ? `${fromObj.pathname || ''}${fromObj.search || ''}` : null;
    if (from) {
      navigate(from, { replace: true });
    } else {
      if (user.role === 'WEAVER') navigate('/weaver/dashboard');
      else if (user.role === 'JACQUARD_WORKER') navigate('/worker/dashboard');
      else navigate('/admin/dashboard');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage('');

    try {
      const res = await authApi.login({ email, password });
      if (res.success && res.data) {
        handleAuthSuccess(res.data.token, res.data.user);
      }
    } catch (err: any) {
      setErrorMessage(
        err.response?.data?.message || 'Invalid email or password. Please verify credentials.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickLogin = (demoEmail: string, demoPass: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
  };

  return (
    <div className="min-h-screen bg-transparent flex flex-col relative overflow-hidden transition-colors duration-300">
      <Navbar />

      <div className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8 relative z-10">
        <div className="max-w-md w-full space-y-6">
          {/* Header with Official Thari Logo */}
          <div className="text-center space-y-3">
            <div className="flex justify-center">
              <ThariLogo size="xl" textPosition="bottom" />
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-royal-900/10 to-sunset-500/15 dark:from-royal-900/80 dark:to-sunset-950/60 border border-sunset-400/40 text-royal-900 dark:text-sunset-300 text-xs font-bold shadow-2xs">
              <Sparkles className="w-3.5 h-3.5 text-sunset-500" />
              <span>{language === 'ta' ? 'பாரம்பரிய கைத்தறி போர்டல்' : 'Traditional Handloom Portal'}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-royal-950 dark:text-white tracking-tight">
              {t('auth.loginTitle', 'Sign In to Jacquard Platform')}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300/85 max-w-sm mx-auto">
              {t('auth.loginSubtitle', 'Sign in to access your handloom coordination dashboard')}
            </p>
          </div>

          <Card className="shadow-craft-lg dark:shadow-pill-elevated border-royal-100 dark:border-royal-700/70 relative overflow-hidden bg-white/95 dark:bg-[#191642]/92 backdrop-blur-xl">
            <div className="h-[3px] w-full bg-thari-gradient" />
            <CardContent className="p-6 sm:p-8 space-y-5">
              {successMessage && (
                <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-xl text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-start gap-2.5 animate-fade-in">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>{successMessage}</span>
                </div>
              )}

              {errorMessage && (
                <div className="p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-xl text-xs font-medium text-red-700 dark:text-red-300 flex items-start gap-2.5 animate-fade-in">
                  <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Google Authentication Option */}
              <GoogleAuthButton
                mode="login"
                onAuthSuccess={handleAuthSuccess}
                onError={setErrorMessage}
                disabled={isLoading}
              />

              <div className="relative flex items-center justify-center">
                <div className="border-t border-stone-200 dark:border-slate-700 w-full" />
                <span className="bg-white dark:bg-slate-900 px-3 text-[11px] font-bold text-stone-400 dark:text-slate-500 uppercase tracking-widest absolute transition-colors">
                  {t('auth.orDivider', 'OR')}
                </span>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <Input
                  label={t('auth.email', 'Email Address')}
                  type="email"
                  required
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  leftIcon={<Mail className="w-4 h-4 text-stone-400 dark:text-slate-500" />}
                />

                <Input
                  label={t('auth.password', 'Password')}
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  leftIcon={<Lock className="w-4 h-4 text-stone-400 dark:text-slate-500" />}
                />

                <Button
                  type="submit"
                  size="lg"
                  className="w-full shadow-craft-sm"
                  isLoading={isLoading}
                  loadingText={language === 'ta' ? 'உள்நுழைகிறது...' : 'Signing in...'}
                  withArrow
                >
                  {t('auth.signInBtn', 'Sign In to Account')}
                </Button>
              </form>

              {/* Demo Accounts Quick Login */}
              <div className="pt-4 border-t border-stone-100 dark:border-slate-800">
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-stone-700 dark:text-slate-300 uppercase tracking-wider mb-2.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>{t('auth.demoAccounts', 'Quick Demo Accounts:')}</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => handleQuickLogin('muthuswamy.weaver@gmail.com', 'Weaver@123')}
                    className="p-2.5 rounded-xl border border-stone-200 dark:border-slate-800 bg-stone-50/70 dark:bg-slate-800/60 hover:border-indigo-600 dark:hover:border-indigo-500 hover:bg-indigo-50/50 dark:hover:bg-slate-800 text-left transition-all group cursor-pointer shadow-2xs hover:-translate-y-0.5"
                  >
                    <div className="flex items-center gap-1.5 font-bold text-stone-800 dark:text-slate-200 group-hover:text-indigo-900 dark:group-hover:text-indigo-300">
                      <Building2 className="w-3.5 h-3.5 text-indigo-700 dark:text-indigo-400" />
                      <span>Weaver</span>
                    </div>
                    <span className="text-[10px] text-stone-500 dark:text-slate-400 block truncate mt-0.5">Muthuswamy (Salem)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleQuickLogin('kandasamy.jacquard@gmail.com', 'Worker@123')}
                    className="p-2.5 rounded-xl border border-stone-200 dark:border-slate-800 bg-stone-50/70 dark:bg-slate-800/60 hover:border-amber-600 dark:hover:border-amber-500 hover:bg-amber-50/50 dark:hover:bg-slate-800 text-left transition-all group cursor-pointer shadow-2xs hover:-translate-y-0.5"
                  >
                    <div className="flex items-center gap-1.5 font-bold text-stone-800 dark:text-slate-200 group-hover:text-amber-900 dark:group-hover:text-amber-300">
                      <Wrench className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                      <span>Master</span>
                    </div>
                    <span className="text-[10px] text-stone-500 dark:text-slate-400 block truncate mt-0.5">Kandasamy (Salem)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleQuickLogin('admin@jacquardwork.in', 'Admin@123456')}
                    className="p-2.5 rounded-xl border border-stone-200 dark:border-slate-800 bg-stone-50/70 dark:bg-slate-800/60 hover:border-emerald-600 dark:hover:border-emerald-500 hover:bg-emerald-50/50 dark:hover:bg-slate-800 text-left transition-all group cursor-pointer shadow-2xs hover:-translate-y-0.5"
                  >
                    <div className="flex items-center gap-1.5 font-bold text-stone-800 dark:text-slate-200 group-hover:text-emerald-900 dark:group-hover:text-emerald-300">
                      <UserCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                      <span>Admin</span>
                    </div>
                    <span className="text-[10px] text-stone-500 dark:text-slate-400 block truncate mt-0.5">Primary Admin</span>
                  </button>
                </div>
              </div>
            </CardContent>
          </Card>

          <p className="text-center text-xs text-slate-600 dark:text-slate-400">
            {t('auth.noAccount', "Don't have an account?")}{' '}
            <Link to="/register" className="font-extrabold text-indigo-700 dark:text-indigo-400 hover:text-amber-700 dark:hover:text-amber-300 underline transition-colors">
              {t('auth.registerBtn', 'Create Account')} →
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
