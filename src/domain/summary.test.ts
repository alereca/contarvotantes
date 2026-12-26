import { describe, expect, it } from 'vitest';
import {
  buildCsvExport,
  buildJsonBackup,
  exportFilename,
  formatShareSummary,
  hourlyTurnout,
  turnoutPace,
} from './summary';
import { emptyTally } from './tally';

const local = (hour: number, minute = 0, day = 25) =>
  new Date(2026, 9, day, hour, minute);

const tally = {
  ...emptyTally(),
  mesa: '1234',
  entries: [
    { orden: 65, at: local(10, 15).getTime() },
    { orden: 1, at: local(10).getTime() },
    { orden: 11, at: local(8).getTime() },
    { orden: 37 },
  ],
};

describe('hourly turnout', () => {
  it('bins local hours, includes zero-count hours and expands beyond opening hours', () => {
    const result = hourlyTurnout([
      ...tally.entries,
      { orden: 7, at: local(7, 59).getTime() },
      { orden: 8, at: local(18).getTime() },
    ]);
    expect(result).toMatchObject({
      timestampedCount: 5,
      untimestampedCount: 1,
      peakCount: 2,
    });
    expect(result.buckets.map(({ hour }) => hour)).toEqual([
      7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18,
    ]);
    expect(result.buckets.map(({ count }) => count)).toEqual([
      1, 1, 0, 2, 0, 0, 0, 0, 0, 0, 0, 1,
    ]);
  });

  it('uses the default range and accepts legacy and invalid timestamps', () => {
    expect(hourlyTurnout([])).toEqual({
      buckets: Array.from({ length: 10 }, (_, index) => ({
        hour: index + 8,
        count: 0,
      })),
      timestampedCount: 0,
      untimestampedCount: 0,
      peakCount: 0,
    });
    expect(
      hourlyTurnout([{ orden: 1 }, { orden: 2, at: Number.MAX_VALUE }]),
    ).toMatchObject({ timestampedCount: 0, untimestampedCount: 2 });
  });
});

describe('turnout pace and projection', () => {
  it('uses today’s timed registrations from the first timestamp to now and projects from the full counted total', () => {
    expect(turnoutPace(tally, local(12))).toEqual({
      votersPerHour: 0.5,
      projectedTurnout: 7,
    });
    expect(turnoutPace(tally, local(18)).projectedTurnout).toBe(4);
    expect(turnoutPace(tally, local(18, 1))).toEqual({
      votersPerHour: 2 / (10 + 1 / 60),
      projectedTurnout: null,
    });
  });

  it('caps the projection at the number of electors', () => {
    expect(
      turnoutPace({ ...tally, electors: 65 }, local(10, 15)).projectedTurnout,
    ).toBe(11);
    const at = local(8).getTime();
    expect(
      turnoutPace(
        {
          ...tally,
          entries: [
            { orden: 1, at },
            { orden: 2, at },
          ],
        },
        local(8, 1),
      ).projectedTurnout,
    ).toBe(350);
  });

  it('has no pace for zero, one, stale, future or too-short observations', () => {
    const at = local(8).getTime();
    const now = new Date(at + 30_000);
    for (const entries of [
      [],
      [{ orden: 1 }],
      [{ orden: 1, at }],
      [
        { orden: 1, at },
        { orden: 2, at },
      ],
      [
        { orden: 1, at: local(8, 0, 24).getTime() },
        { orden: 2, at },
        { orden: 3, at: local(8, 1).getTime() },
      ],
    ]) {
      expect(turnoutPace({ ...tally, entries }, now)).toEqual({
        votersPerHour: null,
        projectedTurnout: null,
      });
    }
  });
});

describe('sharing and export', () => {
  it('formats a Spanish update with local time and omits unavailable pace and mesa', () => {
    expect(formatShareSummary(tally, local(12))).toBe(
      'Mesa 1234\nVotaron 4 de 350 electores (1,1 %)\nRitmo actual: 0,5 votantes/h\nActualizado a las 12:00',
    );
    expect(formatShareSummary(emptyTally(), local(8, 1))).toBe(
      'Resumen de la jornada\nVotaron 0 de 350 electores (0 %)\nActualizado a las 08:01',
    );
  });

  it('keeps the versioned tally intact in the JSON backup', () => {
    const now = local(12);
    expect(JSON.parse(buildJsonBackup(tally, now))).toEqual({
      ...tally,
      exportedAt: now.toISOString(),
    });
  });

  it('exports sorted order numbers, derived pages and ISO timestamps or blanks', () => {
    const header = 'Número de orden,Página del padrón,Fecha y hora\r\n';
    expect(buildCsvExport(emptyTally())).toBe(header);
    expect(buildCsvExport(tally)).toBe(
      header +
        `1,1,${local(10).toISOString()}\r\n11,1,${local(8).toISOString()}\r\n37,2,\r\n65,3,${local(10, 15).toISOString()}\r\n`,
    );
    expect(tally.entries.map(({ orden }) => orden)).toEqual([65, 1, 11, 37]);
  });

  it('uses local dates and safe mesa names in filenames', () => {
    expect(exportFilename(tally, 'csv', local(0))).toBe(
      'contarvotantes-mesa-1234-2026-10-25.csv',
    );
    expect(exportFilename({ ...tally, mesa: 'Ñ / 45' }, 'json', local(0))).toBe(
      'contarvotantes-mesa-Ñ-45-2026-10-25.json',
    );
    expect(exportFilename(emptyTally(), 'json', local(0))).toBe(
      'contarvotantes-2026-10-25.json',
    );
  });
});
