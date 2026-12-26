import { describe, expect, it } from 'vitest';
import {
  addEntry,
  emptyTally,
  mergeTally,
  padronPageCount,
  padronPageRange,
  updateConfig,
  type Tally,
} from './tally';

const tally = (ordenes: number[], electors = 350): Tally => ({
  ...emptyTally(),
  electors,
  entries: ordenes.map((orden) => ({ orden, at: orden })),
});

describe('mergeTally', () => {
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
