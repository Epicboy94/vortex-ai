'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChefHat, Loader2, Crown, X, Sparkles, Leaf, Drumstick,
  BookOpen, Clock, Flame, UtensilsCrossed, AlertCircle, RotateCcw,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { awardXP, XP_REWARDS } from '@/lib/xp';
import { authedRequest, ApiError } from '@/lib/data/client-api';
import { getLocalDateKey } from '@/lib/fitness/metrics';

const cuisines = [
  { value: 'indian', label: 'Indian', emoji: '🇮🇳' },
  { value: 'chinese', label: 'Chinese', emoji: '🇨🇳' },
  { value: 'japanese', label: 'Japanese', emoji: '🇯🇵' },
  { value: 'italian', label: 'Italian', emoji: '🇮🇹' },
  { value: 'mexican', label: 'Mexican', emoji: '🇲🇽' },
  { value: 'mediterranean', label: 'Mediterranean', emoji: '🫒' },
  { value: 'american', label: 'American', emoji: '🇺🇸' },
  { value: 'thai', label: 'Thai', emoji: '🇹🇭' },
  { value: 'korean', label: 'Korean', emoji: '🇰🇷' },
  { value: 'vietnamese', label: 'Vietnamese', emoji: '🇻🇳' },
  { value: 'turkish', label: 'Turkish', emoji: '🇹🇷' },
  { value: 'greek', label: 'Greek', emoji: '🇬🇷' },
  { value: 'brazilian', label: 'Brazilian', emoji: '🇧🇷' },
  { value: 'middle_eastern', label: 'Middle Eastern', emoji: '🧆' },
  { value: 'african', label: 'African', emoji: '🌍' },
  { value: 'french', label: 'French', emoji: '🇫🇷' },
];

const nonVegTypes = [
  { value: 'chicken', label: 'Chicken', emoji: '🍗' },
  { value: 'eggs', label: 'Eggs', emoji: '🥚' },
  { value: 'prawn', label: 'Prawn', emoji: '🦐' },
  { value: 'fish', label: 'Fish', emoji: '🐟' },
  { value: 'pork', label: 'Pork', emoji: '🥓' },
  { value: 'steak', label: 'Steak', emoji: '🥩' },
  { value: 'beef', label: 'Beef', emoji: '🍖' },
  { value: 'lamb', label: 'Lamb', emoji: '🐑' },
];

interface MealItem {
  name: string;
  description: string;
  calories: number;
  ingredients: string[];
}

interface MealPlan {
  meals: {
    breakfast: MealItem;
    morning_snack: MealItem;
    lunch: MealItem;
    evening_snack: MealItem;
    dinner: MealItem;
  };
  totalCalories: number;
  nutritionTip: string;
}

interface Recipe {
  name: string;
  prepTime: string;
  cookTime: string;
  servings: number;
  calories: number;
  ingredients: string[];
  steps: string[];
  tips: string;
}

const DAILY_CAP = 2;

export default function MealPlannerPage() {
  const [hasAccess, setHasAccess] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [selectedCuisine, setSelectedCuisine] = useState('');
  const [dietType, setDietType] = useState<'veg' | 'nonveg'>('veg');
  const [selectedMeats, setSelectedMeats] = useState<string[]>([]);
  const [allergies, setAllergies] = useState<string[]>([]);
  const [allergyInput, setAllergyInput] = useState('');
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [mealPlan, setMealPlan] = useState<MealPlan | null>(null);
  const [regenCount, setRegenCount] = useState(0);

  const [showRecipe, setShowRecipe] = useState(false);
  const [recipeLoading, setRecipeLoading] = useState(false);
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [selectedDish, setSelectedDish] = useState('');

  useEffect(() => {
    const checkEntitlement = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;

        const { data: profile } = await supabase
          .from('profiles')
          .select('is_pro, trial_ends_at, meal_generations_today, meal_gen_date')
          .eq('user_id', user.id)
          .single();

        if (profile?.is_pro) {
          setHasAccess(true);
        } else if (profile?.trial_ends_at) {
          setHasAccess(new Date(profile.trial_ends_at) > new Date());
        } else {
          const trialEnd = new Date();
          trialEnd.setDate(trialEnd.getDate() + 3);
          await supabase
            .from('profiles')
            .update({ trial_ends_at: trialEnd.toISOString() })
            .eq('user_id', user.id);
          setHasAccess(true);
        }

        const today = getLocalDateKey();
        if (profile?.meal_gen_date === today) {
          setRegenCount(profile.meal_generations_today || 0);
        } else {
          await supabase
            .from('profiles')
            .update({ meal_generations_today: 0, meal_gen_date: today })
            .eq('user_id', user.id);
          setRegenCount(0);
        }
      } finally {
        setCheckingAccess(false);
      }
    };
    checkEntitlement();
  }, []);

  useEffect(() => {
    if (!showRecipe) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowRecipe(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showRecipe]);

  function toggleMeat(meat: string) {
    setSelectedMeats((prev) =>
      prev.includes(meat) ? prev.filter((m) => m !== meat) : [...prev, meat]
    );
  }

  function addAllergy() {
    const clean = allergyInput.trim();
    if (clean && !allergies.includes(clean) && allergies.length < 12) {
      setAllergies((prev) => [...prev, clean]);
      setAllergyInput('');
    }
  }

  async function generateMealPlan() {
    if (!selectedCuisine || regenCount >= DAILY_CAP || generating) return;
    setGenerating(true);
    setErrorMsg('');

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from('profiles')
        .select('tdee, weight, height, age, gender, fitness_goal')
        .eq('user_id', user.id)
        .single();

      const data = await authedRequest<MealPlan>('/api/ai/meal-plan', {
        body: {
          cuisine: selectedCuisine,
          dietType,
          meats: dietType === 'nonveg' ? selectedMeats : [],
          allergies,
          profile: profile || {},
        },
      });

      setMealPlan(data);
      const nextCount = regenCount + 1;
      setRegenCount(nextCount);

      const today = getLocalDateKey();
      await Promise.all([
        supabase
          .from('profiles')
          .update({ meal_generations_today: nextCount, meal_gen_date: today })
          .eq('user_id', user.id),
        awardXP(user.id, XP_REWARDS.GENERATE_MEAL),
        supabase.from('meal_plans').insert({
          user_id: user.id,
          cuisine: selectedCuisine,
          diet_type: dietType,
          allergies,
          plan: data,
        }),
      ]);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Could not generate a meal plan right now.'
      );
    } finally {
      setGenerating(false);
    }
  }

  async function generateRecipe(dishName: string) {
    if (!dishName) return;
    setSelectedDish(dishName);
    setShowRecipe(true);
    setRecipeLoading(true);
    setRecipe(null);

    try {
      const data = await authedRequest<Recipe>('/api/ai/recipe', {
        body: { dish: dishName, cuisine: selectedCuisine },
      });
      setRecipe(data);
    } catch {
      setRecipe(null);
    } finally {
      setRecipeLoading(false);
    }
  }

  if (checkingAccess) {
    return (
      <div className="max-w-4xl mx-auto space-y-4" aria-busy="true">
        <div className="h-14 rounded-xl bg-surface-800/80 animate-pulse" />
        <div className="h-64 rounded-xl bg-surface-800/80 animate-pulse" />
      </div>
    );
  }

  if (!hasAccess) {
    return (
      <div className="max-w-lg mx-auto text-center py-14">
        <div className="card !p-10">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center mx-auto mb-5">
            <Crown className="w-7 h-7 text-amber-400" />
          </div>
          <h1 className="text-2xl font-bold text-surface-50 mb-2">Your 3-Day Pro Trial Ended</h1>
          <p className="text-sm text-surface-300 mb-6 leading-relaxed">
            Unlock unlimited access to the 16-cuisine AI Meal Planner &amp; Recipe Studio by earning 2,000 XP or upgrading to Pro.
          </p>
          <p className="text-3xl font-bold gradient-text mb-1 tabular-nums">₹50</p>
          <p className="text-xs text-surface-400 mb-6">per month &middot; or free at 2,000 XP</p>
          <Link href="/dashboard/xp" className="btn-primary w-full !py-3">
            Earn Free Pro via XP
          </Link>
        </div>
      </div>
    );
  }

  const mealSlots = mealPlan?.meals
    ? [
        { key: 'breakfast', label: 'Breakfast', emoji: '🌅', data: mealPlan.meals.breakfast },
        { key: 'morning_snack', label: 'Morning Snack', emoji: '🍎', data: mealPlan.meals.morning_snack },
        { key: 'lunch', label: 'Lunch', emoji: '☀️', data: mealPlan.meals.lunch },
        { key: 'evening_snack', label: 'Evening Snack', emoji: '🥤', data: mealPlan.meals.evening_snack },
        { key: 'dinner', label: 'Dinner', emoji: '🌙', data: mealPlan.meals.dinner },
      ]
    : [];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <ChefHat className="w-6 h-6 text-brand-400" />
            <h1 className="text-2xl font-bold text-surface-50">Meal Planner</h1>
            <span className="px-2 py-0.5 rounded-full bg-brand-500 text-[11px] font-bold text-white flex items-center gap-1">
              <Crown className="w-3 h-3" /> PRO
            </span>
          </div>
          <p className="text-sm text-surface-400 tabular-nums">
            {DAILY_CAP - regenCount} generation{DAILY_CAP - regenCount !== 1 ? 's' : ''} remaining today.
          </p>
        </div>

        {mealPlan && (
          <button
            type="button"
            onClick={() => setMealPlan(null)}
            className="btn-secondary !py-2 !px-3.5 !text-xs"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Configure New Plan
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-danger/10 border border-danger/25 text-danger text-sm flex items-center gap-2" role="alert">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {!mealPlan ? (
        <div className="space-y-6">
          <div>
            <h2 className="text-sm font-semibold text-surface-200 mb-3">1. Select Cuisine</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {cuisines.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setSelectedCuisine(c.value)}
                  className={`card-interactive !p-3.5 text-center ${
                    selectedCuisine === c.value ? '!border-brand-500 !bg-brand-500/15' : ''
                  }`}
                >
                  <span className="text-2xl block mb-1">{c.emoji}</span>
                  <span className="text-xs font-semibold text-surface-100">{c.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-surface-200 mb-3">2. Dietary Preference</h2>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDietType('veg')}
                className={`card-interactive !p-4 flex items-center gap-3 ${
                  dietType === 'veg' ? '!border-teal-400 !bg-teal-500/10' : ''
                }`}
              >
                <Leaf className="w-5 h-5 text-teal-400 shrink-0" />
                <div className="text-left">
                  <p className="text-sm font-semibold text-surface-50">Vegetarian</p>
                  <p className="text-xs text-surface-400">Plant-forward &amp; dairy</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setDietType('nonveg')}
                className={`card-interactive !p-4 flex items-center gap-3 ${
                  dietType === 'nonveg' ? '!border-brand-500 !bg-brand-500/12' : ''
                }`}
              >
                <Drumstick className="w-5 h-5 text-brand-400 shrink-0" />
                <div className="text-left">
                  <p className="text-sm font-semibold text-surface-50">Non-Vegetarian</p>
                  <p className="text-xs text-surface-400">Filter exact proteins below</p>
                </div>
              </button>
            </div>
          </div>

          {dietType === 'nonveg' && (
            <div>
              <h2 className="text-sm font-semibold text-surface-200 mb-3">Preferred Proteins</h2>
              <div className="flex flex-wrap gap-2">
                {nonVegTypes.map((m) => {
                  const selected = selectedMeats.includes(m.value);
                  return (
                    <button
                      key={m.value}
                      type="button"
                      onClick={() => toggleMeat(m.value)}
                      className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                        selected
                          ? 'bg-brand-500/15 border-brand-500 text-brand-200'
                          : 'bg-surface-900 border-white/10 text-surface-300 hover:border-white/25'
                      }`}
                    >
                      {m.emoji} {m.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <h2 className="text-sm font-semibold text-surface-200 mb-3">3. Allergies &amp; Exclusions</h2>
            <div className="flex gap-2 mb-3">
              <label htmlFor="allergy-input" className="sr-only">Add allergy to exclude</label>
              <input
                id="allergy-input"
                type="text"
                value={allergyInput}
                onChange={(e) => setAllergyInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addAllergy();
                  }
                }}
                className="input-field flex-1"
                placeholder="e.g. peanuts, shellfish, lactose"
                maxLength={40}
              />
              <button type="button" onClick={addAllergy} className="btn-secondary !px-4">
                Add
              </button>
            </div>
            {allergies.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {allergies.map((a) => (
                  <span key={a} className="tag">
                    {a}
                    <button
                      type="button"
                      onClick={() => setAllergies((prev) => prev.filter((item) => item !== a))}
                      aria-label={`Remove ${a}`}
                    >
                      &times;
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={generateMealPlan}
            disabled={!selectedCuisine || generating || regenCount >= DAILY_CAP}
            className="btn-primary w-full !py-3.5 disabled:opacity-50"
          >
            {generating ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" /> Crafting daily menu...
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" /> Generate Daily Meal Plan
              </>
            )}
          </button>
        </div>
      ) : (
        <motion.div className="space-y-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <div className="card flex items-center justify-between">
            <div>
              <p className="text-xs text-surface-400">Planned Daily Energy</p>
              <p className="text-2xl font-bold text-surface-50 tabular-nums">
                {mealPlan.totalCalories} kcal
              </p>
            </div>
            <span className="text-xs font-mono uppercase px-3 py-1 rounded-full bg-brand-500/15 border border-brand-500/25 text-brand-300">
              {selectedCuisine} &middot; {dietType}
            </span>
          </div>

          {mealSlots.map((slot) => (
            <div key={slot.key} className="card !p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span>{slot.emoji}</span>
                    <span className="text-xs font-semibold uppercase tracking-wider text-surface-400">
                      {slot.label}
                    </span>
                    <span className="text-xs font-mono text-brand-400 tabular-nums">
                      &middot; {slot.data?.calories || 0} kcal
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-surface-50 mb-1">{slot.data?.name}</h3>
                  <p className="text-sm text-surface-300 leading-relaxed mb-3">
                    {slot.data?.description}
                  </p>
                  {slot.data?.ingredients?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {slot.data.ingredients.map((ing) => (
                        <span
                          key={ing}
                          className="text-[11px] px-2 py-0.5 rounded-md bg-surface-900 border border-white/8 text-surface-300"
                        >
                          {ing}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => generateRecipe(slot.data?.name || '')}
                  className="shrink-0 btn-secondary !py-2 !px-3 !text-xs"
                >
                  <BookOpen className="w-3.5 h-3.5" /> Recipe
                </button>
              </div>
            </div>
          ))}

          {mealPlan.nutritionTip && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 leading-relaxed">
              <strong>Nutritionist Note:</strong> {mealPlan.nutritionTip}
            </div>
          )}
        </motion.div>
      )}

      {/* Accessible Recipe Modal */}
      <AnimatePresence>
        {showRecipe && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="dialog"
            aria-modal="true"
            aria-label={`Recipe for ${selectedDish}`}
          >
            <div
              className="absolute inset-0 bg-black/75 backdrop-blur-sm"
              onClick={() => setShowRecipe(false)}
            />
            <motion.div
              className="relative w-full max-w-lg max-h-[82vh] overflow-y-auto card !p-6 bg-surface-900"
              initial={{ scale: 0.94, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.94, y: 16 }}
            >
              <button
                type="button"
                onClick={() => setShowRecipe(false)}
                className="absolute top-4 right-4 p-1.5 rounded-lg text-surface-400 hover:text-white hover:bg-white/5"
                aria-label="Close recipe modal"
              >
                <X className="w-5 h-5" />
              </button>

              {recipeLoading ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Loader2 className="w-7 h-7 animate-spin text-brand-400 mb-3" />
                  <p className="text-sm text-surface-300">Writing recipe for {selectedDish}...</p>
                </div>
              ) : recipe ? (
                <div className="space-y-5 pr-2">
                  <div>
                    <h2 className="text-lg font-bold text-surface-50 pr-6 mb-2">{recipe.name}</h2>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-surface-400 font-mono tabular-nums">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" /> Prep {recipe.prepTime}
                      </span>
                      <span className="flex items-center gap-1">
                        <Flame className="w-3.5 h-3.5" /> Cook {recipe.cookTime}
                      </span>
                      <span className="flex items-center gap-1">
                        <UtensilsCrossed className="w-3.5 h-3.5" /> {recipe.servings} serving
                        {recipe.servings !== 1 ? 's' : ''}
                      </span>
                      <span className="text-brand-400 font-bold">{recipe.calories} kcal</span>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-surface-100 mb-2">Ingredients</h3>
                    <ul className="space-y-1.5">
                      {recipe.ingredients?.map((ing, i) => (
                        <li key={i} className="text-sm text-surface-300 flex items-start gap-2">
                          <span className="text-brand-400">&bull;</span>
                          <span>{ing}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-surface-100 mb-2">Method</h3>
                    <ol className="space-y-2.5">
                      {recipe.steps?.map((step, i) => (
                        <li key={i} className="text-sm text-surface-300 flex items-start gap-3">
                          <span className="w-5 h-5 rounded-full bg-brand-500/20 text-brand-300 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                            {i + 1}
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>

                  {recipe.tips && (
                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-200">
                      <strong>Chef&apos;s Note:</strong> {recipe.tips}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-surface-400 text-center py-8">
                  Could not load the recipe. Please try again.
                </p>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}