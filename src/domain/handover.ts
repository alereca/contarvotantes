import { copy } from '../copy';
import { isTally, isTallyStore } from './storage';
import { earliestEntry, MAX_ELECTORS, type Entry, type Tally } from './tally';

const prefix = 'CV1:';

export const encodeHandoverCode = (tally: Tally): string => {
  const payload = new TextEncoder().encode(
    JSON.stringify({
      m: tally.mesa,
      e: tally.electors,
      p: tally.perPage,
      n: tally.entries.map(({ orden, at }) =>
        at === undefined ? [orden] : [orden, at],
      ),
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
  const { m, e, p, n } = payload;
  if (!Array.isArray(n)) throw new Error('Invalid entries');
  const entries = n.map((item: unknown) => {
    if (!Array.isArray(item) || item.length < 1 || item.length > 2)
      throw new Error('Invalid entry');
    return { orden: item[0], ...(item.length === 2 ? { at: item[1] } : {}) };
  });
  return { version: 1, mesa: m, electors: e, perPage: p, entries };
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
      value.entries.every(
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
  const entries = new Map(target.entries.map((entry) => [entry.orden, entry]));
  const uniqueIncoming = new Map<number, Entry>();
  for (const entry of incoming.entries) {
    const previous = uniqueIncoming.get(entry.orden);
    uniqueIncoming.set(
      entry.orden,
      previous ? earliestEntry(previous, entry) : entry,
    );
  }
  let newCount = 0;
  let existingCount = 0;
  let earliestUpdatedCount = 0;
  let outOfRangeCount = 0;
  let highestOutOfRange = 0;
  for (const [orden, entry] of uniqueIncoming) {
    if (orden > target.electors) {
      outOfRangeCount++;
      highestOutOfRange = Math.max(highestOutOfRange, orden);
      if (!expandElectors || orden > MAX_ELECTORS) continue;
    }
    const previous = entries.get(orden);
    if (previous) {
      existingCount++;
      const earliest = earliestEntry(previous, entry);
      if (earliest !== previous) earliestUpdatedCount++;
      entries.set(orden, earliest);
    } else {
      newCount++;
      entries.set(orden, entry);
    }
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
  };
  return {
    newCount,
    existingCount,
    earliestUpdatedCount,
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
