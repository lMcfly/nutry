import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { ExerciseProgress } from '@domain/training';
import { ProgressChart, Sparkline } from './ProgressChart';
import { doneSetText, recordText, setsLine, summaryText } from './progressFormat';

const CURVE: ExerciseProgress = {
  exerciseId: 'goblet',
  metric: 'charge',
  sessions: 3,
  lastDate: '2026-11-17',
  summary: { kind: 'charge', deltaKg: 2.5, since: '2026-11-03' },
  points: [
    { date: '2026-11-03', value: 20, reps: 12, loadKg: 20, sets: [{ reps: 12, loadKg: 20 }] },
    {
      date: '2026-11-10',
      value: 22.5,
      reps: 10,
      loadKg: 22.5,
      volume: 465,
      sets: [
        { reps: 12, loadKg: 20 },
        { reps: 10, loadKg: 22.5 },
      ],
    },
    { date: '2026-11-17', value: 22.5, reps: 12, loadKg: 22.5, sets: [{ reps: 12, loadKg: 22.5 }] },
  ],
};

describe('textes de la progression (aucun pourcentage)', () => {
  it('met les séries et les résumés en mots', () => {
    expect(doneSetText({ reps: 12, loadKg: 20 })).toBe('12 × 20 kg');
    expect(doneSetText({ reps: 1 })).toBe('1 répétition');
    expect(doneSetText({ seconds: 45 })).toBe('45 s');
    expect(doneSetText({ seconds: 30, loadKg: 5 })).toBe('30 s à 5 kg');
    expect(doneSetText({ loadKg: 5 })).toBe('5 kg');
    expect(doneSetText({})).toBe('faite');
    expect(
      setsLine([
        { reps: 12, loadKg: 20 },
        { reps: 10, loadKg: 22.5 },
      ]),
    ).toBe('Série 1 : 12 × 20 kg · Série 2 : 10 × 22,5 kg');
    const texts = [
      summaryText({ kind: 'charge', deltaKg: 2.5, since: '2026-11-03' }),
      summaryText({ kind: 'charge', deltaKg: -2, since: '2026-11-03' }),
      summaryText({ kind: 'repetitions', from: 12, to: 15 }),
      summaryText({ kind: 'repetitions', from: 8, to: 12, loadKg: 8 }),
      summaryText({ kind: 'duree', from: 30, to: 45 }),
      summaryText({ kind: 'stable', metric: 'charge', value: 20, since: '2026-11-03' }),
      summaryText({ kind: 'premiere', date: '2026-11-03' }),
    ];
    expect(texts).toEqual([
      '+2,5 kg depuis le 3 novembre',
      '−2 kg depuis le 3 novembre',
      '12 → 15 répétitions',
      '8 → 12 répétitions à 8 kg',
      '30 s → 45 s de tenue',
      'Stable à 20 kg depuis le 3 novembre',
      'Première fois le 3 novembre : la suite dira tes progrès',
    ]);
    for (const text of texts) expect(text).not.toMatch(/%/);
    expect(recordText({ exerciseId: 'x', metric: 'repetitions', value: 16, previous: 15 })).toBe(
      'Nouveau record ! 16 rép. (avant : 15 rép.)',
    );
  });
});

describe('<ProgressChart />', () => {
  it('résume, montre le dernier point et donne un tableau aux lecteurs d’écran', () => {
    render(<ProgressChart curve={CURVE} name="Goblet squat" />);
    expect(screen.getByText('+2,5 kg depuis le 3 novembre')).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Séances de Goblet squat' })).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(4);
    const last = screen.getByRole('button', { name: /dernière séance/ });
    expect(last).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/Série 1 : 12 × 22,5 kg/)).toBeInTheDocument();
  });

  it('un toucher ou les flèches choisissent un point et montrent ses séries', async () => {
    const user = userEvent.setup();
    render(<ProgressChart curve={CURVE} name="Goblet squat" />);
    await user.click(screen.getByRole('button', { name: /^10 novembre/ }));
    expect(screen.getByText(/volume 465 kg/)).toBeInTheDocument();
    screen.getByRole('button', { name: /^10 novembre/ }).focus();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('button', { name: /^3 novembre/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.keyboard('{ArrowRight}{ArrowRight}{Enter}');
    expect(screen.getByRole('button', { name: /dernière séance/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('un seul point, et la mini-courbe décorative', () => {
    const single: ExerciseProgress = {
      ...CURVE,
      metric: 'repetitions',
      points: [{ date: '2026-11-03', value: 12, reps: 12, sets: [{ reps: 12 }] }],
      summary: { kind: 'premiere', date: '2026-11-03' },
    };
    const { container } = render(
      <>
        <ProgressChart curve={single} name="Pompes" />
        <Sparkline curve={CURVE} />
      </>,
    );
    expect(screen.getByText(/^Première fois le 3 novembre/)).toBeInTheDocument();
    expect(container.querySelectorAll('svg[aria-hidden="true"]').length).toBeGreaterThan(0);
  });
});
