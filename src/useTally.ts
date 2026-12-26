import { useCallback, useEffect, useRef, useState } from 'react';
import {
  loadStore,
  saveStore,
  STORAGE_KEY,
  type Stored,
} from './domain/storage';
import { copy } from './copy';
import { mergeHandover, type HandoverOptions } from './domain/handover';
import { withStoreLock, type WriteTransaction } from './domain/storeLock';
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
  const [pendingWrites, setPendingWrites] = useState(0);
  const pendingWritesRef = useRef(0);
  const canReload = useCallback(
    () =>
      pendingWritesRef.current === 0 &&
      (storedRef.current.status !== 'ok' || storedRef.current.saved),
    [],
  );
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

  const publish = (store: TallyStore, base: TallyStore) => {
    const saved = saveStore(store);
    sync({
      status: 'ok',
      store,
      saved,
      base: saved ? undefined : base,
    });
  };

  const write = async (run: WriteTransaction<string | null>) => {
    setPendingWrites(++pendingWritesRef.current);
    try {
      return await withStoreLock(run);
    } catch {
      return copy.writeUnavailable;
    } finally {
      setPendingWrites(--pendingWritesRef.current);
    }
  };

  /** Applies a change on top of what other tabs saved; returns its error. */
  const updateStore = (change: (store: TallyStore) => StoreChange) =>
    write((snapshot, persist) => {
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
      persist(result.store, () =>
        publish(result.store, latest.base ?? latest.store),
      );
      return null;
    });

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
    write((_snapshot, persist) => {
      const latest = loadStore();
      if (
        latest.status === 'unreadable' &&
        stored.status === 'unreadable' &&
        latest.raw === stored.raw
      ) {
        const store = singleMesaStore();
        persist(store, () => publish(store, store));
      } else {
        sync(latest);
      }
      return null;
    });

  return {
    stored,
    pendingWrites,
    canReload,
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
