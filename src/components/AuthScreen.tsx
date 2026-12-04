import React, { useState } from 'react';
import { Globe, Lock, Mail, User as UserIcon, ArrowRight, Eye, EyeOff } from 'lucide-react';
import type { LanguageCode, Profile, User } from '../types';
import { SUPPORTED_LANGUAGES, t } from '../i18n/translations';
import { GENERATED_IMAGES } from '../data/nutritionData';

interface AuthScreenProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  onAuthenticated: (token: string, user: User, profile: Profile) => void;
}

export function AuthScreen({ language, onLanguageChange, onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const str = t(language);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (mode === 'register') {
      if (name.trim().length < 2) {
        setError('Please enter your full name (at least 2 characters).');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setLoading(true);
    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        mode === 'register'
          ? { name: name.trim(), email: email.trim(), password, language }
          : { email: email.trim(), password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Authentication failed.');
        return;
      }
      onAuthenticated(data.token, data.user, data.profile);
    } catch {
      setError('Network error connecting to Smart AI NutriVision server.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F8F6] flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
        <div className="font-display text-xl font-bold tracking-tight text-[#111C16] whitespace-nowrap">
          {str.appName}
        </div>
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-[#0D7A52] shrink-0" aria-hidden="true" />
          <label htmlFor="auth-lang" className="sr-only">
            {str.languageLabel}
          </label>
          <select
            id="auth-lang"
            value={language}
            onChange={(e) => onLanguageChange(e.target.value as LanguageCode)}
            className="min-h-[44px] px-3 py-2 text-sm font-medium bg-white border border-[#D4DFD7] rounded-xl text-[#111C16] focus:outline-none focus:ring-2 focus:ring-[#0D7A52]"
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.nativeName} ({lang.englishName})
              </option>
            ))}
          </select>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left editorial showcase */}
        <section className="lg:col-span-6 bg-white border border-[#DCE5DF] rounded-3xl overflow-hidden flex flex-col justify-between">
          <div className="relative h-64 sm:h-80 lg:h-96 bg-[#E5EDE7]">
            <img
              src={GENERATED_IMAGES.heroBowl}
              alt="Balanced nutrient bowl with salmon, quinoa, avocado, and microgreens"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B1912]/80 via-[#0B1912]/20 to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 text-white">
              <p className="text-xs font-medium text-emerald-200 tracking-wide">
                Personalized AI Nutrition · 12 Languages · Daily History
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1 text-balance leading-tight">
                Scan any meal, track every step, and nourish your goals.
              </h1>
            </div>
          </div>

          <div className="p-6 space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="border-t border-[#E6ECE7] pt-3">
                <p className="font-semibold text-[#111C16]">AI Food Vision</p>
                <p className="text-xs text-[#52655A] mt-0.5">
                  Weight estimation, missing nutrients, junk alerts & healthy swaps.
                </p>
              </div>
              <div className="border-t border-[#E6ECE7] pt-3">
                <p className="font-semibold text-[#111C16]">Complete Care</p>
                <p className="text-xs text-[#52655A] mt-0.5">
                  Women’s cycle & mood cravings, diabetic low-GI, postpartum & skin glow.
                </p>
              </div>
              <div className="border-t border-[#E6ECE7] pt-3">
                <p className="font-semibold text-[#111C16]">BMI & Roadmaps</p>
                <p className="text-xs text-[#52655A] mt-0.5">
                  Weekly, monthly & yearly plans across all 4 daily meals.
                </p>
              </div>
              <div className="border-t border-[#E6ECE7] pt-3">
                <p className="font-semibold text-[#111C16]">Recipes & eBook</p>
                <p className="text-xs text-[#52655A] mt-0.5">
                  Gym workout videos, online app healthy orders & downloadable eBook.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Right auth card */}
        <section className="lg:col-span-6 bg-white border border-[#DCE5DF] rounded-3xl p-6 sm:p-8 flex flex-col justify-center">
          <div className="flex items-center gap-1 p-1 bg-[#EFF4F0] rounded-xl mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 min-h-[44px] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-white text-[#111C16] shadow-xs'
                  : 'text-[#52655A] hover:text-[#111C16]'
              }`}
            >
              {str.register}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 min-h-[44px] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-white text-[#111C16] shadow-xs'
                  : 'text-[#52655A] hover:text-[#111C16]'
              }`}
            >
              {str.signIn}
            </button>
          </div>

          <h2 className="font-display text-2xl font-bold text-[#111C16]">
            {mode === 'register' ? 'Create your NutriVision account' : 'Welcome back'}
          </h2>
          <p className="text-sm text-[#52655A] mt-1 mb-6">
            {mode === 'register'
              ? 'Register with a password to save your daily meals, BMI, steps, and wellness history.'
              : 'Enter your email and password to open your personal nutrition dashboard.'}
          </p>

          {error && (
            <div
              role="alert"
              className="mb-4 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-name" className="block text-sm font-medium text-[#24352B] mb-1.5">
                  {str.fullName}
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#6B7F73] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Ananya Sharma"
                    className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border border-[#D4DFD7] bg-[#FBFDFB] text-sm text-[#111C16] focus:outline-none focus:ring-2 focus:ring-[#0D7A52]"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-sm font-medium text-[#24352B] mb-1.5">
                {str.email}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#6B7F73] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border border-[#D4DFD7] bg-[#FBFDFB] text-sm text-[#111C16] focus:outline-none focus:ring-2 focus:ring-[#0D7A52]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-sm font-medium text-[#24352B] mb-1.5">
                {str.password}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#6B7F73] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full min-h-[46px] pl-10 pr-12 py-2.5 rounded-xl border border-[#D4DFD7] bg-[#FBFDFB] text-sm text-[#111C16] focus:outline-none focus:ring-2 focus:ring-[#0D7A52]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center text-[#52655A] hover:text-[#111C16]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label htmlFor="auth-confirm" className="block text-sm font-medium text-[#24352B] mb-1.5">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#6B7F73] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-confirm"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border border-[#D4DFD7] bg-[#FBFDFB] text-sm text-[#111C16] focus:outline-none focus:ring-2 focus:ring-[#0D7A52]"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0D7A52] hover:bg-[#0A6241] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>{loading ? 'Please wait...' : mode === 'register' ? str.register : str.signIn}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
