import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  FakeFileSharer,
  FakeNotifier,
  FakeReminderAgenda,
  FixedClock,
  createInMemoryPorts,
} from '@application/testing';
import { createUseCases } from '@application/usecases';
import { REMINDER_TEXTS } from '@domain/reminders';
import { FIXTURE_RECIPES } from '@domain/testing/fixtures';
import { ReminderBanner } from './ReminderBanner';
import { RemindersSection } from './RemindersSection';
import { TEST_PROFILE, renderScreen } from '../../testing/renderApp';

/** Lundi 23 novembre 2026, midi, heure de l'appareil. */
const MONDAY = new Date(2026, 10, 23, 12, 0);

function build(
  notifier = new FakeNotifier('default'),
  sharer = new FakeFileSharer('shared', false),
) {
  const clock = new FixedClock(MONDAY.toISOString(), -MONDAY.getTimezoneOffset());
  const ports = createInMemoryPorts({ recipes: FIXTURE_RECIPES, clock });
  ports.state.profile = TEST_PROFILE;
  const agenda = new FakeReminderAgenda();
  const useCases = createUseCases({
    ...ports,
    notifier,
    reminderAgenda: agenda,
    fileSharer: sharer,
  });
  return { ports, useCases, notifier, agenda };
}

describe('Réglages « Rappels »', () => {
  it('tout est désactivé au départ, sans champ d’heure', async () => {
    const env = build();
    renderScreen(<RemindersSection />, { existing: env });
    expect(await screen.findByRole('switch', { name: 'Séances de sport' })).not.toBeChecked();
    expect(screen.getByRole('switch', { name: 'Préparer les repas' })).not.toBeChecked();
    expect(screen.getByRole('switch', { name: 'Courses' })).not.toBeChecked();
    expect(screen.queryByLabelText('Heure de la séance')).not.toBeInTheDocument();
    expect(screen.getByText(REMINDER_TEXTS.agendaAdvice)).toBeVisible();
  });

  it('active un type, règle l’heure et l’enregistre dans les réglages', async () => {
    const env = build();
    const { user } = renderScreen(<RemindersSection />, { existing: env });
    await user.click(await screen.findByRole('switch', { name: 'Séances de sport' }));
    const time = await screen.findByLabelText('Heure de la séance');
    expect(time).toHaveValue('18:30');
    fireEvent.change(time, { target: { value: '07:45' } });
    await waitFor(() => {
      expect(env.ports.state.settings.reminders).toMatchObject({
        sessions: true,
        sessionTime: '07:45',
      });
    });

    await user.click(screen.getByRole('switch', { name: 'Courses' }));
    await user.selectOptions(await screen.findByLabelText('Jour des courses'), 'lundi');
    await waitFor(() => {
      expect(env.ports.state.settings.reminders).toMatchObject({ shopping: true, shoppingDay: 0 });
    });
    // Un champ vidé en cours de saisie n'écrase rien.
    fireEvent.change(screen.getByLabelText('Heure de la séance'), { target: { value: '' } });
    expect(env.ports.state.settings.reminders?.sessionTime).toBe('07:45');
  });

  it('« Ajouter à mon agenda » : message doux s’il n’y a rien, fichier sinon', async () => {
    const env = build();
    const { user } = renderScreen(<RemindersSection />, { existing: env });
    await user.click(await screen.findByRole('button', { name: 'Ajouter à mon agenda' }));
    expect(await screen.findByText(REMINDER_TEXTS.nothingToExport)).toBeVisible();
    expect(env.ports.fileSaver.files).toHaveLength(0);

    await user.click(screen.getByRole('switch', { name: 'Courses' }));
    await user.selectOptions(await screen.findByLabelText('Jour des courses'), 'mercredi');
    await user.click(screen.getByRole('button', { name: 'Ajouter à mon agenda' }));
    expect(await screen.findByText(REMINDER_TEXTS.exported)).toBeVisible();
    expect(env.ports.fileSaver.files[0]?.name).toBe('nutry-rappels.ics');
    expect(env.ports.fileSaver.files[0]?.content).toContain('SUMMARY:Nutry : les courses');
  });

  it('active puis coupe les notifications, avec l’explication de l’appareil', async () => {
    const env = build(new FakeNotifier('default'));
    const { user } = renderScreen(<RemindersSection />, { existing: env });
    expect(await screen.findByTestId('notification-guidance')).toHaveTextContent('Facultatif');
    expect(env.notifier.requests).toBe(0);
    await user.click(screen.getByRole('button', { name: 'Activer les notifications' }));
    expect(
      await screen.findByRole('button', { name: 'Désactiver les notifications' }),
    ).toBeVisible();
    expect(env.notifier.requests).toBe(1);
    expect(screen.getByTestId('notification-guidance')).toHaveTextContent('quand tu ouvres Nutry');
    expect(env.ports.state.settings.reminders?.notifications).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Désactiver les notifications' }));
    expect(await screen.findByRole('button', { name: 'Activer les notifications' })).toBeVisible();
    expect(env.ports.state.settings.reminders?.notifications).toBe(false);
  });

  it('autorisation refusée ou notifications absentes : explication, pas de bouton inutile', async () => {
    const denied = build(new FakeNotifier('denied'));
    renderScreen(<RemindersSection />, { existing: denied });
    expect(await screen.findByTestId('notification-guidance')).toHaveTextContent('bloquées');
    expect(screen.queryByRole('button', { name: /notifications/ })).not.toBeInTheDocument();
  });

  it('sans API de notifications, renvoie vers l’agenda', async () => {
    const ports = createInMemoryPorts({ recipes: FIXTURE_RECIPES });
    ports.state.profile = TEST_PROFILE;
    renderScreen(<RemindersSection />, { existing: { ports, useCases: createUseCases(ports) } });
    expect(await screen.findByTestId('notification-guidance')).toHaveTextContent('agenda');
    expect(screen.queryByRole('button', { name: /notifications/ })).not.toBeInTheDocument();
  });
});

describe('Bandeau du jour', () => {
  it('apparaît dans l’onglet concerné et se masque pour la journée', async () => {
    const env = build();
    await env.useCases.saveReminderSettings({ shopping: true, shoppingDay: 0 });
    const { user } = renderScreen(<ReminderBanner tab="semaine" />, { existing: env });
    expect(await screen.findByText(REMINDER_TEXTS.shopping)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Masquer ce rappel pour aujourd’hui' }));
    expect(screen.queryByText(REMINDER_TEXTS.shopping)).not.toBeInTheDocument();
  });

  it('n’affiche rien sans rappel, ni dans un autre onglet', async () => {
    const env = build();
    await env.useCases.saveReminderSettings({ shopping: true, shoppingDay: 0 });
    renderScreen(<ReminderBanner tab="sport" />, { existing: env });
    await waitFor(() => {
      expect(screen.queryByTestId('reminder-banner')).not.toBeInTheDocument();
    });
    const off = build();
    renderScreen(<ReminderBanner tab="semaine" />, { existing: off });
    await waitFor(() => {
      expect(screen.queryByTestId('reminder-banner')).not.toBeInTheDocument();
    });
  });
});
