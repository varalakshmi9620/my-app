import React, { useState } from 'react';
import {
  BookOpen,
  Check,
  Download,
  ExternalLink,
  PlayCircle,
  ShoppingBag,
  Utensils,
} from 'lucide-react';
import type { LanguageCode, MealSlot } from '../types';
import {
  CURATED_RECIPES,
  EBOOK_CHAPTERS,
  GENERATED_IMAGES,
  ONLINE_FOOD_APP_SWAPS,
  VIDEO_GUIDES,
  type CuratedRecipe,
} from '../data/nutritionData';
import { t } from '../i18n/translations';

interface RecipesVideosTabProps {
  token: string;
  language: LanguageCode;
  selectedDate: string;
  onMealLogged: () => Promise<void>;
}

export function RecipesVideosTab({
  token,
  language,
  selectedDate,
  onMealLogged,
}: RecipesVideosTabProps) {
  const str = t(language);
  const [subTab, setSubTab] = useState<'recipes' | 'videos' | 'online_apps' | 'ebook'>('recipes');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [expandedRecipeId, setExpandedRecipeId] = useState<string | null>(CURATED_RECIPES[0].id);
  const [loggedIds, setLoggedIds] = useState<Record<string, boolean>>({});
  const [logSlot, setLogSlot] = useState<MealSlot>('lunch');

  const filteredRecipes =
    categoryFilter === 'all'
      ? CURATED_RECIPES
      : CURATED_RECIPES.filter((r) => r.category === categoryFilter);

  async function handleLogRecipe(recipe: CuratedRecipe) {
    const res = await fetch('/api/meals', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        log_date: selectedDate,
        meal_slot: logSlot,
        food_name: recipe.title,
        weight_grams: 320,
        calories: recipe.calories,
        protein_g: recipe.proteinG,
        carbs_g: recipe.carbsG,
        fat_g: recipe.fatG,
        fiber_g: recipe.fiberG,
        source: 'recipe',
      }),
    });
    if (res.ok) {
      setLoggedIds((prev) => ({ ...prev, [recipe.id]: true }));
      await onMealLogged();
    }
  }

  function handleDownloadEbook() {
    const lines = [
      '# Smart AI NutriVision — Complete Recipe & Wellness eBook',
      '',
      ...EBOOK_CHAPTERS.flatMap((ch) => [
        `## ${ch.chapter}`,
        `*${ch.subtitle}*`,
        '',
        ch.body,
        '',
        `**Featured Recipe:** ${ch.featuredRecipe}`,
        '',
        '---',
        '',
      ]),
      '## Curated Goal Recipes',
      '',
      ...CURATED_RECIPES.flatMap((r) => [
        `### ${r.title}`,
        `Calories: ${r.calories} kcal | Protein: ${r.proteinG}g | Carbs: ${r.carbsG}g | Fat: ${r.fatG}g | Fiber: ${r.fiberG}g`,
        '',
        '**Ingredients:**',
        ...r.ingredients.map((i) => `- ${i}`),
        '',
        '**Steps:**',
        ...r.steps.map((s, idx) => `${idx + 1}. ${s}`),
        '',
      ]),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Smart-AI-NutriVision-Recipe-eBook.md';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-1.5 p-1.5 bg-[#EAEFEA] rounded-2xl">
        {[
          { id: 'recipes', label: 'Goal & Homemade Recipes', icon: Utensils },
          { id: 'videos', label: 'Workout & Recipe Videos', icon: PlayCircle },
          { id: 'online_apps', label: 'Online Food App Swaps', icon: ShoppingBag },
          { id: 'ebook', label: str.recipeEbookTitle, icon: BookOpen },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id as typeof subTab)}
              className={`flex-1 min-w-[145px] min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                subTab === item.id ? 'bg-white text-[#111C16] shadow-xs' : 'text-[#52655A]'
              }`}
            >
              <Icon className="w-4 h-4 text-[#0D7A52]" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. Recipes Hub */}
      {subTab === 'recipes' && (
        <div className="space-y-5">
          <div className="bg-white border border-[#DCE5DF] rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: 'all', label: 'All Goals' },
                { key: 'weight_loss', label: 'Weight Loss' },
                { key: 'weight_gain', label: 'Weight Gain' },
                { key: 'gym_workout', label: 'Gym Workout' },
                { key: 'homemade_swap', label: 'Homemade Swaps' },
                { key: 'skin_glow', label: 'Skin Glow' },
                { key: 'diabetic', label: 'Diabetic' },
                { key: 'post_pregnancy', label: 'Post-Pregnancy' },
              ].map((cat) => (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setCategoryFilter(cat.key)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    categoryFilter === cat.key
                      ? 'bg-[#0D7A52] text-white'
                      : 'bg-[#F4F7F4] text-[#3C5044] hover:bg-[#E7EFEA]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-[#52655A]">Log to:</span>
              <select
                value={logSlot}
                onChange={(e) => setLogSlot(e.target.value as MealSlot)}
                aria-label="Select meal slot for logging recipes"
                className="min-h-[38px] px-2.5 py-1 rounded-xl border border-[#D4DFD7] text-xs font-medium bg-[#FBFDFB]"
              >
                <option value="light_breakfast">{str.lightBreakfast}</option>
                <option value="morning_breakfast">{str.morningBreakfast}</option>
                <option value="lunch">{str.lunch}</option>
                <option value="evening_snack">{str.eveningSnack}</option>
                <option value="dinner">{str.dinner}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredRecipes.map((rec) => {
              const isExpanded = expandedRecipeId === rec.id;
              return (
                <article
                  key={rec.id}
                  className="bg-white border border-[#DCE5DF] rounded-3xl overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    {rec.image && (
                      <div className="h-48 bg-[#EAEFEA]">
                        <img
                          src={rec.image}
                          alt={rec.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="p-5 space-y-2.5">
                      <p className="text-xs text-[#52655A] font-medium">
                        {rec.prepTime} · {rec.benefitTag}
                      </p>
                      <h2 className="font-display text-lg font-bold text-[#111C16]">{rec.title}</h2>
                      <p className="font-mono text-xs text-[#0D7A52] font-semibold tabular-nums">
                        {rec.calories} kcal · P {rec.proteinG}g · C {rec.carbsG}g · F {rec.fatG}g · Fiber {rec.fiberG}g
                      </p>

                      {isExpanded && (
                        <div className="pt-3 border-t border-[#E8EFEA] space-y-3 text-xs text-[#24352B]">
                          <div>
                            <p className="font-semibold text-[#111C16] mb-1">Ingredients</p>
                            <ul className="list-disc list-inside space-y-1">
                              {rec.ingredients.map((ing, i) => (
                                <li key={i}>{ing}</li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <p className="font-semibold text-[#111C16] mb-1">Cooking Steps</p>
                            <ol className="list-decimal list-inside space-y-1">
                              {rec.steps.map((st, i) => (
                                <li key={i}>{st}</li>
                              ))}
                            </ol>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-5 pb-5 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setExpandedRecipeId(isExpanded ? null : rec.id)}
                      className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-[#F4F7F4] hover:bg-[#E7EFEA] text-xs font-semibold text-[#111C16] cursor-pointer"
                    >
                      {isExpanded ? 'Hide Method' : 'View Ingredients & Steps'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLogRecipe(rec)}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0D7A52] hover:bg-[#0A6241] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      {loggedIds[rec.id] ? <Check className="w-3.5 h-3.5" /> : null}
                      <span>{loggedIds[rec.id] ? 'Logged' : 'Log Meal'}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. YouTube & Social Media Workout & Recipe Videos */}
      {subTab === 'videos' && (
        <div className="space-y-6">
          <section className="bg-white border border-[#DCE5DF] rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-5 h-56 lg:h-auto bg-[#EAEFEA]">
              <img
                src={GENERATED_IMAGES.gymWorkout}
                alt="Gym strength workout training with kettlebell in sunlit studio"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-center space-y-3">
              <p className="text-xs font-semibold text-[#0D7A52]">YouTube & Social Media Video Guides</p>
              <h2 className="font-display text-2xl font-bold text-[#111C16]">
                Weight Loss, Weight Gain & Gym Workout Video Library
              </h2>
              <p className="text-sm text-[#52655A]">
                Curated cooking tutorials and structured gym workout sessions from YouTube and Instagram Reels matched to your daily calorie & protein targets.
              </p>
            </div>
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {VIDEO_GUIDES.map((vid) => (
              <div key={vid.id} className="bg-white border border-[#DCE5DF] rounded-3xl p-5 space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <p className="text-xs text-[#52655A] font-medium">
                    {vid.platform} · {vid.category} · <span className="font-mono">{vid.duration}</span>
                  </p>
                  <h3 className="font-display text-base font-bold text-[#111C16]">{vid.title}</h3>
                  <p className="text-xs text-[#52655A]">Creator: {vid.creator}</p>
                  <ul className="list-disc list-inside text-xs text-[#24352B] space-y-1 pt-1">
                    {vid.highlights.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                </div>

                <a
                  href={vid.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#111C16] hover:bg-[#23372C] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <PlayCircle className="w-4 h-4" />
                  <span>Watch on {vid.platform}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Healthy Online Food App Ordering Swaps */}
      {subTab === 'online_apps' && (
        <section className="bg-white border border-[#DCE5DF] rounded-3xl p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="font-display text-xl font-bold text-[#111C16]">
              Smart Online Food App Ordering Guide
            </h2>
            <p className="text-sm text-[#52655A] mt-1">
              Ordering from Swiggy, Zomato, Uber Eats, or DoorDash? Use these high-protein, low-oil swaps instead of calorie-dense fast food.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {ONLINE_FOOD_APP_SWAPS.map((swap) => (
              <div key={swap.cravingType} className="p-4 rounded-2xl bg-[#F6F9F6] border border-[#E4ECE6] space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#0D7A52]">{swap.appName}</span>
                  <span className="font-mono text-[#111C16] tabular-nums">
                    {swap.estimatedCalories} kcal · {swap.proteinG}g protein
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#52655A]">{swap.cravingType}</p>
                <div className="text-xs space-y-1.5 pt-1 border-t border-[#E4ECE6]">
                  <p className="text-rose-700">
                    <span className="font-semibold">Skip:</span> {swap.avoidOrder}
                  </p>
                  <p className="text-[#0D7A52]">
                    <span className="font-semibold">Order Instead:</span> {swap.orderInstead}
                  </p>
                  <p className="text-[#3C5044]">
                    <span className="font-semibold">Note to Restaurant:</span> {swap.customizationTip}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. Interactive & Downloadable Recipe eBook */}
      {subTab === 'ebook' && (
        <section className="bg-white border border-[#DCE5DF] rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#0D7A52]">Digital Nutrition Handbook</p>
              <h2 className="font-display text-2xl font-bold text-[#111C16] mt-0.5">
                {str.recipeEbookTitle}
              </h2>
            </div>

            <div className="flex flex-wrap gap-2 no-print">
              <button
                type="button"
                onClick={handleDownloadEbook}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0D7A52] hover:bg-[#0A6241] text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download eBook (.md)</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F4F7F4] border border-[#D4DFD7] text-[#111C16] text-xs font-semibold cursor-pointer"
              >
                Print / Save PDF
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {EBOOK_CHAPTERS.map((ch) => (
              <article key={ch.chapter} className="p-5 rounded-2xl bg-[#F6F9F6] border border-[#E4ECE6] space-y-2">
                <h3 className="font-display text-base font-bold text-[#111C16]">{ch.chapter}</h3>
                <p className="text-xs font-semibold text-[#0D7A52]">{ch.subtitle}</p>
                <p className="text-sm text-[#24352B] leading-relaxed">{ch.body}</p>
                <p className="text-xs font-medium text-[#3C5044] pt-2 border-t border-[#E4ECE6]">
                  Featured Recipe: {ch.featuredRecipe}
                </p>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
