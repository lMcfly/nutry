import { useState } from 'react';
import type { HomeView, MissionView } from '@application/usecases';
import { ROOM_LABELS } from '@domain/home';
import type { RoomId } from '@domain/home';
import {
  BasketIcon,
  CheckIcon,
  ChevronDownIcon,
  LockIcon,
  PaletteIcon,
  StarIcon,
  TargetIcon,
} from '../../components/icons';
import { LevelBar, Segments } from './HomeSheets';
import { seedsText, shortRoom } from './homeLabels';
import { PLAN_FLOORS } from './plan';
import styles from './HomeHud.module.css';

/** Pastilles flottantes du haut : niveau de la maison et graines. */
export function StatusPills({ home }: { readonly home: HomeView }) {
  return (
    <div className={styles.pills}>
      <span className={`${styles.pill} ${styles.level}`}>
        <span className={styles.levelBadge} aria-hidden="true">
          {home.level}
        </span>
        <span className={styles.levelText} aria-hidden="true">
          Niveau
        </span>
        <LevelBar home={home} />
      </span>
      <span
        className={`${styles.pill} ${styles.seeds}`}
        role="img"
        aria-label={`Tu as ${seedsText(home.seeds)}`}
        data-seeds={home.seeds}
        data-testid="seeds"
      >
        <span aria-hidden="true">🌱</span>
        <span aria-hidden="true">{home.seeds}</span>
      </span>
    </div>
  );
}

/**
 * La mission du jour en cours, dans une petite bulle repliable (« C’est fait » pour une
 * mission bien-être, la récompense sinon).
 */
export function MissionBubble({
  mission,
  onDeclare,
}: {
  readonly mission: MissionView;
  readonly onDeclare: (mission: MissionView) => void;
}) {
  const [open, setOpen] = useState(true);
  return (
    <div className={styles.bubble} data-open={open ? 'oui' : 'non'}>
      <button
        type="button"
        className={styles.bubbleToggle}
        aria-expanded={open}
        aria-label={open ? 'Replier la mission du jour' : `Mission du jour : ${mission.title}`}
        onClick={() => {
          setOpen((o) => !o);
        }}
      >
        <span className={styles.bubbleEmoji} aria-hidden="true">
          {mission.emoji}
        </span>
        {open && <ChevronDownIcon size={14} />}
      </button>
      {open && (
        <div className={styles.bubbleBody}>
          <span className={styles.bubbleTitle}>{mission.title}</span>
          <span className={styles.bubbleMeta}>
            <Segments value={mission.progress} total={mission.target} />
            <span>
              {mission.progress} sur {mission.target}
            </span>
          </span>
        </div>
      )}
      {open &&
        (mission.declared ? (
          <button
            type="button"
            className={styles.bubbleAction}
            aria-label={`C’est fait : ${mission.title}`}
            onClick={() => {
              onDeclare(mission);
            }}
          >
            <CheckIcon size={16} />
            Fait
          </button>
        ) : (
          <span className={styles.bubbleReward} aria-label={`${mission.seeds} graines`}>
            +{mission.seeds} 🌱
          </span>
        ))}
    </div>
  );
}

/** Mini-plan de la maison (coin de la pièce) : la pièce où l'on est, en couleur. */
export function MiniPlan({ home, current }: { readonly home: HomeView; readonly current: RoomId }) {
  const unlocked = new Set(home.rooms.filter((r) => r.unlocked).map((r) => r.id));
  return (
    <svg viewBox="0 0 30 30" className={styles.miniPlan} aria-hidden="true" focusable="false">
      <path d="M1.5 10.5 L15 2 L28.5 10.5 Z" fill="#d4866a" />
      <rect x="3" y="10" width="24" height="18.5" rx="1" fill="#ecd7b8" />
      <rect x="12.6" y="10.8" width="4.8" height="17" fill="#f3e7d4" />
      {PLAN_FLOORS.map(([left, right], i) =>
        [left, right].map((room, k) => (
          <rect
            key={room}
            x={k === 0 ? 3.8 : 18.2}
            y={10.8 + i * 5.8}
            width="8"
            height="5"
            rx=".8"
            data-current={room === current ? 'oui' : undefined}
            className={
              room === current
                ? styles.miniHere
                : unlocked.has(room)
                  ? styles.miniOpen
                  : styles.miniLocked
            }
          />
        )),
      )}
    </svg>
  );
}

/** Bouton « Plan » : ressortir de la pièce (dézoom vers la maison), avec le mini-plan. */
export function PlanButton({
  home,
  current,
  onClick,
}: {
  readonly home: HomeView;
  readonly current: RoomId;
  readonly onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={styles.planButton}
      onClick={onClick}
      aria-label={`Plan de l’appartement (tu es dans : ${ROOM_LABELS[current].toLowerCase()})`}
      data-testid="plan-button"
    >
      <MiniPlan home={home} current={current} />
      <span className={styles.planText} aria-hidden="true">
        <strong>Plan</strong>
        <span>{shortRoom(current)}</span>
      </span>
    </button>
  );
}

/** Bulle d'information du plan (pièce fermée touchée), non modale. */
export function PlanHint({ text }: { readonly text: string | undefined }) {
  return (
    <p className={styles.hint} role="status" data-visible={text ? 'oui' : 'non'}>
      {text ? (
        <>
          <LockIcon size={14} /> {text}
        </>
      ) : null}
    </p>
  );
}

export type DockAction = 'boutique' | 'missions' | 'succes' | 'nutry';

/** Dock flottant : quatre boutons ronds (icône et libellé court). */
export function Dock({
  pending,
  onOpen,
}: {
  readonly pending: number;
  readonly onOpen: (action: DockAction) => void;
}) {
  const items = [
    { id: 'boutique', label: 'Boutique', icon: <BasketIcon />, aria: undefined },
    {
      id: 'missions',
      label: 'Missions',
      icon: <TargetIcon />,
      aria: pending > 0 ? `Missions, ${pending} à faire aujourd’hui` : undefined,
    },
    { id: 'succes', label: 'Succès', icon: <StarIcon />, aria: undefined },
    { id: 'nutry', label: 'Nutry', icon: <PaletteIcon />, aria: 'Personnaliser Nutry' },
  ] as const;
  return (
    <div className={styles.dock} role="group" aria-label="Actions de Chez Nutry">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className={styles.dockButton}
          aria-label={item.aria}
          onClick={() => {
            onOpen(item.id);
          }}
        >
          <span className={styles.dockIcon} aria-hidden="true">
            {item.icon}
            {item.id === 'missions' && pending > 0 && (
              <span className={styles.badge}>{pending}</span>
            )}
          </span>
          <span className={styles.dockLabel}>{item.label}</span>
        </button>
      ))}
    </div>
  );
}
