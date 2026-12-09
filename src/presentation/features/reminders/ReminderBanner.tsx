import type { ReminderTab } from '@domain/reminders';
import { Notice } from '../../components/Notice';
import { BellIcon } from './BellIcon';
import styles from './ReminderBanner.module.css';
import { useDueReminders } from './useDueReminders';

/** Au plus deux rappels à la fois : le bandeau reste discret et l'écran tient sans défiler. */
const MAX_SHOWN = 2;

interface ReminderBannerProps {
  readonly tab: ReminderTab;
}

/**
 * Bandeau doux des rappels du jour (« Séance prévue aujourd’hui », « Pense à sortir… »),
 * montré à l'ouverture de l'onglet concerné, seulement si la personne a activé ces rappels.
 */
export function ReminderBanner({ tab }: ReminderBannerProps) {
  const { reminders, dismiss } = useDueReminders(tab);
  if (reminders.length === 0) return null;
  return (
    <div className={styles.banner} data-testid="reminder-banner">
      {reminders.slice(0, MAX_SHOWN).map((reminder) => (
        <Notice
          key={reminder.id}
          tone="accent"
          emoji={<BellIcon size={20} />}
          live
          dismissLabel="Masquer ce rappel pour aujourd’hui"
          onDismiss={() => {
            dismiss(reminder.id);
          }}
        >
          {reminder.text}
        </Notice>
      ))}
    </div>
  );
}
