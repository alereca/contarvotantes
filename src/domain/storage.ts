import { emptyTally, highestOrden, type Entry, type Tally } from './tally';

export const STORAGE_KEY = 'contarvotantes';
const LEGACY_IDS_KEY = 'ids';
const LEGACY_TOTAL_KEY = 'total';

export type Stored =
  /** `saved` is false while the latest tally could not be written. */
  | { status: 'ok'; tally: Tally; saved: boolean }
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

const isTally = (value: unknown): value is Tally => {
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

const parseTally = (json: string): Tally => {
  const value: unknown = JSON.parse(json);
  if (!isTally(value)) throw new Error('Unknown format');
  return value;
};

const parseLegacyTally = (ids: string | null, total: string | null): Tally => {
  const ordenes: unknown = JSON.parse(ids ?? '[]');
  const electors = Number(total ?? emptyTally().electors);
  if (
    !Array.isArray(ordenes) ||
    !ordenes.every(isPositiveInteger) ||
    !(electors >= 1)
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

/** The old keys are only removed once the new one has been written. */
export const saveTally = (tally: Tally): boolean => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tally));
    localStorage.removeItem(LEGACY_IDS_KEY);
    localStorage.removeItem(LEGACY_TOTAL_KEY);
    return true;
  } catch {
    return false;
  }
};

export const loadTally = (): Stored => {
  const raw: string[] = [];
  const read = (key: string) => {
    const value = localStorage.getItem(key);
    if (value !== null) raw.push(`${key}: ${value}`);
    return value;
  };

  try {
    const json = read(STORAGE_KEY);
    if (json !== null) {
      return { status: 'ok', tally: parseTally(json), saved: true };
    }
    const ids = read(LEGACY_IDS_KEY);
    const total = read(LEGACY_TOTAL_KEY);
    if (ids === null && total === null) {
      return { status: 'ok', tally: emptyTally(), saved: true };
    }
    const tally = parseLegacyTally(ids, total);
    return { status: 'ok', tally, saved: saveTally(tally) };
  } catch {
    return { status: 'unreadable', raw: raw.join('\n') };
  }
};
