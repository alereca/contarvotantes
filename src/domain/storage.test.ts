import { describe, expect, it, vi } from 'vitest';
import { loadStore, saveStore, STORAGE_KEY } from './storage';
import { emptyTally, singleMesaStore } from './tally';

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

  it('ignores pre-v2 storage without deleting or migrating it', () => {
    localStorage.setItem('contarvotantes', JSON.stringify(emptyTally()));
    localStorage.setItem('ids', '[1]');
    localStorage.setItem('total', '200');

    expect(loadStore()).toEqual({
      status: 'ok',
      store: singleMesaStore(),
      saved: true,
    });
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(localStorage.length).toBe(3);
  });

  it('does not remove any keys when saving', () => {
    const removeItem = vi.spyOn(Storage.prototype, 'removeItem');
    expect(saveStore(singleMesaStore())).toBe(true);
    expect(removeItem).not.toHaveBeenCalled();
  });

  it.each([
    { entries: [{ orden: 0 }] },
    { entries: [{ orden: 1, at: 'x' }] },
    { entries: [null] },
    { entries: [{ orden: 1, also: [null] }] },
    { removed: [{ orden: 0 }] },
    { electors: 10.5 },
    { perPage: 0 },
  ])('reports %j as unreadable', (broken) => {
    const raw = JSON.stringify(
      singleMesaStore({ ...emptyTally(), ...broken } as ReturnType<
        typeof emptyTally
      >),
    );
    localStorage.setItem(STORAGE_KEY, raw);

    expect(loadStore()).toEqual({
      status: 'unreadable',
      raw: `${STORAGE_KEY}: ${raw}`,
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
