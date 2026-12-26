import { describe, expect, it, vi } from 'vitest';
import { loadStore, saveStore, STORAGE_KEY } from './storage';
import { emptyTally, singleMesaStore } from './tally';

const V1_KEY = 'contarvotantes';

describe('loadStore', () => {
  it('starts empty without writing anything', () => {
    expect(loadStore()).toEqual({
      status: 'ok',
      store: singleMesaStore(),
      saved: true,
    });
    expect(localStorage.length).toBe(0);
  });

  it('round-trips a saved tally with its timestamps', () => {
    const tally = { ...emptyTally(), entries: [{ orden: 3, at: 1000 }] };
    const store = singleMesaStore(tally);

    saveStore(store);

    expect(loadStore()).toEqual({ status: 'ok', store, saved: true });
  });

  it('migrates a v1 tally without changing its configuration or entries', () => {
    const tally = {
      ...emptyTally(),
      mesa: '123',
      electors: 211,
      perPage: 25,
      entries: [{ orden: 11, at: 1000 }, { orden: 4 }],
    };
    const raw = JSON.stringify(tally);
    localStorage.setItem(V1_KEY, raw);
    const store = loadStore();
    expect(store).toEqual({
      status: 'ok',
      store: singleMesaStore(tally),
      saved: true,
    });
    expect(JSON.parse(localStorage.getItem('contarvotantes:v2')!)).toEqual(
      singleMesaStore(tally),
    );
    expect(localStorage.getItem(V1_KEY)).toBe(raw);
  });

  it('preserves v1 data when migration cannot be written', () => {
    const tally = { ...emptyTally(), entries: [{ orden: 7 }] };
    const raw = JSON.stringify(tally);
    localStorage.setItem(V1_KEY, raw);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    expect(loadStore()).toEqual({
      status: 'ok',
      store: singleMesaStore(tally),
      saved: false,
    });
    expect(localStorage.getItem(V1_KEY)).toBe(raw);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('migrates legacy entries and totals into the first mesa', () => {
    localStorage.setItem('ids', '[8,2]');
    localStorage.setItem('total', '10');
    expect(loadStore()).toEqual({
      status: 'ok',
      store: singleMesaStore({
        ...emptyTally(),
        electors: 10,
        entries: [{ orden: 8 }, { orden: 2 }],
      }),
      saved: true,
    });
    expect(localStorage.getItem('ids')).toBeNull();
    expect(localStorage.getItem('total')).toBeNull();
  });

  it('migrates a lone total', () => {
    localStorage.setItem('total', '200');

    expect(loadStore()).toMatchObject({
      store: { mesas: [{ tally: { electors: 200 } }] },
    });
  });

  it('ignores leftover old keys once the new one exists', () => {
    saveStore(singleMesaStore());
    localStorage.setItem('ids', '[1]');

    expect(loadStore()).toMatchObject({
      store: { mesas: [{ tally: { entries: [] } }] },
    });
  });

  it('keeps saved mesas if an older tab resets the v1 tally', () => {
    const legacy = { ...emptyTally(), entries: [{ orden: 1 }] };
    localStorage.setItem(V1_KEY, JSON.stringify(legacy));
    const store = singleMesaStore(legacy);
    store.mesas.push({ id: 'second', tally: { ...emptyTally(), mesa: '42' } });
    saveStore(store);
    expect(localStorage.getItem(V1_KEY)).toBe(JSON.stringify(legacy));

    localStorage.setItem(V1_KEY, JSON.stringify(emptyTally()));

    expect(loadStore()).toEqual({ status: 'ok', store, saved: true });
  });

  it.each([
    { entries: [{ orden: 0 }] },
    { entries: [{ orden: 1, at: 'x' }] },
    { entries: [null] },
    { electors: 10.5 },
    { perPage: 0 },
  ])('reports %j as unreadable', (broken) => {
    const raw = JSON.stringify({ ...emptyTally(), ...broken });
    localStorage.setItem(V1_KEY, raw);

    expect(loadStore()).toEqual({
      status: 'unreadable',
      raw: `${V1_KEY}: ${raw}`,
    });
  });

  it.each([
    { activeId: 'missing' },
    { mesas: [] },
    { mesas: [{ id: '', tally: emptyTally() }] },
    { mesas: [...singleMesaStore().mesas, ...singleMesaStore().mesas] },
    { mesas: [{ id: 'mesa-1', tally: { ...emptyTally(), entries: [null] } }] },
  ])('rejects malformed v2 stores: %j', (broken) => {
    const raw = JSON.stringify({ ...singleMesaStore(), ...broken });
    localStorage.setItem(V1_KEY, JSON.stringify(emptyTally()));
    localStorage.setItem(STORAGE_KEY, raw);
    expect(loadStore()).toEqual({
      status: 'unreadable',
      raw: `${STORAGE_KEY}: ${raw}`,
    });
    expect(localStorage.getItem(STORAGE_KEY)).toBe(raw);
  });

  it('reports blocked storage as unreadable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });

    expect(loadStore()).toEqual({ status: 'unreadable', raw: '' });
  });
});
