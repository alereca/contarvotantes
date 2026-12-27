import { copy } from '../copy';
import { isTally, isTallyStore } from './storage';
import {
  joinEntries,
  joinRemoved,
  MAX_ELECTORS,
  registrations,
  type Entry,
  type Tally,
} from './tally';

const prefix = 'CV1:';

const encodeEntries = (entries: Entry[]) =>
  entries.map(({ orden, at }) => (at === undefined ? [orden] : [orden, at]));

const decodeEntries = (items: unknown): Entry[] => {
  if (!Array.isArray(items)) throw new Error('Invalid entries');
  return items.map((item: unknown) => {
    if (!Array.isArray(item) || item.length < 1 || item.length > 2)
      throw new Error('Invalid entry');
    return { orden: item[0], ...(item.length === 2 ? { at: item[1] } : {}) };
  });
};

export const encodeHandoverCode = (tally: Tally): string => {
  const payload = new TextEncoder().encode(
    JSON.stringify({
      m: tally.mesa,
      e: tally.electors,
      p: tally.perPage,
      n: encodeEntries(tally.entries.flatMap(registrations)),
      // Versions that do not know this key ignore it and import only `n`.
      r: tally.removed && encodeEntries(tally.removed),
    }),
  );
  return (
    prefix +
    btoa(Array.from(payload, (byte) => String.fromCharCode(byte)).join(''))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '')
  );
};

const decodeHandoverCode = (code: string): unknown => {
  if (!/^[\w-]+$/.test(code)) throw new Error('Invalid code');
  const bytes = Uint8Array.from(
    atob(code.replace(/-/g, '+').replace(/_/g, '/')),
    (char) => char.charCodeAt(0),
  );
  const payload = JSON.parse(
    new TextDecoder('utf-8', { fatal: true }).decode(bytes),
  );
  const { m, e, p, n, r } = payload;
  return {
    version: 1,
    mesa: m,
    electors: e,
    perPage: p,
    entries: decodeEntries(n),
    ...(r === undefined ? {} : { removed: decodeEntries(r) }),
  };
};

export const parseHandoverInput = (
  raw: string,
): { tally: Tally } | { error: string } => {
  const text = raw.trim();
  try {
    let value: unknown = text.startsWith(prefix)
      ? decodeHandoverCode(text.slice(prefix.length))
      : JSON.parse(text);
    if (isTallyStore(value)) {
      if (value.mesas.length !== 1)
        return { error: copy.handover.multipleMesas };
      value = value.mesas[0].tally;
    }
    if (
      isTally(value) &&
      value.electors <= MAX_ELECTORS &&
      value.perPage <= 100 &&
      [...value.entries, ...(value.removed ?? [])]
        .flatMap(registrations)
        .every(
          ({ orden, at }) =>
            orden <= MAX_ELECTORS &&
            (at === undefined || !Number.isNaN(new Date(at).getTime())),
        )
    )
      return { tally: value };
  } catch {
    return { error: copy.handover.invalid };
  }
  return { error: copy.handover.invalid };
};

export interface HandoverOptions {
  expandElectors?: boolean;
}

export const previewHandoverMerge = (
  target: Tally,
  incoming: Tally,
  { expandElectors = false }: HandoverOptions = {},
) => {
  const removal = joinRemoved(target, incoming);
  const joinInto = (joined: Map<number, Entry>, entry: Entry) => {
    const previous = joined.get(entry.orden);
    const next = joinEntries(
      previous ? [previous, entry] : [entry],
      removal.removed,
    );
    if (next) joined.set(entry.orden, next);
    return joined;
  };
  const targetOrdenes = new Set(target.entries.map(({ orden }) => orden));
  const entries = target.entries.reduce(joinInto, new Map<number, Entry>());
  const uniqueIncoming = incoming.entries.reduce(
    joinInto,
    new Map<number, Entry>(),
  );
  let newCount = 0;
  let existingCount = 0;
  let outOfRangeCount = 0;
  let highestOutOfRange = 0;
  for (const [orden, entry] of uniqueIncoming) {
    if (orden > target.electors) {
      outOfRangeCount++;
      highestOutOfRange = Math.max(highestOutOfRange, orden);
      if (!expandElectors || orden > MAX_ELECTORS) continue;
    }
    if (targetOrdenes.has(orden)) existingCount++;
    else newCount++;
    joinInto(entries, entry);
  }
  const mergedEntries = [...entries.values()].sort(
    (a, b) => (b.at ?? 0) - (a.at ?? 0),
  );
  const merged: Tally = {
    ...target,
    electors: expandElectors
      ? Math.max(target.electors, Math.min(MAX_ELECTORS, highestOutOfRange))
      : target.electors,
    entries: mergedEntries,
    ...removal,
  };
  return {
    newCount,
    existingCount,
    removedOrdenes: [...targetOrdenes]
      .filter((orden) => !entries.has(orden))
      .sort((a, b) => a - b),
    outOfRangeCount,
    highestOutOfRange,
    incomingMesa: incoming.mesa,
    mesaMismatch: Boolean(
      target.mesa && incoming.mesa && target.mesa !== incoming.mesa,
    ),
    merged,
  };
};

export const mergeHandover = (
  target: Tally,
  incoming: Tally,
  options?: HandoverOptions,
): Tally => previewHandoverMerge(target, incoming, options).merged;
