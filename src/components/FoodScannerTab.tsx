import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChefHat,
  ShoppingBag,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { FoodScanAnalysis, LanguageCode, MealSlot } from '../types';
import { t } from '../i18n/translations';

interface FoodScannerTabProps {
  token: string;
  language: LanguageCode;
  selectedDate: string;
  onMealLogged: () => Promise<void>;
}

export function FoodScannerTab({
  token,
  language,
  selectedDate,
  onMealLogged,
}: FoodScannerTabProps) {
  const str = t(language);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [description, setDescription] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');
  const [analysis, setAnalysis] = useState<FoodScanAnalysis | null>(null);

  const [logSlot, setLogSlot] = useState<MealSlot>('lunch');
  const [loggedSuccess, setLoggedSuccess] = useState(false);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setLoggedSuccess(false);
    setMimeType(file.type || 'image/jpeg');

    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      setImagePreview(result);
      const base64Part = result.split(',')[1] || '';
      setImageBase64(base64Part);
    };
    reader.readAsDataURL(file);
  }

  async function handleAnalyze(e: React.FormEvent) {
    e.preventDefault();
    if (!imageBase64 && !description.trim()) {
      setError('Please upload/snap a meal photo or type what you are eating.');
      return;
    }

    setAnalyzing(true);
    setError('');
    setLoggedSuccess(false);
    try {
      const res = await fetch('/api/ai/scan-food', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          imageBase64: imageBase64 || undefined,
          mimeType: imageBase64 ? mimeType : undefined,
          description: description.trim() || undefined,
          language,
          logDate: selectedDate,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not analyze food.');
        return;
      }
      setAnalysis(data.analysis);
    } catch {
      setError('Network error during food vision scan.');
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleLogScannedFood() {
    if (!analysis) return;
    const res = await fetch('/api/meals', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        log_date: selectedDate,
        meal_slot: logSlot,
        food_name: analysis.foodName,
        weight_grams: analysis.estimatedWeightGrams,
        calories: analysis.calories,
        protein_g: analysis.proteinG,
        carbs_g: analysis.carbsG,
        fat_g: analysis.fatG,
        fiber_g: analysis.fiberG,
        is_junk: analysis.isJunkFood,
        missing_nutrients: analysis.missingNutrients,
        source: 'scan',
      }),
    });
    if (res.ok) {
      setLoggedSuccess(true);
      await onMealLogged();
    }
  }

  return (
    <div className="space-y-6">
      <section className="bg-white border border-[#DCE5DF] rounded-3xl p-5 sm:p-6 space-y-5">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#111C16]">{str.scanFoodTitle}</h1>
          <p className="text-sm text-[#52655A] mt-1">{str.scanFoodSubtitle}</p>
        </div>

        <form onSubmit={handleAnalyze} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
            <div className="md:col-span-5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full h-52 rounded-2xl border-2 border-dashed border-[#C7D6CB] hover:border-[#0D7A52] bg-[#F7FAF7] flex flex-col items-center justify-center gap-2 overflow-hidden transition-colors cursor-pointer"
              >
                {imagePreview ? (
                  <img
                    src={imagePreview}
                    alt="Meal preview for AI analysis"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <>
                    <div className="w-12 h-12 rounded-2xl bg-[#E7F2EB] text-[#0D7A52] flex items-center justify-center">
                      <Camera className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-semibold text-[#111C16]">Take Photo or Upload Meal</p>
                    <p className="text-xs text-[#52655A] flex items-center gap-1">
                      <Upload className="w-3.5 h-3.5" />
                      JPG, PNG or Camera capture
                    </p>
                  </>
                )}
              </button>
              {imagePreview && (
                <button
                  type="button"
                  onClick={() => {
                    setImagePreview(null);
                    setImageBase64(null);
                  }}
                  className="mt-2 text-xs font-medium text-[#52655A] hover:text-[#111C16]"
                >
                  Clear photo
                </button>
              )}
            </div>

            <div className="md:col-span-7 flex flex-col justify-between gap-3">
              <div>
                <label htmlFor="scan-desc" className="block text-xs font-semibold text-[#3C5044] mb-1.5">
                  Optional Meal Description / Context (or scan using text alone)
                </label>
                <textarea
                  id="scan-desc"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g., Cheese burger with french fries and cola OR 2 masala dosas with coconut chutney..."
                  className="w-full p-3.5 rounded-2xl border border-[#D4DFD7] bg-[#FBFDFB] text-sm text-[#111C16] focus:outline-none focus:ring-2 focus:ring-[#0D7A52]"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  'Double cheeseburger, fries & soda',
                  '2 steamed idlis, sambar & boiled egg',
                  'Grilled chicken quinoa avocado bowl',
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setDescription(sample)}
                    className="min-h-[36px] px-3 py-1 rounded-xl bg-[#EFF4F0] hover:bg-[#E1EAE3] text-xs font-medium text-[#24352B] cursor-pointer"
                  >
                    Try: {sample}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={analyzing}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0D7A52] hover:bg-[#0A6241] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>{analyzing ? 'Analyzing Meal with NutriVision AI...' : str.analyzeFoodBtn}</span>
              </button>
            </div>
          </div>
        </form>

        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
            {error}
          </div>
        )}
      </section>

      {/* AI Analysis Output */}
      {analysis && (
        <div className="space-y-6">
          {/* Junk Food Warning Banner */}
          {analysis.isJunkFood && (
            <section
              role="alert"
              className="bg-rose-50 border border-rose-300 rounded-3xl p-5 sm:p-6 flex items-start gap-4"
            >
              <div className="w-11 h-11 rounded-2xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-rose-900">
                  {str.junkWarningTitle}
                </h2>
                <p className="text-sm text-rose-800 leading-relaxed">
                  {analysis.junkFoodWarning ||
                    'This food appears ultra-processed, deep-fried, or high in refined sugar/trans fats. Try the homemade recipe or healthy online food app swap below instead.'}
                </p>
              </div>
            </section>
          )}

          {/* Recognition, Weight Estimation & Missing Nutrients */}
          <section className="bg-white border border-[#DCE5DF] rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#52655A]">
                  Recognized Meal · Glycemic Impact: {analysis.glycemicImpact}
                </p>
                <h2 className="font-display text-2xl font-bold text-[#111C16] mt-0.5">
                  {analysis.foodName}
                </h2>
              </div>
              <div className="text-right font-mono tabular-nums">
                <p className="text-2xl font-bold text-[#0D7A52]">{Math.round(analysis.calories)} kcal</p>
                <p className="text-xs text-[#52655A]">
                  Estimated Total Weight: {Math.round(analysis.estimatedWeightGrams)} g
                </p>
              </div>
            </div>

            {/* Macro Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                { label: 'Protein', val: `${Math.round(analysis.proteinG)} g` },
                { label: 'Carbs', val: `${Math.round(analysis.carbsG)} g` },
                { label: 'Healthy/Total Fat', val: `${Math.round(analysis.fatG)} g` },
                { label: 'Fiber', val: `${Math.round(analysis.fiberG)} g` },
                { label: 'Sugar', val: `${Math.round(analysis.sugarG)} g` },
              ].map((m) => (
                <div key={m.label} className="p-3 rounded-2xl bg-[#F6F9F6] border border-[#E4ECE6]">
                  <p className="text-xs text-[#52655A]">{m.label}</p>
                  <p className="font-mono text-lg font-bold text-[#111C16] tabular-nums mt-0.5">{m.val}</p>
                </div>
              ))}
            </div>

            {/* Itemized Weight Breakdown */}
            {analysis.detectedItems?.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-[#111C16]">Estimated Portion Weights</h3>
                <div className="divide-y divide-[#E8EFEA] border-t border-b border-[#E8EFEA]">
                  {analysis.detectedItems.map((item, idx) => (
                    <div key={idx} className="py-2.5 flex items-center justify-between text-sm">
                      <span className="text-[#24352B]">{item.name}</span>
                      <span className="font-mono text-xs text-[#52655A] tabular-nums">
                        {Math.round(item.estimatedGrams)} g · {Math.round(item.calories)} kcal
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Missing Nutrients */}
            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2">
              <h3 className="text-sm font-bold text-amber-950">{str.missingNutrientsTitle}</h3>
              <ul className="list-disc list-inside text-sm text-amber-900 space-y-1">
                {(analysis.missingNutrients || []).map((n, idx) => (
                  <li key={idx}>{n}</li>
                ))}
              </ul>
              {analysis.nutritionFixTip && (
                <p className="text-xs font-medium text-amber-950 pt-1 border-t border-amber-200">
                  Nutrition Tip: {analysis.nutritionFixTip}
                </p>
              )}
            </div>

            {/* Log Scanned Food to Today */}
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <select
                value={logSlot}
                onChange={(e) => setLogSlot(e.target.value as MealSlot)}
                aria-label="Meal slot"
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D4DFD7] bg-[#FBFDFB] text-sm font-medium"
              >
                <option value="light_breakfast">{str.lightBreakfast}</option>
                <option value="morning_breakfast">{str.morningBreakfast}</option>
                <option value="lunch">{str.lunch}</option>
                <option value="evening_snack">{str.eveningSnack}</option>
                <option value="dinner">{str.dinner}</option>
              </select>

              <button
                type="button"
                onClick={handleLogScannedFood}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0D7A52] hover:bg-[#0A6241] text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{loggedSuccess ? 'Logged to Daily History' : `Log to ${selectedDate}`}</span>
              </button>
            </div>
          </section>

          {/* Homemade Healthy Alternative & Online Food App Recommendations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {analysis.homemadeAlternative?.title && (
              <section className="bg-white border border-[#DCE5DF] rounded-3xl p-5 sm:p-6 space-y-3">
                <div className="flex items-center gap-2 text-[#0D7A52]">
                  <ChefHat className="w-5 h-5" />
                  <h3 className="font-display text-lg font-bold text-[#111C16]">
                    {str.homemadeAltTitle}
                  </h3>
                </div>
                <p className="text-base font-semibold text-[#111C16]">
                  {analysis.homemadeAlternative.title}
                </p>
                <p className="text-xs text-[#52655A] font-mono tabular-nums">
                  {analysis.homemadeAlternative.prepTime} · {Math.round(analysis.homemadeAlternative.calories || 0)} kcal
                </p>
                <div>
                  <p className="text-xs font-semibold text-[#3C5044] mb-1">Ingredients</p>
                  <ul className="list-disc list-inside text-sm text-[#24352B] space-y-1">
                    {(analysis.homemadeAlternative.ingredients || []).map((ing, i) => (
                      <li key={i}>{ing}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#3C5044] mb-1">Preparation</p>
                  <ol className="list-decimal list-inside text-sm text-[#24352B] space-y-1">
                    {(analysis.homemadeAlternative.steps || []).map((st, i) => (
                      <li key={i}>{st}</li>
                    ))}
                  </ol>
                </div>
              </section>
            )}

            {analysis.onlineOrderHealthyPicks?.length > 0 && (
              <section className="bg-white border border-[#DCE5DF] rounded-3xl p-5 sm:p-6 space-y-4">
                <div className="flex items-center gap-2 text-[#0D7A52]">
                  <ShoppingBag className="w-5 h-5" />
                  <h3 className="font-display text-lg font-bold text-[#111C16]">
                    {str.onlineOrderTitle}
                  </h3>
                </div>
                <div className="divide-y divide-[#E8EFEA]">
                  {analysis.onlineOrderHealthyPicks.map((pick, i) => (
                    <div key={i} className="py-3 first:pt-0 last:pb-0 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#52655A]">
                        <span className="font-semibold text-[#0D7A52]">{pick.appName}</span>
                        <span className="font-mono tabular-nums">{Math.round(pick.estimatedCalories)} kcal</span>
                      </div>
                      <p className="text-sm font-semibold text-[#111C16]">{pick.dishName}</p>
                      <p className="text-xs text-[#52655A]">{pick.whyHealthy}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
