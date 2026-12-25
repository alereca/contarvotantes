import { useEffect, useState } from 'react';
import {
  loadTally,
  saveTally,
  STORAGE_KEY,
  type Stored,
} from './domain/storage';
import { emptyTally, type Change, type Tally } from './domain/tally';

/** While writes fail, memory holds entries that storage does not. */
const reload = (current: Stored): Stored =>
  current.status === 'ok' && !current.saved ? current : loadTally();

export const useTally = () => {
  const [stored, setStored] = useState(loadTally);

  useEffect(() => {
    // A null key means another tab cleared the whole storage.
    const onStorage = ({ key }: StorageEvent) => {
      if (key === STORAGE_KEY || key === null) setStored(reload);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const save = (tally: Tally) =>
    setStored({ status: 'ok', tally, saved: saveTally(tally) });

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
    save(result.tally);
    return null;
  };

  const startOver = () => save(emptyTally());

  return { stored, update, startOver };
};
