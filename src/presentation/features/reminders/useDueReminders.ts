import { useCallback, useEffect, useState } from 'react';
import type { DueReminder } from '@application/usecases';
import type { ReminderTab } from '@domain/reminders';
import { useDependencies } from '../../app/dependencies';

/** Rappels du jour pour un onglet (aucun si la personne n'en a pas activé), masquables. */
export function useDueReminders(tab: ReminderTab): {
  readonly reminders: readonly DueReminder[];
  readonly dismiss: (id: string) => void;
} {
  const { getTodayReminders, dismissReminder } = useDependencies();
  const [reminders, setReminders] = useState<readonly DueReminder[]>([]);

  useEffect(() => {
    let active = true;
    getTodayReminders(tab).then(
      (due) => {
        if (active) setReminders(due);
      },
      () => {
        // Les rappels sont un confort : en cas d'échec, l'écran reste simplement sans bandeau.
      },
    );
    return () => {
      active = false;
    };
  }, [getTodayReminders, tab]);

  const dismiss = useCallback(
    (id: string) => {
      dismissReminder(id);
      setReminders((current) => current.filter((reminder) => reminder.id !== id));
    },
    [dismissReminder],
  );

  return { reminders, dismiss };
}
