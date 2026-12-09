import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { api, errorText } from './api';

export type Loadable<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: T };

/**
 * Loads `path` from the API every time the screen comes into focus and when `path` changes (e.g. a
 * new filter). useFocusEffect, not useEffect: tab screens stay mounted, so a mount-only load would
 * never see a booking made on another screen. Only the newest request may update the state, so a
 * slow answer for an old filter cannot overwrite the answer for the current one.
 */
export function useApi<T>(path: string) {
  const [state, setState] = useState<Loadable<T>>({ status: 'loading' });
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef(0);

  const load = useCallback(async () => {
    const request = ++latest.current;
    try {
      const data = await api<T>(path);
      if (request === latest.current) setState({ status: 'ready', data });
    } catch (e) {
      if (request === latest.current)
        setState({ status: 'error', message: errorText(e) });
    }
  }, [path]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  /** "Prøv igen" after an error: show the spinner again while loading. */
  const retry = useCallback(() => {
    setState({ status: 'loading' });
    void load();
  }, [load]);

  /** Pull to refresh: keep the list on screen while loading. */
  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  return { state, reload: load, retry, refresh, refreshing };
}

/** "Now", updated whenever the screen comes into focus (render itself must stay pure). */
export function useNowOnFocus(): number {
  const [now, setNow] = useState(() => Date.now());
  useFocusEffect(
    useCallback(() => {
      setNow(Date.now());
    }, []),
  );
  return now;
}
