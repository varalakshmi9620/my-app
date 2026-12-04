import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Calendar,
  Droplets,
  Flame,
  Footprints,
  Plus,
  Scale,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  DailyLog,
  HistoryPayload,
  LanguageCode,
  MealEntry,
  MealSlot,
  Profile,
  User,
} from '../types';
import {
  calculateBMI,
  calculateDailyTargets,
  estimateStepCalories,
} from '../data/nutritionData';
import { t } from '../i18n/translations';
import {
  BmiGaugeBar,
  CalorieProgressRing,
  MonthlyTrendChart,
  WeeklyProgressChart,
  type ProgressDayPoint,
} from './Charts';

interface DashboardTabProps {
  user: User;
  profile: Profile;
  token: string;
  language: LanguageCode;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  dailyLog: DailyLog;
  meals: MealEntry[];
  history: HistoryPayload | null;
  onRefreshDay: () => Promise<void>;
  onNavigateTab: (tab: 'scan' | 'plan' | 'care' | 'recipes') => void;
}

export function DashboardTab({
  user,
  profile,
  token,
  language,
  selectedDate,
  onSelectDate,
  dailyLog,
  meals,
  history,
  onRefreshDay,
  onNavigateTab,
}: DashboardTabProps) {
  const str = t(language);
  const bmi = calculateBMI(profile.weight_kg, profile.height_cm);
  const targets = calculateDailyTargets(profile);

  const [stepsInput, setStepsInput] = useState(dailyLog.steps || 0);
  const [workoutInput, setWorkoutInput] = useState(dailyLog.workout_calories || 0);
  const [waterInput, setWaterInput] = useState(dailyLog.water_glasses || 0);
  const [weightInput, setWeightInput] = useState<string>(
    dailyLog.weight_kg ? String(dailyLog.weight_kg) : String(profile.weight_kg)
  );
  const [savingMetrics, setSavingMetrics] = useState(false);

  // Live sensor step counter state
  const [pedometerOn, setPedometerOn] = useState(false);
  const lastStepTimeRef = useRef(0);
  const lastMagRef = useRef(0);

  // Meal Logger & AI Weight Estimator
  const [mealSlot, setMealSlot] = useState<MealSlot>('morning_breakfast');
  const [foodQuery, setFoodQuery] = useState('');
  const [foodName, setFoodName] = useState('');
  const [weightGrams, setWeightGrams] = useState<number>(180);
  const [calories, setCalories] = useState<number>(280);
  const [proteinG, setProteinG] = useState<number>(12);
  const [carbsG, setCarbsG] = useState<number>(36);
  const [fatG, setFatG] = useState<number>(8);
  const [fiberG, setFiberG] = useState<number>(5);
  const [estimating, setEstimating] = useState(false);
  const [addingMeal, setAddingMeal] = useState(false);
  const [mealMsg, setMealMsg] = useState('');

  // Progress view switcher
  const [progressRange, setProgressRange] = useState<'weekly' | 'monthly'>('weekly');

  useEffect(() => {
    setStepsInput(dailyLog.steps || 0);
    setWorkoutInput(dailyLog.workout_calories || 0);
    setWaterInput(dailyLog.water_glasses || 0);
    setWeightInput(dailyLog.weight_kg ? String(dailyLog.weight_kg) : String(profile.weight_kg));
  }, [dailyLog, profile.weight_kg]);

  // Real browser DeviceMotion step counter when toggled on
  useEffect(() => {
    if (!pedometerOn) return;
    const handleMotion = (event: DeviceMotionEvent) => {
      const acc = event.accelerationIncludingGravity;
      if (!acc) return;
      const mag = Math.sqrt((acc.x || 0) ** 2 + (acc.y || 0) ** 2 + (acc.z || 0) ** 2);
      const delta = Math.abs(mag - lastMagRef.current);
      lastMagRef.current = mag;
      const now = Date.now();
      if (delta > 3.2 && now - lastStepTimeRef.current > 350) {
        lastStepTimeRef.current = now;
        setStepsInput((prev) => prev + 1);
      }
    };
    window.addEventListener('devicemotion', handleMotion);
    return () => window.removeEventListener('devicemotion', handleMotion);
  }, [pedometerOn]);

  const totalEaten = Math.round(meals.reduce((s, m) => s + (m.calories || 0), 0));
  const totalProtein = Math.round(meals.reduce((s, m) => s + (m.protein_g || 0), 0));
  const totalCarbs = Math.round(meals.reduce((s, m) => s + (m.carbs_g || 0), 0));
  const totalFat = Math.round(meals.reduce((s, m) => s + (m.fat_g || 0), 0));
  const stepCalories = estimateStepCalories(stepsInput, profile.weight_kg);
  const totalBurned = Math.round(targets.bmr + stepCalories + workoutInput);
  const activeBurned = Math.round(stepCalories + workoutInput);
  const netBalance = totalEaten - activeBurned;

  async function persistMetrics(overrides?: Partial<{ steps: number; workout_calories: number; water_glasses: number; weight_kg: number }>) {
    setSavingMetrics(true);
    try {
      await fetch(`/api/daily/${selectedDate}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          steps: overrides?.steps ?? stepsInput,
          workout_calories: overrides?.workout_calories ?? workoutInput,
          water_glasses: overrides?.water_glasses ?? waterInput,
          weight_kg: overrides?.weight_kg ?? (Number(weightInput) || profile.weight_kg),
        }),
      });
      await onRefreshDay();
    } finally {
      setSavingMetrics(false);
    }
  }

  async function handleEstimateWithAI() {
    if (!foodQuery.trim()) return;
    setEstimating(true);
    setMealMsg('');
    try {
      const res = await fetch('/api/ai/estimate-food', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ query: foodQuery.trim(), language }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMealMsg(data.error || 'Could not estimate food.');
        return;
      }
      const est = data.estimate;
      setFoodName(est.foodName || foodQuery.trim());
      setWeightGrams(Math.round(est.estimatedWeightGrams || 150));
      setCalories(Math.round(est.calories || 250));
      setProteinG(Math.round(est.proteinG || 10));
      setCarbsG(Math.round(est.carbsG || 30));
      setFatG(Math.round(est.fatG || 8));
      setFiberG(Math.round(est.fiberG || 4));
      setMealMsg(
        est.missingNutrients?.length
          ? `Estimated ${Math.round(est.estimatedWeightGrams || 150)}g · Consider adding: ${est.missingNutrients.slice(0, 2).join(', ')}`
          : `Estimated ${Math.round(est.estimatedWeightGrams || 150)}g`
      );
    } catch {
      setMealMsg('Connection error while estimating food.');
    } finally {
      setEstimating(false);
    }
  }

  async function handleAddMeal(e: React.FormEvent) {
    e.preventDefault();
    const finalName = foodName.trim() || foodQuery.trim();
    if (!finalName) return;
    setAddingMeal(true);
    setMealMsg('');
    try {
      const res = await fetch('/api/meals', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          log_date: selectedDate,
          meal_slot: mealSlot,
          food_name: finalName,
          weight_grams: weightGrams,
          calories,
          protein_g: proteinG,
          carbs_g: carbsG,
          fat_g: fatG,
          fiber_g: fiberG,
          source: 'manual',
        }),
      });
      if (res.ok) {
        setFoodQuery('');
        setFoodName('');
        setMealMsg('Meal saved to daily history.');
        await onRefreshDay();
      }
    } finally {
      setAddingMeal(false);
    }
  }

  async function handleDeleteMeal(id: string) {
    await fetch(`/api/meals/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    await onRefreshDay();
  }

  // Build 7-day & 30-day chart points from history
  const chartPoints30: ProgressDayPoint[] = [];
  const logMap = new Map((history?.dailyLogs || []).map((l) => [l.log_date, l]));
  const mealMap = new Map((history?.mealSummaries || []).map((m) => [m.log_date, m]));
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const dl = logMap.get(d);
    const ms = mealMap.get(d);
    const daySteps = dl?.steps || 0;
    const dayWorkout = dl?.workout_calories || 0;
    chartPoints30.push({
      date: d,
      label: d.slice(8),
      caloriesEaten: Math.round(ms?.total_calories || 0),
      caloriesBurned: Math.round(targets.bmr + estimateStepCalories(daySteps, profile.weight_kg) + dayWorkout),
      steps: daySteps,
      weightKg: dl?.weight_kg ?? null,
    });
  }
  const chartPoints7 = chartPoints30.slice(-7);

  const slotLabels: Record<MealSlot, string> = {
    light_breakfast: str.lightBreakfast,
    morning_breakfast: str.morningBreakfast,
    lunch: str.lunch,
    evening_snack: str.eveningSnack,
    dinner: str.dinner,
  };

  return (
    <div className="space-y-6">
      {/* Welcome & Date Strip */}
      <section className="bg-white border border-[#DCE5DF] rounded-3xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[#0D7A52]">
            {str.welcomeUser}, {user.name}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111C16] mt-0.5 text-balance">
            Daily Nutrition & Energy Overview
          </h1>
          <p className="text-xs text-[#52655A] mt-1">
            Goal: {profile.goal.replace('_', ' ')} · Target {targets.calorieTarget} kcal/day · {targets.stepGoal.toLocaleString()} steps/day
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-[#F4F7F4] border border-[#D4DFD7] rounded-xl px-3 py-1.5 min-h-[44px]">
            <Calendar className="w-4 h-4 text-[#0D7A52]" />
            <label htmlFor="dash-date" className="sr-only">
              Select Date
            </label>
            <input
              id="dash-date"
              type="date"
              value={selectedDate}
              onChange={(e) => onSelectDate(e.target.value)}
              className="bg-transparent text-sm font-mono text-[#111C16] focus:outline-none tabular-nums"
            />
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('scan')}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0D7A52] hover:bg-[#0A6241] text-white text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Scan Food</span>
          </button>
        </div>
      </section>

      {/* Top Metrics Grid: Energy Balance + BMI */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Energy & Calorie Burn Status */}
        <section className="lg:col-span-7 bg-white border border-[#DCE5DF] rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-lg font-bold text-[#111C16]">
              Calorie Balance & Burn Status
            </h2>
            <span className="text-xs font-mono text-[#52655A] tabular-nums">
              BMR {targets.bmr} kcal
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6">
            <CalorieProgressRing
              consumed={totalEaten}
              burned={activeBurned}
              target={targets.calorieTarget}
            />

            <div className="flex-1 w-full grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-[#F6F9F6] border border-[#E4ECE6]">
                <p className="text-xs text-[#52655A]">{str.caloriesConsumed}</p>
                <p className="font-mono text-xl font-bold text-[#111C16] tabular-nums mt-0.5">
                  {totalEaten} <span className="text-xs font-normal">kcal</span>
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#F6F9F6] border border-[#E4ECE6]">
                <p className="text-xs text-[#52655A]">{str.caloriesBurned}</p>
                <p className="font-mono text-xl font-bold text-[#0D7A52] tabular-nums mt-0.5">
                  {totalBurned} <span className="text-xs font-normal">kcal</span>
                </p>
                <p className="text-[11px] text-[#5E7065] font-mono tabular-nums">
                  Active: {activeBurned} kcal
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#F6F9F6] border border-[#E4ECE6]">
                <p className="text-xs text-[#52655A]">{str.netBalance}</p>
                <p className="font-mono text-xl font-bold text-[#111C16] tabular-nums mt-0.5">
                  {netBalance} <span className="text-xs font-normal">kcal</span>
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#F6F9F6] border border-[#E4ECE6]">
                <p className="text-xs text-[#52655A]">Macros Today</p>
                <p className="font-mono text-xs font-semibold text-[#111C16] tabular-nums mt-1">
                  P {totalProtein}g · C {totalCarbs}g · F {totalFat}g
                </p>
                <p className="text-[11px] text-[#5E7065] font-mono tabular-nums mt-0.5">
                  Goal: {targets.proteinG}g P
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* BMI & Body Profile Card */}
        <section className="lg:col-span-5 bg-white border border-[#DCE5DF] rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#111C16]">{str.bmiTitle}</h2>
            <span className="text-xs text-[#52655A] font-mono tabular-nums">
              {profile.height_cm} cm · {profile.weight_kg} kg
            </span>
          </div>

          <BmiGaugeBar bmiResult={bmi} />

          <div className="pt-3 border-t border-[#E6ECE7] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Scale className="w-4 h-4 text-[#0D7A52]" />
              <label htmlFor="dash-weight" className="text-xs font-medium text-[#3C5044]">
                Today’s Weight (kg)
              </label>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="dash-weight"
                type="number"
                step="0.1"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                className="w-20 min-h-[40px] px-2.5 py-1 rounded-xl border border-[#D4DFD7] font-mono text-sm text-right tabular-nums"
              />
              <button
                type="button"
                onClick={() => persistMetrics({ weight_kg: Number(weightInput) || profile.weight_kg })}
                disabled={savingMetrics}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#EEF3EF] hover:bg-[#DCE6DF] text-xs font-semibold text-[#111C16] cursor-pointer"
              >
                Save
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Step Counter, Workout Burn & Water Tracker */}
      <section className="bg-white border border-[#DCE5DF] rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#111C16]">
              Step Counter, Activity Burn & Hydration
            </h2>
            <p className="text-xs text-[#52655A]">
              Count walking steps manually, tap quick increments, or enable live motion sensor tracking on mobile.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPedometerOn(!pedometerOn)}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              pedometerOn
                ? 'bg-[#0D7A52] text-white border-[#0D7A52]'
                : 'bg-[#F6F9F6] text-[#111C16] border-[#D4DFD7] hover:bg-[#EAF1EC]'
            }`}
          >
            {pedometerOn ? 'Live Step Sensor: ON' : 'Enable Live Step Sensor'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Steps Box */}
          <div className="p-4 rounded-2xl bg-[#F6F9F6] border border-[#E4ECE6] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#3C5044] flex items-center gap-1.5">
                <Footprints className="w-4 h-4 text-[#0D7A52]" />
                {str.stepsToday}
              </span>
              <span className="text-xs font-mono text-[#0D7A52] tabular-nums">
                {stepCalories} kcal burned
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                value={stepsInput}
                onChange={(e) => setStepsInput(Math.max(0, Number(e.target.value) || 0))}
                aria-label="Steps count"
                className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#D4DFD7] font-mono text-lg font-bold tabular-nums"
              />
              <button
                type="button"
                onClick={() => persistMetrics({ steps: stepsInput })}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#0D7A52] text-white text-xs font-semibold cursor-pointer"
              >
                Save
              </button>
            </div>

            <div className="flex items-center gap-2">
              {[500, 1000, 2500].map((inc) => (
                <button
                  key={inc}
                  type="button"
                  onClick={() => {
                    const next = stepsInput + inc;
                    setStepsInput(next);
                    persistMetrics({ steps: next });
                  }}
                  className="flex-1 min-h-[40px] rounded-lg bg-white border border-[#D4DFD7] hover:border-[#0D7A52] text-xs font-mono font-semibold text-[#111C16] cursor-pointer"
                >
                  +{inc}
                </button>
              ))}
            </div>
          </div>

          {/* Workout Calories */}
          <div className="p-4 rounded-2xl bg-[#F6F9F6] border border-[#E4ECE6] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#3C5044] flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-[#C27803]" />
                Gym / Exercise Burn (kcal)
              </span>
              <span className="text-xs font-mono text-[#52655A] tabular-nums">
                Active total: {activeBurned}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                value={workoutInput}
                onChange={(e) => setWorkoutInput(Math.max(0, Number(e.target.value) || 0))}
                aria-label="Workout calories"
                className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#D4DFD7] font-mono text-lg font-bold tabular-nums"
              />
              <button
                type="button"
                onClick={() => persistMetrics({ workout_calories: workoutInput })}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#0D7A52] text-white text-xs font-semibold cursor-pointer"
              >
                Save
              </button>
            </div>
            <div className="flex items-center gap-2">
              {[150, 300, 450].map((kcal) => (
                <button
                  key={kcal}
                  type="button"
                  onClick={() => {
                    const next = workoutInput + kcal;
                    setWorkoutInput(next);
                    persistMetrics({ workout_calories: next });
                  }}
                  className="flex-1 min-h-[40px] rounded-lg bg-white border border-[#D4DFD7] hover:border-[#0D7A52] text-xs font-mono font-semibold text-[#111C16] cursor-pointer"
                >
                  +{kcal}
                </button>
              ))}
            </div>
          </div>

          {/* Hydration Glasses */}
          <div className="p-4 rounded-2xl bg-[#F6F9F6] border border-[#E4ECE6] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#3C5044] flex items-center gap-1.5">
                <Droplets className="w-4 h-4 text-sky-600" />
                Water Intake (Glasses)
              </span>
              <span className="text-xs font-mono text-[#52655A] tabular-nums">
                {waterInput * 250} ml
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  const next = Math.max(0, waterInput - 1);
                  setWaterInput(next);
                  persistMetrics({ water_glasses: next });
                }}
                className="min-w-[44px] min-h-[44px] rounded-xl bg-white border border-[#D4DFD7] font-bold text-lg cursor-pointer"
              >
                -
              </button>
              <span className="font-mono text-2xl font-bold text-[#111C16] tabular-nums">
                {waterInput} / 10
              </span>
              <button
                type="button"
                onClick={() => {
                  const next = waterInput + 1;
                  setWaterInput(next);
                  persistMetrics({ water_glasses: next });
                }}
                className="min-w-[44px] min-h-[44px] rounded-xl bg-[#0D7A52] text-white font-bold text-lg cursor-pointer"
              >
                +
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Daily Food Tracking + AI Weight Estimation */}
      <section className="bg-white border border-[#DCE5DF] rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-[#111C16]">{str.dailyMeals}</h2>
            <p className="text-xs text-[#52655A]">
              Log meals across Light Breakfast, Morning Breakfast, Lunch, Evening Snacks & Dinner with AI food weight estimation.
            </p>
          </div>
          <span className="text-xs font-mono text-[#52655A] tabular-nums">
            {meals.length} logged · {totalEaten} kcal
          </span>
        </div>

        {/* Meal Logger Form */}
        <form onSubmit={handleAddMeal} className="p-4 rounded-2xl bg-[#F6F9F6] border border-[#E4ECE6] space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(slotLabels) as MealSlot[]).map((slot) => (
              <button
                key={slot}
                type="button"
                onClick={() => setMealSlot(slot)}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  mealSlot === slot
                    ? 'bg-[#0D7A52] text-white'
                    : 'bg-white text-[#3C5044] border border-[#D4DFD7]'
                }`}
              >
                {slotLabels[slot]}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={foodQuery}
              onChange={(e) => {
                setFoodQuery(e.target.value);
                if (!foodName) setFoodName(e.target.value);
              }}
              placeholder="Describe meal (e.g., 2 idlis with sambar, or 1 bowl paneer salad)"
              className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#D4DFD7] text-sm"
            />
            <button
              type="button"
              onClick={handleEstimateWithAI}
              disabled={estimating || !foodQuery.trim()}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#111C16] hover:bg-[#23372C] disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{estimating ? 'Estimating...' : 'AI Estimate Weight & Macros'}</span>
            </button>
          </div>

          {mealMsg && (
            <p className="text-xs font-medium text-[#0D7A52]">{mealMsg}</p>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
            <div className="col-span-2 sm:col-span-2">
              <label className="block text-[11px] font-medium text-[#52655A] mb-1">Food Name</label>
              <input
                type="text"
                value={foodName}
                onChange={(e) => setFoodName(e.target.value)}
                placeholder="Food item"
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-white border border-[#D4DFD7] text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#52655A] mb-1">Weight (g)</label>
              <input
                type="number"
                value={weightGrams}
                onChange={(e) => setWeightGrams(Number(e.target.value))}
                className="w-full min-h-[40px] px-2.5 py-1.5 rounded-xl bg-white border border-[#D4DFD7] font-mono text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#52655A] mb-1">Calories</label>
              <input
                type="number"
                value={calories}
                onChange={(e) => setCalories(Number(e.target.value))}
                className="w-full min-h-[40px] px-2.5 py-1.5 rounded-xl bg-white border border-[#D4DFD7] font-mono text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#52655A] mb-1">Protein (g)</label>
              <input
                type="number"
                value={proteinG}
                onChange={(e) => setProteinG(Number(e.target.value))}
                className="w-full min-h-[40px] px-2.5 py-1.5 rounded-xl bg-white border border-[#D4DFD7] font-mono text-xs tabular-nums"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={addingMeal}
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#0D7A52] hover:bg-[#0A6241] text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{str.logMeal}</span>
              </button>
            </div>
          </div>
        </form>

        {/* Meals List Grouped cleanly */}
        {meals.length === 0 ? (
          <div className="py-8 text-center text-sm text-[#52655A]">
            No meals logged for {selectedDate} yet. Use the form above or scan a plate with AI Food Vision.
          </div>
        ) : (
          <div className="divide-y divide-[#E8EFEA]">
            {meals.map((m) => (
              <div key={m.id} className="py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#52655A]">
                    <span className="font-semibold text-[#0D7A52]">{slotLabels[m.meal_slot]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{Math.round(m.weight_grams)} g</span>
                    {m.is_junk === 1 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#C81E1E]">Junk Alert</span>
                      </>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-[#111C16] truncate mt-0.5">{m.food_name}</p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <p className="font-mono text-sm font-bold text-[#111C16] tabular-nums">
                      {Math.round(m.calories)} kcal
                    </p>
                    <p className="font-mono text-[11px] text-[#52655A] tabular-nums">
                      P {Math.round(m.protein_g)}g · C {Math.round(m.carbs_g)}g · F {Math.round(m.fat_g)}g
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteMeal(m.id)}
                    aria-label={`Delete ${m.food_name}`}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#6B7F73] hover:text-[#C81E1E] hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Weekly & Monthly Progress + Daily History Archive */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-[#DCE5DF] rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-[#111C16] flex items-center gap-2">
              <Activity className="w-5 h-5 text-[#0D7A52]" />
              <span>{progressRange === 'weekly' ? str.weeklyProgress : str.monthlyProgress}</span>
            </h2>
            <div className="flex items-center gap-1 p-1 bg-[#EFF4F0] rounded-xl">
              <button
                type="button"
                onClick={() => setProgressRange('weekly')}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  progressRange === 'weekly' ? 'bg-white text-[#111C16] shadow-xs' : 'text-[#52655A]'
                }`}
              >
                Weekly
              </button>
              <button
                type="button"
                onClick={() => setProgressRange('monthly')}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  progressRange === 'monthly' ? 'bg-white text-[#111C16] shadow-xs' : 'text-[#52655A]'
                }`}
              >
                Monthly
              </button>
            </div>
          </div>

          {progressRange === 'weekly' ? (
            <WeeklyProgressChart points={chartPoints7} />
          ) : (
            <MonthlyTrendChart points={chartPoints30} />
          )}
        </section>

        {/* Saved Every Day History Archive */}
        <section className="lg:col-span-5 bg-white border border-[#DCE5DF] rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#111C16]">{str.dailyHistoryTitle}</h2>
            <span className="text-xs text-[#52655A]">Tap a day to open</span>
          </div>

          <div className="max-h-64 overflow-y-auto divide-y divide-[#E8EFEA] pr-1">
            {chartPoints30
              .slice()
              .reverse()
              .filter((pt) => pt.caloriesEaten > 0 || pt.steps > 0 || pt.weightKg !== null || pt.date === selectedDate)
              .map((pt) => (
                <button
                  key={pt.date}
                  type="button"
                  onClick={() => onSelectDate(pt.date)}
                  className={`w-full py-3 px-2.5 flex items-center justify-between text-left rounded-xl transition-colors cursor-pointer ${
                    pt.date === selectedDate ? 'bg-[#EDF5F0]' : 'hover:bg-[#F6F9F6]'
                  }`}
                >
                  <div>
                    <p className="font-mono text-xs font-semibold text-[#111C16] tabular-nums">
                      {pt.date}
                    </p>
                    <p className="text-xs text-[#52655A] font-mono tabular-nums mt-0.5">
                      {pt.steps.toLocaleString()} steps {pt.weightKg ? `· ${pt.weightKg} kg` : ''}
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <p className="text-xs font-bold text-[#0D7A52]">{pt.caloriesEaten} kcal</p>
                    <p className="text-[11px] text-[#52655A]">burn {pt.caloriesBurned}</p>
                  </div>
                </button>
              ))}
            {chartPoints30.every((pt) => pt.caloriesEaten === 0 && pt.steps === 0) && (
              <p className="text-sm text-[#52655A] py-6 text-center">
                Your saved daily meal, step, and weight logs will appear here automatically.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
