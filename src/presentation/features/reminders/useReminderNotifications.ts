import { useEffect } from 'react';
import { useDependencies } from '../../app/dependencies';

/**
 * Notification système d'un rappel dû, à l'ouverture de l'app et à chaque retour au premier
 * plan (ADR 0017). Sans effet tant que la personne n'a pas activé les notifications.
 */
export function useReminderNotifications(): void {
  const { notifyDueReminders } = useDependencies();
  useEffect(() => {
    const run = () => {
      void notifyDueReminders();
    };
    run();
    const onVisible = () => {
      if (document.visibilityState === 'visible') run();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [notifyDueReminders]);
}
