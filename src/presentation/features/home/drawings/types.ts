import type { ReactElement } from 'react';

/**
 * Options de rendu d'un objet : lampes allumées (soir, nuit), identifiant unique (dégradés
 * propres à l'objet) et identifiant de la scène (dégradés communs, voir `SceneDefs`).
 */
export interface DrawOptions {
  readonly lit: boolean;
  readonly uid: string;
  readonly scene: string;
}

/**
 * Dessin d'un objet dans son propre repère : `bottom` (origine au milieu de la base, y vers le
 * haut négatif : sol, étagère, animaux), `center` (mur, tapis, fenêtre) ou `top` (suspendu au
 * plafond). `box` = [x, y, largeur, hauteur] englobe le dessin (vignettes de la boutique). Les
 * dessins sont à l'échelle commune de la pièce : 1 unité = 1 cm au mur du fond.
 */
export interface Drawing {
  readonly anchor: 'bottom' | 'center' | 'top';
  readonly box: readonly [number, number, number, number];
  readonly render: (options: DrawOptions) => ReactElement;
}
