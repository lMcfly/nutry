import type { ReactElement } from 'react';

/** Options de rendu d'un objet : lampes allumées (soir, nuit), identifiant unique (dégradés). */
export interface DrawOptions {
  readonly lit: boolean;
  readonly uid: string;
}

/**
 * Dessin d'un objet dans son propre repère : `bottom` (origine au milieu de la base, y vers le
 * haut négatif : sol, étagère, animaux), `center` (mur, tapis, fenêtre) ou `top` (suspendu au
 * plafond). `box` = [x, y, largeur, hauteur] englobe le dessin (vignettes de la boutique).
 */
export interface Drawing {
  readonly anchor: 'bottom' | 'center' | 'top';
  readonly box: readonly [number, number, number, number];
  readonly render: (options: DrawOptions) => ReactElement;
}
