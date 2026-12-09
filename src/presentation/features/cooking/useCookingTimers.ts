import { useCallback, useEffect, useRef, useState } from 'react';

export interface CookingTimer {
  /** Identifiant stable : étape et rang de la durée dans l'étape. */
  readonly id: string;
  /** Numéro de l'étape (à partir de 0). */
  readonly stepIndex: number;
  /** Nom affiché : « Étape 2 ». */
  readonly name: string;
  /** Durée affichée : « 10 min », « 2 à 3 min ». */
  readonly label: string;
  /** Durée totale (secondes), rallonges comprises. */
  readonly totalSeconds: number;
  /** Instant de fin (ms, horloge monotone) : le décompte en est déduit, jamais compté seconde à seconde. */
  readonly endAt: number;
  /** Terminé : « C'est prêt ! » jusqu'à ce qu'on l'arrête. */
  readonly done: boolean;
}

export interface TimerRequest {
  readonly id: string;
  readonly stepIndex: number;
  readonly name: string;
  readonly label: string;
  readonly seconds: number;
}

export interface CookingTimers {
  readonly timers: readonly CookingTimer[];
  /** Secondes restantes d'un minuteur (0 une fois fini). */
  readonly remaining: (timer: CookingTimer) => number;
  readonly start: (request: TimerRequest) => void;
  /** +1 min ; sur un minuteur fini, le relance pour une minute. */
  readonly addMinute: (id: string) => void;
  /** Arrête et retire le minuteur. */
  readonly stop: (id: string) => void;
  readonly stopAll: () => void;
}

interface Options {
  readonly onDone?: (timer: CookingTimer) => void;
  /** Horloge monotone en millisecondes (injectée par les tests). */
  readonly now?: () => number;
  readonly tickMs?: number;
}

const MINUTE_MS = 60_000;

const defaultNow = () => performance.now();

/**
 * Plusieurs minuteurs en même temps. Chacun est calculé depuis son instant de fin (`performance.now`, comme le repos du Sport) :
 * ils restent justes après une mise en veille ou un onglet en arrière-plan, et le décompte se
 * remet à jour dès que la page redevient visible. L'état vit dans l'écran de cuisine : changer
 * d'étape ne les touche pas.
 */
export function useCookingTimers({
  onDone,
  now = defaultNow,
  tickMs = 250,
}: Options = {}): CookingTimers {
  const [timers, setTimers] = useState<readonly CookingTimer[]>([]);
  const [current, setCurrent] = useState(() => now());
  const timersRef = useRef<readonly CookingTimer[]>([]);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const nowRef = useRef(now);
  nowRef.current = now;

  const update = useCallback(
    (change: (all: readonly CookingTimer[]) => readonly CookingTimer[]) => {
      timersRef.current = change(timersRef.current);
      setTimers(timersRef.current);
    },
    [],
  );

  const running = timers.some((t) => !t.done);

  useEffect(() => {
    if (!running) return undefined;
    const tick = () => {
      const t = nowRef.current();
      setCurrent(t);
      const finished = timersRef.current.filter((timer) => !timer.done && timer.endAt <= t);
      if (finished.length === 0) return;
      const ids = new Set(finished.map((timer) => timer.id));
      update((all) => all.map((timer) => (ids.has(timer.id) ? { ...timer, done: true } : timer)));
      for (const timer of finished) onDoneRef.current?.({ ...timer, done: true });
    };
    const id = setInterval(tick, tickMs);
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [running, tickMs, update]);

  const start = useCallback(
    (request: TimerRequest) => {
      const t = nowRef.current();
      setCurrent(t);
      update((all) => [
        ...all.filter((timer) => timer.id !== request.id),
        {
          id: request.id,
          stepIndex: request.stepIndex,
          name: request.name,
          label: request.label,
          totalSeconds: request.seconds,
          endAt: t + request.seconds * 1000,
          done: false,
        },
      ]);
    },
    [update],
  );

  const addMinute = useCallback(
    (id: string) => {
      const t = nowRef.current();
      setCurrent(t);
      update((all) =>
        all.map((timer) => {
          if (timer.id !== id) return timer;
          if (timer.done) return { ...timer, done: false, endAt: t + MINUTE_MS, totalSeconds: 60 };
          return {
            ...timer,
            endAt: timer.endAt + MINUTE_MS,
            totalSeconds: timer.totalSeconds + 60,
          };
        }),
      );
    },
    [update],
  );

  const stop = useCallback(
    (id: string) => {
      update((all) => all.filter((timer) => timer.id !== id));
    },
    [update],
  );

  const stopAll = useCallback(() => {
    update(() => []);
  }, [update]);

  const remaining = useCallback(
    (timer: CookingTimer) => (timer.done ? 0 : Math.max(0, (timer.endAt - current) / 1000)),
    [current],
  );

  return { timers, remaining, start, addMinute, stop, stopAll };
}
