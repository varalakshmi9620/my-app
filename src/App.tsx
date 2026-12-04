import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  CalendarRange,
  Camera,
  HeartPulse,
  LayoutDashboard,
  User as UserIcon,
} from 'lucide-react';
import type {
  DailyLog,
  HistoryPayload,
  LanguageCode,
  MealEntry,
  Profile,
  User,
} from './types';
import { t } from './i18n/translations';
import { AuthScreen } from './components/AuthScreen';
import { OnboardingModal } from './components/OnboardingModal';
import { DashboardTab } from './components/DashboardTab';
import { FoodScannerTab } from './components/FoodScannerTab';
import { PlansTab } from './components/PlansTab';
import { WellnessCareTab } from './components/WellnessCareTab';
import { RecipesVideosTab } from './components/RecipesVideosTab';
import { ProfileTab } from './components/ProfileTab';

type AppTab = 'home' | 'scan' | 'plan' | 'care' | 'recipes' | 'profile';

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [activeTab, setActiveTab] = useState<AppTab>('home');

  const [selectedDate, setSelectedDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [dailyLog, setDailyLog] = useState<DailyLog>({
    log_date: new Date().toISOString().slice(0, 10),
    steps: 0,
    workout_calories: 0,
    water_glasses: 0,
    weight_kg: null,
    mood: '',
    craving_preference: '',
    glucose_fasting: null,
    glucose_post_meal: null,
    notes: '',
  });
  const [meals, setMeals] = useState<MealEntry[]>([]);
  const [history, setHistory] = useState<HistoryPayload | null>(null);

  const str = t(language);

  const refreshDayAndHistory = useCallback(async () => {
    if (!token) return;
    try {
      const [dayRes, histRes] = await Promise.all([
        fetch(`/api/daily/${selectedDate}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch('/api/history?days=30', {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      if (dayRes.ok) {
        const dayData = await dayRes.json();
        setDailyLog(dayData.dailyLog);
        setMeals(dayData.meals || []);
      }
      if (histRes.ok) {
        const histData = await histRes.json();
        setHistory(histData);
      }
    } catch {
      // Transient fetch failures leave existing UI state intact
    }
  }, [token, selectedDate]);

  useEffect(() => {
    if (token && profile?.onboarding_complete) {
      refreshDayAndHistory();
    }
  }, [token, profile?.onboarding_complete, selectedDate, refreshDayAndHistory]);

  async function handleLanguageChange(nextLang: LanguageCode) {
    setLanguage(nextLang);
    if (token && user) {
      setUser({ ...user, language: nextLang });
      await fetch('/api/language', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ language: nextLang }),
      });
    }
  }

  async function handleLogout() {
    if (token) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    setToken(null);
    setUser(null);
    setProfile(null);
    setMeals([]);
    setHistory(null);
    setActiveTab('home');
  }

  // 1. Unauthenticated -> Login / Register with Password
  if (!token || !user || !profile) {
    return (
      <div dir={language === 'ar' ? 'rtl' : 'ltr'}>
        <AuthScreen
          language={language}
          onLanguageChange={handleLanguageChange}
          onAuthenticated={(newToken, newUser, newProfile) => {
            setToken(newToken);
            setUser(newUser);
            setProfile(newProfile);
            setLanguage((newUser.language as LanguageCode) || 'en');
          }}
        />
      </div>
    );
  }

  // 2. Authenticated but Intake Onboarding not completed yet
  if (!profile.onboarding_complete) {
    return (
      <div dir={language === 'ar' ? 'rtl' : 'ltr'}>
        <OnboardingModal
          user={user}
          profile={profile}
          token={token}
          language={language}
          onComplete={(updatedUser, updatedProfile) => {
            setUser(updatedUser);
            setProfile(updatedProfile);
          }}
        />
      </div>
    );
  }

  const navItems: Array<{ id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'home', label: str.navHome, icon: LayoutDashboard },
    { id: 'scan', label: str.navScan, icon: Camera },
    { id: 'plan', label: str.navPlan, icon: CalendarRange },
    { id: 'care', label: str.navCare, icon: HeartPulse },
    { id: 'recipes', label: str.navRecipes, icon: BookOpen },
  ];

  // 3. Main Authenticated App Shell
  return (
    <div dir={language === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen bg-[#F6F8F6] pb-24 lg:pb-10">
      {/* Top Bar (Desktop 3-zone contract; Mobile compact bar) */}
      <header className="sticky top-0 z-30 h-14 bg-white/90 backdrop-blur-md border-b border-[#DCE5DF] no-print">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="font-display text-base sm:text-lg font-bold tracking-tight text-[#111C16] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {str.appName}
          </button>

          {/* Zone 2: Desktop concise text nav links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#52655A]">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeTab === item.id
                    ? 'text-[#0D7A52] font-semibold underline underline-offset-8 decoration-2'
                    : 'hover:text-[#111C16]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single primary action (Profile & Language) */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'profile'
                  ? 'bg-[#0D7A52] text-white'
                  : 'bg-[#EFF4F0] hover:bg-[#E1EAE3] text-[#111C16]'
              }`}
            >
              <UserIcon className="w-4 h-4" />
              <span className="max-w-[110px] truncate">{user.name}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-7">
        {activeTab === 'home' && (
          <DashboardTab
            user={user}
            profile={profile}
            token={token}
            language={language}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            dailyLog={dailyLog}
            meals={meals}
            history={history}
            onRefreshDay={refreshDayAndHistory}
            onNavigateTab={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === 'scan' && (
          <FoodScannerTab
            token={token}
            language={language}
            selectedDate={selectedDate}
            onMealLogged={refreshDayAndHistory}
          />
        )}

        {activeTab === 'plan' && (
          <PlansTab token={token} profile={profile} language={language} />
        )}

        {activeTab === 'care' && (
          <WellnessCareTab
            token={token}
            profile={profile}
            language={language}
            selectedDate={selectedDate}
            dailyLog={dailyLog}
            onRefreshDay={refreshDayAndHistory}
          />
        )}

        {activeTab === 'recipes' && (
          <RecipesVideosTab
            token={token}
            language={language}
            selectedDate={selectedDate}
            onMealLogged={refreshDayAndHistory}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileTab
            user={user}
            profile={profile}
            token={token}
            language={language}
            onLanguageChange={handleLanguageChange}
            onUpdated={(updatedUser, updatedProfile) => {
              setUser(updatedUser);
              setProfile(updatedProfile);
            }}
            onLogout={handleLogout}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar (Thumb Zone) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-[#DCE5DF] grid grid-cols-5 items-center no-print"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                active ? 'text-[#0D7A52]' : 'text-[#52655A]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-semibold tracking-tight truncate max-w-[64px]">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
