import type { HomeState } from '@domain/home';

/** Stockage de la maison de Nutry (graines, missions, objets, succès ; ADR 0016). */
export interface HomeRepository {
  /** État enregistré, ou l'état initial (`INITIAL_HOME_STATE`) s'il n'y en a pas. */
  get(): Promise<HomeState>;
  save(state: HomeState): Promise<void>;
}
