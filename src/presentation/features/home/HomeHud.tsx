import { useState } from 'react';
import type { HomeView, MissionView } from '@application/usecases';
import { ROOM_UNLOCK_TEXT } from '@domain/home';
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
import { roomLabel, seedsText, shortRoom } from './homeLabels';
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

/** Points de pagination des pièces (le nom de la pièce affichée, des points pour les autres). */
export function RoomDots({
  home,
  value,
  onChange,
}: {
  readonly home: HomeView;
  readonly value: RoomId;
  readonly onChange: (room: RoomId) => void;
}) {
  return (
    <div className={styles.dots} role="group" aria-label="Pièces">
      {home.rooms.map((r) => {
        const current = r.id === value;
        return (
          <button
            key={r.id}
            type="button"
            className={styles.dot}
            aria-pressed={current}
            aria-label={roomLabel(r)}
            data-locked={r.unlocked ? 'non' : 'oui'}
            onClick={() => {
              onChange(r.id);
            }}
          >
            <span className={styles.dotMark} aria-hidden="true">
              {!r.unlocked && !current && <LockIcon size={9} />}
              {current && (
                <>
                  {!r.unlocked && <LockIcon size={11} />}
                  {shortRoom(r.id)}
                </>
              )}
            </span>
          </button>
        );
      })}
    </div>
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

/** Pièce encore fermée : une porte close et son niveau. */
export function LockedRoom({ room }: { readonly room: HomeView['rooms'][number] }) {
  return (
    <div className={styles.locked} data-room={room.id}>
      <svg viewBox="0 0 200 240" className={styles.lockedArt} aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={`locked-wall-${room.id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#efe1cd" />
            <stop offset="1" stopColor="#e4d1b8" />
          </linearGradient>
          <linearGradient id={`locked-door-${room.id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#c9a27a" />
            <stop offset="1" stopColor="#a87c55" />
          </linearGradient>
        </defs>
        <rect width="200" height="240" fill={`url(#locked-wall-${room.id})`} />
        <rect x="0" y="206" width="200" height="34" fill="#d3ab80" />
        <rect x="0" y="200" width="200" height="8" fill="#fbf6ec" />
        <rect
          x="52"
          y="44"
          width="96"
          height="164"
          rx="4"
          fill="#fbf6ec"
          stroke="#6b4f3e"
          strokeOpacity=".5"
          strokeWidth="1.6"
        />
        <rect x="60" y="52" width="80" height="156" rx="2" fill={`url(#locked-door-${room.id})`} />
        <rect
          x="70"
          y="64"
          width="60"
          height="56"
          rx="3"
          fill="none"
          stroke="#8d6343"
          strokeOpacity=".5"
          strokeWidth="1.6"
        />
        <rect
          x="70"
          y="132"
          width="60"
          height="62"
          rx="3"
          fill="none"
          stroke="#8d6343"
          strokeOpacity=".5"
          strokeWidth="1.6"
        />
        <circle cx="128" cy="128" r="4" fill="#e6b450" stroke="#6b4f3e" strokeOpacity=".5" />
        <path d="M100 30 L78 78 M100 30 L122 78" stroke="#8d6343" strokeWidth="1.4" />
        <circle cx="100" cy="30" r="2.4" fill="#8d6343" />
        <rect
          x="70"
          y="74"
          width="60"
          height="30"
          rx="6"
          fill="#fffdf8"
          stroke="#6b4f3e"
          strokeOpacity=".5"
          strokeWidth="1.4"
        />
        <ellipse cx="100" cy="214" rx="50" ry="5" fill="#3a2416" opacity=".14" />
      </svg>
      <span className={styles.lockedSign} aria-hidden="true">
        <LockIcon size={14} /> Niveau {room.level}
      </span>
      <p className={styles.lockedText}>
        {ROOM_UNLOCK_TEXT[room.id].replace(/^./, (c) => c.toUpperCase())} s’ouvre au niveau{' '}
        {room.level}.<span className={styles.lockedHint}> Les missions font monter la maison.</span>
      </p>
    </div>
  );
}
