export {
  calculateBMI,
  getBMICategory,
  calculateBMR,
  calculateTDEE,
  calculateTargetBurn,
  adjustTDEEForGoal,
  calculateMetabolicBurn,
  calculateNetCalories,
  getHoursElapsedToday,
  computeBiometrics,
  getGoalDisplay,
  getLocalDateKey,
  getLocalDayBoundsISO,
} from './fitness/metrics';
export type {
  Gender,
  ActivityLevel,
  FitnessGoal,
  BiometricInput,
  BMICategoryInfo,
  BiometricSnapshot,
} from './fitness/metrics';