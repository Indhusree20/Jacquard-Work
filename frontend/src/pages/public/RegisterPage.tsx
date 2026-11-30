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

  // District Selection States
  const [activeDistricts, setActiveDistricts] = useState<IDistrict[]>([]);
  const [selectedDistrictId, setSelectedDistrictId] = useState<string>('');
  const [districtSearchQuery, setDistrictSearchQuery] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isDistrictsLoading, setIsDistrictsLoading] = useState(true);
  const [districtsError, setDistrictsError] = useState<string | null>(null);

  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [pincode, setPincode] = useState('636001');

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
      const list = res.districts || res.data?.districts || (Array.isArray(res) ? res : []);
      setActiveDistricts(list);
      // Auto-select first active district if not already selected
      if (list.length > 0 && !selectedDistrictId) {
        setSelectedDistrictId(list[0]._id);
        if (!city) setCity(list[0].name.en);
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
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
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
    if (!city || activeDistricts.some((item) => item.name.en === city)) {
      setCity(d.name.en);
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
          address: address || `${city || selectedDistrict.name.en} Handloom Cluster`,
          city: city || selectedDistrict.name.en,
          district: selectedDistrict.name.en,
          districtId: selectedDistrict._id,
          pincode,
          state: 'Tamil Nadu',
          lat: selectedDistrict.name.en === 'Kanchipuram' ? 12.8342 : selectedDistrict.name.en === 'Erode' ? 11.341 : 11.6643,
          lng: selectedDistrict.name.en === 'Kanchipuram' ? 79.7036 : selectedDistrict.name.en === 'Erode' ? 77.7172 : 78.146
        }
      };

      if (role === 'WEAVER') {
        payload.businessName = businessName || `${name} Weaving Works`;
        payload.loomCount = Number(loomCount) || 1;
      } else {
        payload.experienceYears = Number(experienceYears) || 5;
        payload.specialization = specialization.split(',').map((s) => s.trim());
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
    <div className="min-h-screen bg-transparent flex flex-col relative overflow-hidden transition-colors duration-300">
      <Navbar />

      <div className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8 relative z-10">
        <div className="max-w-2xl w-full space-y-6">
          <div className="text-center space-y-3">
            <div className="flex justify-center">
              <ThariLogo size="xl" textPosition="bottom" />
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100/80 dark:bg-amber-950/70 border border-amber-300/70 dark:border-amber-700/60 text-amber-900 dark:text-amber-200 text-xs font-bold shadow-2xs">
              <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>{language === 'ta' ? 'புதிய பதிவு' : 'New Artisan & Weaver Network'}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              {t('auth.registerTitle', 'Create Artisan / Weaver Account')}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              {t('auth.registerSubtitle', 'Join Tamil Nadu’s dedicated Jacquard work network')}
            </p>
          </div>

          <Card className="shadow-craft dark:shadow-2xl dark:shadow-slate-950/80 border-stone-200/90 dark:border-slate-800/90 relative bg-white/98 dark:bg-slate-900/95 backdrop-blur-md">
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
                  <div className="border-t border-stone-200 dark:border-slate-700 w-full" />
                  <span className="bg-white dark:bg-slate-900 px-3 text-[11px] font-bold text-stone-400 dark:text-slate-500 uppercase tracking-widest absolute transition-colors">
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
                    className={`p-4 rounded-2xl border-2 text-left transition-all flex items-start gap-3 cursor-pointer ${
                      role === 'WEAVER'
                        ? 'border-indigo-600 dark:border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/60 shadow-craft-xs ring-2 ring-indigo-600/10 dark:ring-indigo-500/20'
                        : 'border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-stone-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-craft-xs ${
                        role === 'WEAVER'
                          ? 'bg-gradient-to-br from-indigo-700 to-indigo-950 dark:from-indigo-600 dark:to-violet-700 text-white'
                          : 'bg-stone-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-extrabold text-sm text-slate-900 dark:text-slate-100">
                        {t('auth.weaverRole', 'Weaver / Loom Owner')}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {language === 'ta' ? 'நெசவாளர் / தறி உரிமையாளர்' : 'Post work requests & manage looms'}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRole('JACQUARD_WORKER')}
                    className={`p-4 rounded-2xl border-2 text-left transition-all flex items-start gap-3 cursor-pointer ${
                      role === 'JACQUARD_WORKER'
                        ? 'border-amber-600 dark:border-amber-500 bg-amber-50/70 dark:bg-amber-950/60 shadow-craft-xs ring-2 ring-amber-600/10 dark:ring-amber-500/20'
                        : 'border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-stone-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-craft-xs ${
                        role === 'JACQUARD_WORKER'
                          ? 'bg-gradient-to-br from-amber-600 to-amber-700 dark:from-amber-500 dark:to-orange-600 text-white'
                          : 'bg-stone-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Wrench className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-extrabold text-sm text-slate-900 dark:text-slate-100">
                        {t('auth.workerRole', 'Jacquard Master / Artisan')}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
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
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4.5 bg-amber-50/50 dark:bg-amber-950/30 rounded-2xl border border-amber-200/70 dark:border-amber-900/40 shadow-2xs">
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
                )}

                {/* Location Cluster Fields with District Selection */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Searchable District Dropdown */}
                  <div className="relative" ref={dropdownRef}>
                    <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                        <span>{t('common.district', 'District')} *</span>
                      </span>
                      {selectedDistrict && (
                        <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 px-1.5 py-0.2 rounded">
                          {selectedDistrict.code}
                        </span>
                      )}
                    </label>

                    {isDistrictsLoading ? (
                      <div className="w-full rounded-xl border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800 py-2.5 px-3 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-600 dark:text-indigo-400 shrink-0" />
                        <span>{language === 'ta' ? 'மாவட்டங்கள் ஏற்றப்படுகின்றன...' : 'Loading districts...'}</span>
                      </div>
                    ) : districtsError ? (
                      <div className="w-full rounded-xl border border-red-200 dark:border-red-800/60 bg-red-50 dark:bg-red-950/30 p-2.5 text-xs text-red-700 dark:text-red-300 flex flex-col gap-1.5">
                        <span>{districtsError}</span>
                        <button
                          type="button"
                          onClick={fetchDistricts}
                          className="self-start text-[11px] px-2 py-0.5 bg-red-100 dark:bg-red-900/60 hover:bg-red-200 dark:hover:bg-red-900 text-red-800 dark:text-red-200 font-bold rounded flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" /> {language === 'ta' ? 'மீண்டும் முயல்க' : 'Retry'}
                        </button>
                      </div>
                    ) : (
                      <div>
                        <button
                          type="button"
                          id="district-select-btn"
                          onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                          className={`w-full rounded-xl border py-2.5 px-3.5 text-sm text-left flex items-center justify-between transition-colors bg-white dark:bg-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-600/20 dark:focus:ring-indigo-400/25 cursor-pointer ${
                            selectedDistrict
                              ? 'border-indigo-600 dark:border-indigo-500 text-slate-900 dark:text-slate-100 font-bold shadow-2xs'
                              : 'border-stone-300 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          <span className="truncate">
                            {selectedDistrict ? (
                              <span>
                                {selectedDistrict.name.en}{' '}
                                {selectedDistrict.name.ta && (
                                  <span className="text-slate-500 dark:text-slate-400 font-normal">({selectedDistrict.name.ta})</span>
                                )}
                              </span>
                            ) : (
                              <span>{language === 'ta' ? 'மாவட்டத்தைத் தேர்ந்தெடுக்கவும்' : 'Select District'}</span>
                            )}
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0 ml-1.5 transition-transform duration-200 ${
                              isDropdownOpen ? 'transform rotate-180 text-indigo-600 dark:text-indigo-400' : ''
                            }`}
                          />
                        </button>

                        {/* Searchable Dropdown Popover */}
                        {isDropdownOpen && (
                          <div className="absolute z-50 mt-1 w-full sm:min-w-[280px] bg-white dark:bg-slate-900 rounded-2xl shadow-craft-lg dark:shadow-2xl dark:shadow-slate-950/90 border border-stone-200 dark:border-slate-700 py-1.5 text-sm overflow-hidden animate-fade-in">
                            <div className="p-2 border-b border-stone-100 dark:border-slate-800">
                              <div className="relative">
                                <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                                <input
                                  ref={searchInputRef}
                                  type="text"
                                  value={districtSearchQuery}
                                  onChange={(e) => setDistrictSearchQuery(e.target.value)}
                                  placeholder={language === 'ta' ? 'மாவட்டம் தேடுக...' : 'Search district...'}
                                  className="w-full bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-xl pl-8 pr-7 py-1.5 text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden focus:border-indigo-600 dark:focus:border-indigo-400 focus:bg-white dark:focus:bg-slate-900"
                                />
                                {districtSearchQuery && (
                                  <button
                                    type="button"
                                    onClick={() => setDistrictSearchQuery('')}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="max-h-56 overflow-y-auto divide-y divide-stone-50 dark:divide-slate-800/60">
                              {filteredDistricts.length === 0 ? (
                                <div className="p-3 text-center text-xs text-slate-400 dark:text-slate-500">
                                  {language === 'ta' ? 'பொருந்தும் மாவட்டங்கள் இல்லை' : 'No matching active districts'}
                                </div>
                              ) : (
                                filteredDistricts.map((d) => {
                                  const isSelected = d._id === selectedDistrictId;
                                  return (
                                    <button
                                      key={d._id}
                                      type="button"
                                      onClick={() => handleSelectDistrict(d)}
                                      className={`w-full text-left px-3.5 py-2.5 text-xs flex items-center justify-between transition-colors cursor-pointer ${
                                        isSelected
                                          ? 'bg-indigo-50 dark:bg-indigo-950/80 text-indigo-950 dark:text-indigo-200 font-bold'
                                          : 'hover:bg-stone-50 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-300'
                                      }`}
                                    >
                                      <div>
                                        <span className="text-slate-900 dark:text-slate-100 font-semibold">{d.name.en}</span>
                                        {d.name.ta && (
                                          <span className="text-slate-500 dark:text-slate-400 ml-1.5">({d.name.ta})</span>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-1.5">
                                        <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 font-bold">
                                          {d.code}
                                        </span>
                                        {isSelected && <Check className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0 ml-1" />}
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

                  <div>
                    <Input
                      label={language === 'ta' ? 'நகரம் / பகுதி' : 'Town / Area'}
                      placeholder="e.g. Salem / Kanchipuram"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                    />
                  </div>

                  <div>
                    <Input
                      label={t('common.pincode', 'PIN Code')}
                      placeholder="e.g. 636001"
                      required
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value)}
                    />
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

          <p className="text-center text-xs text-slate-600 dark:text-slate-400">
            {t('auth.haveAccount', 'Already registered?')}{' '}
            <Link to="/login" className="font-extrabold text-indigo-700 dark:text-indigo-400 hover:text-amber-700 dark:hover:text-amber-300 underline transition-colors">
              {t('auth.signInBtn', 'Sign In')} →
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
