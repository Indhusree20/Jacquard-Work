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
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#C7B7A3] border border-[#561C24]/30 text-black text-xs font-extrabold shadow-2xs">
              <Sparkles className="w-3.5 h-3.5 text-[#561C24]" />
              <span>{language === 'ta' ? 'பாரம்பரிய கைத்தறி போர்டல்' : 'Traditional Handloom Portal'}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-black dark:text-[#E8D8C4] tracking-tight">
              {t('auth.loginTitle', 'Sign In to Jacquard Platform')}
            </h2>
            <p className="text-xs sm:text-sm text-black/80 dark:text-[#C7B7A3] max-w-sm mx-auto font-medium">
              {t('auth.loginSubtitle', 'Sign in to access your handloom coordination dashboard')}
            </p>
          </div>

          <Card className="shadow-craft-lg dark:shadow-pill-elevated border-[#C7B7A3] dark:border-[#6D2932] relative overflow-hidden bg-[#f3eadf] dark:bg-[#41151b]">
            <div className="h-[3px] w-full bg-thari-gradient" />
            {/* Login / Register Mode Switch */}
            <div className="grid grid-cols-2 gap-2 p-3 bg-[#E8D8C4] dark:bg-[#2e0d12] border-b border-[#C7B7A3] dark:border-[#6D2932]">
              <Link
                to="/login"
                className="py-2 rounded-xl text-center text-xs font-extrabold bg-[#561C24] text-[#E8D8C4] shadow-2xs"
              >
                {t('nav.login', 'Sign In')}
              </Link>
              <Link
                to="/register"
                className="py-2 rounded-xl text-center text-xs font-extrabold bg-[#f3eadf] dark:bg-[#41151b] text-black dark:text-[#E8D8C4] border border-[#C7B7A3] dark:border-[#6D2932] hover:bg-[#C7B7A3]/50 dark:hover:bg-[#561C24] transition-colors"
              >
                {t('nav.register', 'Register')}
              </Link>
            </div>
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
                <div className="border-t border-[#C7B7A3] dark:border-[#6D2932] w-full" />
                <span className="bg-[#f3eadf] dark:bg-[#41151b] px-3 text-[11px] font-bold text-[#561C24]/70 dark:text-[#C7B7A3] uppercase tracking-widest absolute transition-colors">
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
              <div className="pt-4 border-t border-[#C7B7A3]/70 dark:border-[#6D2932]">
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-black dark:text-[#E8D8C4] uppercase tracking-wider mb-2.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#6D2932] dark:text-[#C7B7A3]" />
                  <span>{t('auth.demoAccounts', 'Quick Demo Accounts:')}</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => handleQuickLogin('muthuswamy.weaver@gmail.com', 'Weaver@123')}
                    className="p-2.5 rounded-xl border border-[#C7B7A3] dark:border-[#6D2932] bg-[#E8D8C4] dark:bg-[#3a1218] hover:bg-[#C7B7A3]/60 dark:hover:bg-[#561C24] active:bg-[#C7B7A3] text-left transition-colors cursor-pointer shadow-2xs"
                  >
                    <div className="flex items-center gap-1.5 font-bold text-black dark:text-[#E8D8C4]">
                      <Building2 className="w-3.5 h-3.5 text-[#561C24] dark:text-[#C7B7A3]" />
                      <span>Weaver</span>
                    </div>
                    <span className="text-[10px] text-black/75 dark:text-[#C7B7A3] block truncate mt-0.5">Muthuswamy (Salem)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleQuickLogin('kandasamy.jacquard@gmail.com', 'Worker@123')}
                    className="p-2.5 rounded-xl border border-[#C7B7A3] dark:border-[#6D2932] bg-[#E8D8C4] dark:bg-[#3a1218] hover:bg-[#C7B7A3]/60 dark:hover:bg-[#561C24] active:bg-[#C7B7A3] text-left transition-colors cursor-pointer shadow-2xs"
                  >
                    <div className="flex items-center gap-1.5 font-bold text-black dark:text-[#E8D8C4]">
                      <Wrench className="w-3.5 h-3.5 text-[#6D2932] dark:text-[#C7B7A3]" />
                      <span>Master</span>
                    </div>
                    <span className="text-[10px] text-black/75 dark:text-[#C7B7A3] block truncate mt-0.5">Kandasamy (Salem)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleQuickLogin('admin@jacquardwork.in', 'Admin@123456')}
                    className="p-2.5 rounded-xl border border-[#C7B7A3] dark:border-[#6D2932] bg-[#E8D8C4] dark:bg-[#3a1218] hover:bg-[#C7B7A3]/60 dark:hover:bg-[#561C24] active:bg-[#C7B7A3] text-left transition-colors cursor-pointer shadow-2xs"
                  >
                    <div className="flex items-center gap-1.5 font-bold text-black dark:text-[#E8D8C4]">
                      <UserCheck className="w-3.5 h-3.5 text-[#561C24] dark:text-[#C7B7A3]" />
                      <span>Admin</span>
                    </div>
                    <span className="text-[10px] text-black/75 dark:text-[#C7B7A3] block truncate mt-0.5">Primary Admin</span>
                  </button>
                </div>
              </div>
            </CardContent>
          </Card>

          <p className="text-center text-xs text-black dark:text-[#E8D8C4] font-medium">
            {t('auth.noAccount', "Don't have an account?")}{' '}
            <Link to="/register" className="font-extrabold text-[#561C24] dark:text-[#C7B7A3] hover:text-[#6D2932] underline transition-colors">
              {t('auth.registerBtn', 'Create Account')} →
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
