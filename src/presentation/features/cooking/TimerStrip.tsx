import { COOKING_TEXTS } from '@domain/recipe';
import { CheckCircleIcon, TimerIcon } from '../../components/icons';
import { ScrollArea } from '../../components/ScrollArea';
import { formatClock } from '../../i18n/labels';
import type { CookingTimer, CookingTimers } from './useCookingTimers';
import styles from './TimerStrip.module.css';

interface TimerStripProps {
  readonly timers: CookingTimers;
  /** `bar` : bande horizontale en haut (téléphone) ; `column` : colonne sur le côté (grand écran). */
  readonly layout: 'bar' | 'column';
}

function TimerCard({
  timer,
  timers,
}: {
  readonly timer: CookingTimer;
  readonly timers: CookingTimers;
}) {
  const left = timers.remaining(timer);
  return (
    <li
      className={styles.card}
      data-done={timer.done}
      aria-label={`Minuteur ${timer.name}, ${timer.label}`}
      data-testid="cooking-timer"
    >
      <div className={styles.info}>
        <span className={styles.name}>
          {timer.done ? <CheckCircleIcon size={18} /> : <TimerIcon size={18} />}
          {timer.name} · {timer.label}
        </span>
        {timer.done ? (
          <strong className={styles.ready}>{COOKING_TEXTS.ready}</strong>
        ) : (
          <span className={styles.clock}>{formatClock(left)}</span>
        )}
      </div>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.action}
          onClick={() => {
            timers.addMinute(timer.id);
          }}
        >
          +1 min
          <span className="visually-hidden"> au minuteur {timer.name}</span>
        </button>
        <button
          type="button"
          className={styles.action}
          onClick={() => {
            timers.stop(timer.id);
          }}
        >
          Arrêter
          <span className="visually-hidden"> le minuteur {timer.name}</span>
        </button>
      </div>
    </li>
  );
}

/** Minuteurs en cours : une carte par minuteur, nom de l'étape et temps restant. */
export function TimerStrip({ timers, layout }: TimerStripProps) {
  if (timers.timers.length === 0) return null;
  const ordered = [...timers.timers].sort((a, b) => Number(b.done) - Number(a.done));
  const list = (
    <ul className={styles.list}>
      {ordered.map((timer) => (
        <TimerCard key={timer.id} timer={timer} timers={timers} />
      ))}
    </ul>
  );
  return (
    <section
      className={`${styles.strip} ${layout === 'bar' ? styles.bar : styles.column}`}
      aria-label="Minuteurs"
      data-testid="cooking-timers"
      data-own-arrows=""
    >
      {layout === 'bar' ? (
        <ScrollArea label="Liste des minuteurs" axis="x">
          {list}
        </ScrollArea>
      ) : (
        list
      )}
    </section>
  );
}
