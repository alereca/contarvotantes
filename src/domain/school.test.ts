import encodeQR from 'qr';
import decodeQR from 'qr/decode.js';
import { describe, expect, it, vi } from 'vitest';
import { nextReportId, PHONE_KEY } from './phone';
import {
  applyReport,
  emptySchool,
  encodeTotals,
  findMesa,
  isSafe,
  judge,
  judgeScan,
  loadSchool,
  parseSummaries,
  parseTotals,
  previewPaste,
  readHandTotals,
  removeMesa,
  saveSchool,
  SCHOOL_KEY,
  schoolTotals,
  type School,
  type SchoolReport,
} from './school';
import { formatShareSummary } from './summary';
import { emptyTally } from './tally';

const local = (hour: number, minute = 0, day = 13) =>
  new Date(2027, 5, day, hour, minute).getTime();
const now = local(14, 30);

const summary = (
  voted: number,
  hour: number,
  { mesa = '1234', phone = 'k3f9', seq = 1, day = 13, minute = 0 } = {},
) =>
  formatShareSummary(
    {
      ...emptyTally(),
      mesa,
      entries: Array.from({ length: voted }, (_, index) => ({
        orden: index + 1,
      })),
    },
    new Date(local(hour, minute, day)),
    { phone, seq },
  );

/** What the version before the school view shares. */
const oldSummary = (voted: number, hour: number, mesa = '1234', minute = 0) =>
  formatShareSummary(
    {
      ...emptyTally(),
      mesa,
      entries: Array.from({ length: voted }, (_, index) => ({
        orden: index + 1,
      })),
    },
    new Date(local(hour, minute)),
  );

const paste = (
  voted: number,
  at: number,
  phone = 'k3f9',
  seq = 1,
): SchoolReport => ({ voted, electors: 350, at, source: 'paste', phone, seq });
const oldPaste = (voted: number, at: number): SchoolReport => ({
  voted,
  electors: 350,
  at,
  source: 'paste',
});
const hand = (voted: number, at: number): SchoolReport => ({
  ...oldPaste(voted, at),
  source: 'hand',
});
const board = (...reports: [string, SchoolReport][]) =>
  reports.reduce<School>(
    (school, [mesa, report]) => applyReport(school, mesa, report),
    emptySchool(),
  );

/** Applies what the preview ticks by itself. */
const accept = (school: School, text: string, at = now) =>
  previewPaste(school, text, at)
    .rows.filter((row) => row.mesa !== null && isSafe(row))
    .reduce(
      (latest, row) => applyReport(latest, row.mesa!, row.report),
      school,
    );

describe('reading summaries', () => {
  it('reads the summary that the app shares', () => {
    expect(parseSummaries(summary(214, 14, { seq: 41 }), now)).toEqual({
      summaries: [{ mesa: '1234', report: paste(214, local(14), 'k3f9', 41) }],
      otherDayCount: 0,
      unreadableCount: 0,
    });
  });

  it.each([
    ['iPhone', '[13/6/27, 14:02:11] Ana: '],
    ['Android', '[14:02, 13/6/2027] Ana: '],
    ['an exported chat', '13/6/2027, 14:02 - Mesa 9 Ana: '],
    ['a quote', '> '],
    ['invisible marks', '\u200e[13/6/27, 14:02:11] Ana\u202f: \u200e'],
  ])('reads several messages copied from %s', (_, prefix) => {
    const text = [
      `${prefix}${summary(100, 14)}`,
      `${prefix}Buenas, falta gente en la mesa 3`,
      `${prefix}${summary(90, 13, { mesa: '1235', phone: 'aaaa' })}`,
    ].join('\n');
    expect(
      parseSummaries(text, now).summaries.map(({ mesa, report }) => [
        mesa,
        report.voted,
        report.phone,
      ]),
    ).toEqual([
      ['1234', 100, 'k3f9'],
      ['1235', 90, 'aaaa'],
    ]);
  });

  it('reads summaries from versions without a report number', () => {
    expect(parseSummaries(oldSummary(10, 9), now).summaries).toEqual([
      { mesa: '1234', report: oldPaste(10, local(9)) },
    ]);
  });

  it('keeps apart a summary whose title was lost', () => {
    const untitled = summary(90, 13, { phone: 'aaaa' })
      .split('\n')
      .slice(1)
      .join('\n');
    const { summaries } = parseSummaries(
      `${summary(100, 14)}\n${untitled}`,
      now,
    );
    expect(summaries).toEqual([
      { mesa: '1234', report: paste(100, local(14)) },
      { mesa: null, report: paste(90, local(13), 'aaaa') },
    ]);
  });

  it('gives no mesa to a summary without a number', () => {
    const { summaries } = parseSummaries(summary(5, 9, { mesa: '' }), now);
    expect(summaries).toEqual([{ mesa: null, report: paste(5, local(9)) }]);
  });

  it('leaves out another day', () => {
    expect(parseSummaries(summary(214, 14, { day: 12 }), now)).toEqual({
      summaries: [],
      otherDayCount: 1,
      unreadableCount: 0,
    });
  });

  it('counts the hours after midnight as the same day', () => {
    const late = local(0, 20, 14);
    const { summaries, otherDayCount } = parseSummaries(
      [
        summary(214, 23, { minute: 50 }),
        summary(215, 0, { day: 14, minute: 10, mesa: '7' }),
      ].join('\n'),
      late,
    );
    expect(otherDayCount).toBe(0);
    expect(summaries.map(({ report }) => report.at)).toEqual([
      local(23, 50),
      local(0, 10, 14),
    ]);
  });

  it.each([
    'Mesa 1\nVotaron 351 de 350 electores\nActualizado a las 14:00',
    'Mesa 1\nVotaron 10 de 0 electores\nActualizado a las 14:00',
    'Mesa 1\nVotaron 10 de 999 electores\nActualizado a las 14:00',
    'Mesa 1\nVotaron 10 de 350 electores\nActualizado a las 25:00',
    'Mesa 1\nVotaron 10 de 350 electores',
  ])('counts an impossible summary as unreadable: %s', (text) => {
    expect(parseSummaries(text, now)).toEqual({
      summaries: [],
      otherDayCount: 0,
      unreadableCount: 1,
    });
  });

  it('finds nothing in other text', () => {
    expect(parseSummaries('Hola\nMesa 3: todo bien', now).summaries).toEqual(
      [],
    );
  });
});

describe('which number wins', () => {
  const withK3 = findMesa(board(['1', paste(100, local(12), 'k3f9', 5)]), '1');

  it('takes the highest report of the same phone, whatever its time', () => {
    expect(judge(withK3, paste(110, local(11), 'k3f9', 6), now)).toBe('newer');
    expect(judge(withK3, paste(100, local(12), 'k3f9', 5), now)).toBe('old');
    expect(judge(withK3, paste(90, local(13), 'k3f9', 4), now)).toBe('old');
  });

  it('asks before another phone takes the mesa, even with a lower number', () => {
    expect(judge(withK3, paste(120, local(13), 'bbbb', 1), now)).toBe(
      'otherPhone',
    );
  });

  it('remembers each phone after a relevo', () => {
    const relieved = findMesa(
      board(
        ['1', paste(100, local(12), 'k3f9', 5)],
        ['1', paste(120, local(13), 'bbbb', 1)],
      ),
      '1',
    );
    expect(judge(relieved, paste(121, local(14), 'bbbb', 2), now)).toBe(
      'newer',
    );
    expect(judge(relieved, paste(100, local(12), 'k3f9', 5), now)).toBe('old');
    expect(judge(relieved, paste(130, local(14), 'k3f9', 6), now)).toBe(
      'otherPhone',
    );
  });

  it('never lets an undated summary replace a numbered one', () => {
    expect(judge(withK3, oldPaste(300, local(14)), now)).toBe('old');
  });

  it('puts undated and typed numbers in order by time', () => {
    for (const shown of [oldPaste(50, local(12)), hand(50, local(12))]) {
      const mesa = findMesa(board(['1', shown]), '1');
      expect(judge(mesa, oldPaste(60, local(12, 1)), now)).toBe('newer');
      expect(judge(mesa, oldPaste(60, local(12)), now)).toBe('old');
      expect(judge(mesa, oldPaste(40, local(11)), now)).toBe('old');
    }
  });

  it('keeps a typed total until a later report of the same phone', () => {
    const typed = findMesa(
      board(
        ['1', paste(100, local(12), 'k3f9', 5)],
        ['1', hand(150, local(13))],
      ),
      '1',
    );
    expect(judge(typed, paste(140, local(12, 30), 'k3f9', 6), now)).toBe('old');
    expect(judge(typed, paste(160, local(13, 30), 'k3f9', 6), now)).toBe(
      'newer',
    );
    expect(judge(typed, paste(160, local(13, 30), 'bbbb', 1), now)).toBe(
      'otherPhone',
    );
  });

  it('starts over on another day, but still refuses repeats', () => {
    const tomorrow = local(9, 0, 14);
    expect(judge(withK3, oldPaste(3, local(8, 30, 14)), tomorrow)).toBe('new');
    expect(judge(withK3, paste(3, local(8, 30, 14), 'bbbb'), tomorrow)).toBe(
      'new',
    );
    expect(judge(withK3, paste(100, local(12), 'k3f9', 5), tomorrow)).toBe(
      'old',
    );
  });
});

describe('pasting', () => {
  it('ends in the same board in any order and with repeats', () => {
    const messages = [
      summary(50, 10, { seq: 1 }),
      summary(80, 12, { seq: 2 }),
      summary(120, 14, { seq: 3 }),
      summary(30, 11, { mesa: '7', phone: 'bbbb' }),
    ];
    const once = accept(emptySchool(), messages.join('\n'));
    expect(once.mesas.map(({ mesa, report }) => [mesa, report.voted])).toEqual([
      ['7', 30],
      ['1234', 120],
    ]);
    expect(accept(emptySchool(), messages.toReversed().join('\n'))).toEqual(
      once,
    );
    expect(accept(once, messages.join('\n'))).toEqual(once);
    expect(previewPaste(once, messages.join('\n'), now)).toMatchObject({
      rows: [],
      oldCount: 4,
    });
  });

  it('shows a relevo inside one paste, and waits for a yes', () => {
    const text = [
      summary(120, 13, { phone: 'bbbb', seq: 1 }),
      summary(100, 12, { phone: 'k3f9', seq: 9 }),
    ].join('\n');
    const { rows } = previewPaste(emptySchool(), text, now);
    expect(rows.map(({ report, verdict }) => [report.phone, verdict])).toEqual([
      ['k3f9', 'new'],
      ['bbbb', 'otherPhone'],
    ]);
    expect(accept(emptySchool(), text).mesas[0].report.voted).toBe(100);
  });

  it('prefers numbered summaries over undated ones of the same mesa', () => {
    const { rows, oldCount, undated } = previewPaste(
      emptySchool(),
      `${oldSummary(200, 14)}\n${summary(100, 12)}`,
      now,
    );
    expect(rows.map(({ report }) => report.voted)).toEqual([100]);
    expect({ oldCount, undated }).toEqual({ oldCount: 1, undated: false });
  });

  it('does not tick a future time or fewer voters', () => {
    const school = board(['1234', paste(100, local(12), 'k3f9', 1)]);
    const { rows } = previewPaste(
      school,
      [
        summary(90, 14, { seq: 2 }),
        oldSummary(10, 17, '8'),
        oldSummary(10, 9, '9'),
      ].join('\n'),
      now,
    );
    expect(rows.map((row) => [row.mesa, row.warnings, isSafe(row)])).toEqual([
      ['8', ['future'], false],
      ['9', [], true],
      ['1234', ['fewer'], false],
    ]);
  });

  it('asks once for each phone that sends no mesa number', () => {
    const { rows, oldCount } = previewPaste(
      emptySchool(),
      [
        summary(10, 9, { mesa: '', seq: 1 }),
        summary(20, 10, { mesa: '', seq: 2 }),
        summary(5, 10, { mesa: '', phone: 'bbbb' }),
      ].join('\n'),
      now,
    );
    expect(rows.map(({ mesa, report }) => [mesa, report.voted])).toEqual([
      [null, 20],
      [null, 5],
    ]);
    expect(oldCount).toBe(1);
  });
});

describe('the board', () => {
  it('treats 012 and 12 as one mesa and sorts by number', () => {
    const school = board(
      ['100', hand(1, local(9))],
      ['12', hand(2, local(9))],
      ['012', hand(3, local(10))],
    );
    expect(
      school.mesas.map(({ mesa, report }) => [mesa, report.voted]),
    ).toEqual([
      ['12', 3],
      ['100', 1],
    ]);
    expect(removeMesa(school, '0012').mesas).toHaveLength(1);
  });

  it('adds up only the numbers of today', () => {
    const school = board(
      ['1', hand(100, local(12))],
      ['2', hand(50, local(13))],
      ['3', hand(300, local(12, 0, 12))],
    );
    expect(schoolTotals(school, now)).toEqual({
      mesas: 2,
      voted: 150,
      electors: 700,
    });
  });

  it('checks typed totals', () => {
    const read = (mesa: string, voted: string, electors: string) =>
      readHandTotals({ mesa, voted, electors }, now);
    expect(read(' 12 ', '0', '350')).toEqual({
      mesa: '12',
      report: hand(0, now),
    });
    for (const [mesa, voted, electors] of [
      ['', '1', '350'],
      ['1', '351', '350'],
      ['1', '-1', '350'],
      ['1', '1.5', '350'],
      ['1', '', '350'],
      ['1', '1', ''],
      ['1', '1', '401'],
      ['1', '0', '0'],
    ])
      expect(read(mesa, voted, electors)).toHaveProperty('error');
  });
});

describe('storage', () => {
  it('saves and loads, and forgets a number after 15 days', () => {
    const school = board(
      ['1', paste(100, local(12))],
      ['2', hand(50, local(12, 0, 20))],
    );
    expect(saveSchool(school)).toBe(true);
    expect(loadSchool(now)).toEqual(school);
    const lastDay = local(12, 1, 28);
    expect(loadSchool(lastDay).mesas.map(({ mesa }) => mesa)).toEqual(['2']);
    // Gone from storage too, not only from the board.
    expect(JSON.parse(localStorage.getItem(SCHOOL_KEY)!)).toEqual(
      loadSchool(lastDay),
    );
    expect(loadSchool(now)).not.toEqual(school);
  });

  it('starts empty from data it does not understand, and skips broken mesas', () => {
    for (const raw of ['{', '[]', '{"version":2,"mesas":[]}', '"x"']) {
      localStorage.setItem(SCHOOL_KEY, raw);
      expect(loadSchool(now)).toEqual(emptySchool());
    }
    const good = board(['1', hand(1, now)]).mesas[0];
    localStorage.setItem(
      SCHOOL_KEY,
      JSON.stringify({
        version: 1,
        mesas: [good, null, { mesa: '2' }, { ...good, mesa: ' ' }],
      }),
    );
    expect(loadSchool(now).mesas).toEqual([good]);
  });
});

describe('report numbers', () => {
  it('keeps the phone and adds one each time', () => {
    const first = nextReportId();
    expect(first).toEqual({
      phone: expect.stringMatching(/^[a-z0-9]{4}$/),
      seq: 1,
    });
    expect(nextReportId()).toEqual({ ...first, seq: 2 });
    localStorage.setItem(PHONE_KEY, 'broken');
    expect(nextReportId().seq).toBe(1);
  });

  it('counts as a new phone while storage is full, so no number repeats', () => {
    const before = nextReportId().phone;
    const full = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new DOMException('Full', 'QuotaExceededError');
      });
    const { phone, seq } = nextReportId();
    expect(phone).not.toBe(before);
    expect(seq).toBe(1);
    expect(nextReportId()).toEqual({ phone, seq: 2 });
    full.mockRestore();
    expect(nextReportId()).toEqual({ phone, seq: 3 });
    expect(JSON.parse(localStorage.getItem(PHONE_KEY)!)).toEqual({
      phone,
      seq: 3,
    });
  });
});

describe('the QR of a mesa', () => {
  const tally = {
    ...emptyTally(),
    mesa: '1234',
    entries: [{ orden: 1 }, { orden: 2 }],
  };
  const code = (at: number, seq = 1, phone = 'k3f9', mesa = '1234') =>
    encodeTotals({ ...tally, mesa }, { phone, seq }, new Date(at));
  const scan = (school: School, text: string, at = now) =>
    judgeScan(school, parseTotals(text)!, at);

  it('goes through an image and comes back, with only totals inside', () => {
    const text = code(local(14, 5), 41);
    expect(text).toBe(`CVT1:1234/350/2/${local(14, 5) / 60_000}/k3f9/41`);
    const matrix = encodeQR(text, 'raw', { border: 4 });
    const scale = 4;
    const size = matrix.length * scale;
    const data = new Uint8ClampedArray(size * size * 4).fill(255);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++)
        if (matrix[Math.floor(y / scale)][Math.floor(x / scale)])
          data.fill(0, (y * size + x) * 4, (y * size + x) * 4 + 3);
    expect(decodeQR({ width: size, height: size, data })).toBe(text);
    expect(parseTotals(text)).toEqual({
      mesa: '1234',
      report: {
        voted: 2,
        electors: 350,
        at: local(14, 5),
        source: 'qr',
        phone: 'k3f9',
        seq: 41,
      },
    });
  });

  it('keeps any mesa name, and ignores fields of later versions', () => {
    for (const mesa of ['12 / B', 'Ñ 100 %', 'A:1'])
      expect(parseTotals(code(now, 1, 'k3f9', mesa))?.mesa).toBe(mesa);
    expect(parseTotals(`${code(now)}/9/8/7`)?.report.seq).toBe(1);
  });

  it.each([
    'https://example.com',
    'CVT1:',
    'CVT1:1/350/351/30000000/k3f9/1',
    'CVT1:1/401/1/30000000/k3f9/1',
    'CVT1:%/350/1/30000000/k3f9/1',
    'CVT1:1/350/1/30000000/K3F9/1',
    'CVT1:1/350/1/30000000/k3f9/1x',
    'CV1:abcd',
  ])('refuses %s', (text) => {
    expect(parseTotals(text)).toBeNull();
  });

  it('asks when a QR is older than the typed total', () => {
    const school = board(['1234', hand(1, local(14, 20))]);
    expect(scan(school, code(local(14, 10)))).toMatchObject({
      verdict: 'newer',
      concerns: ['older'],
    });
    expect(scan(school, code(local(14, 20))).concerns).toEqual([]);
  });

  it('never replaces a newer report with an old QR or a photo of one', () => {
    const school = board(['1234', paste(100, local(12), 'k3f9', 5)]);
    expect(scan(school, code(local(14), 5)).verdict).toBe('old');
    expect(scan(school, code(local(14), 6)).verdict).toBe('newer');
    expect(scan(school, code(local(14), 1, 'bbbb')).verdict).toBe('otherPhone');
  });

  it('does not let a wrong clock make a number look newer than now', () => {
    expect(scan(emptySchool(), code(local(14, 50)))).toMatchObject({
      concerns: [],
      report: { at: now },
    });
    expect(scan(emptySchool(), code(local(14, 0, 10)))).toMatchObject({
      concerns: ['otherDay'],
      report: { at: now },
    });
  });

  it('can be pasted as text, with the rules of a paste', () => {
    const text = [
      `[14:02, 13/6/2027] Ana: ${code(local(14))}`,
      code(local(14, 0, 12), 1, 'bbbb', '7'),
      'CVT1:roto',
    ].join('\n');
    expect(parseSummaries(text, now)).toEqual({
      summaries: [{ mesa: '1234', report: paste(2, local(14)) }],
      otherDayCount: 1,
      unreadableCount: 1,
    });
  });

  it('puts QR and pasted reports of one phone in the same order', () => {
    const { mesa, report } = scan(emptySchool(), code(local(14), 2));
    const school = applyReport(emptySchool(), mesa, report);
    expect(accept(school, summary(1, 13, { seq: 1 }))).toEqual(school);
    expect(accept(school, summary(9, 14, { seq: 3 })).mesas[0].report).toEqual(
      paste(9, local(14), 'k3f9', 3),
    );
    saveSchool(school);
    expect(loadSchool(now)).toEqual(school);
  });
});
