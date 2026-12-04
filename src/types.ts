export type LanguageCode =
  | 'en'
  | 'hi'
  | 'kn'
  | 'ta'
  | 'te'
  | 'ml'
  | 'es'
  | 'fr'
  | 'ar'
  | 'zh'
  | 'ja'
  | 'de';

export type GoalType =
  | 'weight_loss'
  | 'weight_gain'
  | 'muscle_gain'
  | 'maintenance'
  | 'diabetic_care'
  | 'post_pregnancy'
  | 'skin_glow';

export type ActivityLevel =
  | 'sedentary'
  | 'light'
  | 'moderate'
  | 'very_active'
  | 'athlete';

export type MealSlot =
  | 'light_breakfast'
  | 'morning_breakfast'
  | 'lunch'
  | 'evening_snack'
  | 'dinner';

export interface User {
  id: string;
  name: string;
  email: string;
  language: LanguageCode;
}

export interface Profile {
  user_id: string;
  gender: 'male' | 'female';
  age: number;
  weight_kg: number;
  height_cm: number;
  goal: GoalType;
  activity_level: ActivityLevel;
  light_breakfast_pref: string;
  morning_breakfast_pref: string;
  lunch_pref: string;
  evening_snack_pref: string;
  is_diabetic: number;
  is_post_pregnancy: number;
  onboarding_complete: number;
  updated_at: string;
}

export interface DailyLog {
  id?: string;
  log_date: string;
  steps: number;
  workout_calories: number;
  water_glasses: number;
  weight_kg: number | null;
  mood: string;
  craving_preference: string;
  glucose_fasting: number | null;
  glucose_post_meal: number | null;
  notes: string;
}

export interface MealEntry {
  id: string;
  user_id: string;
  log_date: string;
  meal_slot: MealSlot;
  food_name: string;
  weight_grams: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  is_junk: number;
  missing_nutrients: string;
  source: string;
  created_at: string;
}

export interface FoodScanAnalysis {
  foodName: string;
  detectedItems: Array<{ name: string; estimatedGrams: number; calories: number }>;
  estimatedWeightGrams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sugarG: number;
  glycemicImpact: string;
  isJunkFood: boolean;
  junkFoodWarning: string;
  missingNutrients: string[];
  nutritionFixTip: string;
  homemadeAlternative: {
    title: string;
    prepTime: string;
    calories: number;
    ingredients: string[];
    steps: string[];
  };
  onlineOrderHealthyPicks: Array<{
    appName: string;
    dishName: string;
    whyHealthy: string;
    estimatedCalories: number;
  }>;
}

export interface CycleLog {
  id: string;
  start_date: string;
  cycle_length_days: number;
  period_length_days: number;
  symptoms: string;
  mood: string;
  notes: string;
  created_at: string;
}

export interface PersonalPlan {
  summary: string;
  dailyMealBlueprint: {
    lightBreakfast: string;
    morningBreakfast: string;
    lunch: string;
    eveningSnacks: string;
  };
  weeklyPlan: Array<{
    day: string;
    focus: string;
    mealsHighlight: string;
    workout: string;
    targetSteps: number;
  }>;
  monthlyPlan: Array<{
    weekLabel: string;
    milestone: string;
    nutritionFocus: string;
    expectedChange: string;
  }>;
  yearlyPlan: Array<{
    quarter: string;
    phaseName: string;
    goalFocus: string;
    healthCheckpoint: string;
  }>;
}

export interface HistoryPayload {
  days: number;
  dailyLogs: DailyLog[];
  mealSummaries: Array<{
    log_date: string;
    meal_count: number;
    total_calories: number;
    total_protein: number;
    total_carbs: number;
    total_fat: number;
    total_fiber: number;
    junk_count: number;
  }>;
  recentScans: Array<{
    id: string;
    log_date: string;
    food_name: string;
    estimated_weight_g: number;
    calories: number;
    is_junk: number;
    junk_warning: string;
    missing_nutrients: string;
    created_at: string;
  }>;
  allMeals: MealEntry[];
}
