import {
  COMPANION_MESSAGES,
  acknowledge,
  companionMessage,
  currentStreak,
  equip,
  moodOf,
  newlyUnlockedItems,
  nextUnlock,
  recordActivity,
  unlockedItems,
} from '@domain/companion';
import { ownedOutfitIds } from '@domain/home';
import type { HomeGesture } from '@domain/home';
import { completedSessionCount } from '@domain/training';
import type { CompanionItem, CompanionLook, CompanionMood, NextUnlock } from '@domain/companion';
import type { AppPorts, SerialRunner } from './context';
import { recordHomeGesture } from './home';

/** Ce que l'interface affiche de Nutry. */
export interface CompanionView {
  readonly look: CompanionLook;
  readonly mood: CompanionMood;
  /** Message court et bienveillant (tutoiement) associé à l'humeur. */
  readonly message: string;
  /** Série en cours (0 si interrompue). */
  readonly streak: number;
  /** Record de série. */
  readonly best: number;
  /** Séances de Sport terminées, toutes semaines confondues (accessoires sportifs). */
  readonly sessionsCompleted: number;
  /** Tout ce qui est débloqué (teintes, yeux, accessoires), d'après le record. */
  readonly unlocked: readonly CompanionItem[];
  readonly nextUnlock: NextUnlock | undefined;
  /** Déblocages pas encore célébrés, jusqu'à `acknowledgeUnlocks()`. */
  readonly newlyUnlocked: readonly CompanionItem[];
}

export type CustomizeResult =
  | { readonly status: 'saved'; readonly companion: CompanionView }
  | {
      readonly status: 'refused';
      readonly reason: 'locked' | 'unknown';
      /** Message doux, prêt à afficher. */
      readonly message: string;
    };

export interface CompanionUseCases {
  readonly getCompanion: () => Promise<CompanionView>;
  /** Applique une apparence ; refuse un élément inconnu ou pas encore débloqué. */
  readonly customizeCompanion: (look: CompanionLook) => Promise<CustomizeResult>;
  /** Marque les déblocages courants comme célébrés (`newlyUnlocked` redevient vide). */
  readonly acknowledgeUnlocks: () => Promise<CompanionView>;
}

/** Geste vu par la série et la maison ; pour un repas, le nombre de recettes testées est relu. */
export type CompanionGesture = Exclude<HomeGesture, { kind: 'repas' }> | { readonly kind: 'repas' };

/**
 * Note un geste (quiz répondu, repas noté, article coché, séance terminée) pour la série du jour
 * et pour la maison de Nutry (graines, missions, succès ; ADR 0016).
 * À appeler depuis un cas d'usage DÉJÀ sérialisé (aucun verrou ici : interblocage sinon).
 * Au mieux : un échec du compagnon ou de la maison ne doit jamais faire échouer le geste.
 */
export async function recordCompanionActivity(
  ports: AppPorts,
  gesture: CompanionGesture,
): Promise<void> {
  let streakContinued = false;
  try {
    const state = await ports.companion.get();
    const next = recordActivity(state, ports.clock.today());
    if (next !== state) {
      await ports.companion.save(next);
      streakContinued = next.streak >= 2;
    }
  } catch {
    // Geste déjà enregistré par l'appelant ; la série se rattrapera au prochain geste.
  }
  try {
    const home: HomeGesture =
      gesture.kind === 'repas'
        ? {
            kind: 'repas',
            recipesTried: new Set((await ports.ratings.getAll()).map((r) => r.recipeId)).size,
          }
        : gesture;
    await recordHomeGesture(ports, home, streakContinued);
  } catch {
    // Même règle : la maison se rattrapera.
  }
}

/** Tenues achetées dans la boutique de Chez Nutry ; aucune si la lecture échoue. */
async function ownedOutfits(ports: AppPorts): Promise<readonly string[]> {
  try {
    return ownedOutfitIds(await ports.home.get());
  } catch {
    return [];
  }
}

/** Séances terminées (journaux du Sport) ; 0 si la lecture échoue : la série reste utilisable. */
async function sessionsCompleted(ports: AppPorts): Promise<number> {
  try {
    return completedSessionCount(await ports.sessionLogs.listAll());
  } catch {
    return 0;
  }
}

export function createCompanionUseCases(ports: AppPorts, serial: SerialRunner): CompanionUseCases {
  const view = async (): Promise<CompanionView> => {
    const state = await ports.companion.get();
    const today = ports.clock.today();
    const sessions = await sessionsCompleted(ports);
    const owned = await ownedOutfits(ports);
    return {
      look: state.look,
      mood: moodOf(state, today),
      message: companionMessage(state, today),
      streak: currentStreak(state, today),
      best: state.best,
      sessionsCompleted: sessions,
      unlocked: unlockedItems(state, sessions, owned),
      nextUnlock: nextUnlock(state, today),
      newlyUnlocked: newlyUnlockedItems(state),
    };
  };

  return {
    getCompanion: () => serial(view),

    customizeCompanion: (look) =>
      serial(async () => {
        const result = equip(
          await ports.companion.get(),
          look,
          await sessionsCompleted(ports),
          await ownedOutfits(ports),
        );
        if (!result.ok) {
          return {
            status: 'refused',
            reason: result.reason,
            message:
              result.reason === 'locked' ? COMPANION_MESSAGES.locked : COMPANION_MESSAGES.unknown,
          };
        }
        await ports.companion.save(result.state);
        return { status: 'saved', companion: await view() };
      }),

    acknowledgeUnlocks: () =>
      serial(async () => {
        const state = await ports.companion.get();
        const next = acknowledge(state);
        if (next !== state) await ports.companion.save(next);
        return view();
      }),
  };
}
