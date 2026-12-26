import {
  emptyTally,
  highestOrden,
  singleMesaStore,
  type Entry,
  type Mesa,
  type Tally,
  type TallyStore,
} from './tally';

export const STORAGE_KEY = 'contarvotantes:v2';
const LEGACY_V1_KEY = 'contarvotantes';
const LEGACY_IDS_KEY = 'ids';
const LEGACY_TOTAL_KEY = 'total';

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
    (entry.at === undefined || Number.isFinite(entry.at))
  );
};

export const isTally = (value: unknown): value is Tally => {
  const tally = value as Partial<Tally> | null;
  return (
    tally?.version === 1 &&
    typeof tally.mesa === 'string' &&
    isPositiveInteger(tally.electors) &&
    isPositiveInteger(tally.perPage) &&
    Array.isArray(tally.entries) &&
    tally.entries.every(isEntry)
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

const parseLegacyTally = (ids: string | null, total: string | null): Tally => {
  const ordenes: unknown = JSON.parse(ids ?? '[]');
  const electors = Number(total ?? emptyTally().electors);
  if (
    !Array.isArray(ordenes) ||
    !ordenes.every(isPositiveInteger) ||
    !Number.isFinite(electors) ||
    electors < 1
  ) {
    throw new Error('Unknown format');
  }
  const entries = ordenes.map((orden) => ({ orden }));
  return {
    ...emptyTally(),
    // The old app allowed a total below the numbers already entered.
    electors: Math.max(Math.floor(electors), highestOrden(entries)),
    entries,
  };
};

/** Keep the v1 key for older tabs; remove pre-v1 keys only after a successful write. */
export const saveStore = (store: TallyStore): boolean => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    localStorage.removeItem(LEGACY_IDS_KEY);
    localStorage.removeItem(LEGACY_TOTAL_KEY);
    return true;
  } catch {
    return false;
  }
};

export const loadStore = (): Stored => {
  const raw: string[] = [];
  const read = (key: string) => {
    const value = localStorage.getItem(key);
    if (value !== null) raw.push(`${key}: ${value}`);
    return value;
  };

  try {
    const json = read(STORAGE_KEY);
    if (json !== null) {
      const value: unknown = JSON.parse(json);
      if (!isTallyStore(value)) throw new Error('Unknown format');
      return { status: 'ok', store: value, saved: true };
    }
    const v1 = read(LEGACY_V1_KEY);
    if (v1 !== null) {
      const value: unknown = JSON.parse(v1);
      if (!isTally(value)) throw new Error('Unknown format');
      const store = singleMesaStore(value);
      return { status: 'ok', store, saved: saveStore(store) };
    }
    const ids = read(LEGACY_IDS_KEY);
    const total = read(LEGACY_TOTAL_KEY);
    if (ids === null && total === null) {
      return { status: 'ok', store: singleMesaStore(), saved: true };
    }
    const store = singleMesaStore(parseLegacyTally(ids, total));
    return { status: 'ok', store, saved: saveStore(store) };
  } catch {
    return { status: 'unreadable', raw: raw.join('\n') };
  }
};
