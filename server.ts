import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  db,
  hashPassword,
  verifyPassword,
  createSession,
  getUserByToken,
} from './src/server/db.ts';
import {
  analyzeFoodWithGemini,
  estimateFoodWeightWithGemini,
  generatePersonalPlanWithGemini,
  generateMoodCravingGuidance,
} from './src/server/gemini.ts';

interface AuthRequest extends Request {
  user?: {
    id: string;
    name: string;
    email: string;
    language: string;
  };
}

function isValidDateStr(d: unknown): d is string {
  return typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
}

function getTodayDateStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+([a-f0-9]+)$/i);
  if (!match) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const user = getUserByToken(match[1]);
  if (!user) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.user = user;
  next();
}

function getProfileForUser(userId: string) {
  return db.prepare(`SELECT * FROM profiles WHERE user_id = ?`).get(userId);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Register
  app.post('/api/auth/register', (req, res) => {
    try {
      const { name, email, password, language } = req.body ?? {};
      if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
        res.status(400).json({ error: 'Please enter a valid name (2-80 characters).' });
        return;
      }
      if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
        res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
        return;
      }

      const normalizedEmail = email.trim().toLowerCase();
      const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(normalizedEmail);
      if (existing) {
        res.status(409).json({ error: 'An account with this email already exists. Please log in.' });
        return;
      }

      const userId = crypto.randomUUID();
      const { hash, salt } = hashPassword(password);
      const now = new Date().toISOString();
      const lang = typeof language === 'string' && language.trim() ? language.trim() : 'en';

      db.prepare(
        `INSERT INTO users (id, name, email, password_hash, password_salt, language, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(userId, name.trim(), normalizedEmail, hash, salt, lang, now);

      db.prepare(
        `INSERT INTO profiles (user_id, updated_at) VALUES (?, ?)`
      ).run(userId, now);

      const token = createSession(userId);
      const profile = getProfileForUser(userId);

      res.status(201).json({
        token,
        user: { id: userId, name: name.trim(), email: normalizedEmail, language: lang },
        profile,
      });
    } catch (err) {
      console.error('Register error:', err);
      res.status(500).json({ error: 'Registration failed. Please try again.' });
    }
  });

  // Login
  app.post('/api/auth/login', (req, res) => {
    try {
      const { email, password } = req.body ?? {};
      if (typeof email !== 'string' || typeof password !== 'string') {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const normalizedEmail = email.trim().toLowerCase();
      const user = db
        .prepare(`SELECT id, name, email, password_hash, password_salt, language FROM users WHERE email = ?`)
        .get(normalizedEmail) as
        | { id: string; name: string; email: string; password_hash: string; password_salt: string; language: string }
        | undefined;

      if (!user || !verifyPassword(password, user.password_hash, user.password_salt)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const token = createSession(user.id);
      const profile = getProfileForUser(user.id);

      res.json({
        token,
        user: { id: user.id, name: user.name, email: user.email, language: user.language },
        profile,
      });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Sign-in failed. Please try again.' });
    }
  });

  // Logout
  app.post('/api/auth/logout', (req, res) => {
    const authHeader = req.headers.authorization || '';
    const match = authHeader.match(/^Bearer\s+([a-f0-9]+)$/i);
    if (match) {
      db.prepare(`DELETE FROM sessions WHERE token = ?`).run(match[1]);
    }
    res.json({ ok: true });
  });

  // Current user + profile
  app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
    const user = req.user!;
    const profile = getProfileForUser(user.id);
    res.json({ user, profile });
  });

  // Update language
  app.put('/api/language', requireAuth, (req: AuthRequest, res) => {
    const { language } = req.body ?? {};
    const allowed = ['en', 'hi', 'kn', 'ta', 'te', 'ml', 'es', 'fr', 'ar', 'zh', 'ja', 'de'];
    if (typeof language !== 'string' || !allowed.includes(language)) {
      res.status(400).json({ error: 'Unsupported language code.' });
      return;
    }
    db.prepare(`UPDATE users SET language = ? WHERE id = ?`).run(language, req.user!.id);
    res.json({ ok: true, language });
  });

  // Update profile
  app.put('/api/profile', requireAuth, (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const body = req.body ?? {};
      const gender = body.gender === 'male' ? 'male' : 'female';
      const age = Math.min(110, Math.max(10, Number(body.age) || 28));
      const weightKg = Math.min(300, Math.max(25, Number(body.weight_kg) || 64));
      const heightCm = Math.min(250, Math.max(90, Number(body.height_cm) || 165));
      const goal = typeof body.goal === 'string' && body.goal.trim() ? body.goal.trim() : 'weight_loss';
      const activityLevel =
        typeof body.activity_level === 'string' && body.activity_level.trim()
          ? body.activity_level.trim()
          : 'moderate';
      const lightBreakfast = String(body.light_breakfast_pref ?? '').slice(0, 300);
      const morningBreakfast = String(body.morning_breakfast_pref ?? '').slice(0, 300);
      const lunch = String(body.lunch_pref ?? '').slice(0, 300);
      const eveningSnack = String(body.evening_snack_pref ?? '').slice(0, 300);
      const isDiabetic = body.is_diabetic ? 1 : 0;
      const isPostPregnancy = body.is_post_pregnancy ? 1 : 0;
      const onboardingComplete = body.onboarding_complete ? 1 : 0;
      const now = new Date().toISOString();

      db.prepare(
        `INSERT INTO profiles (
          user_id, gender, age, weight_kg, height_cm, goal, activity_level,
          light_breakfast_pref, morning_breakfast_pref, lunch_pref, evening_snack_pref,
          is_diabetic, is_post_pregnancy, onboarding_complete, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET
          gender = excluded.gender,
          age = excluded.age,
          weight_kg = excluded.weight_kg,
          height_cm = excluded.height_cm,
          goal = excluded.goal,
          activity_level = excluded.activity_level,
          light_breakfast_pref = excluded.light_breakfast_pref,
          morning_breakfast_pref = excluded.morning_breakfast_pref,
          lunch_pref = excluded.lunch_pref,
          evening_snack_pref = excluded.evening_snack_pref,
          is_diabetic = excluded.is_diabetic,
          is_post_pregnancy = excluded.is_post_pregnancy,
          onboarding_complete = excluded.onboarding_complete,
          updated_at = excluded.updated_at`
      ).run(
        userId,
        gender,
        age,
        weightKg,
        heightCm,
        goal,
        activityLevel,
        lightBreakfast,
        morningBreakfast,
        lunch,
        eveningSnack,
        isDiabetic,
        isPostPregnancy,
        onboardingComplete,
        now
      );

      if (typeof body.language === 'string' && body.language.trim()) {
        db.prepare(`UPDATE users SET language = ? WHERE id = ?`).run(body.language.trim(), userId);
      }

      // Record weight for today in daily_logs so weight history tracks seamlessly
      const today = getTodayDateStr();
      db.prepare(
        `INSERT INTO daily_logs (id, user_id, log_date, weight_kg, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(user_id, log_date) DO UPDATE SET weight_kg = excluded.weight_kg, updated_at = excluded.updated_at`
      ).run(crypto.randomUUID(), userId, today, weightKg, now);

      const updatedUser = db.prepare(`SELECT id, name, email, language FROM users WHERE id = ?`).get(userId);
      const updatedProfile = getProfileForUser(userId);
      res.json({ user: updatedUser, profile: updatedProfile });
    } catch (err) {
      console.error('Profile update error:', err);
      res.status(500).json({ error: 'Could not save profile.' });
    }
  });

  // Get daily log + meals + scans for a specific date
  app.get('/api/daily/:date', requireAuth, (req: AuthRequest, res) => {
    const { date } = req.params;
    if (!isValidDateStr(date)) {
      res.status(400).json({ error: 'Invalid date format. Use YYYY-MM-DD.' });
      return;
    }
    const userId = req.user!.id;
    const dailyLog = db
      .prepare(`SELECT * FROM daily_logs WHERE user_id = ? AND log_date = ?`)
      .get(userId, date);
    const meals = db
      .prepare(`SELECT * FROM meal_entries WHERE user_id = ? AND log_date = ? ORDER BY created_at ASC`)
      .all(userId, date);
    const scans = db
      .prepare(`SELECT * FROM food_scans WHERE user_id = ? AND log_date = ? ORDER BY created_at DESC`)
      .all(userId, date);

    res.json({
      date,
      dailyLog: dailyLog || {
        log_date: date,
        steps: 0,
        workout_calories: 0,
        water_glasses: 0,
        weight_kg: null,
        mood: '',
        craving_preference: '',
        glucose_fasting: null,
        glucose_post_meal: null,
        notes: '',
      },
      meals,
      scans,
    });
  });

  // Upsert daily metrics (steps, workout calories, water, mood, glucose, weight)
  app.put('/api/daily/:date', requireAuth, (req: AuthRequest, res) => {
    try {
      const { date } = req.params;
      if (!isValidDateStr(date)) {
        res.status(400).json({ error: 'Invalid date format.' });
        return;
      }
      const userId = req.user!.id;
      const existing = db
        .prepare(`SELECT * FROM daily_logs WHERE user_id = ? AND log_date = ?`)
        .get(userId, date) as Record<string, unknown> | undefined;

      const body = req.body ?? {};
      const steps =
        body.steps !== undefined ? Math.max(0, Math.min(150000, Math.round(Number(body.steps) || 0))) : Number(existing?.steps ?? 0);
      const workoutCalories =
        body.workout_calories !== undefined
          ? Math.max(0, Math.min(10000, Math.round(Number(body.workout_calories) || 0)))
          : Number(existing?.workout_calories ?? 0);
      const waterGlasses =
        body.water_glasses !== undefined
          ? Math.max(0, Math.min(40, Math.round(Number(body.water_glasses) || 0)))
          : Number(existing?.water_glasses ?? 0);
      const weightKg =
        body.weight_kg !== undefined && body.weight_kg !== null
          ? Math.max(25, Math.min(300, Number(body.weight_kg)))
          : (existing?.weight_kg as number | null) ?? null;
      const mood = body.mood !== undefined ? String(body.mood).slice(0, 60) : String(existing?.mood ?? '');
      const cravingPreference =
        body.craving_preference !== undefined
          ? String(body.craving_preference).slice(0, 20)
          : String(existing?.craving_preference ?? '');
      const glucoseFasting =
        body.glucose_fasting !== undefined && body.glucose_fasting !== null && body.glucose_fasting !== ''
          ? Math.max(30, Math.min(600, Number(body.glucose_fasting)))
          : (existing?.glucose_fasting as number | null) ?? null;
      const glucosePostMeal =
        body.glucose_post_meal !== undefined && body.glucose_post_meal !== null && body.glucose_post_meal !== ''
          ? Math.max(30, Math.min(600, Number(body.glucose_post_meal)))
          : (existing?.glucose_post_meal as number | null) ?? null;
      const notes = body.notes !== undefined ? String(body.notes).slice(0, 500) : String(existing?.notes ?? '');
      const now = new Date().toISOString();

      db.prepare(
        `INSERT INTO daily_logs (
          id, user_id, log_date, steps, workout_calories, water_glasses, weight_kg,
          mood, craving_preference, glucose_fasting, glucose_post_meal, notes, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id, log_date) DO UPDATE SET
          steps = excluded.steps,
          workout_calories = excluded.workout_calories,
          water_glasses = excluded.water_glasses,
          weight_kg = excluded.weight_kg,
          mood = excluded.mood,
          craving_preference = excluded.craving_preference,
          glucose_fasting = excluded.glucose_fasting,
          glucose_post_meal = excluded.glucose_post_meal,
          notes = excluded.notes,
          updated_at = excluded.updated_at`
      ).run(
        typeof existing?.id === 'string' ? existing.id : crypto.randomUUID(),
        userId,
        date,
        steps,
        workoutCalories,
        waterGlasses,
        weightKg,
        mood,
        cravingPreference,
        glucoseFasting,
        glucosePostMeal,
        notes,
        now
      );

      if (weightKg !== null && date === getTodayDateStr()) {
        db.prepare(`UPDATE profiles SET weight_kg = ?, updated_at = ? WHERE user_id = ?`).run(weightKg, now, userId);
      }

      const updated = db
        .prepare(`SELECT * FROM daily_logs WHERE user_id = ? AND log_date = ?`)
        .get(userId, date);
      res.json({ dailyLog: updated });
    } catch (err) {
      console.error('Daily update error:', err);
      res.status(500).json({ error: 'Could not save daily log.' });
    }
  });

  // Add meal entry
  app.post('/api/meals', requireAuth, (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const body = req.body ?? {};
      const logDate = isValidDateStr(body.log_date) ? body.log_date : getTodayDateStr();
      const validSlots = ['light_breakfast', 'morning_breakfast', 'lunch', 'evening_snack', 'dinner'];
      const mealSlot = validSlots.includes(body.meal_slot) ? body.meal_slot : 'morning_breakfast';
      const foodName = String(body.food_name ?? '').trim().slice(0, 140);
      if (!foodName) {
        res.status(400).json({ error: 'Food name is required.' });
        return;
      }

      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      const missingJson = JSON.stringify(Array.isArray(body.missing_nutrients) ? body.missing_nutrients.slice(0, 8) : []);

      db.prepare(
        `INSERT INTO meal_entries (
          id, user_id, log_date, meal_slot, food_name, weight_grams, calories,
          protein_g, carbs_g, fat_g, fiber_g, is_junk, missing_nutrients, source, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        userId,
        logDate,
        mealSlot,
        foodName,
        Math.max(0, Number(body.weight_grams) || 0),
        Math.max(0, Number(body.calories) || 0),
        Math.max(0, Number(body.protein_g) || 0),
        Math.max(0, Number(body.carbs_g) || 0),
        Math.max(0, Number(body.fat_g) || 0),
        Math.max(0, Number(body.fiber_g) || 0),
        body.is_junk ? 1 : 0,
        missingJson,
        typeof body.source === 'string' ? body.source.slice(0, 20) : 'manual',
        now
      );

      const entry = db.prepare(`SELECT * FROM meal_entries WHERE id = ?`).get(id);
      res.status(201).json({ meal: entry });
    } catch (err) {
      console.error('Add meal error:', err);
      res.status(500).json({ error: 'Failed to log meal.' });
    }
  });

  // Delete meal entry
  app.delete('/api/meals/:id', requireAuth, (req: AuthRequest, res) => {
    const result = db
      .prepare(`DELETE FROM meal_entries WHERE id = ? AND user_id = ?`)
      .run(req.params.id, req.user!.id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Meal entry not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // History for Weekly/Monthly Dashboard & Daily History Archive
  app.get('/api/history', requireAuth, (req: AuthRequest, res) => {
    const userId = req.user!.id;
    const days = Math.min(90, Math.max(7, Number(req.query.days) || 30));
    const startDate = new Date(Date.now() - (days - 1) * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const dailyLogs = db
      .prepare(`SELECT * FROM daily_logs WHERE user_id = ? AND log_date >= ? ORDER BY log_date DESC`)
      .all(userId, startDate);

    const mealSummaries = db
      .prepare(
        `SELECT log_date,
                COUNT(*) AS meal_count,
                COALESCE(SUM(calories), 0) AS total_calories,
                COALESCE(SUM(protein_g), 0) AS total_protein,
                COALESCE(SUM(carbs_g), 0) AS total_carbs,
                COALESCE(SUM(fat_g), 0) AS total_fat,
                COALESCE(SUM(fiber_g), 0) AS total_fiber,
                COALESCE(SUM(is_junk), 0) AS junk_count
         FROM meal_entries
         WHERE user_id = ? AND log_date >= ?
         GROUP BY log_date
         ORDER BY log_date DESC`
      )
      .all(userId, startDate);

    const recentScans = db
      .prepare(`SELECT * FROM food_scans WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`)
      .all(userId);

    const allMeals = db
      .prepare(`SELECT * FROM meal_entries WHERE user_id = ? AND log_date >= ? ORDER BY log_date DESC, created_at ASC`)
      .all(userId, startDate);

    res.json({
      days,
      dailyLogs,
      mealSummaries,
      recentScans,
      allMeals,
    });
  });

  // Menstrual Cycle Tracking
  app.get('/api/cycles', requireAuth, (req: AuthRequest, res) => {
    const cycles = db
      .prepare(`SELECT * FROM cycle_logs WHERE user_id = ? ORDER BY start_date DESC LIMIT 24`)
      .all(req.user!.id);
    res.json({ cycles });
  });

  app.post('/api/cycles', requireAuth, (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const body = req.body ?? {};
      if (!isValidDateStr(body.start_date)) {
        res.status(400).json({ error: 'Valid start_date (YYYY-MM-DD) is required.' });
        return;
      }
      const id = crypto.randomUUID();
      const cycleLength = Math.min(45, Math.max(20, Number(body.cycle_length_days) || 28));
      const periodLength = Math.min(12, Math.max(2, Number(body.period_length_days) || 5));
      const symptoms = JSON.stringify(Array.isArray(body.symptoms) ? body.symptoms.slice(0, 12) : []);
      const mood = String(body.mood ?? '').slice(0, 60);
      const notes = String(body.notes ?? '').slice(0, 400);
      const now = new Date().toISOString();

      db.prepare(
        `INSERT INTO cycle_logs (id, user_id, start_date, cycle_length_days, period_length_days, symptoms, mood, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(id, userId, body.start_date, cycleLength, periodLength, symptoms, mood, notes, now);

      const cycle = db.prepare(`SELECT * FROM cycle_logs WHERE id = ?`).get(id);
      res.status(201).json({ cycle });
    } catch (err) {
      console.error('Cycle log error:', err);
      res.status(500).json({ error: 'Failed to log menstrual cycle.' });
    }
  });

  app.delete('/api/cycles/:id', requireAuth, (req: AuthRequest, res) => {
    const result = db
      .prepare(`DELETE FROM cycle_logs WHERE id = ? AND user_id = ?`)
      .run(req.params.id, req.user!.id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Cycle record not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // Get saved personal plan
  app.get('/api/plan', requireAuth, (req: AuthRequest, res) => {
    const row = db
      .prepare(`SELECT plan_json, updated_at FROM personal_plans WHERE user_id = ?`)
      .get(req.user!.id) as { plan_json: string; updated_at: string } | undefined;
    if (!row) {
      res.json({ plan: null });
      return;
    }
    res.json({ plan: JSON.parse(row.plan_json), updatedAt: row.updated_at });
  });

  // Gemini AI: Scan Food (Image or Description)
  app.post('/api/ai/scan-food', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const { imageBase64, mimeType, description, language, logDate } = req.body ?? {};
      if (!imageBase64 && (!description || typeof description !== 'string' || !description.trim())) {
        res.status(400).json({ error: 'Please capture/upload a food photo or enter a meal description.' });
        return;
      }

      const profile = getProfileForUser(userId) as Record<string, unknown> | undefined;
      const analysis = await analyzeFoodWithGemini({
        imageBase64: typeof imageBase64 === 'string' ? imageBase64 : undefined,
        mimeType: typeof mimeType === 'string' ? mimeType : undefined,
        description: typeof description === 'string' ? description : undefined,
        language: typeof language === 'string' ? language : req.user!.language,
        userGoal: String(profile?.goal || 'weight_loss'),
        isDiabetic: Boolean(profile?.is_diabetic),
        isPostPregnancy: Boolean(profile?.is_post_pregnancy),
      });

      const scanId = crypto.randomUUID();
      const targetDate = isValidDateStr(logDate) ? logDate : getTodayDateStr();
      const now = new Date().toISOString();

      db.prepare(
        `INSERT INTO food_scans (
          id, user_id, log_date, food_name, estimated_weight_g, calories, protein_g, carbs_g,
          fat_g, fiber_g, is_junk, junk_warning, missing_nutrients, homemade_alternative,
          online_order_recs, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        scanId,
        userId,
        targetDate,
        String(analysis.foodName || 'Scanned Meal'),
        Number(analysis.estimatedWeightGrams) || 0,
        Number(analysis.calories) || 0,
        Number(analysis.proteinG) || 0,
        Number(analysis.carbsG) || 0,
        Number(analysis.fatG) || 0,
        Number(analysis.fiberG) || 0,
        analysis.isJunkFood ? 1 : 0,
        String(analysis.junkFoodWarning || ''),
        JSON.stringify(analysis.missingNutrients || []),
        JSON.stringify(analysis.homemadeAlternative || {}),
        JSON.stringify(analysis.onlineOrderHealthyPicks || []),
        now
      );

      res.json({ scanId, analysis });
    } catch (err: unknown) {
      console.error('AI food scan error:', err);
      const message = err instanceof Error ? err.message : 'AI food analysis failed.';
      res.status(502).json({ error: message });
    }
  });

  // Gemini AI: Quick Food Weight & Macro Estimator
  app.post('/api/ai/estimate-food', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { query, language } = req.body ?? {};
      if (typeof query !== 'string' || !query.trim()) {
        res.status(400).json({ error: 'Please describe the food and portion.' });
        return;
      }
      const estimate = await estimateFoodWeightWithGemini(
        query.trim(),
        typeof language === 'string' ? language : req.user!.language
      );
      res.json({ estimate });
    } catch (err: unknown) {
      console.error('AI estimate error:', err);
      const message = err instanceof Error ? err.message : 'Failed to estimate food weight.';
      res.status(502).json({ error: message });
    }
  });

  // Gemini AI: Generate Weekly / Monthly / Yearly Personal Plan
  app.post('/api/ai/personal-plan', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const profile = getProfileForUser(userId) as Record<string, unknown> | undefined;
      if (!profile) {
        res.status(400).json({ error: 'Complete your profile first.' });
        return;
      }
      const lang = typeof req.body?.language === 'string' ? req.body.language : req.user!.language;
      const plan = await generatePersonalPlanWithGemini(profile, lang);
      const now = new Date().toISOString();

      db.prepare(
        `INSERT INTO personal_plans (user_id, plan_json, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET plan_json = excluded.plan_json, updated_at = excluded.updated_at`
      ).run(userId, JSON.stringify(plan), now);

      res.json({ plan, updatedAt: now });
    } catch (err: unknown) {
      console.error('AI personal plan error:', err);
      const message = err instanceof Error ? err.message : 'Failed to generate personal plan.';
      res.status(502).json({ error: message });
    }
  });

  // Gemini AI: Mood Swings & Spicy/Sweet Healthy Recommendations
  app.post('/api/ai/mood-craving', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { mood, cravingPreference, cyclePhase, language } = req.body ?? {};
      if (typeof mood !== 'string' || !mood.trim()) {
        res.status(400).json({ error: 'Please select your current mood.' });
        return;
      }
      const result = await generateMoodCravingGuidance({
        mood: mood.trim(),
        cravingPreference: typeof cravingPreference === 'string' ? cravingPreference : 'both',
        cyclePhase: typeof cyclePhase === 'string' ? cyclePhase : 'Follicular',
        language: typeof language === 'string' ? language : req.user!.language,
      });
      res.json({ guidance: result });
    } catch (err: unknown) {
      console.error('AI mood craving error:', err);
      const message = err instanceof Error ? err.message : 'Failed to generate mood guidance.';
      res.status(502).json({ error: message });
    }
  });

  // Vite Dev Middleware or Production Static Files
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Smart AI NutriVision server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
