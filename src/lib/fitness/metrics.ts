export type Gender = 'male' | 'female';
export type ActivityLevel =
  | 'sedentary'
  | 'light'
  | 'moderate'
  | 'active'
  | 'very_active';
export type FitnessGoal = 'lose_weight' | 'be_healthy' | 'build_muscle';

export interface BiometricInput {
  weightKg: number;
  heightCm: number;
  age: number;
  gender: Gender | string;
  activityLevel: ActivityLevel | string;
  fitnessGoal: FitnessGoal | string;
}

export interface BMICategoryInfo {
  label: string;
  color: string;
  description: string;
}

export interface BiometricSnapshot {
  bmi: number;
  bmiCategory: BMICategoryInfo;
  bmr: number;
  baseTdee: number;
  dailyTargetCalories: number;
}

const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

const GOAL_CALORIE_OFFSET: Record<FitnessGoal, number> = {
  lose_weight: -500,
  be_healthy: 0,
  build_muscle: 300,
};

const GOAL_LABELS: Record<FitnessGoal, { label: string; badge: string }> = {
  lose_weight: { label: 'Lose Weight', badge: 'Fat Loss Deficit' },
  be_healthy: { label: 'Be Healthy', badge: 'Balanced Maintenance' },
  build_muscle: { label: 'Build Muscle', badge: 'Lean Hypertrophy Surplus' },
};

/**
 * Computes Body Mass Index rounded to one decimal place.
 */
export function calculateBMI(weightKg: number, heightCm: number): number {
  if (weightKg <= 0 || heightCm <= 0) return 0;
  const heightM = heightCm / 100;
  return Math.round((weightKg / (heightM * heightM)) * 10) / 10;
}

/**
 * Classifies BMI according to standard WHO adult thresholds.
 */
export function getBMICategory(bmi: number): BMICategoryInfo {
  if (bmi < 18.5) {
    return {
      label: 'Underweight',
      color: '#60a5fa',
      description: 'Below optimal weight range. Focus on nutrient-dense calories and progressive strength work.',
    };
  }
  if (bmi < 25) {
    return {
      label: 'Healthy Range',
      color: '#34d399',
      description: 'Optimal body composition range. Keep consistent training and balanced macros.',
    };
  }
  if (bmi < 30) {
    return {
      label: 'Overweight',
      color: '#fbbf24',
      description: 'Slightly above baseline. A modest 300-500 kcal deficit and regular movement helps steadily.',
    };
  }
  if (bmi < 35) {
    return {
      label: 'Obese Class I',
      color: '#f97316',
      description: 'Elevated metabolic load. Prioritize low-impact cardio, protein intake, and sustainable habits.',
    };
  }
  if (bmi < 40) {
    return {
      label: 'Obese Class II',
      color: '#ef4444',
      description: 'High risk tier. Consider consulting a healthcare professional alongside structured nutrition.',
    };
  }
  return {
    label: 'Obese Class III',
    color: '#dc2626',
    description: 'Very high risk tier. Seek medical guidance before beginning high-intensity exercise.',
  };
}

/**
 * Basal Metabolic Rate via Mifflin-St Jeor equation.
 */
export function calculateBMR(
  weightKg: number,
  heightCm: number,
  age: number,
  gender: string
): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return Math.round(gender === 'male' ? base + 5 : base - 161);
}

/**
 * Total Daily Energy Expenditure derived from BMR and activity factor.
 */
export function calculateTDEE(bmr: number, activityLevel: string): number {
  const factor = ACTIVITY_MULTIPLIERS[activityLevel as ActivityLevel] ?? 1.2;
  return Math.round(bmr * factor);
}

/**
 * Adjusts maintenance TDEE to match the user's selected fitness goal.
 */
export function adjustTDEEForGoal(tdee: number, goal: string): number {
  const offset = GOAL_CALORIE_OFFSET[goal as FitnessGoal] ?? 0;
  return Math.max(1200, Math.round(tdee + offset));
}

export function getGoalDisplay(goal?: string | null): { label: string; badge: string } {
  return GOAL_LABELS[(goal as FitnessGoal) ?? 'be_healthy'] ?? GOAL_LABELS.be_healthy;
}

/**
 * Deep biometric calculation interface: computes BMI, category, BMR,
 * maintenance TDEE, and goal-adjusted daily target in one place.
 */
export function computeBiometrics(input: BiometricInput): BiometricSnapshot {
  const bmi = calculateBMI(input.weightKg, input.heightCm);
  const bmiCategory = getBMICategory(bmi);
  const bmr = calculateBMR(input.weightKg, input.heightCm, input.age, input.gender);
  const baseTdee = calculateTDEE(bmr, input.activityLevel);
  const dailyTargetCalories = adjustTDEEForGoal(baseTdee, input.fitnessGoal);

  return {
    bmi,
    bmiCategory,
    bmr,
    baseTdee,
    dailyTargetCalories,
  };
}

export function calculateTargetBurn(calorieIntake: number): number {
  return Math.round(Math.max(0, calorieIntake) * 0.5);
}

export function calculateMetabolicBurn(bmr: number, hoursElapsed: number): number {
  return Math.round((bmr / 24) * Math.max(0, Math.min(24, hoursElapsed)));
}

export function calculateNetCalories(
  caloriesEaten: number,
  workoutBurn: number,
  bmr: number,
  hoursElapsed: number
): number {
  return Math.round(caloriesEaten - workoutBurn - calculateMetabolicBurn(bmr, hoursElapsed));
}

export function getHoursElapsedToday(): number {
  const now = new Date();
  return now.getHours() + now.getMinutes() / 60;
}

/**
 * Returns local calendar YYYY-MM-DD so client queries align with the user's clock.
 */
export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getLocalDayBoundsISO(date: Date = new Date()): { startISO: string; endISO: string } {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
  const end = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
  return { startISO: start.toISOString(), endISO: end.toISOString() };
}