import React, { useState } from 'react';
import { Globe, LogOut, Save } from 'lucide-react';
import type { ActivityLevel, GoalType, LanguageCode, Profile, User } from '../types';
import { SUPPORTED_LANGUAGES, t } from '../i18n/translations';
import { calculateBMI } from '../data/nutritionData';

interface ProfileTabProps {
  user: User;
  profile: Profile;
  token: string;
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  onUpdated: (user: User, profile: Profile) => void;
  onLogout: () => void;
}

export function ProfileTab({
  user,
  profile,
  token,
  language,
  onLanguageChange,
  onUpdated,
  onLogout,
}: ProfileTabProps) {
  const str = t(language);
  const [gender, setGender] = useState<'male' | 'female'>(profile.gender);
  const [age, setAge] = useState(profile.age);
  const [weightKg, setWeightKg] = useState(profile.weight_kg);
  const [heightCm, setHeightCm] = useState(profile.height_cm);
  const [goal, setGoal] = useState<GoalType>(profile.goal);
  const [activity, setActivity] = useState<ActivityLevel>(profile.activity_level);
  const [lightBreakfast, setLightBreakfast] = useState(profile.light_breakfast_pref);
  const [morningBreakfast, setMorningBreakfast] = useState(profile.morning_breakfast_pref);
  const [lunch, setLunch] = useState(profile.lunch_pref);
  const [eveningSnack, setEveningSnack] = useState(profile.evening_snack_pref);
  const [isDiabetic, setIsDiabetic] = useState(Boolean(profile.is_diabetic));
  const [isPostPregnancy, setIsPostPregnancy] = useState(Boolean(profile.is_post_pregnancy));
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  const bmi = calculateBMI(weightKg, heightCm);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          gender,
          age,
          weight_kg: weightKg,
          height_cm: heightCm,
          goal,
          activity_level: activity,
          light_breakfast_pref: lightBreakfast,
          morning_breakfast_pref: morningBreakfast,
          lunch_pref: lunch,
          evening_snack_pref: eveningSnack,
          is_diabetic: isDiabetic,
          is_post_pregnancy: isPostPregnancy,
          onboarding_complete: 1,
          language,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        onUpdated(data.user, data.profile);
        setSavedMsg('Profile & preferences saved.');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="bg-white border border-[#DCE5DF] rounded-3xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#0D7A52]">Account & Preferences</p>
          <h1 className="font-display text-2xl font-bold text-[#111C16] mt-0.5">
            {str.welcomeUser}, {user.name}
          </h1>
          <p className="text-xs text-[#52655A]">{user.email}</p>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="min-h-[44px] px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-semibold flex items-center gap-2 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>{str.logout}</span>
        </button>
      </section>

      {/* 12-Language Switcher */}
      <section className="bg-white border border-[#DCE5DF] rounded-3xl p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Globe className="w-5 h-5 text-[#0D7A52]" />
          <h2 className="font-display text-lg font-bold text-[#111C16]">
            {str.languageLabel} (12 Languages)
          </h2>
        </div>
        <p className="text-xs text-[#52655A]">
          Switch both the app interface and Gemini AI food analysis, warnings, and plans to your preferred language.
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 pt-1">
          {SUPPORTED_LANGUAGES.map((lang) => (
            <button
              key={lang.code}
              type="button"
              onClick={() => onLanguageChange(lang.code)}
              className={`min-h-[44px] px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                language === lang.code
                  ? 'bg-[#0D7A52] text-white border-[#0D7A52]'
                  : 'bg-[#FBFDFB] text-[#111C16] border-[#D4DFD7] hover:bg-[#EFF4F0]'
              }`}
            >
              <p className="text-xs font-bold">{lang.nativeName}</p>
              <p className={`text-[11px] ${language === lang.code ? 'text-emerald-100' : 'text-[#52655A]'}`}>
                {lang.englishName}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Body Biometrics & Meal Routine Form */}
      <form onSubmit={handleSave} className="bg-white border border-[#DCE5DF] rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-[#111C16]">Body Metrics & Meal Routine</h2>
          <span className="font-mono text-xs font-semibold text-[#0D7A52] tabular-nums">
            BMI {bmi.bmi} ({bmi.category})
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#3C5044] mb-1">Gender</label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value as 'male' | 'female')}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#D4DFD7] bg-[#FBFDFB] text-sm"
            >
              <option value="female">Female</option>
              <option value="male">Male</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#3C5044] mb-1">Age</label>
            <input
              type="number"
              value={age}
              onChange={(e) => setAge(Number(e.target.value))}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#D4DFD7] bg-[#FBFDFB] font-mono text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#3C5044] mb-1">Weight (kg)</label>
            <input
              type="number"
              step="0.1"
              value={weightKg}
              onChange={(e) => setWeightKg(Number(e.target.value))}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#D4DFD7] bg-[#FBFDFB] font-mono text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#3C5044] mb-1">Height (cm)</label>
            <input
              type="number"
              value={heightCm}
              onChange={(e) => setHeightCm(Number(e.target.value))}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#D4DFD7] bg-[#FBFDFB] font-mono text-sm tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#3C5044] mb-1">Goal</label>
            <select
              value={goal}
              onChange={(e) => setGoal(e.target.value as GoalType)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#D4DFD7] bg-[#FBFDFB] text-sm"
            >
              <option value="weight_loss">Weight Loss</option>
              <option value="weight_gain">Weight Gain</option>
              <option value="muscle_gain">Gym Muscle Gain</option>
              <option value="maintenance">Maintenance</option>
              <option value="diabetic_care">Diabetic Care</option>
              <option value="post_pregnancy">Post-Pregnancy Recovery</option>
              <option value="skin_glow">Skin Glow & Circulation</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#3C5044] mb-1">Activity Level</label>
            <select
              value={activity}
              onChange={(e) => setActivity(e.target.value as ActivityLevel)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#D4DFD7] bg-[#FBFDFB] text-sm"
            >
              <option value="sedentary">Sedentary</option>
              <option value="light">Lightly Active</option>
              <option value="moderate">Moderate</option>
              <option value="very_active">Very Active</option>
              <option value="athlete">Athlete</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#52655A] mb-1">{str.lightBreakfast}</label>
            <input
              type="text"
              value={lightBreakfast}
              onChange={(e) => setLightBreakfast(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#D4DFD7] bg-[#FBFDFB] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#52655A] mb-1">{str.morningBreakfast}</label>
            <input
              type="text"
              value={morningBreakfast}
              onChange={(e) => setMorningBreakfast(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#D4DFD7] bg-[#FBFDFB] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#52655A] mb-1">{str.lunch}</label>
            <input
              type="text"
              value={lunch}
              onChange={(e) => setLunch(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#D4DFD7] bg-[#FBFDFB] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#52655A] mb-1">{str.eveningSnack}</label>
            <input
              type="text"
              value={eveningSnack}
              onChange={(e) => setEveningSnack(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#D4DFD7] bg-[#FBFDFB] text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-sm text-[#111C16] cursor-pointer">
            <input
              type="checkbox"
              checked={isDiabetic}
              onChange={(e) => setIsDiabetic(e.target.checked)}
              className="w-4 h-4 accent-[#0D7A52]"
            />
            <span>Diabetic Specialized Care</span>
          </label>
          <label className="flex items-center gap-2 text-sm text-[#111C16] cursor-pointer">
            <input
              type="checkbox"
              checked={isPostPregnancy}
              onChange={(e) => setIsPostPregnancy(e.target.checked)}
              className="w-4 h-4 accent-[#0D7A52]"
            />
            <span>Post-Pregnancy Recovery Care</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#0D7A52] hover:bg-[#0A6241] text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : str.saveProfile}</span>
          </button>
          {savedMsg && <span className="text-xs font-semibold text-[#0D7A52]">{savedMsg}</span>}
        </div>
      </form>
    </div>
  );
}
