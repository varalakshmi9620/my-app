import React, { useEffect, useState } from 'react';
import { CalendarDays, Sparkles, Target } from 'lucide-react';
import type { LanguageCode, PersonalPlan, Profile } from '../types';
import { buildDeterministicPlan, calculateBMI, calculateDailyTargets } from '../data/nutritionData';
import { t } from '../i18n/translations';

interface PlansTabProps {
  token: string;
  profile: Profile;
  language: LanguageCode;
}

export function PlansTab({ token, profile, language }: PlansTabProps) {
  const str = t(language);
  const [horizon, setHorizon] = useState<'weekly' | 'monthly' | 'yearly'>('weekly');
  const [plan, setPlan] = useState<PersonalPlan>(() => buildDeterministicPlan(profile));
  const [loadingAI, setLoadingAI] = useState(false);
  const [error, setError] = useState('');

  const bmi = calculateBMI(profile.weight_kg, profile.height_cm);
  const targets = calculateDailyTargets(profile);

  useEffect(() => {
    let active = true;
    fetch('/api/plan', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((data) => {
        if (active && data.plan) {
          setPlan(data.plan);
        } else if (active) {
          setPlan(buildDeterministicPlan(profile));
        }
      })
      .catch(() => {
        if (active) setPlan(buildDeterministicPlan(profile));
      });
    return () => {
      active = false;
    };
  }, [token, profile]);

  async function handleGenerateAIPlan() {
    setLoadingAI(true);
    setError('');
    try {
      const res = await fetch('/api/ai/personal-plan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ language }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not generate AI plan.');
        return;
      }
      if (data.plan) setPlan(data.plan);
    } catch {
      setError('Network error generating personalized plan.');
    } finally {
      setLoadingAI(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="bg-white border border-[#DCE5DF] rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#0D7A52]">
              BMI {bmi.bmi} ({bmi.category}) · {targets.calorieTarget} kcal/day · {profile.goal.replace('_', ' ')}
            </p>
            <h1 className="font-display text-2xl font-bold text-[#111C16] mt-0.5">
              Personal Goal Roadmap
            </h1>
          </div>

          <button
            type="button"
            onClick={handleGenerateAIPlan}
            disabled={loadingAI}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0D7A52] hover:bg-[#0A6241] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" />
            <span>{loadingAI ? 'Customizing Plan...' : 'AI Customize Plan'}</span>
          </button>
        </div>

        <p className="text-sm text-[#3C5044] leading-relaxed">{plan.summary}</p>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
            {error}
          </div>
        )}

        {/* Daily 4-Meal Blueprint */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          {[
            { label: str.lightBreakfast, val: plan.dailyMealBlueprint.lightBreakfast },
            { label: str.morningBreakfast, val: plan.dailyMealBlueprint.morningBreakfast },
            { label: str.lunch, val: plan.dailyMealBlueprint.lunch },
            { label: str.eveningSnack, val: plan.dailyMealBlueprint.eveningSnacks },
          ].map((slot) => (
            <div key={slot.label} className="p-3.5 rounded-2xl bg-[#F6F9F6] border border-[#E4ECE6]">
              <p className="text-xs font-semibold text-[#0D7A52]">{slot.label}</p>
              <p className="text-xs text-[#24352B] mt-1 leading-relaxed">{slot.val}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Horizon Switcher */}
      <div className="flex items-center gap-1 p-1 bg-[#EAEFEA] rounded-2xl max-w-md">
        {(
          [
            { key: 'weekly', label: str.weeklyPlan },
            { key: 'monthly', label: str.monthlyPlan },
            { key: 'yearly', label: str.yearlyPlan },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setHorizon(item.key)}
            className={`flex-1 min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              horizon === item.key ? 'bg-white text-[#111C16] shadow-xs' : 'text-[#52655A]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Weekly View */}
      {horizon === 'weekly' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {plan.weeklyPlan.map((d) => (
            <div key={d.day} className="bg-white border border-[#DCE5DF] rounded-3xl p-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-[#111C16] flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-[#0D7A52]" />
                  <span>{d.day}</span>
                </h2>
                <span className="font-mono text-xs text-[#0D7A52] font-semibold tabular-nums">
                  {Number(d.targetSteps || targets.stepGoal).toLocaleString()} steps
                </span>
              </div>
              <p className="text-xs font-semibold text-[#52655A]">{d.focus}</p>
              <div className="text-sm text-[#24352B] space-y-1 pt-1 border-t border-[#E8EFEA]">
                <p>
                  <span className="font-semibold">Meals:</span> {d.mealsHighlight}
                </p>
                <p>
                  <span className="font-semibold">Workout:</span> {d.workout}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Monthly View */}
      {horizon === 'monthly' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {plan.monthlyPlan.map((w) => (
            <div key={w.weekLabel} className="bg-white border border-[#DCE5DF] rounded-3xl p-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-[#111C16]">{w.weekLabel}</h2>
                <span className="text-xs font-mono text-[#0D7A52] font-semibold">{w.expectedChange}</span>
              </div>
              <p className="text-sm font-medium text-[#24352B]">{w.milestone}</p>
              <p className="text-xs text-[#52655A] pt-2 border-t border-[#E8EFEA]">
                Nutrition Focus: {w.nutritionFocus}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Yearly View */}
      {horizon === 'yearly' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {plan.yearlyPlan.map((q) => (
            <div key={q.quarter} className="bg-white border border-[#DCE5DF] rounded-3xl p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-[#0D7A52]">
                <Target className="w-4 h-4" />
                <span className="font-mono text-xs font-semibold">{q.quarter}</span>
              </div>
              <h2 className="font-display text-lg font-bold text-[#111C16]">{q.phaseName}</h2>
              <p className="text-sm text-[#24352B]">{q.goalFocus}</p>
              <p className="text-xs text-[#52655A] pt-2 border-t border-[#E8EFEA]">
                Checkpoint: {q.healthCheckpoint}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
