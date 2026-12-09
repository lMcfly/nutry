import { useCallback, useState } from 'react';
import type { NotificationStatus, ReminderSettingsPatch } from '@application/usecases';
import { REMINDER_DAYS, REMINDER_TEXTS } from '@domain/reminders';
import type { DayIndex } from '@domain/mealplan';
import type { ReminderSettings } from '@domain/reminders';
import { useDependencies } from '../../app/dependencies';
import { Button } from '../../components/Button';
import { Field, SelectField } from '../../components/Field';
import { CalendarIcon, InfoIcon } from '../../components/icons';
import { Notice } from '../../components/Notice';
import type { NoticeTone } from '../../components/Notice';
import { Toggle } from '../../components/Toggle';
import { useAsync } from '../../hooks/useAsync';
import { BellIcon } from './BellIcon';
import styles from './RemindersSection.module.css';

interface Loaded {
  readonly settings: ReminderSettings;
  readonly notifications: NotificationStatus;
}

interface Message {
  readonly tone: NoticeTone;
  readonly text: string;
}

/**
 * Réglages « Rappels » (Moi › Réglages) : types de rappels et heures, fichier pour l'agenda
 * du téléphone (la solution fiable) et notifications facultatives, avec ce qui marche sur
 * l'appareil (ADR 0017).
 */
export function RemindersSection() {
  const {
    getReminderSettings,
    saveReminderSettings,
    exportCalendar,
    getNotificationStatus,
    enableNotifications,
    disableNotifications,
  } = useDependencies();
  const load = useCallback(
    async (): Promise<Loaded> => ({
      settings: await getReminderSettings(),
      notifications: await getNotificationStatus(),
    }),
    [getReminderSettings, getNotificationStatus],
  );
  const { state, setData } = useAsync(load);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message | undefined>();

  if (state.status === 'loading') {
    return (
      <p role="status" className={styles.hint}>
        Un instant…
      </p>
    );
  }
  if (state.status === 'error') {
    return (
      <Notice tone="danger" emoji={<InfoIcon size={20} />}>
        Les rappels n’ont pas pu se charger. Tes données sont intactes : réessaie dans un instant.
      </Notice>
    );
  }
  const { settings, notifications } = state.data;

  const change = (patch: ReminderSettingsPatch) => {
    setMessage(undefined);
    // Affichage immédiat ; l'enregistrement confirme (ou on revient aux réglages d'avant).
    setData({ settings: { ...settings, ...patch }, notifications });
    void saveReminderSettings(patch).then((result) => {
      if (result.status === 'saved') setData({ settings: result.settings, notifications });
      else {
        setData({ settings, notifications });
        setMessage({ tone: 'warning', text: result.message });
      }
    });
  };

  const timeField = (
    label: string,
    key: 'sessionTime' | 'prepTime' | 'shoppingTime',
    hint?: string,
  ) => (
    <Field
      type="time"
      label={label}
      {...(hint === undefined ? {} : { hint })}
      value={settings[key]}
      onChange={(event) => {
        // Champ vidé en cours de saisie : on attend une heure complète.
        if (event.target.value !== '') change({ [key]: event.target.value });
      }}
    />
  );

  const addToCalendar = async () => {
    setBusy(true);
    setMessage(undefined);
    try {
      const result = await exportCalendar();
      if (result.status === 'done') setMessage({ tone: 'success', text: result.message });
      else if (result.status === 'empty') setMessage({ tone: 'info', text: result.message });
      else if (result.status === 'failed') setMessage({ tone: 'warning', text: result.message });
    } finally {
      setBusy(false);
    }
  };

  const toggleNotifications = async () => {
    setBusy(true);
    setMessage(undefined);
    try {
      // Le clic lui-même déclenche la demande d'autorisation (jamais avant).
      const next = await (notifications.enabled ? disableNotifications() : enableNotifications());
      setData({ settings: { ...settings, notifications: next.enabled }, notifications: next });
    } finally {
      setBusy(false);
    }
  };

  const canAsk = notifications.permission === 'default' || notifications.permission === 'granted';

  return (
    <div className={styles.section}>
      <p className={styles.hint}>
        Des rappels tout doux, si tu le souhaites. Tout reste sur ton appareil : rien n’est envoyé.
      </p>

      <div className={styles.group}>
        <Toggle
          label="Séances de sport"
          hint="Le jour de chaque séance prévue."
          checked={settings.sessions}
          onChange={(sessions) => {
            change({ sessions });
          }}
        />
        {settings.sessions &&
          timeField('Heure de la séance', 'sessionTime', 'L’alarme sonne 30 minutes avant.')}
      </div>

      <div className={styles.group}>
        <Toggle
          label="Préparer les repas"
          hint="La veille au soir, pour un plat à décongeler, à tremper ou à mariner."
          checked={settings.mealPrep}
          onChange={(mealPrep) => {
            change({ mealPrep });
          }}
        />
        {settings.mealPrep && timeField('Heure du rappel', 'prepTime')}
      </div>

      <div className={styles.group}>
        <Toggle
          label="Courses"
          hint="Le jour où tu fais tes courses."
          checked={settings.shopping}
          onChange={(shopping) => {
            change({ shopping });
          }}
        />
        {settings.shopping && (
          <>
            <SelectField
              label="Jour des courses"
              value={settings.shoppingDay}
              onChange={(event) => {
                change({ shoppingDay: Number(event.target.value) as DayIndex });
              }}
            >
              {REMINDER_DAYS.map((day) => (
                <option key={day.value} value={day.value}>
                  {day.label}
                </option>
              ))}
            </SelectField>
            {timeField('Heure du rappel', 'shoppingTime')}
          </>
        )}
      </div>

      <section className={styles.block} aria-labelledby="rappels-agenda">
        <h3 id="rappels-agenda">Dans mon agenda</h3>
        <p className={styles.hint}>{REMINDER_TEXTS.agendaAdvice}</p>
        <Button
          block
          icon={<CalendarIcon size={20} />}
          disabled={busy}
          onClick={() => {
            void addToCalendar();
          }}
        >
          Ajouter à mon agenda
        </Button>
        <p className={styles.hint}>{REMINDER_TEXTS.weekOnlyNote}</p>
        {message && (
          <Notice tone={message.tone} live>
            {message.text}
          </Notice>
        )}
      </section>

      <section className={styles.block} aria-labelledby="rappels-notifications">
        <h3 id="rappels-notifications">Notifications (facultatif)</h3>
        <p className={styles.hint} data-testid="notification-guidance">
          {notifications.guidance}
        </p>
        {canAsk && (
          <Button
            variant="secondary"
            block
            icon={<BellIcon size={20} />}
            disabled={busy}
            onClick={() => {
              void toggleNotifications();
            }}
          >
            {notifications.enabled ? 'Désactiver les notifications' : 'Activer les notifications'}
          </Button>
        )}
      </section>
    </div>
  );
}
