import {
  singleMesaStore,
  type Entry,
  type Mesa,
  type Tally,
  type TallyStore,
} from './tally';

export const STORAGE_KEY = 'contarvotantes:v2';

export type Stored =
  /** `saved` is false while the latest store could not be written. */
  | { status: 'ok'; store: TallyStore; saved: boolean }
  | { status: 'unreadable'; raw: string };

const isPositiveInteger = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) > 0;

const isEntry = (value: unknown): value is Entry => {
  const entry = value as Partial<Entry> | null;
  return (
    isPositiveInteger(entry?.orden) &&
    (entry.at === undefined || Number.isFinite(entry.at)) &&
    (entry.id === undefined || typeof entry.id === 'string') &&
    isOptionalEntries(entry.also)
  );
};

const isOptionalEntries = (value: unknown) =>
  value === undefined || (Array.isArray(value) && value.every(isEntry));

export const isTally = (value: unknown): value is Tally => {
  const tally = value as Partial<Tally> | null;
  return (
    tally?.version === 1 &&
    typeof tally.mesa === 'string' &&
    isPositiveInteger(tally.electors) &&
    isPositiveInteger(tally.perPage) &&
    Array.isArray(tally.entries) &&
    tally.entries.every(isEntry) &&
    isOptionalEntries(tally.removed)
  );
};

export const isTallyStore = (value: unknown): value is TallyStore => {
  const store = value as Partial<TallyStore> | null;
  if (store?.version !== 2 || !Array.isArray(store.mesas)) return false;
  const ids = new Set<string>();
  for (const value of store.mesas) {
    const mesa = value as Partial<Mesa> | null;
    if (
      typeof mesa?.id !== 'string' ||
      !mesa.id.trim() ||
      ids.has(mesa.id) ||
      !isTally(mesa.tally)
    )
      return false;
    ids.add(mesa.id);
  }
  return ids.has(store.activeId ?? '');
};

export const saveStore = (store: TallyStore): boolean => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
};

export const loadStore = (): Stored => {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null)
      return { status: 'ok', store: singleMesaStore(), saved: true };
    const store: unknown = JSON.parse(raw);
    if (!isTallyStore(store)) throw new Error('Unknown format');
    return { status: 'ok', store, saved: true };
  } catch {
    return {
      status: 'unreadable',
      raw: raw === null ? '' : `${STORAGE_KEY}: ${raw}`,
    };
  }
};
