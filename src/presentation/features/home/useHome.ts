import { useCallback, useEffect, useRef } from 'react';
import type { HomeView } from '@application/usecases';
import { useDependencies } from '../../app/dependencies';
import { useAsync } from '../../hooks/useAsync';
import { useCompanionRefresh } from '../companion/Celebration';

/** La maison de Nutry vue par l'interface, rechargée après chaque geste. */
export function useHome(): {
  readonly home: HomeView | undefined;
  readonly failed: boolean;
  readonly reload: () => void;
  readonly setHome: (home: HomeView) => void;
} {
  const { getHome } = useDependencies();
  const load = useCallback(() => getHome(), [getHome]);
  const { state, reload, setData } = useAsync(load);
  const { version } = useCompanionRefresh();
  const seen = useRef(version);
  useEffect(() => {
    if (seen.current === version) return;
    seen.current = version;
    reload();
  }, [version, reload]);
  return {
    home: state.status === 'ready' ? state.data : undefined,
    failed: state.status === 'error',
    reload,
    setHome: setData,
  };
}
