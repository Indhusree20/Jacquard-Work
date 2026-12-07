import React, { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { authApi } from '../../api/authApi';
import { IUser, UserRole } from '../../types';
import { Loader2 } from 'lucide-react';

interface GoogleAuthButtonProps {
  mode?: 'login' | 'register';
  role?: UserRole;
  districtId?: string;
  district?: string;
  onAuthSuccess: (token: string, user: IUser) => void;
  onError: (errorMessage: string) => void;
  className?: string;
  disabled?: boolean;
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: any) => void;
          renderButton: (parent: HTMLElement, options: any) => void;
          prompt: () => void;
        };
      };
    };
  }
}

export const GoogleAuthButton: React.FC<GoogleAuthButtonProps> = ({
  mode = 'login',
  role = 'WEAVER',
  districtId,
  district,
  onAuthSuccess,
  onError,
  className = '',
  disabled = false
}) => {
  const { language } = useLanguage();
  const [isLoading, setIsLoading] = useState(false);
  const [showQuickSelect, setShowQuickSelect] = useState(false);
  const googleBtnContainerRef = useRef<HTMLDivElement>(null);

  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

  // Initialize Google Identity Services if client ID and script are available
  useEffect(() => {
    if (!googleClientId) return;

    const initializeGIS = () => {
      if (window.google?.accounts?.id && googleBtnContainerRef.current) {
        try {
          window.google.accounts.id.initialize({
            client_id: googleClientId,
            callback: handleGoogleCredentialResponse
          });

          window.google.accounts.id.renderButton(googleBtnContainerRef.current, {
            theme: 'outline',
            size: 'large',
            width: '100%',
            text: mode === 'register' ? 'signup_with' : 'signin_with',
            shape: 'rectangular',
            logo_alignment: 'left'
          });
        } catch (err) {
          console.warn('[GoogleAuth] GIS render warning:', err);
        }
      }
    };

    if (window.google?.accounts?.id) {
      initializeGIS();
    } else {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = initializeGIS;
      document.body.appendChild(script);
    }
  }, [googleClientId, mode]);

  const handleGoogleCredentialResponse = async (response: any) => {
    if (!response.credential) {
      onError(language === 'ta' ? 'Google அங்கீகாரம் தோல்வியடைந்தது.' : 'Google authentication response invalid.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await authApi.googleAuth({
        credential: response.credential,
        role: mode === 'register' ? role : undefined,
        districtId,
        district,
        preferredLanguage: language
      });

      if (res.success && res.data) {
        onAuthSuccess(res.data.token, res.data.user);
      } else {
        onError(res.message || (language === 'ta' ? 'Google உள்நுழைவு தோல்வியடைந்தது.' : 'Google login failed.'));
      }
    } catch (err: any) {
      onError(
        err.response?.data?.message ||
        (language === 'ta' ? 'Google அங்கீகாரத்தில் பிழை ஏற்பட்டது.' : 'Error during Google authentication.')
      );
    } finally {
      setIsLoading(false);
    }
  };

  // One-click/Simulated Login for Dev/Testing environment when custom Client ID is not registered
  const handleDevGoogleLogin = async (simulatedEmail: string, simulatedName?: string) => {
    setIsLoading(true);
    setShowQuickSelect(false);
    try {
      const res = await authApi.googleAuth({
        credential: `test_google_${simulatedEmail}`,
        name: simulatedName || simulatedEmail.split('@')[0],
        role: mode === 'register' ? role : undefined,
        districtId,
        district,
        preferredLanguage: language
      });

      if (res.success && res.data) {
        onAuthSuccess(res.data.token, res.data.user);
      } else {
        onError(res.message || (language === 'ta' ? 'Google உள்நுழைவு தோல்வியடைந்தது.' : 'Google login failed.'));
      }
    } catch (err: any) {
      onError(
        err.response?.data?.message ||
        (language === 'ta' ? 'Google அங்கீகாரத்தில் பிழை ஏற்பட்டது.' : 'Error during Google authentication.')
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleButtonClick = () => {
    if (googleClientId && window.google?.accounts?.id) {
      window.google.accounts.id.prompt();
    } else {
      setShowQuickSelect((prev) => !prev);
    }
  };

  const buttonText =
    mode === 'register'
      ? language === 'ta'
        ? 'Google மூலம் பதிவு செய்க'
        : 'Sign up with Google'
      : language === 'ta'
      ? 'Google மூலம் தொடரவும்'
      : 'Continue with Google';

  return (
    <div className={`w-full space-y-2 relative ${className}`}>
      {/* Container for Official GIS if rendered */}
      {googleClientId && <div ref={googleBtnContainerRef} className="w-full hidden" />}

      <button
        type="button"
        id="google-auth-button"
        onClick={handleButtonClick}
        disabled={disabled || isLoading}
        className="w-full relative flex items-center justify-center gap-3 px-4 py-2.5 rounded-xl border border-[#C7B7A3] dark:border-[#6D2932] bg-[#E8D8C4] dark:bg-[#41151b] text-[#561C24] dark:text-[#E8D8C4] font-semibold text-sm hover:bg-[#dfd0ba] dark:hover:bg-[#561C24] active:bg-[#C7B7A3] dark:active:bg-[#6D2932] shadow-2xs transition-all duration-200 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer focus:outline-none"
      >
        {isLoading ? (
          <Loader2 className="w-4 h-4 text-indigo-800 animate-spin shrink-0" />
        ) : (
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
        )}
        <span className="truncate">{isLoading ? (language === 'ta' ? 'அங்கீகரிக்கப்படுகிறது...' : 'Authenticating with Google...') : buttonText}</span>
      </button>

      {/* Quick Google Test / Dev Profile Picker (When GIS not configured or for rapid verification) */}
      {showQuickSelect && !googleClientId && (
        <div className="absolute z-50 left-0 right-0 top-full mt-1.5 p-3 bg-white rounded-2xl border border-stone-200 shadow-craft-lg animate-fade-in text-xs space-y-2">
          <div className="flex items-center justify-between pb-1.5 border-b border-stone-100">
            <span className="font-extrabold text-stone-800">
              {language === 'ta' ? 'Google கணக்கைத் தேர்ந்தெடுக்கவும்' : 'Select Google Account (OAuth / Demo)'}
            </span>
            <button
              type="button"
              onClick={() => setShowQuickSelect(false)}
              className="text-stone-400 hover:text-stone-600 font-bold px-1"
            >
              ✕
            </button>
          </div>

          <div className="space-y-1">
            <button
              type="button"
              onClick={() => handleDevGoogleLogin('muthuswamy.weaver@gmail.com', 'M. Muthuswamy')}
              className="w-full text-left p-2 rounded-xl hover:bg-indigo-50 border border-transparent hover:border-indigo-200 transition-colors flex items-center gap-2 cursor-pointer"
            >
              <div className="w-6 h-6 rounded-full bg-indigo-900 text-white font-bold flex items-center justify-center text-[10px] shrink-0">
                M
              </div>
              <div className="truncate">
                <p className="font-bold text-stone-800 text-[11px]">M. Muthuswamy (Existing Weaver Account)</p>
                <p className="text-[10px] text-stone-500 truncate">muthuswamy.weaver@gmail.com</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleDevGoogleLogin('kandasamy.jacquard@gmail.com', 'Kandasamy Master')}
              className="w-full text-left p-2 rounded-xl hover:bg-amber-50 border border-transparent hover:border-amber-200 transition-colors flex items-center gap-2 cursor-pointer"
            >
              <div className="w-6 h-6 rounded-full bg-amber-700 text-white font-bold flex items-center justify-center text-[10px] shrink-0">
                K
              </div>
              <div className="truncate">
                <p className="font-bold text-stone-800 text-[11px]">Kandasamy Master (Existing Artisan Account)</p>
                <p className="text-[10px] text-stone-500 truncate">kandasamy.jacquard@gmail.com</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleDevGoogleLogin(`artisan.google.${Date.now().toString().slice(-4)}@gmail.com`, 'New Google Artisan')}
              className="w-full text-left p-2 rounded-xl hover:bg-emerald-50 border border-transparent hover:border-emerald-200 transition-colors flex items-center gap-2 cursor-pointer"
            >
              <div className="w-6 h-6 rounded-full bg-emerald-700 text-white font-bold flex items-center justify-center text-[10px] shrink-0">
                +
              </div>
              <div className="truncate">
                <p className="font-bold text-stone-800 text-[11px]">
                  {language === 'ta' ? 'புதிய Google பயனர் கணக்கு' : 'New Verified Google Account'}
                </p>
                <p className="text-[10px] text-stone-500 truncate">newuser@gmail.com (Instant Create)</p>
              </div>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
