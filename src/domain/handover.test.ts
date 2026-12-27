import { describe, expect, it } from 'vitest';
import {
  encodeHandoverCode,
  mergeHandover,
  parseHandoverInput,
  previewHandoverMerge,
} from './handover';
import { buildJsonBackup } from './summary';
import {
  addEntry,
  emptyTally,
  removeEntry,
  singleMesaStore,
  startNewDay,
  type Change,
  type Tally,
} from './tally';

const incoming = {
  ...emptyTally(),
  mesa: 'Córdoba 🗳',
  entries: [{ orden: 4, at: 5 }, { orden: 2 }],
};

describe('handover input', () => {
  it('round-trips a compact URL-safe code with Unicode and untimed entries', () => {
    const code = encodeHandoverCode(incoming);
    expect(code).toMatch(/^CV1:[\w-]+$/);
    expect(code.length).toBeLessThan(
      buildJsonBackup(incoming, new Date(0)).length,
    );
    expect(parseHandoverInput(`\n ${code} `)).toEqual({ tally: incoming });
  });

  it('imports a v1 backup or a single mesa from a v2 store', () => {
    expect(
      parseHandoverInput(buildJsonBackup(incoming, new Date(0))),
    ).toMatchObject({ tally: incoming });
    expect(
      parseHandoverInput(JSON.stringify(singleMesaStore(incoming))),
    ).toEqual({ tally: incoming });
  });

  it('explains why a backup with multiple mesas cannot be merged', () => {
    const store = singleMesaStore(incoming);
    store.mesas.push({ id: 'other', tally: emptyTally() });
    expect(parseHandoverInput(JSON.stringify(store))).toEqual({
      error:
        'Este archivo tiene varias mesas. Importá el respaldo de una sola mesa.',
    });
  });

  it.each([
    '',
    'no JSON',
    'null',
    'CV1:??',
    'CV1:eyJuIjpbWzEsMl1dfQ',
    ...[
      { mesa: 3 },
      { version: 8 },
      { electors: 401 },
      { perPage: 101 },
      { entries: [{ orden: 0 }] },
      { entries: [{ orden: 1.4 }] },
      { entries: [{ orden: 401 }] },
      { entries: [{ orden: 1, at: null }] },
      { entries: [{ orden: 1, at: 'no' }] },
      { entries: [{ orden: 1, at: 1e20 }] },
      { entries: [{ orden: 1, also: [{ orden: 1, at: 1e20 }] }] },
      { removed: [{ orden: 401 }] },
      { removed: {} },
    ].map((change) => JSON.stringify({ ...incoming, ...change })),
  ])('rejects invalid input: %s', (input) => {
    expect(parseHandoverInput(input)).toHaveProperty('error');
  });

  it('rejects non-finite dates', () => {
    expect(
      parseHandoverInput(
        '{"version":1,"mesa":"","electors":100,"perPage":32,"entries":[{"orden":1,"at":1e999}]}',
      ),
    ).toHaveProperty('error');
  });
});

describe('handover merge', () => {
  it('unions votes and keeps the earliest known timestamp, without importing settings', () => {
    const target = {
      ...emptyTally(),
      mesa: '42',
      electors: 8,
      entries: [
        { orden: 1, at: 8 },
        { orden: 2, at: 7 },
        { orden: 4, at: 0 },
        { orden: 3 },
      ],
    };
    const backup = {
      ...incoming,
      electors: 400,
      perPage: 8,
      entries: [
        { orden: 9, at: 10 },
        { orden: 1, at: 4 },
        { orden: 1, at: 2 },
        { orden: 3, at: 5 },
        { orden: 4, at: 7 },
        { orden: 2 },
      ],
    };
    const merged = {
      ...target,
      electors: 9,
      entries: [
        { orden: 9, at: 10 },
        { orden: 2, at: 7, also: [{ orden: 2 }] },
        { orden: 3, at: 5, also: [{ orden: 3 }] },
        {
          orden: 1,
          at: 2,
          also: [
            { orden: 1, at: 4 },
            { orden: 1, at: 8 },
          ],
        },
        { orden: 4, at: 0, also: [{ orden: 4, at: 7 }] },
      ],
    };
    expect(
      previewHandoverMerge(target, backup, { expandElectors: true }),
    ).toEqual({
      newCount: 1,
      existingCount: 4,
      removedOrdenes: [],
      outOfRangeCount: 1,
      highestOutOfRange: 9,
      incomingMesa: incoming.mesa,
      mesaMismatch: true,
      merged,
    });
    expect(mergeHandover(target, backup, { expandElectors: true })).toEqual(
      merged,
    );
    expect(target.entries).toHaveLength(4);
  });

  it('counts unique out-of-range orders, but imports only in-range orders by default', () => {
    const target = { ...emptyTally(), electors: 200 };
    const entries = [
      { orden: 329, at: 10 },
      { orden: 329, at: 20 },
      { orden: 201 },
      { orden: 12 },
    ];
    const incoming = { ...emptyTally(), entries };
    expect(previewHandoverMerge(target, incoming)).toMatchObject({
      newCount: 1,
      existingCount: 0,
      outOfRangeCount: 2,
      highestOutOfRange: 329,
    });
    expect(mergeHandover(target, incoming)).toEqual({
      ...target,
      entries: [{ orden: 12 }],
    });
  });

  it('supports an empty backup, without a mismatch for an unnamed mesa', () => {
    const target = { ...emptyTally(), mesa: '42' };
    expect(previewHandoverMerge(target, emptyTally())).toEqual({
      newCount: 0,
      existingCount: 0,
      removedOrdenes: [],
      outOfRangeCount: 0,
      highestOutOfRange: 0,
      incomingMesa: '',
      mesaMismatch: false,
      merged: target,
    });
  });
});

describe('handover removals', () => {
  const unwrap = (change: Change) => {
    if ('error' in change) throw new Error(change.error);
    return change.tally;
  };
  const add = (tally: Tally, orden: number, at: number) =>
    unwrap(addEntry(tally, String(orden), at));
  const remove = (tally: Tally, orden: number) =>
    unwrap(removeEntry(tally, orden));
  const receive = (target: Tally, sender: Tally) =>
    mergeHandover(
      target,
      unwrap(parseHandoverInput(encodeHandoverCode(sender))),
    );
  const ordenes = ({ entries }: Tally) => entries.map(({ orden }) => orden);

  it('carries a removal to the other phone and keeps it after going back and forth', () => {
    let a = add(add(emptyTally(), 4, 10), 5, 20);
    const beforeRemoval = a;
    let b = receive(emptyTally(), a);
    a = remove(a, 5);
    for (let round = 0; round < 2; round++) {
      b = receive(b, a);
      expect(ordenes(b)).toEqual([4]);
      a = receive(a, b);
      expect(ordenes(a)).toEqual([4]);
      b = receive(b, beforeRemoval);
      expect(ordenes(b)).toEqual([4]);
    }
  });

  it('counts a removed voter entered again on either phone, even with a clock behind', () => {
    const shared = add(emptyTally(), 5, 100);
    const a = remove(shared, 5);
    const b = add(receive(shared, a), 5, 40);
    expect(receive(a, b).entries).toEqual([{ orden: 5, at: 40 }]);
    expect(receive(b, a).entries).toEqual([{ orden: 5, at: 40 }]);
    expect(ordenes(receive(b, shared))).toEqual([5]);

    const again = add(a, 5, 40);
    expect(receive(shared, again).entries).toEqual([{ orden: 5, at: 40 }]);
  });

  it('removes only the registrations the removing phone had seen', () => {
    const a = add(emptyTally(), 5, 10);
    const b = receive(add(emptyTally(), 5, 8), a);
    const corrected = remove(a, 5);
    expect(receive(b, corrected).entries).toEqual([{ orden: 5, at: 8 }]);
    expect(receive(corrected, b).entries).toEqual([{ orden: 5, at: 8 }]);

    const informed = remove(receive(a, b), 5);
    expect(ordenes(receive(b, informed))).toEqual([]);
  });

  it('previews the voters a code takes out, also from a JSON backup', () => {
    const b = add(add(add(emptyTally(), 12, 10), 5, 20), 7, 30);
    const a = add(remove(remove(b, 12), 5), 9, 40);
    expect(previewHandoverMerge(b, a)).toMatchObject({
      newCount: 1,
      existingCount: 1,
      removedOrdenes: [5, 12],
    });
    const backup = parseHandoverInput(buildJsonBackup(a, new Date(0)));
    expect(ordenes(mergeHandover(b, unwrap(backup)))).toEqual([9, 7]);
  });

  it('adds removals under a key that older versions ignore', () => {
    const a = remove(add(add(emptyTally(), 4, 10), 5, 20), 5);
    const code = encodeHandoverCode(receive(add(emptyTally(), 4, 8), a));
    expect(JSON.parse(atob(code.slice('CV1:'.length)))).toEqual({
      m: '',
      e: 350,
      p: 32,
      n: [
        [4, 8],
        [4, 10],
      ],
      r: [[5, 20]],
    });
  });

  it('forgets removals on a new day, so a backup can be restored', () => {
    const backup = add(emptyTally(), 5, 10);
    const cleared = unwrap(startNewDay(remove(backup, 5)));
    expect(ordenes(receive(cleared, backup))).toEqual([5]);
  });
});
