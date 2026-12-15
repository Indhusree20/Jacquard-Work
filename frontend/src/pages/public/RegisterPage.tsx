import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { authApi } from '../../api/authApi';
import { districtApi } from '../../api/districtApi';
import { IDistrict, UserRole } from '../../types';
import { Navbar } from '../../components/layout/Navbar';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Card, CardContent } from '../../components/ui/Card';
import { ThariLogo } from '../../components/ui/ThariLogo';
import {
  Building2,
  Wrench,
  ShieldAlert,
  Sparkles,
  MapPin,
  ChevronDown,
  Search,
  Check,
  RefreshCw,
  X
} from 'lucide-react';

import { GoogleAuthButton } from '../../components/ui/GoogleAuthButton';

const TN_DISTRICT_COORDS: Record<string, { lat: number; lng: number; pin: string }> = {
  Salem: { lat: 11.6643, lng: 78.146, pin: '636001' },
  Erode: { lat: 11.341, lng: 77.7172, pin: '638001' },
  Coimbatore: { lat: 11.0168, lng: 76.9558, pin: '641001' },
  Kanchipuram: { lat: 12.8342, lng: 79.7036, pin: '631501' },
  Namakkal: { lat: 11.2189, lng: 78.1674, pin: '637001' },
  Tiruppur: { lat: 11.1085, lng: 77.3411, pin: '641601' },
  Karur: { lat: 10.9601, lng: 78.0766, pin: '639001' },
  Dindigul: { lat: 10.3673, lng: 77.9803, pin: '624001' },
  Madurai: { lat: 9.9252, lng: 78.1198, pin: '625001' },
  Tiruchirappalli: { lat: 10.7905, lng: 78.7047, pin: '620001' },
  Thanjavur: { lat: 10.787, lng: 79.1378, pin: '613001' },
  Tirunelveli: { lat: 8.7139, lng: 77.7567, pin: '627001' },
  Vellore: { lat: 12.9165, lng: 79.1325, pin: '632001' },
  Chennai: { lat: 13.0827, lng: 80.2707, pin: '600001' }
};

export const RegisterPage: React.FC = () => {
  const { login } = useAuth();
  const { t, language } = useLanguage();
  const navigate = useNavigate();

  const [role, setRole] = useState<UserRole>('WEAVER');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [loomCount, setLoomCount] = useState<number>(4);
  const [experienceYears, setExperienceYears] = useState<number>(10);
  const [specialization, setSpecialization] = useState('Jacquard Box Setup, Card Punching');
  const [serviceCategories, setServiceCategories] = useState<string[]>(['BORDER', 'BOX']);

  // District Selection States
  const [activeDistricts, setActiveDistricts] = useState<IDistrict[]>([]);
  const [selectedDistrictId, setSelectedDistrictId] = useState<string>('');
  const [districtSearchQuery, setDistrictSearchQuery] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isDistrictsLoading, setIsDistrictsLoading] = useState(true);
  const [districtsError, setDistrictsError] = useState<string | null>(null);

  const [buildingNumber, setBuildingNumber] = useState('');
  const [city, setCity] = useState('');
  const [cityEdited, setCityEdited] = useState(false);
  const [pincode, setPincode] = useState('636001');
  const [pincodeEdited, setPincodeEdited] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [accountExists, setAccountExists] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const fetchDistricts = async () => {
    setIsDistrictsLoading(true);
    setDistrictsError(null);
    try {
      const res = await districtApi.getActiveDistricts();
      const list: IDistrict[] = res.data?.districts || res.districts || (Array.isArray(res) ? res : []);
      setActiveDistricts(list);
      if (list.length === 0) {
        setSelectedDistrictId('');
      } else {
        const stillValid = list.find((d) => d._id === selectedDistrictId);
        const target = stillValid || list[0];
        setSelectedDistrictId(target._id);
        if (!cityEdited) setCity(target.name.en);
        if (!pincodeEdited) {
          const coords = TN_DISTRICT_COORDS[target.name.en];
          if (coords?.pin) setPincode(coords.pin);
        }
      }
    } catch (err: any) {
      console.error('Error fetching active districts for registration:', err);
      setDistrictsError(
        language === 'ta'
          ? 'மாவட்டங்களை ஏற்ற முடியவில்லை. மீண்டும் முயற்சிக்கவும்.'
          : 'Unable to load districts. Please try again.'
      );
    } finally {
      setIsDistrictsLoading(false);
    }
  };

  useEffect(() => {
    fetchDistricts();
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (isDropdownOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isDropdownOpen]);

  const selectedDistrict = useMemo(
    () => activeDistricts.find((d) => d._id === selectedDistrictId),
    [activeDistricts, selectedDistrictId]
  );

  const filteredDistricts = useMemo(() => {
    if (!districtSearchQuery.trim()) return activeDistricts;
    const query = districtSearchQuery.trim().toLowerCase();
    return activeDistricts.filter(
      (d) =>
        d.name.en.toLowerCase().includes(query) ||
        (d.name.ta && d.name.ta.toLowerCase().includes(query)) ||
        (d.code && d.code.toLowerCase().includes(query))
    );
  }, [activeDistricts, districtSearchQuery]);

  const handleSelectDistrict = (d: IDistrict) => {
    setSelectedDistrictId(d._id);
    if (!cityEdited || !city || activeDistricts.some((item) => item.name.en === city)) {
      setCity(d.name.en);
      setCityEdited(false);
    }
    const coords = TN_DISTRICT_COORDS[d.name.en];
    if (!pincodeEdited && coords?.pin) {
      setPincode(coords.pin);
    }
    setIsDropdownOpen(false);
    setDistrictSearchQuery('');
  };

  const handleGoogleSuccess = (token: string, user: any) => {
    login(token, user);
    if (user.role === 'WEAVER') navigate('/weaver/dashboard');
    else if (user.role === 'JACQUARD_WORKER') navigate('/worker/dashboard');
    else navigate('/admin/dashboard');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (password !== confirmPassword) {
      setErrorMessage(language === 'ta' ? 'கடவுச்சொற்கள் பொருந்தவில்லை.' : "Passwords don't match.");
      return;
    }

    if (!buildingNumber.trim()) {
      setErrorMessage(
        language === 'ta'
          ? 'தயவுசெய்து உங்கள் கட்டிட எண் / கதவு எண்ணை உள்ளிடவும்.'
          : 'Building number is required. Please enter your building or door number.'
      );
      return;
    }

    if (!selectedDistrictId || !selectedDistrict) {
      setErrorMessage(
        language === 'ta'
          ? 'தயவுசெய்து உங்கள் மாவட்டத்தைத் தேர்ந்தெடுக்கவும்.'
          : 'District is required. Please select your district.'
      );
      return;
    }

    setIsLoading(true);

    try {
      const coords = TN_DISTRICT_COORDS[selectedDistrict.name.en] || { lat: 11.6643, lng: 78.146 };
      const trimmedBuildingNo = buildingNumber.trim();
      const resolvedCity = city.trim() || selectedDistrict.name.en;
      const payload: any = {
        name,
        email,
        phone,
        password,
        confirmPassword,
        role,
        districtId: selectedDistrict._id,
        district: selectedDistrict.name.en,
        preferredLanguage: language,
        location: {
          buildingNumber: trimmedBuildingNo,
          address: `${trimmedBuildingNo}, ${resolvedCity}, ${selectedDistrict.name.en}`,
          city: resolvedCity,
          district: selectedDistrict.name.en,
          districtId: selectedDistrict._id,
          pincode,
          state: 'Tamil Nadu',
          lat: coords.lat,
          lng: coords.lng
        }
      };

      if (role === 'WEAVER') {
        payload.businessName = businessName || `${name} Weaving Works`;
        payload.loomCount = Number(loomCount) || 1;
      } else {
        payload.experienceYears = Number(experienceYears) || 5;
        payload.specialization = specialization.split(',').map((s) => s.trim()).filter(Boolean);
        payload.serviceCategories = serviceCategories;
      }

      const res = await authApi.register(payload);
      if (res.success) {
        navigate('/login', {
          state: {
            registeredEmail: email.trim().toLowerCase(),
            successMessage:
              language === 'ta'
                ? 'கணக்கு வெற்றிகரமாக உருவாக்கப்பட்டது! உங்கள் கடவுச்சொல்லை உள்ளிட்டு உள்நுழையவும்.'
                : 'Account registered successfully! Please enter your password to sign in.'
          }
        });
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Registration failed. Please check your details.';
      if (err.response?.status === 409 || msg.toLowerCase().includes('already exists')) {
        setAccountExists(true);
        setErrorMessage(msg);
      } else {
        setAccountExists(false);
        setErrorMessage(msg);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-transparent flex flex-col relative transition-colors duration-300">
      <Navbar />

      <div className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8 relative z-10">
        <div className="max-w-2xl w-full space-y-6">
          <div className="text-center space-y-3">
            <div className="flex justify-center">
              <ThariLogo size="xl" textPosition="bottom" />
            </div>
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#C7B7A3] border border-[#561C24]/30 text-black text-xs font-extrabold shadow-2xs">
              <Sparkles className="w-3.5 h-3.5 text-[#561C24]" />
              <span>{language === 'ta' ? 'புதிய பதிவு' : 'New Artisan & Weaver Network'}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-black dark:text-[#E8D8C4] tracking-tight">
              {t('auth.registerTitle', 'Create Artisan / Weaver Account')}
            </h2>
            <p className="text-xs sm:text-sm text-black/80 dark:text-[#C7B7A3] max-w-md mx-auto font-medium">
              {t('auth.registerSubtitle', 'Join Tamil Nadu’s dedicated Jacquard work network')}
            </p>
          </div>

          <Card className="!overflow-visible shadow-craft-lg dark:shadow-pill-elevated border-[#C7B7A3] dark:border-[#6D2932] relative bg-[#f3eadf] dark:bg-[#41151b]">
            <div className="h-[3px] w-full bg-thari-gradient rounded-t-2xl" />
            {/* Login / Register Mode Switch */}
            <div className="grid grid-cols-2 gap-2 p-3 bg-[#E8D8C4] dark:bg-[#2e0d12] border-b border-[#C7B7A3] dark:border-[#6D2932]">
              <Link
                to="/login"
                className="py-2 rounded-xl text-center text-xs font-extrabold bg-[#f3eadf] dark:bg-[#41151b] text-black dark:text-[#E8D8C4] border border-[#C7B7A3] dark:border-[#6D2932] hover:bg-[#C7B7A3]/50 dark:hover:bg-[#561C24] transition-colors"
              >
                {t('nav.login', 'Sign In')}
              </Link>
              <Link
                to="/register"
                className="py-2 rounded-xl text-center text-xs font-extrabold bg-[#561C24] text-[#E8D8C4] shadow-2xs"
              >
                {t('nav.register', 'Register')}
              </Link>
            </div>
            <CardContent className="p-6 sm:p-8 space-y-6">
              {errorMessage && (
                <div className="p-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-2xl text-xs font-medium text-red-700 dark:text-red-300 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-fade-in">
                  <div className="flex items-start gap-2.5">
                    <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                  {accountExists && (
                    <Link
                      to="/login"
                      className="px-3 py-1.5 bg-indigo-900 dark:bg-indigo-700 hover:bg-indigo-950 dark:hover:bg-indigo-600 text-white rounded-xl font-bold text-xs shrink-0 transition-all shadow-2xs inline-flex items-center gap-1"
                    >
                      <span>{t('auth.signInBtn', 'Sign In')}</span> →
                    </Link>
                  )}
                </div>
              )}

              {/* Quick Google Sign Up */}
              <div className="space-y-3">
                <GoogleAuthButton
                  mode="register"
                  role={role}
                  districtId={selectedDistrictId}
                  district={selectedDistrict?.name?.en}
                  onAuthSuccess={handleGoogleSuccess}
                  onError={setErrorMessage}
                  disabled={isLoading}
                />

                <div className="relative flex items-center justify-center">
                  <div className="border-t border-[#C7B7A3] dark:border-[#6D2932] w-full" />
                  <span className="bg-[#f3eadf] dark:bg-[#41151b] px-3 text-[11px] font-bold text-[#561C24]/70 dark:text-[#C7B7A3] uppercase tracking-widest absolute transition-colors">
                    {t('auth.orDivider', 'OR')}
                  </span>
                </div>
              </div>

              {/* Role Selection Tabs */}
              <div>
                <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2.5">
                  {t('auth.roleSelect', 'Select Your Role')} *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setRole('WEAVER')}
                    className={`p-4 rounded-2xl border-2 text-left transition-colors flex items-start gap-3 cursor-pointer ${
                      role === 'WEAVER'
                        ? 'border-[#561C24] dark:border-[#E8D8C4] bg-[#E8D8C4] dark:bg-[#561C24] shadow-craft-xs'
                        : 'border-[#C7B7A3] dark:border-[#6D2932] bg-[#f7efe4] dark:bg-[#3a1218] hover:bg-[#E8D8C4]/80 dark:hover:bg-[#4b171f]'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-craft-xs ${
                        role === 'WEAVER'
                          ? 'bg-[#561C24] dark:bg-[#E8D8C4] text-[#E8D8C4] dark:text-[#561C24]'
                          : 'bg-[#E8D8C4] dark:bg-[#561C24] text-[#561C24] dark:text-[#E8D8C4]'
                      }`}
                    >
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-extrabold text-sm text-[#561C24] dark:text-[#E8D8C4]">
                        {t('auth.weaverRole', 'Weaver / Loom Owner')}
                      </p>
                      <p className="text-[11px] text-[#561C24]/70 dark:text-[#C7B7A3] mt-0.5">
                        {language === 'ta' ? 'நெசவாளர் / தறி உரிமையாளர்' : 'Post work requests & manage looms'}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRole('JACQUARD_WORKER')}
                    className={`p-4 rounded-2xl border-2 text-left transition-colors flex items-start gap-3 cursor-pointer ${
                      role === 'JACQUARD_WORKER'
                        ? 'border-[#6D2932] dark:border-[#C7B7A3] bg-[#E8D8C4] dark:bg-[#6D2932] shadow-craft-xs'
                        : 'border-[#C7B7A3] dark:border-[#6D2932] bg-[#f7efe4] dark:bg-[#3a1218] hover:bg-[#E8D8C4]/80 dark:hover:bg-[#4b171f]'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-craft-xs ${
                        role === 'JACQUARD_WORKER'
                          ? 'bg-[#6D2932] dark:bg-[#E8D8C4] text-[#E8D8C4] dark:text-[#561C24]'
                          : 'bg-[#C7B7A3]/60 dark:bg-[#561C24] text-[#561C24] dark:text-[#E8D8C4]'
                      }`}
                    >
                      <Wrench className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-extrabold text-sm text-[#561C24] dark:text-[#E8D8C4]">
                        {t('auth.workerRole', 'Jacquard Master / Artisan')}
                      </p>
                      <p className="text-[11px] text-[#561C24]/70 dark:text-[#C7B7A3] mt-0.5">
                        {language === 'ta' ? 'ஜாகார்ட் மாஸ்டர் ஆசாரி' : 'Accept jobs, manage schedule & charges'}
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label={t('auth.fullName', 'Full Name')}
                    required
                    placeholder="e.g. M. Muthuswamy"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />

                  <Input
                    label={t('auth.phone', 'Mobile Number')}
                    type="tel"
                    required
                    placeholder="e.g. 9842512345"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>

                <Input
                  label={t('auth.email', 'Email Address')}
                  type="email"
                  required
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />

                {/* Role Specific Fields */}
                {role === 'WEAVER' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4.5 bg-indigo-50/50 dark:bg-indigo-950/30 rounded-2xl border border-indigo-100/90 dark:border-indigo-900/40 shadow-2xs">
                    <Input
                      label={t('auth.businessName', 'Weaving Unit / Workshop Name')}
                      placeholder="e.g. Sri Lakshmi Silk Looms"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                    />
                    <Input
                      label={t('auth.loomCount', 'Number of Handlooms')}
                      type="number"
                      min={1}
                      value={loomCount}
                      onChange={(e) => setLoomCount(Number(e.target.value))}
                    />
                  </div>
                ) : (
                  <div className="space-y-3 p-4.5 bg-amber-50/50 dark:bg-amber-950/30 rounded-2xl border border-amber-200/70 dark:border-amber-900/40 shadow-2xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Input
                        label={t('auth.experienceYears', 'Years of Experience')}
                        type="number"
                        min={1}
                        value={experienceYears}
                        onChange={(e) => setExperienceYears(Number(e.target.value))}
                      />
                      <Input
                        label={t('auth.specialization', 'Specializations (comma separated)')}
                        placeholder="e.g. Box Setup, Card Punching"
                        value={specialization}
                        onChange={(e) => setSpecialization(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                        {language === 'ta' ? 'ஆதரிக்கப்படும் ஜாக்கார்ட் சேவைகள்' : 'Supported Jacquard Services'}
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {[
                          { key: 'BORDER', en: 'Border', ta: 'பார்டர்' },
                          { key: 'SELF', en: 'Self', ta: 'செல்ப்' },
                          { key: 'TURNING', en: 'Turning', ta: 'டர்னிங்' },
                          { key: 'STAND', en: 'Stand Fitting', ta: 'ஸ்டாண்ட்' },
                          { key: 'BOX', en: 'Box Fitting', ta: 'பாக்ஸ்' },
                          { key: 'EMBOSS', en: 'MBO Service', ta: 'MBO' }
                        ].map((opt) => {
                          const active = serviceCategories.includes(opt.key);
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() =>
                                setServiceCategories((prev) =>
                                  prev.includes(opt.key) ? prev.filter((c) => c !== opt.key) : [...prev, opt.key]
                                )
                              }
                              className={`px-3 py-1 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                                active
                                  ? 'bg-amber-800 text-white border-amber-800'
                                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-stone-300 dark:border-slate-700'
                              }`}
                            >
                              {language === 'ta' ? opt.ta : opt.en}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Location Cluster Fields: Active District Selector + Building Number, Town & PIN */}
                <div className="space-y-3">
                  {/* Searchable District Dropdown */}
                  <div className="relative" ref={dropdownRef}>
                    <label className="text-xs font-extrabold text-black dark:text-[#E8D8C4] uppercase tracking-wider mb-1.5 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#6D2932] dark:text-[#C7B7A3]" />
                        <span>{t('common.district', 'District')} *</span>
                        {activeDistricts.length > 0 && (
                          <span className="text-[10px] font-semibold normal-case text-black/70 dark:text-[#C7B7A3]">
                            ({activeDistricts.length} {language === 'ta' ? 'செயலில்' : 'active'})
                          </span>
                        )}
                      </span>
                      {selectedDistrict && (
                        <span className="text-[10px] text-[#E8D8C4] font-bold bg-[#561C24] dark:bg-[#6D2932] px-2.5 py-0.5 rounded-full shadow-2xs">
                          {selectedDistrict.code}
                        </span>
                      )}
                    </label>

                    {isDistrictsLoading ? (
                      <div className="w-full rounded-xl border border-[#C7B7A3] dark:border-[#6D2932] bg-[#f7efe4] dark:bg-[#3a1218] py-2.5 px-3.5 text-xs text-[#561C24] dark:text-[#E8D8C4] flex items-center gap-2">
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#6D2932] dark:text-[#C7B7A3] shrink-0" />
                        <span>{language === 'ta' ? 'மாவட்டங்கள் ஏற்றப்படுகின்றன...' : 'Loading active Tamil Nadu districts...'}</span>
                      </div>
                    ) : districtsError ? (
                      <div className="w-full rounded-xl border border-red-300 dark:border-red-800/60 bg-red-50/90 dark:bg-red-950/30 p-2.5 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
                        <span>{districtsError}</span>
                        <button
                          type="button"
                          onClick={fetchDistricts}
                          className="shrink-0 text-[11px] px-2.5 py-1 bg-[#561C24] hover:bg-[#6D2932] text-[#E8D8C4] font-bold rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" /> {language === 'ta' ? 'மீண்டும் முயல்க' : 'Retry'}
                        </button>
                      </div>
                    ) : activeDistricts.length === 0 ? (
                      <div className="w-full rounded-xl border border-[#C7B7A3] dark:border-[#6D2932] bg-[#E8D8C4] dark:bg-[#3a1218] p-3 text-xs text-[#561C24] dark:text-[#E8D8C4] flex items-center justify-between gap-2">
                        <span>
                          {language === 'ta'
                            ? 'தற்போது செயலில் உள்ள மாவட்டங்கள் எதுவும் இல்லை. நிர்வாகியைத் தொடர்பு கொள்ளவும்.'
                            : 'No active districts available right now. Please retry or contact Admin.'}
                        </span>
                        <button
                          type="button"
                          onClick={fetchDistricts}
                          className="shrink-0 text-[11px] px-2.5 py-1 bg-[#561C24] hover:bg-[#6D2932] text-[#E8D8C4] font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" /> {language === 'ta' ? 'புதுப்பி' : 'Refresh'}
                        </button>
                      </div>
                    ) : (
                      <div className="relative">
                        <button
                          type="button"
                          id="district-select-btn"
                          aria-haspopup="listbox"
                          aria-expanded={isDropdownOpen}
                          onClick={() => setIsDropdownOpen((prev) => !prev)}
                          className={`w-full rounded-xl border py-2.5 px-3.5 text-sm text-left flex items-center justify-between transition-colors bg-[#f7efe4] dark:bg-[#3a1218] hover:bg-[#E8D8C4] dark:hover:bg-[#4b171f] active:bg-[#dfd0ba] dark:active:bg-[#561C24] focus:outline-none cursor-pointer ${
                            selectedDistrict
                              ? 'border-[#561C24] dark:border-[#C7B7A3] text-[#561C24] dark:text-[#E8D8C4] font-bold shadow-2xs'
                              : 'border-[#C7B7A3] dark:border-[#6D2932] text-[#561C24]/70 dark:text-[#C7B7A3]'
                          }`}
                        >
                          <span className="truncate">
                            {selectedDistrict ? (
                              <span>
                                {selectedDistrict.name.en}{' '}
                                {selectedDistrict.name.ta && (
                                  <span className="text-[#561C24]/70 dark:text-[#C7B7A3] font-normal">
                                    ({selectedDistrict.name.ta})
                                  </span>
                                )}
                              </span>
                            ) : (
                              <span>{language === 'ta' ? 'மாவட்டத்தைத் தேர்ந்தெடுக்கவும்' : 'Select District'}</span>
                            )}
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 text-[#561C24]/70 dark:text-[#C7B7A3] shrink-0 ml-2 transition-transform duration-200 ${
                              isDropdownOpen ? 'transform rotate-180 text-[#6D2932] dark:text-[#E8D8C4]' : ''
                            }`}
                          />
                        </button>

                        {/* Searchable Dropdown Popover */}
                        {isDropdownOpen && (
                          <div
                            role="listbox"
                            className="absolute left-0 right-0 z-[60] mt-1.5 bg-[#f3eadf] dark:bg-[#41151b] rounded-2xl shadow-craft-lg dark:shadow-pill-elevated border border-[#C7B7A3] dark:border-[#6D2932] py-1.5 text-sm overflow-hidden animate-fade-in"
                          >
                            <div className="p-2 border-b border-[#C7B7A3]/60 dark:border-[#6D2932]">
                              <div className="relative">
                                <Search className="w-3.5 h-3.5 text-[#561C24]/60 dark:text-[#C7B7A3] absolute left-2.5 top-1/2 -translate-y-1/2" />
                                <input
                                  ref={searchInputRef}
                                  type="text"
                                  value={districtSearchQuery}
                                  onChange={(e) => setDistrictSearchQuery(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      if (filteredDistricts.length > 0) {
                                        handleSelectDistrict(filteredDistricts[0]);
                                      }
                                    }
                                  }}
                                  placeholder={language === 'ta' ? 'மாவட்டம் தேடுக (எ.கா. Salem / சேலம்)...' : 'Search active district (e.g. Salem, Erode, Madurai)...'}
                                  className="w-full bg-[#E8D8C4] dark:bg-[#3a1218] border border-[#C7B7A3] dark:border-[#6D2932] rounded-xl pl-8 pr-7 py-1.5 text-xs text-[#561C24] dark:text-[#E8D8C4] placeholder-[#561C24]/50 dark:placeholder-[#C7B7A3]/70 focus:outline-none focus:border-[#561C24] dark:focus:border-[#C7B7A3]"
                                />
                                {districtSearchQuery && (
                                  <button
                                    type="button"
                                    onClick={() => setDistrictSearchQuery('')}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#561C24]/60 hover:text-[#561C24] dark:text-[#C7B7A3] cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="max-h-60 overflow-y-auto divide-y divide-[#C7B7A3]/40 dark:divide-[#6D2932]/50">
                              {filteredDistricts.length === 0 ? (
                                <div className="p-4 text-center text-xs text-[#561C24]/70 dark:text-[#C7B7A3]">
                                  {language === 'ta' ? 'பொருந்தும் மாவட்டங்கள் இல்லை' : 'No matching active districts'}
                                </div>
                              ) : (
                                filteredDistricts.map((d) => {
                                  const isSelected = d._id === selectedDistrictId;
                                  return (
                                    <button
                                      key={d._id}
                                      type="button"
                                      role="option"
                                      aria-selected={isSelected}
                                      onClick={() => handleSelectDistrict(d)}
                                      className={`w-full text-left px-3.5 py-2.5 text-xs flex items-center justify-between transition-colors cursor-pointer ${
                                        isSelected
                                          ? 'bg-[#561C24] text-[#E8D8C4] font-bold'
                                          : 'hover:bg-[#E8D8C4] dark:hover:bg-[#561C24] active:bg-[#C7B7A3]/60 dark:active:bg-[#6D2932] text-[#561C24] dark:text-[#E8D8C4]'
                                      }`}
                                    >
                                      <div>
                                        <span className={isSelected ? 'text-[#E8D8C4] font-bold' : 'text-[#561C24] dark:text-[#E8D8C4] font-semibold'}>
                                          {d.name.en}
                                        </span>
                                        {d.name.ta && (
                                          <span className={`ml-1.5 ${isSelected ? 'text-[#E8D8C4]/85' : 'text-[#561C24]/70 dark:text-[#C7B7A3]'}`}>
                                            ({d.name.ta})
                                          </span>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-1.5">
                                        <span
                                          className={`text-[10px] font-mono font-bold ${
                                            isSelected ? 'text-[#C7B7A3]' : 'text-[#561C24]/60 dark:text-[#C7B7A3]'
                                          }`}
                                        >
                                          {d.code}
                                        </span>
                                        {isSelected && <Check className="w-3.5 h-3.5 text-[#E8D8C4] shrink-0 ml-1" />}
                                      </div>
                                    </button>
                                  );
                                })
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-4">
                      <Input
                        label={language === 'ta' ? 'கட்டிட எண்' : 'Building Number'}
                        placeholder="e.g. 14/2A"
                        required
                        value={buildingNumber}
                        onChange={(e) => setBuildingNumber(e.target.value)}
                      />
                    </div>

                    <div className="sm:col-span-5">
                      <Input
                        label={language === 'ta' ? 'நகரம் / பகுதி' : 'Town / Area'}
                        placeholder="e.g. Salem / Kanchipuram"
                        required
                        value={city}
                        onChange={(e) => {
                          setCity(e.target.value);
                          setCityEdited(true);
                        }}
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <Input
                        label={t('common.pincode', 'PIN Code')}
                        placeholder="e.g. 636001"
                        required
                        value={pincode}
                        onChange={(e) => {
                          setPincode(e.target.value);
                          setPincodeEdited(true);
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label={t('auth.password', 'Password')}
                    type="password"
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />

                  <Input
                    label={t('auth.confirmPassword', 'Confirm Password')}
                    type="password"
                    required
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>

                <Button
                  type="submit"
                  size="lg"
                  className="w-full shadow-craft-sm mt-4"
                  isLoading={isLoading}
                  loadingText={language === 'ta' ? 'கணக்கு உருவாக்கப்படுகிறது...' : 'Creating Account...'}
                  withArrow
                >
                  {t('auth.registerBtn', 'Create Account & Continue')}
                </Button>
              </form>
            </CardContent>
          </Card>

          <p className="text-center text-xs text-black dark:text-[#E8D8C4] font-medium">
            {t('auth.haveAccount', 'Already registered?')}{' '}
            <Link to="/login" className="font-extrabold text-[#561C24] dark:text-[#C7B7A3] hover:text-[#6D2932] underline transition-colors">
              {t('auth.signInBtn', 'Sign In')} →
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
