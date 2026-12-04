import { GoogleGenAI, Type } from '@google/genai';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  hi: 'Hindi',
  kn: 'Kannada',
  ta: 'Tamil',
  te: 'Telugu',
  ml: 'Malayalam',
  es: 'Spanish',
  fr: 'French',
  ar: 'Arabic',
  zh: 'Mandarin Chinese',
  ja: 'Japanese',
  de: 'German',
};

export function resolveLanguageName(code: string): string {
  return LANGUAGE_NAMES[code] || 'English';
}

export interface ScanFoodInput {
  imageBase64?: string;
  mimeType?: string;
  description?: string;
  language: string;
  userGoal?: string;
  isDiabetic?: boolean;
  isPostPregnancy?: boolean;
}

export async function analyzeFoodWithGemini(input: ScanFoodInput) {
  const ai = getAiClient();
  const langName = resolveLanguageName(input.language);

  const systemInstruction = `You are Smart AI NutriVision, an expert clinical nutritionist and computer-vision food analyst.
Analyze the provided meal (image and/or description).
Respond strictly in JSON matching the requested schema.
Write all human-readable text fields (foodName, detected item names, junkFoodWarning, missingNutrients, nutritionFixTip, homemadeAlternative, onlineOrderHealthyPicks) in ${langName}.
Be accurate and realistic with portion weight in grams, calories, macronutrients, glycemic impact, and missing nutrients.
Flag ultra-processed, deep-fried, fast-food, sugary sodas, pastries, chips, or high-trans-fat foods as isJunkFood = true with a clear, supportive health warning.
Always provide a practical homemade healthy recipe alternative AND 3 healthy ordering options from online food delivery apps (e.g. Swiggy, Zomato, Uber Eats, DoorDash).
User context: Goal=${input.userGoal || 'general_wellness'}, Diabetic=${Boolean(input.isDiabetic)}, PostPregnancy=${Boolean(input.isPostPregnancy)}.`;

  const parts: Array<{ inlineData?: { mimeType: string; data: string }; text?: string }> = [];
  if (input.imageBase64 && input.mimeType) {
    parts.push({
      inlineData: {
        mimeType: input.mimeType,
        data: input.imageBase64,
      },
    });
  }
  parts.push({
    text: input.description?.trim()
      ? `Analyze this food: ${input.description.trim()}. Estimate total and per-item weight in grams, macros, missing nutrients, junk food status, homemade healthy recipe alternative, and online food app recommendations.`
      : 'Identify every food item in this photo, estimate total and per-item weight in grams, macros, missing nutrients, junk food status, homemade healthy recipe alternative, and online food app recommendations.',
  });

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: { parts },
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          foodName: { type: Type.STRING },
          detectedItems: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                estimatedGrams: { type: Type.NUMBER },
                calories: { type: Type.NUMBER },
              },
            },
          },
          estimatedWeightGrams: { type: Type.NUMBER },
          calories: { type: Type.NUMBER },
          proteinG: { type: Type.NUMBER },
          carbsG: { type: Type.NUMBER },
          fatG: { type: Type.NUMBER },
          fiberG: { type: Type.NUMBER },
          sugarG: { type: Type.NUMBER },
          glycemicImpact: { type: Type.STRING },
          isJunkFood: { type: Type.BOOLEAN },
          junkFoodWarning: { type: Type.STRING },
          missingNutrients: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          nutritionFixTip: { type: Type.STRING },
          homemadeAlternative: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              prepTime: { type: Type.STRING },
              calories: { type: Type.NUMBER },
              ingredients: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              steps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
          },
          onlineOrderHealthyPicks: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                appName: { type: Type.STRING },
                dishName: { type: Type.STRING },
                whyHealthy: { type: Type.STRING },
                estimatedCalories: { type: Type.NUMBER },
              },
            },
          },
        },
      },
    },
  });

  const text = (response.text ?? '{}').trim();
  return JSON.parse(text);
}

export async function estimateFoodWeightWithGemini(foodQuery: string, language: string) {
  const ai = getAiClient();
  const langName = resolveLanguageName(language);

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Estimate realistic portion weight in grams and nutritional breakdown for: "${foodQuery}". Respond in ${langName}.`,
    config: {
      systemInstruction: `You are a food weight and nutrition estimator. Return clean JSON in ${langName}.`,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          foodName: { type: Type.STRING },
          estimatedWeightGrams: { type: Type.NUMBER },
          calories: { type: Type.NUMBER },
          proteinG: { type: Type.NUMBER },
          carbsG: { type: Type.NUMBER },
          fatG: { type: Type.NUMBER },
          fiberG: { type: Type.NUMBER },
          isJunkFood: { type: Type.BOOLEAN },
          missingNutrients: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
      },
    },
  });

  const text = (response.text ?? '{}').trim();
  return JSON.parse(text);
}

export async function generatePersonalPlanWithGemini(profile: Record<string, unknown>, language: string) {
  const ai = getAiClient();
  const langName = resolveLanguageName(language);

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Create a personalized weekly, monthly, and yearly health, nutrition, and workout plan for this user profile: ${JSON.stringify(profile)}. Write all content in ${langName}.`,
    config: {
      systemInstruction: `You are Smart AI NutriVision planner. Build realistic Weekly, Monthly, and Yearly plans tailored to gender, age, weight, height, BMI, goal, activity level, and their 4 daily meal slots (Light Breakfast, Morning Breakfast, Lunch, Evening Snacks). Return JSON in ${langName}.`,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          dailyMealBlueprint: {
            type: Type.OBJECT,
            properties: {
              lightBreakfast: { type: Type.STRING },
              morningBreakfast: { type: Type.STRING },
              lunch: { type: Type.STRING },
              eveningSnacks: { type: Type.STRING },
            },
          },
          weeklyPlan: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                day: { type: Type.STRING },
                focus: { type: Type.STRING },
                mealsHighlight: { type: Type.STRING },
                workout: { type: Type.STRING },
                targetSteps: { type: Type.NUMBER },
              },
            },
          },
          monthlyPlan: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                weekLabel: { type: Type.STRING },
                milestone: { type: Type.STRING },
                nutritionFocus: { type: Type.STRING },
                expectedChange: { type: Type.STRING },
              },
            },
          },
          yearlyPlan: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                quarter: { type: Type.STRING },
                phaseName: { type: Type.STRING },
                goalFocus: { type: Type.STRING },
                healthCheckpoint: { type: Type.STRING },
              },
            },
          },
        },
      },
    },
  });

  const text = (response.text ?? '{}').trim();
  return JSON.parse(text);
}

export async function generateMoodCravingGuidance(params: {
  mood: string;
  cravingPreference: string;
  cyclePhase: string;
  language: string;
}) {
  const ai = getAiClient();
  const langName = resolveLanguageName(params.language);

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Mood: ${params.mood}. Craving preference: ${params.cravingPreference || 'both spicy and sweet'}. Cycle phase: ${params.cyclePhase}. Provide supportive hormone-nutrition insight plus 1 healthy spicy recipe and 1 healthy sweet recipe in ${langName}.`,
    config: {
      systemInstruction: `You are an empathetic women's health & nutritional psychiatrist assistant. Respond strictly in JSON in ${langName}.`,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          hormonalInsight: { type: Type.STRING },
          spicyRecommendation: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              whyItHelps: { type: Type.STRING },
              calories: { type: Type.NUMBER },
              ingredients: { type: Type.ARRAY, items: { type: Type.STRING } },
              steps: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
          },
          sweetRecommendation: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              whyItHelps: { type: Type.STRING },
              calories: { type: Type.NUMBER },
              ingredients: { type: Type.ARRAY, items: { type: Type.STRING } },
              steps: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
          },
        },
      },
    },
  });

  const text = (response.text ?? '{}').trim();
  return JSON.parse(text);
}
