import { createCatalogUseCases } from './catalog';
import type { CatalogUseCases } from './catalog';
import { createSerialRunner, memoryDeviceStorage } from './context';
import type { AppPorts } from './context';
import { createCompanionUseCases } from './companion';
import type { CompanionUseCases } from './companion';
import { createDataUseCases } from './data';
import { createHomeUseCases } from './home';
import type { HomeUseCases } from './home';
import type { DataUseCases } from './data';
import { createFridgeUseCases } from './fridge';
import type { FridgeUseCases } from './fridge';
import { createPlanUseCases } from './plan';
import type { PlanUseCases } from './plan';
import { createProfileUseCases } from './profile';
import type { ProfileUseCases } from './profile';
import { createProgressUseCases } from './progress';
import type { ProgressUseCases } from './progress';
import { createQuizUseCases } from './quiz';
import type { QuizUseCases } from './quiz';
import { createRatingUseCases } from './ratings';
import type { RatingUseCases } from './ratings';
import { createReminderUseCases } from './reminders';
import type { ReminderUseCases } from './reminders';
import { createSettingsUseCases } from './settings';
import type { SettingsUseCases } from './settings';
import { createShoppingUseCases } from './shopping';
import type { ShoppingUseCases } from './shopping';
import { createTrainingUseCases } from './training';
import type { TrainingUseCases } from './training';
import { createTrainingProgramUseCases } from './trainingPrograms';
import type { TrainingProgramUseCases } from './trainingPrograms';

/** Tous les cas d'usage, seule API de l'application exposée à la présentation. */
export type UseCases = ProfileUseCases &
  PlanUseCases &
  RatingUseCases &
  ShoppingUseCases &
  FridgeUseCases &
  QuizUseCases &
  ProgressUseCases &
  SettingsUseCases &
  DataUseCases &
  CatalogUseCases &
  CompanionUseCases &
  HomeUseCases &
  TrainingUseCases &
  ReminderUseCases &
  TrainingProgramUseCases;

/**
 * Fabrique les cas d'usage à partir des ports (injection par paramètres, sans framework).
 * Les écritures sont sérialisées par un verrou commun.
 */
export function createUseCases(appPorts: AppPorts): UseCases {
  const serial = createSerialRunner();
  const ports = { ...appPorts, device: appPorts.device ?? memoryDeviceStorage() };
  const plan = createPlanUseCases(ports, serial);
  const training = createTrainingUseCases(ports, serial);
  return {
    ...createProfileUseCases(ports, serial),
    ...plan,
    ...createRatingUseCases(ports, serial),
    ...createShoppingUseCases(ports, serial),
    ...createFridgeUseCases(ports),
    ...createQuizUseCases(ports, serial),
    ...createProgressUseCases(ports, serial),
    ...createSettingsUseCases(ports, serial),
    ...createDataUseCases(ports, serial),
    ...createCatalogUseCases(ports),
    ...createCompanionUseCases(ports, serial),
    ...createHomeUseCases(ports, serial),
    ...training,
    ...createTrainingProgramUseCases(ports, serial),
    ...createReminderUseCases(ports, serial, {
      currentPlan: plan.getCurrentPlan,
      trainingWeek: training.getTrainingWeek,
    }),
  };
}

export type { AppPorts, NoProfile } from './context';
export type {
  BackupReminder,
  ExportResult,
  ImportCounts,
  ImportFailure,
  ImportResult,
  WipeResult,
} from './data';
export {
  IMPORT_MAX_BYTES,
  IMPORT_MAX_LENGTH,
  IMPORT_MESSAGES,
  PASSPHRASE_MIN_LENGTH,
  STORAGE_FAILURE_MESSAGES,
} from './data';
export type { PhotoCreditView, PhotoImage } from './catalog';
export { PHOTO_CREDITS_TEXTS } from './catalog';
export type { CompanionView, CustomizeResult } from './companion';
export type {
  AchievementView,
  BadgeView,
  EventView,
  HomeActionResult,
  HomeFixtures,
  HomeNewsView,
  HomeView,
  MissionView,
  RoomView,
  ShopEntry,
} from './home';
export type { FridgeResult } from './fridge';
export type {
  MealAlternative,
  PlanHistory,
  PlanOrigin,
  PlanResult,
  PlanView,
  RecipeIngredientLine,
  RecipeView,
} from './plan';
export type {
  EnergyDetail,
  HealthSummary,
  ProfilePreview,
  ProfileView,
  SaveProfileResult,
} from './profile';
export type { LogProgressInput, ProgressView, WeightTrackingStatus } from './progress';
export { WEIGHT_TRACKING_DISABLED_MESSAGE } from './progress';
export type { QuizView, QuizAnswerView } from './quiz';
export type { RateMealInput } from './ratings';
export { NOTIFICATION_TAG, REMINDER_DEVICE_KEYS } from './reminders';
export type {
  CalendarExportResult,
  DueReminder,
  NotificationStatus,
  ReminderSettingsPatch,
  SaveReminderSettingsResult,
} from './reminders';
export { DEVICE_KEYS, EXERCISE_BODIES } from './settings';
export type { ExerciseBody } from './settings';
export type { ShoppingResult, ShoppingShare, ShoppingShareOptions, ShoppingView } from './shopping';
export type { ShareResult } from '../ports';
export { MANUAL_ITEM_MAX_LENGTH } from './shopping';
export type {
  ActiveSessionResult,
  CustomSessionPreview,
  ExerciseLibraryResult,
  ExerciseLibraryView,
  LibraryEntry,
  LibraryFilters,
  SaveCustomSessionResult,
  ActivitySuggestion,
  ActivitySuggestionResult,
  ActiveSessionView,
  CompleteSessionResult,
  ExerciseAlternativesResult,
  ExerciseCreditsView,
  ExerciseSheet,
  PainResult,
  SaveTrainingProfileResult,
  SessionRef,
  SlotRef,
  SportInactive,
  SportRewardsView,
  TrainingFailure,
  TrainingHistoryView,
  TrainingOnboardingView,
  TrainingProfileResult,
  TrainingProfileView,
  TrainingSessionResult,
  TrainingSessionView,
  TrainingUnavailable,
  TrainingWeekResult,
  TrainingWeekView,
  ProgramStatus,
} from './training';
export type {
  EndProgramResult,
  ExpressCard,
  ProgramCard,
  ProgramWeekPreview,
  ProgramsResult,
  ProgramsView,
  ProgressExerciseView,
  StartExpressResult,
  StartProgramResult,
  TrainingProgressView,
} from './trainingPrograms';
export { PROGRAM_MESSAGES } from './trainingPrograms';
export {
  EXERCISE_CREDITS_TEXTS,
  MAX_LOAD_KG,
  MAX_REPS,
  MAX_SECONDS,
  MAX_SETS_PER_EXERCISE,
  TRAINING_FAILURE_MESSAGES,
  TRAINING_MESSAGES,
} from './training';
