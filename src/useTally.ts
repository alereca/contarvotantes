import { useEffect, useState } from 'react';
import {
  loadStore,
  saveStore,
  STORAGE_KEY,
  type Stored,
} from './domain/storage';
import { copy } from './copy';
import { mergeHandover } from './domain/handover';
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
const reload = (current: State): State => {
  const latest = loadStore();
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

  useEffect(() => {
    // A null key means another tab cleared the whole storage.
    const onStorage = ({ key }: StorageEvent) => {
      if (key === STORAGE_KEY || key === null) setStored(reload);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const save = (store: TallyStore, base: TallyStore) => {
    const saved = saveStore(store);
    setStored({
      status: 'ok',
      store,
      saved,
      base: saved ? undefined : base,
    });
  };

  /** Applies a change on top of what other tabs saved; returns its error. */
  const updateStore = (
    change: (store: TallyStore) => StoreChange,
  ): string | null => {
    const latest = reload(stored);
    if (latest.status !== 'ok') {
      setStored(latest);
      return copy.mesas.unavailable;
    }
    const result = change(latest.store);
    if ('error' in result) {
      setStored(latest);
      return result.error;
    }
    save(result.store, latest.base ?? latest.store);
    return null;
  };

  const update = (change: (tally: Tally) => Change) =>
    updateStore((store) =>
      stored.status === 'ok' && stored.store.activeId === store.activeId
        ? updateActiveTally(store, change)
        : { error: copy.mesas.changed },
    );

  const startOver = () => {
    const store = singleMesaStore();
    save(store, store);
  };

  return {
    stored,
    update,
    createMesa: (config: TallyConfig) =>
      updateStore((store) => createMesa(store, config)),
    selectMesa: (id: string) => updateStore((store) => selectMesa(store, id)),
    deleteMesa: (id: string) => updateStore((store) => deleteMesa(store, id)),
    mergeActiveTally: (incoming: Tally) =>
      update((target) => ({ tally: mergeHandover(target, incoming) })),
    startOver,
  };
};
