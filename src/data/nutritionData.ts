import type { ActivityLevel, GoalType, PersonalPlan, Profile } from '../types';

export const GENERATED_IMAGES = {
  heroBowl: '/src/assets/images/nutrivision_hero_bowl_1796367419860.jpg',
  weightLoss: '/src/assets/images/recipe_weight_loss_1796367420099.jpg',
  skinGlow: '/src/assets/images/recipe_skin_glow_1796367419432.jpg',
  postpartum: '/src/assets/images/recipe_postpartum_care_1796367419922.jpg',
  gymWorkout: '/src/assets/images/fitness_gym_workout_1796367421291.jpg',
};

export interface BmiResult {
  bmi: number;
  category: 'Underweight' | 'Normal' | 'Overweight' | 'Obese';
  healthyMinKg: number;
  healthyMaxKg: number;
}

export function calculateBMI(weightKg: number, heightCm: number): BmiResult {
  const hM = Math.max(0.9, heightCm / 100);
  const bmi = Number((weightKg / (hM * hM)).toFixed(1));
  let category: BmiResult['category'] = 'Normal';
  if (bmi < 18.5) category = 'Underweight';
  else if (bmi < 25) category = 'Normal';
  else if (bmi < 30) category = 'Overweight';
  else category = 'Obese';

  const healthyMinKg = Math.round(18.5 * hM * hM);
  const healthyMaxKg = Math.round(24.9 * hM * hM);
  return { bmi, category, healthyMinKg, healthyMaxKg };
}

export function calculateDailyTargets(profile: Profile) {
  const s = profile.gender === 'male' ? 5 : -161;
  const bmr = Math.round(10 * profile.weight_kg + 6.25 * profile.height_cm - 5 * profile.age + s);
  const activityMultipliers: Record<ActivityLevel, number> = {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    very_active: 1.725,
    athlete: 1.9,
  };
  const tdee = Math.round(bmr * (activityMultipliers[profile.activity_level] || 1.55));

  let calorieTarget = tdee;
  if (profile.goal === 'weight_loss') calorieTarget = Math.max(1250, tdee - 450);
  else if (profile.goal === 'weight_gain' || profile.goal === 'muscle_gain') calorieTarget = tdee + 350;
  else if (profile.goal === 'post_pregnancy') calorieTarget = tdee + 300;
  else if (profile.goal === 'diabetic_care') calorieTarget = Math.max(1400, tdee - 150);

  const proteinG = Math.round(
    profile.goal === 'muscle_gain' || profile.goal === 'weight_gain'
      ? profile.weight_kg * 1.8
      : profile.weight_kg * 1.3
  );
  const fatG = Math.round((calorieTarget * 0.27) / 9);
  const carbsG = Math.max(80, Math.round((calorieTarget - proteinG * 4 - fatG * 9) / 4));
  const stepGoal =
    profile.goal === 'weight_loss'
      ? 10000
      : profile.goal === 'diabetic_care'
      ? 8500
      : profile.goal === 'post_pregnancy'
      ? 6000
      : 8000;

  return { bmr, tdee, calorieTarget, proteinG, carbsG, fatG, stepGoal };
}

export function estimateStepCalories(steps: number, weightKg: number): number {
  // ~0.04 kcal per step scaled gently by weight relative to 70kg
  return Math.round(steps * 0.04 * (weightKg / 70));
}

export function buildDeterministicPlan(profile: Profile): PersonalPlan {
  const targets = calculateDailyTargets(profile);
  const goalLabels: Record<GoalType, string> = {
    weight_loss: 'Fat Loss & Lean Metabolic Conditioning',
    weight_gain: 'Healthy Weight & Clean Calorie Surplus',
    muscle_gain: 'Lean Hypertrophy & Strength',
    maintenance: 'Balanced Daily Energy & Longevity',
    diabetic_care: 'Low-GI Glycemic Control & Insulin Sensitivity',
    post_pregnancy: 'Postpartum Tissue Repair, Iron & Lactation Support',
    skin_glow: 'Collagen Synthesis, Hydration & Blood Circulation',
  };

  return {
    summary: `Tailored ${goalLabels[profile.goal]} plan targeting ${targets.calorieTarget} kcal/day (${targets.proteinG}g protein, ${targets.carbsG}g carbs, ${targets.fatG}g healthy fats) and ${targets.stepGoal.toLocaleString()} daily steps.`,
    dailyMealBlueprint: {
      lightBreakfast:
        profile.light_breakfast_pref ||
        (profile.goal === 'diabetic_care'
          ? 'Warm methi seed water + 5 soaked almonds + 2 walnuts'
          : 'Warm lemon ginger water + 6 soaked almonds & 2 dates'),
      morningBreakfast:
        profile.morning_breakfast_pref ||
        (profile.goal === 'weight_gain'
          ? 'Banana peanut butter oats smoothie + 2 boiled eggs or paneer bhurji toast'
          : 'Moong dal chilla or veggie omelette with mint chutney & green tea'),
      lunch:
        profile.lunch_pref ||
        '1 cup quinoa or 2 multigrain rotis, lentil dal, grilled tofu/chicken/fish & rainbow salad',
      eveningSnacks:
        profile.evening_snack_pref ||
        (profile.goal === 'skin_glow'
          ? 'Beetroot pomegranate citrus elixir + roasted pumpkin seeds'
          : 'Roasted makhana or spiced chickpeas + herbal chamomile/tulsi tea'),
    },
    weeklyPlan: [
      {
        day: 'Monday',
        focus: 'Metabolic Kickstart & Upper Body',
        mealsHighlight: 'Protein oats + Lentil quinoa bowl + Spiced makhana',
        workout: '35 min Upper Body Dumbbells + 15 min Brisk Walk',
        targetSteps: targets.stepGoal,
      },
      {
        day: 'Tuesday',
        focus: 'Zone-2 Cardio & Circulation',
        mealsHighlight: 'Moong chilla + Grilled veggie paneer salad + Beetroot citrus drink',
        workout: '40 min Fast Walk / Cycling + Core Breathing',
        targetSteps: targets.stepGoal + 1000,
      },
      {
        day: 'Wednesday',
        focus: 'Lower Body Strength & Glutes',
        mealsHighlight: 'Sprout avocado toast + Brown rice fish/tofu curry + Roasted chana',
        workout: '35 min Squats, Lunges, Kettlebell Swings',
        targetSteps: targets.stepGoal,
      },
      {
        day: 'Thursday',
        focus: 'Active Recovery & Gut Fiber',
        mealsHighlight: 'Chia berry bowl + Khichdi with spinach + Herbal ginger tea',
        workout: '30 min Mobility Yoga + Pelvic & Spine Flow',
        targetSteps: Math.round(targets.stepGoal * 0.8),
      },
      {
        day: 'Friday',
        focus: 'Full-Body Conditioning',
        mealsHighlight: 'Egg/tofu scramble + Millet chickpea bowl + Dates almond energy bite',
        workout: '30 min Circuit Training (Pushups, Rows, Step-ups)',
        targetSteps: targets.stepGoal,
      },
      {
        day: 'Saturday',
        focus: 'Endurance Walk & Micronutrients',
        mealsHighlight: 'Ragi malt + Colorful stir-fry + Spiced buttermilk & nuts',
        workout: '45 min Outdoor Trail Walk or Swimming',
        targetSteps: targets.stepGoal + 2000,
      },
      {
        day: 'Sunday',
        focus: 'Meal Prep & Deep Recovery',
        mealsHighlight: 'Turmeric oat porridge + Balanced family plate + Dark cacao smoothie',
        workout: '25 min Restorative Stretching + Evening Stroll',
        targetSteps: Math.round(targets.stepGoal * 0.75),
      },
    ],
    monthlyPlan: [
      {
        weekLabel: 'Week 1 · Foundation',
        milestone: 'Stabilize 4-meal rhythm & eliminate hidden liquid sugars',
        nutritionFocus: 'Hit fiber goal (28g/day) and 8+ glasses water',
        expectedChange: 'Reduced bloating & steadier morning energy',
      },
      {
        weekLabel: 'Week 2 · Momentum',
        milestone: 'Reach 85% adherence to step & protein targets',
        nutritionFocus: 'Swap refined evening snacks for roasted protein/seeds',
        expectedChange:
          profile.goal === 'weight_loss'
            ? '-0.5 to -0.9 kg fat loss'
            : profile.goal === 'weight_gain'
            ? '+0.5 kg lean mass gain'
            : 'Improved fasting energy & stamina',
      },
      {
        weekLabel: 'Week 3 · Metabolic Push',
        milestone: 'Progressive overload in workouts + micronutrient diversity',
        nutritionFocus: 'Add 2 circulation-boosting colorful salads daily',
        expectedChange: 'Noticeable waist/strength & skin clarity progress',
      },
      {
        weekLabel: 'Week 4 · Consolidation',
        milestone: 'Review monthly BMI, steps streak & calibrate calorie target',
        nutritionFocus: 'Lock in sustainable weekend homemade swaps',
        expectedChange:
          profile.goal === 'weight_loss'
            ? '-1.5 to -2.5 kg cumulative'
            : profile.goal === 'weight_gain'
            ? '+1.2 to +2.0 kg cumulative'
            : 'Measurable endurance & metabolic stability',
      },
    ],
    yearlyPlan: [
      {
        quarter: 'Q1 (Months 1–3)',
        phaseName: 'Metabolic Reset & Habit Anchoring',
        goalFocus: 'Establish daily meal timing, AI food awareness, and 8k–10k step baseline',
        healthCheckpoint: 'Recalculate BMI, waist circumference & resting heart rate at Day 90',
      },
      {
        quarter: 'Q2 (Months 4–6)',
        phaseName: 'Body Recomposition & Strength Peak',
        goalFocus: 'Build lean muscle density, refine macro ratios & eliminate junk cravings',
        healthCheckpoint: 'Mid-year blood markers (HbA1c, Vitamin D, Iron/Ferritin, Lipid profile)',
      },
      {
        quarter: 'Q3 (Months 7–9)',
        phaseName: 'Hormonal Harmony & Skin/Gut Vitality',
        goalFocus: 'Seasonal produce rotation, deep circulation cardio, stress/sleep resilience',
        healthCheckpoint: 'Update calorie targets for new body weight & strength milestones',
      },
      {
        quarter: 'Q4 (Months 10–12)',
        phaseName: 'Sustainable Lifestyle Mastery',
        goalFocus: 'Intuitive portion estimation, festive healthy homemade swaps, lifelong maintenance',
        healthCheckpoint: 'Annual transformation review: target BMI, body composition & energy score',
      },
    ],
  };
}

export interface CuratedRecipe {
  id: string;
  title: string;
  category: 'weight_loss' | 'weight_gain' | 'gym_workout' | 'skin_glow' | 'diabetic' | 'post_pregnancy' | 'homemade_swap';
  prepTime: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  image?: string;
  benefitTag: string;
  ingredients: string[];
  steps: string[];
}

export const CURATED_RECIPES: CuratedRecipe[] = [
  {
    id: 'wl-chickpea-bowl',
    title: 'Mediterranean Chickpea & Grilled Tofu Protein Bowl',
    category: 'weight_loss',
    prepTime: '15 min',
    calories: 365,
    proteinG: 24,
    carbsG: 36,
    fatG: 12,
    fiberG: 11,
    image: GENERATED_IMAGES.weightLoss,
    benefitTag: 'High satiety · 11g fiber · Low calorie density',
    ingredients: [
      '120g firm tofu or paneer cubes, grilled with herbs',
      '90g boiled chickpeas',
      '60g baby spinach & cucumber ribbons',
      '50g cherry tomatoes & red onion',
      '1 tbsp extra-virgin olive oil + lemon juice + oregano',
    ],
    steps: [
      'Sear spiced tofu cubes in a non-stick pan for 4 minutes until golden.',
      'Toss baby spinach, cucumber, tomatoes, and boiled chickpeas in a bowl.',
      'Whisk olive oil, lemon juice, black pepper, and oregano; drizzle and serve fresh.',
    ],
  },
  {
    id: 'wg-peanut-banana-shake',
    title: 'High-Calorie Oats, Banana & Almond Butter Mass Bowl',
    category: 'weight_gain',
    prepTime: '10 min',
    calories: 640,
    proteinG: 28,
    carbsG: 74,
    fatG: 24,
    fiberG: 9,
    image: GENERATED_IMAGES.heroBowl,
    benefitTag: 'Clean calorie surplus · Complex carbs + healthy fats',
    ingredients: [
      '70g rolled oats cooked in 250ml whole or soy milk',
      '1 large ripe banana, sliced',
      '2 tbsp natural peanut or almond butter',
      '1 scoop whey or plant protein (optional) + 20g mixed nuts & dates',
      '1/2 tsp cinnamon',
    ],
    steps: [
      'Simmer rolled oats in milk with cinnamon for 5 minutes until creamy.',
      'Stir in protein powder or Greek yogurt off the heat.',
      'Top generously with banana slices, nut butter, chopped dates, and toasted almonds.',
    ],
  },
  {
    id: 'gym-salmon-quinoa',
    title: 'Post-Workout Salmon & Tri-Color Quinoa Recovery Plate',
    category: 'gym_workout',
    prepTime: '20 min',
    calories: 520,
    proteinG: 38,
    carbsG: 44,
    fatG: 20,
    fiberG: 8,
    image: GENERATED_IMAGES.heroBowl,
    benefitTag: '38g complete protein · Omega-3 muscle repair',
    ingredients: [
      '150g herb-crusted salmon fillet (or 150g tempeh/paneer)',
      '130g cooked tri-color quinoa',
      '80g roasted sweet potato cubes & steamed edamame',
      '1/2 avocado, sliced',
      'Microgreens & lemon-tahini drizzle',
    ],
    steps: [
      'Season salmon with garlic, dill, lemon zest, and pan-sear 4 min per side.',
      'Roast diced sweet potato at 200°C for 15 minutes until tender.',
      'Assemble quinoa, edamame, avocado, sweet potato, and salmon with tahini drizzle.',
    ],
  },
  {
    id: 'skin-beet-pomegranate',
    title: 'Ruby Beetroot, Pomegranate & Chia Glow Elixir Bowl',
    category: 'skin_glow',
    prepTime: '8 min',
    calories: 290,
    proteinG: 9,
    carbsG: 42,
    fatG: 10,
    fiberG: 10,
    image: GENERATED_IMAGES.skinGlow,
    benefitTag: 'Nitric oxide blood flow · Vitamin C collagen boost',
    ingredients: [
      '1 small raw beetroot, peeled & chopped',
      '100g fresh pomegranate arils + 1 blood orange',
      '1/2 inch fresh ginger + 6 mint leaves',
      '2 tbsp soaked chia seeds + 4 walnut halves',
      '100g berries for topping',
    ],
    steps: [
      'Blend beetroot, blood orange, half the pomegranate, ginger, and water until velvety.',
      'Serve alongside soaked chia pudding topped with fresh berries, walnuts, and mint.',
      'Drink within 15 minutes for peak antioxidant and nitric-oxide circulation benefits.',
    ],
  },
  {
    id: 'postpartum-turmeric-oats',
    title: 'Warm Turmeric, Fenugreek & Date Lactation Oat Bowl',
    category: 'post_pregnancy',
    prepTime: '12 min',
    calories: 445,
    proteinG: 16,
    carbsG: 58,
    fatG: 16,
    fiberG: 9,
    image: GENERATED_IMAGES.postpartum,
    benefitTag: 'Galactagogue support · Iron, calcium & gut warmth',
    ingredients: [
      '60g steel-cut or rolled oats',
      '1/2 tsp turmeric + 1/4 tsp dry ginger + pinch black pepper',
      '3 soft dates, chopped + 10 soaked almonds',
      '1 tbsp toasted sesame & flaxseeds',
      '1 tsp pure cow ghee or coconut oil',
    ],
    steps: [
      'Toast oats lightly in ghee with turmeric and ginger for 1 minute.',
      'Add water or warm milk and simmer 7 minutes until soft and soothing.',
      'Top with chopped dates, soaked almonds, sesame, and flaxseeds; pair with warm fennel tea.',
    ],
  },
  {
    id: 'diabetic-methi-moong',
    title: 'Low-GI Methi Moong Dal Chilla with Mint Flax Raita',
    category: 'diabetic',
    prepTime: '15 min',
    calories: 310,
    proteinG: 20,
    carbsG: 32,
    fatG: 9,
    fiberG: 10,
    image: GENERATED_IMAGES.weightLoss,
    benefitTag: 'Glycemic Index < 40 · Slow steady glucose curve',
    ingredients: [
      '100g soaked yellow moong dal',
      '1 cup fresh chopped fenugreek (methi) & spinach leaves',
      '1/2 tsp cumin, turmeric & grated ginger',
      '100g plain probiotic curd with 1 tsp ground flaxseed & mint',
    ],
    steps: [
      'Blend soaked moong dal with ginger and cumin into a smooth batter.',
      'Fold in finely chopped fenugreek and spinach leaves.',
      'Cook thin savory crepes on a lightly greased skillet; serve with flaxseed mint curd.',
    ],
  },
  {
    id: 'swap-crispy-airfry-fries',
    title: 'Homemade Herb-Baked Sweet Potato & Chickpea Crunch',
    category: 'homemade_swap',
    prepTime: '22 min',
    calories: 240,
    proteinG: 8,
    carbsG: 38,
    fatG: 6,
    fiberG: 7,
    benefitTag: 'Replaces deep-fried fast food · Zero trans fats',
    ingredients: [
      '180g sweet potato cut into thin wedges',
      '60g drained chickpeas',
      '1 tsp cold-pressed olive oil + smoked paprika + garlic powder',
    ],
    steps: [
      'Toss sweet potato wedges and chickpeas with olive oil and spices.',
      'Air-fry or bake at 200°C for 18–20 minutes until crisp outside.',
      'Serve with homemade hung-curd garlic dip instead of sugary ketchup.',
    ],
  },
];

export interface VideoGuide {
  id: string;
  title: string;
  platform: 'YouTube' | 'Instagram Reels';
  category: 'Weight Loss' | 'Weight Gain' | 'Gym Workout' | 'Healthy Recipes' | 'Skin & Cycle';
  duration: string;
  creator: string;
  url: string;
  highlights: string[];
}

export const VIDEO_GUIDES: VideoGuide[] = [
  {
    id: 'vid-wl-meals',
    title: '5 High-Protein Weight Loss Lunches Under 400 kcal',
    platform: 'YouTube',
    category: 'Weight Loss',
    duration: '11:24',
    creator: 'NutriKitchen Studio',
    url: 'https://www.youtube.com/results?search_query=high+protein+weight+loss+lunch+recipes+under+400+calories',
    highlights: ['Meal prep in 20 mins', '30g+ protein per bowl', 'Zero refined sugar dressings'],
  },
  {
    id: 'vid-gym-fullbody',
    title: '35-Min Fat Burn & Lean Muscle Dumbbell Gym Workout',
    platform: 'YouTube',
    category: 'Gym Workout',
    duration: '35:10',
    creator: 'Form & Strength Lab',
    url: 'https://www.youtube.com/results?search_query=35+minute+full+body+dumbbell+workout+fat+loss+muscle',
    highlights: ['Warm-up + 4 compound circuits', 'Beginner & intermediate form cues', 'Burns ~320–420 kcal'],
  },
  {
    id: 'vid-wg-shakes',
    title: 'Healthy Weight Gain Shakes & Gym Post-Workout Meals',
    platform: 'YouTube',
    category: 'Weight Gain',
    duration: '09:45',
    creator: 'Clean Bulk Kitchen',
    url: 'https://www.youtube.com/results?search_query=healthy+weight+gain+high+protein+shakes+homemade+recipes',
    highlights: ['650 kcal whole-food shakes', 'No mass-gainer maltodextrin', 'Easy digestion'],
  },
  {
    id: 'vid-skin-circulation',
    title: 'Beetroot & Chia Skin Glow Recipes + Morning Lymphatic Cardio',
    platform: 'Instagram Reels',
    category: 'Skin & Cycle',
    duration: '03:15',
    creator: 'Botanical Glow Daily',
    url: 'https://www.youtube.com/results?search_query=beetroot+pomegranate+skin+glow+juice+circulation+exercises',
    highlights: ['Boosts nitric oxide', 'Vitamin C & Omega-3 pairing', '5-min morning blood flow stretch'],
  },
  {
    id: 'vid-diabetic-swaps',
    title: 'Indian & Global Low-GI Diabetic Meal Swaps Step-by-Step',
    platform: 'YouTube',
    category: 'Healthy Recipes',
    duration: '14:02',
    creator: 'Glycemic Balance Kitchen',
    url: 'https://www.youtube.com/results?search_query=low+gi+diabetic+friendly+healthy+recipes+meal+plan',
    highlights: ['Food sequencing order (Fiber -> Protein -> Carbs)', 'Post-meal 10-min walk trick'],
  },
];

export interface OnlineFoodAppSwap {
  appName: string;
  cravingType: string;
  avoidOrder: string;
  orderInstead: string;
  customizationTip: string;
  estimatedCalories: number;
  proteinG: number;
}

export const ONLINE_FOOD_APP_SWAPS: OnlineFoodAppSwap[] = [
  {
    appName: 'Swiggy / Zomato',
    cravingType: 'North Indian Comfort',
    avoidOrder: 'Butter Naan + Creamy Paneer Makhani (980 kcal)',
    orderInstead: 'Tandoori Chicken / Paneer Tikka + 2 Whole Wheat Tandoori Roti + Cucumber Raita',
    customizationTip: 'Add note: "Less oil, no butter brushing on rotis, extra salad"',
    estimatedCalories: 490,
    proteinG: 34,
  },
  {
    appName: 'Swiggy / Zomato',
    cravingType: 'South Indian Breakfast',
    avoidOrder: 'Ghee Masala Dosa + Medu Vada (780 kcal)',
    orderInstead: '2 Steamed Idlis or Pesarattu (Moong Dosa) + Extra Sambar + Mint Chutney',
    customizationTip: 'Ask for sambar in a large bowl for extra lentil protein & fiber',
    estimatedCalories: 330,
    proteinG: 14,
  },
  {
    appName: 'Uber Eats / DoorDash',
    cravingType: 'Fast Casual Bowl / Burger',
    avoidOrder: 'Double Crispy Chicken Burger + Fries + Soda (1,240 kcal)',
    orderInstead: 'Grilled Chicken or Tofu Mediterranean Quinoa Bowl with Lemon Herb Vinaigrette',
    customizationTip: 'Swap creamy mayo dressing for olive oil & lemon on the side',
    estimatedCalories: 470,
    proteinG: 36,
  },
  {
    appName: 'Uber Eats / Zomato',
    cravingType: 'Asian Takeout',
    avoidOrder: 'Schezwan Fried Rice + Honey Chili Chicken (940 kcal)',
    orderInstead: 'Steamed Edamame + Clear Vegetable & Tofu Broth Soup + Stir-Fried Greens',
    customizationTip: 'Request sauce on the side to cut hidden sugar & sodium by 50%',
    estimatedCalories: 380,
    proteinG: 24,
  },
];

export const DIABETIC_CARE_PLAN = {
  goldenRules: [
    'Eat in sequence: Raw Fiber Salad first -> Lean Protein & Healthy Fats second -> Complex Carbs last to blunt glucose spikes by up to 40%.',
    'Walk for 10–15 minutes within 30 minutes after lunch and dinner to pull glucose into muscles naturally.',
    'Replace fruit juices with whole low-GI fruits (guava, berries, green apple, pear) paired with 5 almonds.',
  ],
  mealChart: [
    { slot: 'Light Breakfast (6:45 AM)', meal: '1 tsp soaked fenugreek (methi) seeds water + 5 soaked almonds + 2 walnuts', gi: 'GI 15' },
    { slot: 'Morning Breakfast (8:30 AM)', meal: '2 Moong dal / Besan chillas with spinach + mint chutney + unsweetened green tea', gi: 'GI 34' },
    { slot: 'Lunch (1:00 PM)', meal: '1 cup cucumber-carrot salad -> 100g paneer/fish/chicken + 1 cup dal + 1.5 multigrain/barley roti', gi: 'GI 42' },
    { slot: 'Evening Snack (4:45 PM)', meal: 'Roasted chana (30g) or 1 guava with cinnamon + tulsi ginger tea', gi: 'GI 28' },
    { slot: 'Dinner (7:30 PM)', meal: 'Stir-fried broccoli, zucchini & tofu/egg white soup with 1/2 cup quinoa', gi: 'GI 32' },
  ],
};

export const POST_PREGNANCY_CHART = {
  keyNutrients: [
    { nutrient: 'Iron & Folate', target: '27 mg / 500 mcg', sources: 'Moringa leaves, dates, black sesame, lentils, spinach + Vitamin C' },
    { nutrient: 'Calcium & Vit D', target: '1,000–1,200 mg', sources: 'Ragi (finger millet), sesame seeds, curd, paneer, morning sunlight' },
    { nutrient: 'Galactagogues & Hydration', target: '3.2–3.5 L/day', sources: 'Oats, fenugreek, fennel (saunf) water, dill leaves, garlic, warm soups' },
    { nutrient: 'Omega-3 DHA', target: '300+ mg', sources: 'Walnuts, soaked flaxseeds, chia seeds, low-mercury salmon' },
  ],
  dailyChart: [
    { slot: 'Light Breakfast', recipe: 'Warm jeera-ajwain water + 2 dates + 6 soaked peeled almonds', focus: 'Digestion & gentle iron boost' },
    { slot: 'Morning Breakfast', recipe: 'Golden turmeric oat bowl with flaxseeds, sesame & warm milk OR Ragi porridge', focus: 'Lactation & calcium' },
    { slot: 'Lunch', recipe: 'Soft moong dal khichdi with moringa/spinach, 1 tsp ghee, steamed veggies & curd', focus: 'Gut healing & tissue repair' },
    { slot: 'Evening Snacks', recipe: 'Warm fennel-ginger tea + 1 homemade gond/dry-fruit energy laddoo or roasted makhana', focus: 'Sustained nursing energy' },
  ],
};

export const SKIN_GLOW_GUIDE = {
  circulationBoosters: [
    'Beetroot + Pomegranate Nitric Oxide Shot: dilates micro-capillaries for natural cheek & skin oxygenation.',
    '20-minute brisk walk or 10-minute skipping/stair climbs daily to trigger lymphatic drainage and collagen delivery.',
    'Cold-water face splash + 2 minutes upward facial massage with clean fingertips after morning hydration.',
    'Pair Vitamin C (amla, citrus, bell peppers) with plant/marine protein to synthesize fresh skin collagen.',
  ],
  recipes: [
    {
      name: 'Morning ABC Circulation Elixir',
      ingredients: 'Apple + Beetroot + Carrot + 1/2 Lemon + 1/2 inch Ginger',
      benefit: 'Oxygenates blood & clears dullness',
    },
    {
      name: 'Omega-3 Walnut Berry Chia Pudding',
      ingredients: '2 tbsp chia + almond milk + blueberries + 5 crushed walnuts',
      benefit: 'Strengthens skin lipid barrier & calms redness',
    },
    {
      name: 'Spinach, Pumpkin Seed & Citrus Salad',
      ingredients: 'Baby spinach + orange segments + 1 tbsp pumpkin seeds + olive oil',
      benefit: 'Zinc + Vitamin E + Vitamin C skin radiance trio',
    },
  ],
};

export interface MoodCravingEntry {
  mood: string;
  hormonalReason: string;
  spicyPick: { title: string; ingredients: string; benefit: string; calories: number };
  sweetPick: { title: string; ingredients: string; benefit: string; calories: number };
}

export const MOOD_CRAVING_MATRIX: MoodCravingEntry[] = [
  {
    mood: 'Irritable',
    hormonalReason: 'Progesterone dips before menstruation can lower serotonin and trigger sudden blood-sugar sensitivity.',
    spicyPick: {
      title: 'Roasted Masala Chickpea & Lemon Chaat',
      ingredients: 'Boiled chickpeas, chaat masala, roasted cumin, red chili, diced cucumber & coriander',
      benefit: 'Crunchy satisfaction + B6 & magnesium calms nervous tension',
      calories: 210,
    },
    sweetPick: {
      title: 'Dark Cacao Avocado Date Mousse',
      ingredients: '1/2 ripe avocado, 1 tbsp raw cacao, 2 soft dates, splash almond milk',
      benefit: 'Magnesium-rich cacao boosts serotonin without refined sugar crash',
      calories: 225,
    },
  },
  {
    mood: 'Fatigued',
    hormonalReason: 'Lower iron or estrogen fluctuations can reduce cellular oxygen and morning drive.',
    spicyPick: {
      title: 'Ginger Turmeric Pepper Lentil Broth',
      ingredients: 'Yellow moong broth, crushed black pepper, fresh ginger, garlic & curry leaves',
      benefit: 'Warms circulation and restores electrolytes fast',
      calories: 185,
    },
    sweetPick: {
      title: 'Sesame Date & Almond Energy Truffles',
      ingredients: '4 pitted dates, 1 tbsp toasted sesame, 6 almonds, pinch cardamom',
      benefit: 'Natural iron + slow-release glucose lift',
      calories: 200,
    },
  },
  {
    mood: 'Bloated',
    hormonalReason: 'Fluid retention and slower gut motility during late luteal or menstrual days.',
    spicyPick: {
      title: 'Ajwain & Mint Spiced Buttermilk (Chaas) with Cucumber',
      ingredients: 'Thin probiotic curd, roasted cumin, ajwain, mint, ginger & grated cucumber',
      benefit: 'Relieves gas, cools gut lining & balances sodium',
      calories: 110,
    },
    sweetPick: {
      title: 'Warm Cinnamon Stewed Pear with Chia',
      ingredients: '1 ripe pear sliced, 1/2 tsp Ceylon cinnamon, 1 tsp soaked chia seeds',
      benefit: 'Gentle soluble fiber eases digestion while satisfying sweet cravings',
      calories: 155,
    },
  },
  {
    mood: 'Anxious',
    hormonalReason: 'Cortisol and estrogen swings heighten amygdala sensitivity; steady magnesium & complex carbs soothe nerves.',
    spicyPick: {
      title: 'Spiced Sweet Potato & Tahini Warm Bites',
      ingredients: 'Roasted sweet potato cubes, smoked paprika, cumin, drizzle of tahini',
      benefit: 'Complex carbs boost calming tryptophan uptake',
      calories: 230,
    },
    sweetPick: {
      title: 'Chamomile Warm Milk with Honey & Saffron',
      ingredients: '200ml warm almond/oat milk, chamomile infusion, 3 saffron strands, 1/2 tsp raw honey',
      benefit: 'Promotes GABA relaxation & steady evening sleep',
      calories: 140,
    },
  },
  {
    mood: 'Low Mood',
    hormonalReason: 'Post-ovulation or menstrual dip in estrogen lowers dopamine and motivation.',
    spicyPick: {
      title: 'Crispy Air-Fried Spiced Paneer / Tofu Skewers',
      ingredients: '100g paneer/tofu, turmeric, chili flakes, bell peppers, mint yogurt dip',
      benefit: 'Tyrosine-rich protein supports natural dopamine synthesis',
      calories: 260,
    },
    sweetPick: {
      title: 'Greek Yogurt Berry & Dark Chocolate Bark',
      ingredients: '120g strained yogurt, raspberries, 10g 75% dark chocolate shavings',
      benefit: 'Probiotics + polyphenols uplift gut-brain axis mood',
      calories: 195,
    },
  },
  {
    mood: 'Energetic',
    hormonalReason: 'Follicular & ovulatory estrogen peak optimizes insulin sensitivity and strength output.',
    spicyPick: {
      title: 'Fiery Quinoa Black Bean & Jalapeño Power Salad',
      ingredients: 'Quinoa, black beans, bell pepper, lime juice, fresh jalapeño & cilantro',
      benefit: 'Fuels high-intensity gym sessions with clean carbs & protein',
      calories: 320,
    },
    sweetPick: {
      title: 'Mango Mint Chia Parfait',
      ingredients: '1/2 cup fresh mango cubes, soaked chia seeds, coconut yogurt & mint',
      benefit: 'Refreshing Vitamin C & pre-workout glycogen',
      calories: 215,
    },
  },
];

export const EBOOK_CHAPTERS = [
  {
    chapter: 'Chapter 1 · The 4-Meal Rhythm',
    subtitle: 'Balancing Light Breakfast, Morning Breakfast, Lunch & Evening Snacks',
    body: 'Spacing nutrition across Light Breakfast (hydration + soaked nuts), Morning Breakfast (protein anchor), Lunch (complete plate), and Evening Snacks (craving shield) prevents late-night overeating and stabilizes cortisol.',
    featuredRecipe: 'Moong Dal Chilla with Mint Flax Raita (310 kcal · 20g protein)',
  },
  {
    chapter: 'Chapter 2 · Weight Loss & Clean Bulk Swaps',
    subtitle: 'High-volume fat loss bowls vs. clean calorie-dense gym plates',
    body: 'Weight loss succeeds on fiber + protein satiety (350–450 kcal bowls with 25g+ protein). Weight gain succeeds by adding nutrient-dense calories (nut butters, olive oil, oats, dates, whole dairy/soy) instead of fried junk.',
    featuredRecipe: 'Mediterranean Chickpea & Tofu Bowl (365 kcal) & Oats Nut Mass Bowl (640 kcal)',
  },
  {
    chapter: 'Chapter 3 · Women’s Cycle, Mood & Skin Radiance',
    subtitle: 'Syncing spicy & sweet whole-food cravings with hormones & circulation',
    body: 'Match luteal cravings with magnesium-rich dark cacao or spiced roasted chickpeas instead of ultra-processed snacks. Boost skin micro-circulation daily with nitric-oxide rich beetroot, pomegranate, and 20 minutes of movement.',
    featuredRecipe: 'Ruby Beetroot Pomegranate Glow Elixir (290 kcal) & Dark Cacao Avocado Mousse (225 kcal)',
  },
  {
    chapter: 'Chapter 4 · Diabetic Control & Postpartum Care',
    subtitle: 'Low-GI sequencing & gentle postpartum recovery nourishment',
    body: 'For glycemic stability, always eat fiber and protein before starchy carbs. For postpartum mothers, prioritize warm iron-, calcium-, and galactagogue-rich meals (turmeric oats, moong khichdi, soaked almonds, fennel tea).',
    featuredRecipe: 'Warm Turmeric Lactation Oat Bowl (445 kcal) & Methi Moong Chilla (GI < 40)',
  },
];
