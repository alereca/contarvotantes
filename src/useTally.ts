import { useEffect, useState } from 'react';
import {
  loadTally,
  saveTally,
  STORAGE_KEY,
  type Stored,
} from './domain/storage';
import {
  emptyTally,
  mergeTally,
  type Change,
  type Tally,
} from './domain/tally';

type State = Stored & {
  /** What storage held at the last sync, while writes fail. */
  base?: Tally;
};

/** Merges this tab's unsaved changes into what other tabs saved since. */
const reload = (current: State): State => {
  const latest = loadTally();
  if (current.status !== 'ok' || current.saved) return latest;
  if (latest.status !== 'ok') return current;
  const tally = mergeTally(
    current.base ?? current.tally,
    current.tally,
    latest.tally,
  );
  return { status: 'ok', tally, saved: false, base: latest.tally };
};

export const useTally = () => {
  const [stored, setStored] = useState<State>(loadTally);

  useEffect(() => {
    // A null key means another tab cleared the whole storage.
    const onStorage = ({ key }: StorageEvent) => {
      if (key === STORAGE_KEY || key === null) setStored(reload);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const save = (tally: Tally, base: Tally) => {
    const saved = saveTally(tally);
    setStored({
      status: 'ok',
      tally,
      saved,
      base: saved ? undefined : base,
    });
  };

  /** Applies a change on top of what other tabs saved; returns its error. */
  const update = (change: (tally: Tally) => Change): string | null => {
    const latest = reload(stored);
    if (latest.status !== 'ok') {
      setStored(latest);
      return null;
    }
    const result = change(latest.tally);
    if ('error' in result) {
      setStored(latest);
      return result.error;
    }
    save(result.tally, latest.base ?? latest.tally);
    return null;
  };

  const startOver = () => save(emptyTally(), emptyTally());

  return { stored, update, startOver };
};
