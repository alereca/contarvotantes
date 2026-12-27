import { describe, expect, it } from 'vitest';
import {
  addEntry,
  createMesa,
  deleteMesa,
  emptyTally,
  getActiveMesa,
  mergeStore,
  mergeTally,
  padronPageCount,
  padronPageRange,
  removeEntry,
  selectMesa,
  singleMesaStore,
  updateActiveTally,
  updateConfig,
  type Tally,
  type TallyStore,
} from './tally';

const tally = (ordenes: number[], electors = 350): Tally => ({
  ...emptyTally(),
  electors,
  entries: ordenes.map((orden) => ({ orden, at: orden })),
});

describe('mergeTally', () => {
  it('preserves an earlier handover timestamp while merging other tab entries', () => {
    const base = tally([2]);
    const mine = { ...base, entries: [{ orden: 2, at: 1 }] };
    const theirs = tally([3, 2]);
    expect(mergeTally(base, mine, theirs).entries).toEqual([
      { orden: 3, at: 3 },
      { orden: 2, at: 1 },
    ]);
  });

  it('keeps both sides’ additions, newest first', () => {
    expect(mergeTally(tally([1]), tally([4, 2, 1]), tally([3, 1]))).toEqual(
      tally([4, 3, 2, 1]),
    );
  });

  it('keeps both sides’ removals', () => {
    expect(mergeTally(tally([3, 2, 1]), tally([3, 2]), tally([3, 1]))).toEqual(
      tally([3]),
    );
  });

  it('keeps each side’s removals for the next handover', () => {
    const base = tally([3, 2, 1]);
    const remove = (orden: number) => {
      const change = removeEntry(base, orden);
      if ('error' in change) throw new Error(change.error);
      return change.tally;
    };
    expect(mergeTally(base, remove(1), remove(2))).toEqual({
      ...tally([3]),
      removed: tally([1, 2]).entries,
    });
  });

  it('drops the removals that a new day cleared on either side', () => {
    const base = { ...tally([]), removed: tally([5]).entries };
    const settings = { ...base, perPage: 16 };
    const newDay = tally([]);
    expect(mergeTally(base, settings, newDay)).toEqual({
      ...newDay,
      perPage: 16,
    });
    expect(mergeTally(base, newDay, base)).toEqual(newDay);
    expect(mergeTally(base, settings, base).removed).toEqual(base.removed);
  });

  it('does not duplicate a number both sides added', () => {
    expect(mergeTally(tally([]), tally([1]), tally([1]))).toEqual(tally([1]));
  });

  it('keeps votes added elsewhere during an unsaved new day', () => {
    expect(mergeTally(tally([2, 1]), tally([]), tally([3, 2, 1]))).toEqual(
      tally([3]),
    );
  });

  it('takes the total from the side that changed it', () => {
    const base = tally([], 350);

    expect(mergeTally(base, base, tally([], 300)).electors).toBe(300);
    expect(mergeTally(base, tally([], 400), base).electors).toBe(400);
  });

  it('never leaves the total below a merged number', () => {
    expect(mergeTally(tally([]), tally([], 100), tally([200])).electors).toBe(
      200,
    );
  });

  it('merges unsaved mesa and page settings independently', () => {
    const base = tally([]);
    expect(
      mergeTally(base, { ...base, mesa: '1234' }, { ...base, perPage: 16 }),
    ).toEqual({
      ...base,
      mesa: '1234',
      perPage: 16,
    });
  });
});

describe('mesa store operations', () => {
  const config = { mesa: '42', electors: '200', perPage: '16' };
  const start = singleMesaStore(tally([3]));

  it('creates, switches, edits, and deletes mesas without mixing data', () => {
    const created = createMesa(start, config);
    if ('error' in created) throw new Error(created.error);
    const { store } = created;
    expect(getActiveMesa(store).tally).toEqual({
      ...emptyTally(),
      mesa: '42',
      electors: 200,
      perPage: 16,
    });
    expect(store.activeId).not.toBe(start.activeId);
    const edited = updateActiveTally(store, (current) =>
      addEntry(current, '7', 10),
    );
    if ('error' in edited) throw new Error(edited.error);
    expect(getActiveMesa(edited.store).tally.entries).toEqual([
      { orden: 7, at: 10 },
    ]);
    expect(selectMesa(edited.store, start.activeId)).toEqual({
      store: { ...edited.store, activeId: start.activeId },
    });
    expect(deleteMesa(edited.store, store.activeId)).toEqual({ store: start });
  });

  it('rejects invalid configs and selections, and keeps at least one mesa', () => {
    expect(createMesa(start, { ...config, electors: '0' })).toHaveProperty(
      'error',
    );
    expect(selectMesa(start, 'missing')).toHaveProperty('error');
    expect(deleteMesa(start, start.activeId)).toHaveProperty('error');
    expect(
      updateActiveTally(start, (current) => addEntry(current, '0', 10)),
    ).toHaveProperty('error');
    expect(getActiveMesa(start).tally.entries).toEqual(tally([3]).entries);
  });

  it('rejects duplicate numbers on create and edit, including leading zeros', () => {
    const first = singleMesaStore({ ...emptyTally(), mesa: '42' });
    expect(createMesa(first, { ...config, mesa: ' 042 ' })).toHaveProperty(
      'error',
    );
    const created = createMesa(first, { ...config, mesa: '43' });
    if ('error' in created) throw new Error(created.error);
    expect(
      updateActiveTally(created.store, (current) =>
        updateConfig(current, { mesa: '42' }),
      ),
    ).toHaveProperty('error');
    expect(
      updateActiveTally(created.store, (current) =>
        updateConfig(current, { mesa: ' 43 ' }),
      ),
    ).toEqual(created);
  });

  it('allows only one unnamed mesa', () => {
    expect(createMesa(start, { ...config, mesa: '' })).toHaveProperty('error');
    const created = createMesa(start, config);
    if ('error' in created) throw new Error(created.error);
    expect(
      updateActiveTally(created.store, (current) =>
        updateConfig(current, { mesa: ' ' }),
      ),
    ).toHaveProperty('error');
  });
});

describe('mergeStore', () => {
  const mesa = (id: string, ordenes: number[]) => ({
    id,
    tally: tally(ordenes),
  });
  const store = (
    activeId: string,
    ...mesas: TallyStore['mesas']
  ): TallyStore => ({ version: 2, activeId, mesas });
  const a = mesa('a', [1]);
  const b = mesa('b', []);
  const base = store('a', a, b);

  it('merges votes for the same mesa and preserves mesas added in either tab', () => {
    const mine = store('c', mesa('a', [3, 1]), b, mesa('c', [5]));
    const theirs = store('d', mesa('a', [4, 1]), b, mesa('d', [7]));
    expect(mergeStore(base, mine, theirs)).toEqual(
      store('c', mesa('a', [4, 3, 1]), b, mesa('d', [7]), mesa('c', [5])),
    );
  });

  it('respects deletions in either tab and falls back from a deleted active mesa', () => {
    const c = mesa('c', []);
    expect(mergeStore(base, store('a', a), store('c', b, c))).toEqual(
      store('c', c),
    );
  });

  it('preserves a selection elsewhere while merging an unsaved registration', () => {
    const updated = mesa('a', [3, 1]);
    expect(mergeStore(base, store('a', updated, b), store('b', a, b))).toEqual(
      store('b', updated, b),
    );
  });

  it('retains a mesa when deletions in the two tabs would leave none', () => {
    expect(mergeStore(base, store('a', a), store('b', b))).toEqual(
      store('b', b),
    );
  });
});

describe('adding a number', () => {
  it.each([
    ['abc', 'Ingresá un número.'],
    ['1e2', 'Ingresá un número.'],
    ['0x10', 'Ingresá un número.'],
    ['1.5', 'Ingresá un número de orden entero.'],
    ['10.5', 'Ingresá un número de orden entero.'],
    ['0', 'El número debe ser al menos 1.'],
    ['351', 'El número no debe ser mayor que 350.'],
  ])('rejects %s without changing the tally', (value, error) => {
    const initial = emptyTally();
    expect(addEntry(initial, value, 10)).toEqual({ error });
    expect(initial.entries).toEqual([]);
  });
});

describe('updateConfig', () => {
  const config = { mesa: ' 1234 ', electors: ' 200 ', perPage: ' 16 ' };

  it('preserves current settings omitted from a partial edit', () => {
    const initial = { ...tally([200], 250), mesa: '1234', perPage: 16 };
    expect(updateConfig(initial, { mesa: '' })).toEqual({
      tally: { ...initial, mesa: '' },
    });
    expect(updateConfig(initial, {})).toEqual({ tally: initial });
  });

  it('trims the mesa, updates all settings, and preserves existing entries', () => {
    const initial = tally([200, 100]);
    expect(updateConfig(initial, config)).toEqual({
      tally: { ...initial, mesa: '1234', electors: 200, perPage: 16 },
    });
    expect(initial).toEqual(tally([200, 100]));
  });

  it.each([
    [1, 1],
    [400, 100],
  ])('accepts %i electors and %i per page', (electors, perPage) => {
    expect(
      updateConfig(emptyTally(), {
        mesa: '   ',
        electors: String(electors),
        perPage: String(perPage),
      }),
    ).toEqual({ tally: { ...emptyTally(), electors, perPage } });
  });

  it.each([
    ['', 'Ingresá un número.'],
    ['abc', 'Ingresá un número.'],
    ['1e2', 'Ingresá un número.'],
    ['0x10', 'Ingresá un número.'],
    ['10.5', 'Ingresá un total de electores entero.'],
    ['0', 'El total debe ser al menos 1.'],
    ['401', 'El total no debe ser mayor que 400.'],
    [
      '199',
      'El total no puede ser menor que 200, el mayor número de orden ya ingresado.',
    ],
  ])('rejects %s electors', (electors, error) => {
    expect(updateConfig(tally([200]), { ...config, electors })).toEqual({
      error,
    });
  });

  it.each(['', '0', '101', '2.5', '1e2', '0x10', 'abc'])(
    'rejects %s per page',
    (perPage) => {
      expect(updateConfig(emptyTally(), { ...config, perPage })).toEqual({
        error:
          'Ingresá un número entero del 1 al 100 para los electores por página.',
      });
    },
  );
});

describe('padron pagination', () => {
  it('computes page count and clamps page ranges to electors', () => {
    expect(padronPageCount(350, 32)).toBe(11);
    expect(padronPageCount(32, 32)).toBe(1);
    expect(padronPageRange(1, 350, 32)).toEqual({ start: 1, end: 32 });
    expect(padronPageRange(11, 350, 32)).toEqual({ start: 321, end: 350 });
    expect(padronPageRange(99, 350, 32)).toEqual({ start: 321, end: 350 });
    expect(padronPageRange(0, 350, 32)).toEqual({ start: 1, end: 32 });
  });
});
