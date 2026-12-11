import type { EventView, HomeView } from '@application/usecases';
import { useDependencies } from '../../app/dependencies';
import { Button } from '../../components/Button';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { Toggle } from '../../components/Toggle';
import { formatDateFull } from '../../i18n/labels';
import { MissionList, useDeclareMission } from './HomeSheets';
import { daysLeftText } from './homeLabels';
import styles from './HomeSheets.module.css';

/** Pastille de l'événement en cours (plan et pièce) : « 🎄 Noël · Encore 22 jours ». */
export function EventChip({
  event,
  onOpen,
  className,
}: {
  readonly event: EventView;
  readonly onOpen: () => void;
  readonly className?: string | undefined;
}) {
  const left = event.missions.filter((m) => !m.done).length;
  return (
    <button
      type="button"
      className={className}
      onClick={onOpen}
      aria-label={`Édition ${event.label} : ${daysLeftText(event.daysLeft).toLowerCase()}${
        left > 0 ? `, ${left} mission${left > 1 ? 's' : ''} de saison` : ''
      }`}
      data-testid="event-chip"
    >
      <span aria-hidden="true">{event.emoji}</span>
      <span aria-hidden="true">
        <strong>{event.label}</strong> · {daysLeftText(event.daysLeft)}
      </span>
    </button>
  );
}

/**
 * Édition de saison : compte à rebours doux, missions spéciales, badge, réglages du décor et du
 * bonnet, raccourci vers les objets limités (gardés pour toujours une fois achetés).
 */
export function EventSheet({
  open,
  home,
  onClose,
  onChange,
  onShop,
}: {
  readonly open: boolean;
  readonly home: HomeView;
  readonly onClose: () => void;
  readonly onChange: (home: HomeView) => void;
  readonly onShop: () => void;
}) {
  const { setSeasonalDecor } = useDependencies();
  const toast = useToast();
  const declare = useDeclareMission(onChange);
  const event = home.event;
  if (!event) return null;
  const done = event.missions.filter((m) => m.done).length;
  const toggle = (prefs: { decor?: boolean; hat?: boolean }) => {
    void setSeasonalDecor(prefs).then(onChange, () => {
      toast.show('Oups, ça n’a pas fonctionné. Réessaie.', 'error');
    });
  };
  return (
    <Sheet
      open={open}
      variant="full"
      title={`Édition ${event.label}`}
      description={`${daysLeftText(event.daysLeft)}, jusqu’au ${formatDateFull(event.end)}. Ce que tu gagnes reste à toi pour toujours.`}
      onClose={onClose}
      footer={
        <Button block onClick={onShop}>
          {event.emoji} Voir les objets de {event.label}
        </Button>
      }
    >
      <div className={styles.stack}>
        <section aria-labelledby="missions-saison">
          <h3 id="missions-saison" className={styles.heading}>
            Missions de saison · {done} sur {event.missions.length}
          </h3>
          <MissionList missions={event.missions} onDeclare={declare} />
        </section>
        <section className={styles.levelCard} aria-labelledby="badge-saison">
          <h3 id="badge-saison" className={styles.levelTitle}>
            {event.emoji} Badge {event.label} {event.year}
          </h3>
          <p className={styles.small}>
            {event.badgeOn
              ? `Obtenu le ${formatDateFull(event.badgeOn)}. Bravo !`
              : 'Accomplis les missions de saison, à ton rythme : le badge t’attend.'}
          </p>
        </section>
        <section aria-labelledby="decor-saison" className={styles.toggles}>
          <h3 id="decor-saison" className={styles.heading}>
            Décor
          </h3>
          <Toggle
            label="Décor de saison"
            hint="Neige à la fenêtre, guirlande lumineuse et petit sapin au salon."
            checked={home.seasonal.decor}
            onChange={(decor) => {
              toggle({ decor });
            }}
          />
          <Toggle
            label="Bonnet de Noël pour Nutry"
            hint="Seulement chez lui, à la place de son chapeau."
            checked={home.seasonal.hat}
            onChange={(hat) => {
              toggle({ hat });
            }}
          />
        </section>
      </div>
    </Sheet>
  );
}
