import { useCallback, useEffect, useRef, useState } from 'react';
import {
  loadStore,
  saveStore,
  STORAGE_KEY,
  type Stored,
} from './domain/storage';
import { copy } from './copy';
import { mergeHandover, type HandoverOptions } from './domain/handover';
import { withStoreLock } from './domain/storeLock';
import {
  createMesa,
  deleteMesa,
  mergeStore,
  selectMesa,
  singleMesaStore,
  updateActiveTally,
  type Change,
  type StoreChange,
  type Tally,
  type TallyConfig,
  type TallyStore,
} from './domain/tally';

type State = Stored & {
  /** What storage held at the last sync, while writes fail. */
  base?: TallyStore;
};

/** Merges this tab's unsaved changes into what other tabs saved since. */
const reload = (current: State, latest = loadStore()): State => {
  if (current.status !== 'ok' || current.saved) return latest;
  if (latest.status !== 'ok') return current;
  const store = mergeStore(
    current.base ?? current.store,
    current.store,
    latest.store,
  );
  return { status: 'ok', store, saved: false, base: latest.store };
};

export const useTally = () => {
  const [stored, setStored] = useState<State>(loadStore);
  const storedRef = useRef(stored);
  const sync = useCallback((next: State) => {
    storedRef.current = next;
    setStored(next);
  }, []);

  useEffect(() => {
    // A null key means another tab cleared the whole storage.
    const onStorage = ({ key }: StorageEvent) => {
      if (key === STORAGE_KEY || key === null) sync(reload(storedRef.current));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [sync]);

  const save = (
    store: TallyStore,
    base: TallyStore,
    persist: (store: TallyStore) => void,
  ) => {
    const saved = saveStore(store);
    if (saved) persist(store);
    sync({
      status: 'ok',
      store,
      saved,
      base: saved ? undefined : base,
    });
  };

  /** Applies a change on top of what other tabs saved; returns its error. */
  const updateStore = (change: (store: TallyStore) => StoreChange) => {
    return withStoreLock((snapshot, persist) => {
      const local = loadStore();
      const persisted: Stored =
        snapshot && local.status === 'ok'
          ? { status: 'ok', saved: true, store: snapshot }
          : local;
      const latest = reload(storedRef.current, persisted);
      if (latest.status !== 'ok' || persisted.status !== 'ok') {
        sync(latest);
        return copy.mesas.unavailable;
      }
      const result = change(latest.store);
      if ('error' in result) {
        sync(latest);
        return result.error;
      }
      save(result.store, latest.base ?? latest.store, persist);
      return null;
    }).catch(() => copy.writeUnavailable);
  };

  const update = (change: (tally: Tally) => Change) => {
    const expectedActiveId =
      stored.status === 'ok' ? stored.store.activeId : undefined;
    return updateStore((store) =>
      expectedActiveId === store.activeId
        ? updateActiveTally(store, change)
        : { error: copy.mesas.changed },
    );
  };

  const startOver = () =>
    withStoreLock((_snapshot, persist) => {
      const latest = loadStore();
      if (
        latest.status === 'unreadable' &&
        stored.status === 'unreadable' &&
        latest.raw === stored.raw
      ) {
        const store = singleMesaStore();
        save(store, store, persist);
      } else {
        sync(latest);
      }
      return null;
    }).catch(() => copy.writeUnavailable);

  return {
    stored,
    update,
    createMesa: (config: TallyConfig) =>
      updateStore((store) => createMesa(store, config)),
    selectMesa: (id: string) => updateStore((store) => selectMesa(store, id)),
    deleteMesa: (id: string) => updateStore((store) => deleteMesa(store, id)),
    mergeActiveTally: (
      incoming: Tally,
      options: HandoverOptions,
      reviewedElectors: number,
    ) =>
      update((target) => {
        if (target.electors !== reviewedElectors)
          return { error: copy.handover.totalChanged };
        return { tally: mergeHandover(target, incoming, options) };
      }),
    startOver,
  };
};
