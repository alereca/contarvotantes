import { describe, expect, it, vi } from 'vitest';
import { loadTally, saveTally, STORAGE_KEY } from './storage';
import { emptyTally } from './tally';

describe('loadTally', () => {
  it('starts empty without writing anything', () => {
    expect(loadTally()).toEqual({
      status: 'ok',
      tally: emptyTally(),
      saved: true,
    });
    expect(localStorage.length).toBe(0);
  });

  it('round-trips a saved tally with its timestamps', () => {
    const tally = { ...emptyTally(), entries: [{ orden: 3, at: 1000 }] };

    saveTally(tally);

    expect(loadTally()).toEqual({ status: 'ok', tally, saved: true });
  });

  it('migrates a lone total', () => {
    localStorage.setItem('total', '200');

    expect(loadTally()).toMatchObject({ tally: { electors: 200 } });
  });

  it('ignores leftover old keys once the new one exists', () => {
    saveTally(emptyTally());
    localStorage.setItem('ids', '[1]');

    expect(loadTally()).toMatchObject({ tally: { entries: [] } });
  });

  it.each([
    { entries: [{ orden: 0 }] },
    { entries: [{ orden: 1, at: 'x' }] },
    { entries: [null] },
    { electors: 10.5 },
    { perPage: 0 },
  ])('reports %j as unreadable', (broken) => {
    const raw = JSON.stringify({ ...emptyTally(), ...broken });
    localStorage.setItem(STORAGE_KEY, raw);

    expect(loadTally()).toEqual({
      status: 'unreadable',
      raw: `${STORAGE_KEY}: ${raw}`,
    });
  });

  it('reports blocked storage as unreadable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });

    expect(loadTally()).toEqual({ status: 'unreadable', raw: '' });
  });
});
