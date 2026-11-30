import type { CDPSession, Page } from '@playwright/test';

/**
 * Doigt simulé (événements tactiles du protocole DevTools) : le navigateur fait lui-même le
 * défilement, l'inertie et l'accroche (`scroll-snap`), comme avec un vrai doigt.
 */
export class Finger {
  private constructor(
    private readonly cdp: CDPSession,
    private x: number,
    private readonly y: number,
  ) {}

  /** Pose le doigt en (x, y). */
  static async down(page: Page, x: number, y: number): Promise<Finger> {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y }],
    });
    return new Finger(cdp, x, y);
  }

  /** Glisse horizontalement de `dx` pixels, en plusieurs petits pas. */
  async moveBy(dx: number, steps = 12): Promise<void> {
    for (let i = 1; i <= steps; i += 1) {
      this.x += dx / steps;
      await this.cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: this.x, y: this.y }],
      });
      await new Promise((resolve) => setTimeout(resolve, 16));
    }
  }

  /** Relève le doigt : l'inertie et l'accroche prennent le relais. */
  async up(): Promise<void> {
    await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await this.cdp.detach();
  }
}

/** Glissé complet (pose, mouvement, relevé) : `dx` négatif = vers la gauche = repas suivant. */
export async function swipe(page: Page, dx: number, from: { x: number; y: number }): Promise<void> {
  const finger = await Finger.down(page, from.x, from.y);
  await finger.moveBy(dx);
  await finger.up();
}

/** Piste du carrousel des repas : zone et point de départ d'un glissé (au milieu de la carte). */
export async function carouselCenter(page: Page): Promise<{ x: number; y: number; width: number }> {
  const box = await page.getByTestId('meal-carousel').boundingBox();
  if (!box) throw new Error('carrousel introuvable');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, width: box.width };
}
