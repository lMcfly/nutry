/**
 * Mode cuisine sur le VRAI catalogue : détection des durées (minuteurs) et des ingrédients cités
 * dans les étapes en texte libre. Le rapport chiffré est affiché dans la sortie des tests.
 */
import { describe, expect, it } from 'vitest';
import { detectDurations, stepSegments } from '@domain/recipe';
import recipesJson from './recipes.json';
import { recipesFileSchema } from './schemas';

const recipes = recipesFileSchema.parse(recipesJson);
const steps = recipes.flatMap((recipe) =>
  recipe.steps.map((text, index) => ({ recipe, text, index })),
);

/** Une quantité (jamais une durée) : nombre suivi d'un aliment, d'une mesure ou d'une température. */
const QUANTITY =
  /\d[\d,.]*\s*(?:œufs?|oeufs?|g|kg|ml|cl|dl|l|gousses?|pièces?|tranches?|filets?|boîtes?|sachets?|cuillères?|c\.|cm|mm|°|degrés)(?![\p{L}])/giu;

/** Mentions de durée écrites sans ambiguïté, comptées indépendamment du détecteur. */
const OBVIOUS_DURATION = /\d+\s*(?:minutes?|min|heures?|secondes?)(?![\p{L}])/giu;

describe('mode cuisine : le catalogue réel', () => {
  it('détecte toutes les durées écrites, sans aucun faux positif', () => {
    let detected = 0;
    let stepsWithTimer = 0;
    let ranges = 0;
    let expected = 0;
    const falsePositives: string[] = [];
    const missed: string[] = [];

    for (const { recipe, text } of steps) {
      const durations = detectDurations(text);
      detected += durations.length;
      if (durations.length > 0) stepsWithTimer += 1;
      ranges += durations.filter((d) => d.lowSeconds !== undefined).length;
      expected += [...text.matchAll(OBVIOUS_DURATION)].length;

      const quantities = [...text.matchAll(QUANTITY)].map((m) => [m.index, m.index + m[0].length]);
      for (const d of durations) {
        const overlapsQuantity = quantities.some(
          ([from = 0, to = 0]) => d.start < to && d.end > from,
        );
        const unitOk = /(?:minutes?|min|heures?|h|secondes?|sec|s)$/iu.test(d.text.trim());
        if (overlapsQuantity || !unitOk || d.seconds <= 0) {
          falsePositives.push(`${recipe.id} : « ${d.text} » dans « ${text} »`);
        }
      }
      // Chaque durée évidente est couverte par une durée détectée.
      for (const m of text.matchAll(OBVIOUS_DURATION)) {
        const from = m.index;
        if (!durations.some((d) => d.start <= from && d.end >= from + m[0].length)) {
          missed.push(`${recipe.id} : « ${m[0]} » dans « ${text} »`);
        }
      }
    }

    console.info(
      [
        '--- Rapport de détection des durées (catalogue) ---',
        `recettes : ${recipes.length}, étapes : ${steps.length}`,
        `étapes avec au moins un minuteur : ${stepsWithTimer} (${Math.round((100 * stepsWithTimer) / steps.length)} %)`,
        `durées détectées : ${detected} (dont ${ranges} plages « x à y minutes »)`,
        `durées écrites repérées indépendamment : ${expected}, manquées : ${missed.length}`,
        `faux positifs (quantités type « 3 œufs ») : ${falsePositives.length}`,
      ].join('\n'),
    );

    expect(falsePositives).toEqual([]);
    expect(missed).toEqual([]);
    expect(detected).toBeGreaterThanOrEqual(expected);
    expect(stepsWithTimer).toBeGreaterThan(100);
  });

  it('chaque étape se découpe sans perte de texte', () => {
    let withIngredient = 0;
    for (const { recipe, text } of steps) {
      const names = recipe.ingredients.map((i) => i.name);
      const segments = stepSegments(text, names);
      expect(segments.map((s) => s.text).join('')).toBe(text);
      for (const s of segments) {
        if (s.kind === 'ingredient') expect(recipe.ingredients[s.ingredientIndex]).toBeDefined();
      }
      if (segments.some((s) => s.kind === 'ingredient')) withIngredient += 1;
    }
    console.info(
      `étapes avec au moins un ingrédient mis en évidence : ${withIngredient} sur ${steps.length}`,
    );
    expect(withIngredient / steps.length).toBeGreaterThan(0.4);
  });

  it('les étapes du catalogue ne prennent jamais « œuf », « gousse » ou une température pour un minuteur', () => {
    for (const { text } of steps) {
      for (const d of detectDurations(text)) {
        expect(d.text).not.toMatch(/œuf|oeuf|gousse|°/iu);
      }
    }
  });
});
