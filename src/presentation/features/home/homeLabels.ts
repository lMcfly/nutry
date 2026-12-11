import type { HomeView } from '@application/usecases';
import { ROOM_LABELS } from '@domain/home';
import type { HomeUnlock, RoomId } from '@domain/home';
import { plural } from '../../i18n/labels';

/** « à 7 jours de série », « à 3 séances », « au niveau 5 »… (objet à palier). */
export function unlockText(unlock: HomeUnlock): string {
  switch (unlock.kind) {
    case 'serie':
      return `à ${plural(unlock.days, 'jour')} de série`;
    case 'seances':
      return `à ${plural(unlock.count, 'séance')}`;
    case 'recettes':
      return `à ${plural(unlock.count, 'recette goûtée', 'recettes goûtées')}`;
    case 'quiz':
      return `à ${plural(unlock.count, 'bonne réponse', 'bonnes réponses')}`;
    case 'niveau':
      return `au niveau ${unlock.level}`;
  }
}

/** « 12 graines » (nom accessible du solde). */
export const seedsText = (n: number): string => plural(n, 'graine');

/** Nom court d'une pièce (points de pagination, porte fermée). */
export const shortRoom = (id: RoomId): string =>
  id === 'salle-de-sport' ? 'Sport' : ROOM_LABELS[id];

/** Nom lu d'une case fermée du plan : « Chambre, verrouillée, niveau 6 ». */
export const lockedRoomLabel = (room: HomeView['rooms'][number]): string =>
  `${ROOM_LABELS[room.id]}, verrouillée, niveau ${room.level}`;

/** « Encore 22 jours » : compte à rebours doux d'un événement (sans pression). */
export function daysLeftText(days: number): string {
  if (days <= 1) return 'Dernier jour, profites-en tranquillement';
  return `Encore ${plural(days, 'jour')}`;
}

/** Nom lu d'une pièce : « Cuisine, s’ouvre au niveau 2 » si elle est fermée. */
export const roomLabel = (room: HomeView['rooms'][number]): string =>
  room.unlocked ? shortRoom(room.id) : `${shortRoom(room.id)}, s’ouvre au niveau ${room.level}`;
