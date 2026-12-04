import React, { useEffect, useState } from 'react';
import {
  Baby,
  Droplet,
  Flame,
  HeartPulse,
  Moon,
  Sparkles,
  Sun,
  Trash2,
} from 'lucide-react';
import type { CycleLog, DailyLog, LanguageCode, Profile } from '../types';
import {
  DIABETIC_CARE_PLAN,
  GENERATED_IMAGES,
  MOOD_CRAVING_MATRIX,
  POST_PREGNANCY_CHART,
  SKIN_GLOW_GUIDE,
} from '../data/nutritionData';
import { t } from '../i18n/translations';

interface WellnessCareTabProps {
  token: string;
  profile: Profile;
  language: LanguageCode;
  selectedDate: string;
  dailyLog: DailyLog;
  onRefreshDay: () => Promise<void>;
}

interface AiMoodResult {
  hormonalInsight: string;
  spicyRecommendation: {
    title: string;
    whyItHelps: string;
    calories: number;
    ingredients: string[];
    steps: string[];
  };
  sweetRecommendation: {
    title: string;
    whyItHelps: string;
    calories: number;
    ingredients: string[];
    steps: string[];
  };
}

export function WellnessCareTab({
  token,
  profile,
  language,
  selectedDate,
  dailyLog,
  onRefreshDay,
}: WellnessCareTabProps) {
  const str = t(language);
  const [section, setSection] = useState<'cycle' | 'diabetic' | 'postpartum' | 'skin'>(
    profile.is_diabetic
      ? 'diabetic'
      : profile.is_post_pregnancy
      ? 'postpartum'
      : profile.goal === 'skin_glow'
      ? 'skin'
      : 'cycle'
  );

  // Cycle state
  const [cycles, setCycles] = useState<CycleLog[]>([]);
  const [startDate, setStartDate] = useState(selectedDate);
  const [cycleLength, setCycleLength] = useState(28);
  const [periodLength, setPeriodLength] = useState(5);
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [cycleNotes, setCycleNotes] = useState('');

  // Mood & Craving state
  const [selectedMood, setSelectedMood] = useState(dailyLog.mood || 'Irritable');
  const [cravingType, setCravingType] = useState<'spicy' | 'sweet' | 'both'>('both');
  const [aiMoodResult, setAiMoodResult] = useState<AiMoodResult | null>(null);
  const [loadingMoodAI, setLoadingMoodAI] = useState(false);

  // Diabetic glucose log
  const [fastingGlucose, setFastingGlucose] = useState(
    dailyLog.glucose_fasting ? String(dailyLog.glucose_fasting) : ''
  );
  const [postMealGlucose, setPostMealGlucose] = useState(
    dailyLog.glucose_post_meal ? String(dailyLog.glucose_post_meal) : ''
  );
  const [glucoseSaved, setGlucoseSaved] = useState(false);

  useEffect(() => {
    setFastingGlucose(dailyLog.glucose_fasting ? String(dailyLog.glucose_fasting) : '');
    setPostMealGlucose(dailyLog.glucose_post_meal ? String(dailyLog.glucose_post_meal) : '');
    if (dailyLog.mood) setSelectedMood(dailyLog.mood);
  }, [dailyLog]);

  async function fetchCycles() {
    const res = await fetch('/api/cycles', { headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) {
      const data = await res.json();
      setCycles(data.cycles || []);
    }
  }

  useEffect(() => {
    fetchCycles();
  }, [token]);

  async function handleLogCycle(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/cycles', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        start_date: startDate,
        cycle_length_days: cycleLength,
        period_length_days: periodLength,
        symptoms,
        mood: selectedMood,
        notes: cycleNotes,
      }),
    });
    if (res.ok) {
      setCycleNotes('');
      await fetchCycles();
    }
  }

  async function handleDeleteCycle(id: string) {
    await fetch(`/api/cycles/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    await fetchCycles();
  }

  // Compute current cycle phase from latest cycle log
  const latestCycle = cycles[0];
  let cycleDay = 1;
  let cyclePhase = 'Follicular';
  let nextPeriodDate = '';
  if (latestCycle) {
    const diffDays = Math.floor(
      (new Date(selectedDate).getTime() - new Date(latestCycle.start_date).getTime()) /
        (1000 * 60 * 60 * 24)
    );
    const len = latestCycle.cycle_length_days || 28;
    cycleDay = diffDays >= 0 ? (diffDays % len) + 1 : 1;
    if (cycleDay <= (latestCycle.period_length_days || 5)) cyclePhase = 'Menstrual';
    else if (cycleDay <= 13) cyclePhase = 'Follicular';
    else if (cycleDay <= 16) cyclePhase = 'Ovulatory';
    else cyclePhase = 'Luteal';

    const nextDateObj = new Date(latestCycle.start_date);
    nextDateObj.setDate(nextDateObj.getDate() + len);
    nextPeriodDate = nextDateObj.toISOString().slice(0, 10);
  }

  async function handleSelectMood(mood: string) {
    setSelectedMood(mood);
    await fetch(`/api/daily/${selectedDate}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ mood, craving_preference: cravingType }),
    });
    await onRefreshDay();
  }

  async function handleAskMoodAI() {
    setLoadingMoodAI(true);
    try {
      const res = await fetch('/api/ai/mood-craving', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mood: selectedMood,
          cravingPreference: cravingType,
          cyclePhase,
          language,
        }),
      });
      const data = await res.json();
      if (res.ok && data.guidance) {
        setAiMoodResult(data.guidance);
      }
    } finally {
      setLoadingMoodAI(false);
    }
  }

  async function handleSaveGlucose(e: React.FormEvent) {
    e.preventDefault();
    setGlucoseSaved(false);
    await fetch(`/api/daily/${selectedDate}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        glucose_fasting: fastingGlucose ? Number(fastingGlucose) : null,
        glucose_post_meal: postMealGlucose ? Number(postMealGlucose) : null,
      }),
    });
    setGlucoseSaved(true);
    await onRefreshDay();
  }

  const moodEntry =
    MOOD_CRAVING_MATRIX.find((m) => m.mood === selectedMood) || MOOD_CRAVING_MATRIX[0];

  const symptomOptions = ['Cramps', 'Headache', 'Bloating', 'Acne', 'Backache', 'Sugar Craving', 'Spicy Craving'];

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-1.5 p-1.5 bg-[#EAEFEA] rounded-2xl">
        {[
          { id: 'cycle', label: "Women's Cycle & Mood", icon: Moon },
          { id: 'diabetic', label: 'Diabetic Diet', icon: HeartPulse },
          { id: 'postpartum', label: 'Post-Pregnancy', icon: Baby },
          { id: 'skin', label: 'Skin Glow & Blood Flow', icon: Sun },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id as typeof section)}
              className={`flex-1 min-w-[140px] min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                section === item.id ? 'bg-white text-[#111C16] shadow-xs' : 'text-[#52655A]'
              }`}
            >
              <Icon className="w-4 h-4 text-[#0D7A52]" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. Women's Menstrual Cycle & Mood Swings */}
      {section === 'cycle' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Cycle Tracker */}
            <section className="lg:col-span-6 bg-white border border-[#DCE5DF] rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-[#111C16]">
                  {str.womensCycleTitle}
                </h2>
                {latestCycle && (
                  <span className="font-mono text-xs font-semibold text-[#0D7A52] tabular-nums">
                    Day {cycleDay} · {cyclePhase} Phase
                  </span>
                )}
              </div>

              {latestCycle ? (
                <div className="p-4 rounded-2xl bg-[#F6F9F6] border border-[#E4ECE6] grid grid-cols-3 gap-3 text-center">
                  <div>
                    <p className="text-[11px] text-[#52655A]">Cycle Day</p>
                    <p className="font-mono text-xl font-bold text-[#111C16] tabular-nums">{cycleDay}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#52655A]">Current Phase</p>
                    <p className="text-sm font-bold text-[#0D7A52] mt-1">{cyclePhase}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#52655A]">Next Predicted</p>
                    <p className="font-mono text-xs font-semibold text-[#111C16] tabular-nums mt-1.5">
                      {nextPeriodDate}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#52655A]">
                  Log your last period start date below to calculate your current phase and next cycle prediction.
                </p>
              )}

              <form onSubmit={handleLogCycle} className="space-y-3">
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#52655A] mb-1">Period Start</label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full min-h-[40px] px-2.5 py-1.5 rounded-xl border border-[#D4DFD7] font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#52655A] mb-1">Cycle (days)</label>
                    <input
                      type="number"
                      min={20}
                      max={45}
                      value={cycleLength}
                      onChange={(e) => setCycleLength(Number(e.target.value))}
                      className="w-full min-h-[40px] px-2.5 py-1.5 rounded-xl border border-[#D4DFD7] font-mono text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#52655A] mb-1">Flow (days)</label>
                    <input
                      type="number"
                      min={2}
                      max={10}
                      value={periodLength}
                      onChange={(e) => setPeriodLength(Number(e.target.value))}
                      className="w-full min-h-[40px] px-2.5 py-1.5 rounded-xl border border-[#D4DFD7] font-mono text-xs tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <p className="text-[11px] font-medium text-[#52655A] mb-1.5">Symptoms</p>
                  <div className="flex flex-wrap gap-1.5">
                    {symptomOptions.map((sym) => {
                      const active = symptoms.includes(sym);
                      return (
                        <button
                          key={sym}
                          type="button"
                          onClick={() =>
                            setSymptoms((prev) =>
                              prev.includes(sym) ? prev.filter((x) => x !== sym) : [...prev, sym]
                            )
                          }
                          className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-medium border cursor-pointer ${
                            active
                              ? 'bg-[#0D7A52] text-white border-[#0D7A52]'
                              : 'bg-white text-[#3C5044] border-[#D4DFD7]'
                          }`}
                        >
                          {sym}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-xl bg-[#0D7A52] hover:bg-[#0A6241] text-white text-xs font-semibold cursor-pointer"
                >
                  Save Cycle Entry
                </button>
              </form>

              {cycles.length > 0 && (
                <div className="divide-y divide-[#E8EFEA] pt-2">
                  {cycles.slice(0, 4).map((c) => (
                    <div key={c.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-mono font-semibold text-[#111C16]">{c.start_date}</span>
                        <span className="text-[#52655A]">
                          {' '}
                          · {c.cycle_length_days}d cycle · {c.period_length_days}d flow
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteCycle(c.id)}
                        aria-label="Delete cycle record"
                        className="p-2 text-[#6B7F73] hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Mood Swings Recognition & Spicy/Sweet Healthy Craving Matcher */}
            <section className="lg:col-span-6 bg-white border border-[#DCE5DF] rounded-3xl p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#111C16]">{str.moodSwingsTitle}</h2>
                <p className="text-xs text-[#52655A] mt-0.5">
                  Select how you feel right now to get hormone-aware healthy spicy and sweet recommendations.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {MOOD_CRAVING_MATRIX.map((m) => (
                  <button
                    key={m.mood}
                    type="button"
                    onClick={() => handleSelectMood(m.mood)}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                      selectedMood === m.mood
                        ? 'bg-[#111C16] text-white border-[#111C16]'
                        : 'bg-[#F6F9F6] text-[#24352B] border-[#D4DFD7]'
                    }`}
                  >
                    {m.mood}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-[#52655A]">Craving:</span>
                {(['both', 'spicy', 'sweet'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCravingType(c)}
                    className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                      cravingType === c ? 'bg-[#0D7A52] text-white' : 'bg-[#EFF4F0] text-[#3C5044]'
                    }`}
                  >
                    {c}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleAskMoodAI}
                  disabled={loadingMoodAI}
                  className="ml-auto min-h-[36px] px-3 py-1 rounded-lg bg-[#111C16] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{loadingMoodAI ? 'Thinking...' : 'AI Refresh'}</span>
                </button>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#F6F9F6] border border-[#E4ECE6] text-xs text-[#24352B]">
                <span className="font-semibold text-[#0D7A52]">Hormone Context: </span>
                {aiMoodResult?.hormonalInsight || moodEntry.hormonalReason}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(cravingType === 'both' || cravingType === 'spicy') && (
                  <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-1.5">
                    <p className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5" />
                      {str.spicyRecs}
                    </p>
                    <p className="text-sm font-bold text-[#111C16]">
                      {aiMoodResult?.spicyRecommendation?.title || moodEntry.spicyPick.title}
                    </p>
                    <p className="text-xs text-[#3C5044]">
                      {aiMoodResult?.spicyRecommendation
                        ? aiMoodResult.spicyRecommendation.ingredients.join(', ')
                        : moodEntry.spicyPick.ingredients}
                    </p>
                    <p className="text-[11px] font-medium text-amber-950 pt-1">
                      {aiMoodResult?.spicyRecommendation?.whyItHelps || moodEntry.spicyPick.benefit} ·{' '}
                      <span className="font-mono">
                        {aiMoodResult?.spicyRecommendation?.calories || moodEntry.spicyPick.calories} kcal
                      </span>
                    </p>
                  </div>
                )}

                {(cravingType === 'both' || cravingType === 'sweet') && (
                  <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                    <p className="text-xs font-bold text-emerald-900">{str.sweetRecs}</p>
                    <p className="text-sm font-bold text-[#111C16]">
                      {aiMoodResult?.sweetRecommendation?.title || moodEntry.sweetPick.title}
                    </p>
                    <p className="text-xs text-[#3C5044]">
                      {aiMoodResult?.sweetRecommendation
                        ? aiMoodResult.sweetRecommendation.ingredients.join(', ')
                        : moodEntry.sweetPick.ingredients}
                    </p>
                    <p className="text-[11px] font-medium text-emerald-950 pt-1">
                      {aiMoodResult?.sweetRecommendation?.whyItHelps || moodEntry.sweetPick.benefit} ·{' '}
                      <span className="font-mono">
                        {aiMoodResult?.sweetRecommendation?.calories || moodEntry.sweetPick.calories} kcal
                      </span>
                    </p>
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* 2. Diabetic Specialized Diet */}
      {section === 'diabetic' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 bg-white border border-[#DCE5DF] rounded-3xl p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-xl font-bold text-[#111C16]">{str.diabeticDietTitle}</h2>
            <div className="space-y-2">
              {DIABETIC_CARE_PLAN.goldenRules.map((rule, idx) => (
                <p key={idx} className="text-sm text-[#24352B] p-3 rounded-2xl bg-[#F6F9F6] border border-[#E4ECE6]">
                  {idx + 1}. {rule}
                </p>
              ))}
            </div>

            <div className="divide-y divide-[#E8EFEA] pt-2">
              {DIABETIC_CARE_PLAN.mealChart.map((row) => (
                <div key={row.slot} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#0D7A52]">{row.slot}</p>
                    <p className="text-sm text-[#111C16] mt-0.5">{row.meal}</p>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#52655A] shrink-0">{row.gi}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="lg:col-span-5 bg-white border border-[#DCE5DF] rounded-3xl p-5 sm:p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-[#111C16]">
              Daily Blood Glucose Log ({selectedDate})
            </h3>
            <form onSubmit={handleSaveGlucose} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#3C5044] mb-1">
                  Fasting Glucose (mg/dL)
                </label>
                <input
                  type="number"
                  value={fastingGlucose}
                  onChange={(e) => setFastingGlucose(e.target.value)}
                  placeholder="Target: 70–99 mg/dL"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D4DFD7] font-mono text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C5044] mb-1">
                  2-Hour Post-Meal Glucose (mg/dL)
                </label>
                <input
                  type="number"
                  value={postMealGlucose}
                  onChange={(e) => setPostMealGlucose(e.target.value)}
                  placeholder="Target: <140 mg/dL"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D4DFD7] font-mono text-sm tabular-nums"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-[#0D7A52] text-white text-sm font-semibold cursor-pointer"
              >
                Save Glucose Reading
              </button>
              {glucoseSaved && (
                <p className="text-xs font-medium text-[#0D7A52]">Glucose reading saved to daily history.</p>
              )}
            </form>
          </section>
        </div>
      )}

      {/* 3. Post-Pregnancy Healthy Recipes Chart */}
      {section === 'postpartum' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <section className="lg:col-span-5 bg-white border border-[#DCE5DF] rounded-3xl overflow-hidden flex flex-col">
            <div className="h-56 bg-[#EAEFEA]">
              <img
                src={GENERATED_IMAGES.postpartum}
                alt="Golden turmeric oat bowl with dates and almonds for postpartum recovery"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-5 sm:p-6 space-y-3 flex-1">
              <h2 className="font-display text-xl font-bold text-[#111C16]">{str.postPregnancyTitle}</h2>
              <div className="divide-y divide-[#E8EFEA]">
                {POST_PREGNANCY_CHART.keyNutrients.map((n) => (
                  <div key={n.nutrient} className="py-2.5">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-[#0D7A52]">{n.nutrient}</span>
                      <span className="font-mono text-[#111C16]">{n.target}</span>
                    </div>
                    <p className="text-xs text-[#52655A] mt-0.5">{n.sources}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="lg:col-span-7 bg-white border border-[#DCE5DF] rounded-3xl p-5 sm:p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-[#111C16]">
              4-Meal Postpartum Nourishment Chart
            </h3>
            <div className="space-y-3">
              {POST_PREGNANCY_CHART.dailyChart.map((row) => (
                <div key={row.slot} className="p-4 rounded-2xl bg-[#F6F9F6] border border-[#E4ECE6] space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#0D7A52]">{row.slot}</span>
                    <span className="text-[#52655A]">{row.focus}</span>
                  </div>
                  <p className="text-sm font-medium text-[#111C16]">{row.recipe}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* 4. Skin Glowing Recipes & Blood Circulation */}
      {section === 'skin' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <section className="lg:col-span-5 bg-white border border-[#DCE5DF] rounded-3xl overflow-hidden flex flex-col">
            <div className="h-56 bg-[#EAEFEA]">
              <img
                src={GENERATED_IMAGES.skinGlow}
                alt="Beetroot pomegranate smoothie and chia berry walnut glow bowl"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-5 sm:p-6 space-y-3 flex-1">
              <h2 className="font-display text-xl font-bold text-[#111C16] flex items-center gap-2">
                <Droplet className="w-5 h-5 text-rose-600" />
                <span>{str.skinGlowTitle}</span>
              </h2>
              <ul className="space-y-2 text-sm text-[#24352B]">
                {SKIN_GLOW_GUIDE.circulationBoosters.map((tip, idx) => (
                  <li key={idx} className="p-3 rounded-xl bg-[#F6F9F6] border border-[#E4ECE6] text-xs leading-relaxed">
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="lg:col-span-7 bg-white border border-[#DCE5DF] rounded-3xl p-5 sm:p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-[#111C16]">
              Nitric-Oxide & Collagen Skin Glow Recipes
            </h3>
            <div className="space-y-3">
              {SKIN_GLOW_GUIDE.recipes.map((rec) => (
                <div key={rec.name} className="p-4 rounded-2xl bg-[#F6F9F6] border border-[#E4ECE6] space-y-1.5">
                  <p className="text-base font-bold text-[#111C16]">{rec.name}</p>
                  <p className="text-xs text-[#3C5044]">{rec.ingredients}</p>
                  <p className="text-xs font-semibold text-[#0D7A52]">{rec.benefit}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
