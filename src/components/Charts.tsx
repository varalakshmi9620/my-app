import React from 'react';
import type { BmiResult } from '../data/nutritionData';

export function CalorieProgressRing({
  consumed,
  burned,
  target,
}: {
  consumed: number;
  burned: number;
  target: number;
}) {
  const safeTarget = Math.max(1, target);
  const pct = Math.min(100, Math.round((consumed / safeTarget) * 100));
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;
  const overTarget = consumed > target + 150;

  return (
    <div className="relative flex items-center justify-center w-36 h-36 shrink-0">
      <svg className="w-36 h-36 -rotate-90" viewBox="0 0 128 128" aria-label="Calorie goal progress">
        <circle
          cx="64"
          cy="64"
          r={radius}
          fill="none"
          stroke="#E4ECE6"
          strokeWidth="10"
        />
        <circle
          cx="64"
          cy="64"
          r={radius}
          fill="none"
          stroke={overTarget ? '#C27803' : '#0D7A52'}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-300"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-mono text-2xl font-semibold text-[#111C16] tabular-nums">
          {consumed}
        </span>
        <span className="text-[11px] text-[#52655A] font-medium">
          / {target} kcal
        </span>
        <span className="text-[11px] text-[#0D7A52] font-mono tabular-nums mt-0.5">
          -{burned} burn
        </span>
      </div>
    </div>
  );
}

export function BmiGaugeBar({ bmiResult }: { bmiResult: BmiResult }) {
  // Map BMI 14..38 onto 0..100%
  const clamped = Math.min(38, Math.max(14, bmiResult.bmi));
  const posPct = ((clamped - 14) / (38 - 14)) * 100;

  const badgeTone =
    bmiResult.category === 'Normal'
      ? 'text-[#0D7A52]'
      : bmiResult.category === 'Underweight'
      ? 'text-[#B45309]'
      : 'text-[#C81E1E]';

  return (
    <div className="space-y-2.5">
      <div className="flex items-baseline justify-between gap-4">
        <div className="flex items-baseline gap-2.5">
          <span className="font-mono text-3xl font-bold text-[#111C16] tabular-nums">
            {bmiResult.bmi}
          </span>
          <span className={`text-sm font-semibold ${badgeTone}`}>
            {bmiResult.category}
          </span>
        </div>
        <span className="text-xs text-[#52655A] font-mono tabular-nums">
          Healthy: {bmiResult.healthyMinKg}–{bmiResult.healthyMaxKg} kg
        </span>
      </div>

      <div className="relative h-2.5 rounded-full overflow-hidden bg-[#E6ECE7] flex">
        <div className="h-full bg-amber-300" style={{ width: '18.75%' }} title="Underweight <18.5" />
        <div className="h-full bg-emerald-500" style={{ width: '27.08%' }} title="Normal 18.5–24.9" />
        <div className="h-full bg-amber-400" style={{ width: '20.83%' }} title="Overweight 25–29.9" />
        <div className="h-full bg-rose-500" style={{ width: '33.34%' }} title="Obese 30+" />
      </div>
      <div className="relative h-3">
        <div
          className="absolute top-0 -translate-x-1/2 flex flex-col items-center transition-all duration-300"
          style={{ left: `${posPct}%` }}
        >
          <div className="w-2.5 h-2.5 rotate-45 bg-[#111C16] -mt-1.5" />
        </div>
      </div>
      <div className="flex justify-between text-[11px] text-[#5E7065] font-mono tabular-nums">
        <span>14</span>
        <span>18.5</span>
        <span>25</span>
        <span>30</span>
        <span>38+</span>
      </div>
    </div>
  );
}

export interface ProgressDayPoint {
  date: string;
  label: string;
  caloriesEaten: number;
  caloriesBurned: number;
  steps: number;
  weightKg: number | null;
}

export function WeeklyProgressChart({ points }: { points: ProgressDayPoint[] }) {
  const maxVal = Math.max(
    2200,
    ...points.map((p) => Math.max(p.caloriesEaten, p.caloriesBurned))
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-[#52655A]">
        <span className="font-medium">Calories Eaten vs. Total Burned (7 Days)</span>
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#0D7A52] inline-block" />
            Eaten
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#8AB9A4] inline-block" />
            Burned
          </span>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-2 items-end h-36 pt-3 border-b border-[#E1EAE3]">
        {points.map((pt) => {
          const eatH = Math.max(4, Math.round((pt.caloriesEaten / maxVal) * 100));
          const burnH = Math.max(4, Math.round((pt.caloriesBurned / maxVal) * 100));
          return (
            <div key={pt.date} className="flex flex-col items-center h-full justify-end gap-1.5 pb-1">
              <div className="flex items-end gap-1 h-24 w-full justify-center">
                <div
                  className="w-2.5 sm:w-3 rounded-t-sm bg-[#0D7A52] transition-all duration-300"
                  style={{ height: `${eatH}%` }}
                  title={`${pt.label}: ${pt.caloriesEaten} kcal eaten`}
                />
                <div
                  className="w-2.5 sm:w-3 rounded-t-sm bg-[#8AB9A4] transition-all duration-300"
                  style={{ height: `${burnH}%` }}
                  title={`${pt.label}: ${pt.caloriesBurned} kcal burned`}
                />
              </div>
              <span className="text-[11px] font-mono text-[#52655A] tabular-nums">{pt.label}</span>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-7 gap-2 text-center">
        {points.map((pt) => (
          <div key={pt.date} className="text-[10px] font-mono text-[#5E7065] tabular-nums truncate">
            {pt.steps > 0 ? `${(pt.steps / 1000).toFixed(1)}k` : '0'}
          </div>
        ))}
      </div>
      <div className="text-[11px] text-[#5E7065] text-right">Daily step counts shown below bars</div>
    </div>
  );
}

export function MonthlyTrendChart({ points }: { points: ProgressDayPoint[] }) {
  const weights = points.filter((p) => p.weightKg !== null);
  const stepMax = Math.max(8000, ...points.map((p) => p.steps));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-[#52655A]">
        <span className="font-medium">30-Day Activity & Weight Trajectory</span>
        <span className="font-mono tabular-nums">
          {weights.length > 0
            ? `Latest: ${weights[weights.length - 1].weightKg} kg`
            : 'Log weight to plot'}
        </span>
      </div>

      <div className="flex items-end gap-1 h-24 border-b border-[#E1EAE3] pb-1">
        {points.map((pt) => {
          const hPct = Math.max(6, Math.round((pt.steps / stepMax) * 100));
          return (
            <div
              key={pt.date}
              className="flex-1 bg-[#0D7A52]/75 hover:bg-[#0D7A52] rounded-t-xs transition-colors"
              style={{ height: `${hPct}%` }}
              title={`${pt.date}: ${pt.steps.toLocaleString()} steps · ${pt.caloriesEaten} kcal`}
            />
          );
        })}
      </div>

      <div className="flex items-center justify-between text-[11px] font-mono text-[#5E7065] tabular-nums">
        <span>{points[0]?.date.slice(5)}</span>
        <span>Daily Step Volume (30d)</span>
        <span>{points[points.length - 1]?.date.slice(5)}</span>
      </div>
    </div>
  );
}
