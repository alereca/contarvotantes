import { copy } from '../copy';
import { isPhoneId, type ReportId } from './phone';
import { MAX_ELECTORS, mesaNumberKey, type Tally } from './tally';

export const SCHOOL_KEY = 'contarvotantes:school';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Election night goes past midnight, so a day here ends at 04:00. */
const DAY_START_HOUR = 4;
const KEEP_FOR = 15 * DAY;
export const STALE_AFTER = 30 * MINUTE;

export type ReportSource = 'qr' | 'paste' | 'hand';

/** Totals of one mesa. Never order numbers. */
export interface SchoolReport extends Partial<ReportId> {
  voted: number;
  electors: number;
  /** When the number was true, in epoch milliseconds of this phone. */
  at: number;
  source: ReportSource;
}

export interface SchoolMesa {
  mesa: string;
  report: SchoolReport;
  /** The phone whose reports count for this mesa. */
  phone?: string;
  /** Highest `seq` applied from each phone. */
  seqs?: Record<string, number>;
}

export interface School {
  version: 1;
  mesas: SchoolMesa[];
}

export interface PastedSummary {
  /** Null when the summary came from a mesa without a number. */
  mesa: string | null;
  report: SchoolReport;
}

/**
 * `old` is a repeat or something the board already knows better, and
 * `otherPhone` waits for the fiscal general to say that the mesa changed phone.
 */
export type Verdict = 'new' | 'newer' | 'otherPhone' | 'old';
export type Warning = 'future' | 'fewer';

export interface PasteRow extends PastedSummary {
  verdict: Verdict;
  warnings: Warning[];
  previous?: SchoolReport;
}

export interface PastePreview {
  rows: PasteRow[];
  oldCount: number;
  otherDayCount: number;
  unreadableCount: number;
  /** Some rows come from versions that write no date. */
  undated: boolean;
}

export const emptySchool = (): School => ({ version: 1, mesas: [] });

const dayOf = (at: number) =>
  new Date(at - DAY_START_HOUR * HOUR).toDateString();
export const isSameDay = (a: number, b: number) => dayOf(a) === dayOf(b);

const isCount = (value: unknown, min: number, max: number): value is number =>
  Number.isInteger(value) &&
  (value as number) >= min &&
  (value as number) <= max;

const areTotals = (voted: unknown, electors: unknown) =>
  isCount(electors, 1, MAX_ELECTORS) && isCount(voted, 0, electors);

export const findMesa = (school: School, mesa: string) =>
  school.mesas.find(
    (candidate) => mesaNumberKey(candidate.mesa) === mesaNumberKey(mesa),
  );

/** What the board shows today for a mesa. Another day's number counts as none. */
const current = (existing: SchoolMesa | undefined, now: number) =>
  existing && isSameDay(existing.report.at, now) ? existing.report : undefined;

const isLater = (a: SchoolReport, b: SchoolReport) =>
  Math.floor(a.at / MINUTE) > Math.floor(b.at / MINUTE);

export const judge = (
  existing: SchoolMesa | undefined,
  report: SchoolReport,
  now: number,
): Verdict => {
  const { phone, seq } = report;
  if (phone !== undefined && seq !== undefined) {
    if (seq <= (existing?.seqs?.[phone] ?? 0)) return 'old';
    const shown = current(existing, now);
    if (!shown) return 'new';
    // Someone standing at the mesa scans what its phone shows now.
    if (
      shown.source === 'hand' &&
      report.source !== 'qr' &&
      !isLater(report, shown)
    )
      return 'old';
    return existing?.phone !== undefined && existing.phone !== phone
      ? 'otherPhone'
      : 'newer';
  }
  const shown = current(existing, now);
  if (!shown) return 'new';
  return shown.seq === undefined && isLater(report, shown) ? 'newer' : 'old';
};

const applyTo = (
  existing: SchoolMesa | undefined,
  mesa: string,
  report: SchoolReport,
): SchoolMesa => {
  const { phone, seq } = report;
  if (phone === undefined || seq === undefined)
    return { ...existing, mesa, report };
  return {
    mesa,
    report,
    phone,
    seqs: {
      ...existing?.seqs,
      [phone]: Math.max(seq, existing?.seqs?.[phone] ?? 0),
    },
  };
};

const byNumber = new Intl.Collator('es', { numeric: true });

export const applyReport = (
  school: School,
  mesa: string,
  report: SchoolReport,
): School => {
  const existing = findMesa(school, mesa);
  return {
    ...school,
    mesas: [
      ...school.mesas.filter((candidate) => candidate !== existing),
      applyTo(existing, existing?.mesa ?? mesa.trim(), report),
    ].sort((a, b) => byNumber.compare(a.mesa, b.mesa)),
  };
};

export const removeMesa = (school: School, mesa: string): School => ({
  ...school,
  mesas: school.mesas.filter(
    (candidate) => mesaNumberKey(candidate.mesa) !== mesaNumberKey(mesa),
  ),
});

export const schoolTotals = (school: School, now: number) => {
  const today = school.mesas.filter(({ report }) => isSameDay(report.at, now));
  return {
    mesas: today.length,
    voted: today.reduce((sum, { report }) => sum + report.voted, 0),
    electors: today.reduce((sum, { report }) => sum + report.electors, 0),
  };
};

const turnoutLine = /(?:^|\s)Votaron (\d+) de (\d+) electores/;
// The last "Mesa" counts, because a sender can be called "Mesa 12 Ana".
const mesaLine = /^(?:.*: )?Mesa (.+)$/;
const isTitle = (line: string) =>
  mesaLine.test(line) || line.endsWith(copy.summaryTitle);
const timeLine = /Actualizado a las (\d{1,2}):(\d{2})/;
const reportLine = /Informe (\d+) · (\d{1,2})\/(\d{1,2}) · ([a-z0-9]{4})(?!\S)/;

const timeToday = (hour: number, minute: number, now: number) => {
  const date = new Date(now - DAY_START_HOUR * HOUR);
  if (hour < DAY_START_HOUR) date.setDate(date.getDate() + 1);
  date.setHours(hour, minute, 0, 0);
  return date.getTime();
};

const codePattern =
  /CVT1:([^/\s]+)\/(\d{1,3})\/(\d{1,3})\/(\d{1,10})\/([a-z0-9]{4})\/(\d{1,15})(?=[/\s]|$)/;

/**
 * What the QR of a mesa carries: mesa, electors, voted, minutes since 1970,
 * phone and `seq`. Later versions may add fields at the end.
 */
export const encodeTotals = (
  tally: Tally,
  { phone, seq }: ReportId,
  now: Date,
) =>
  `CVT1:${[
    encodeURIComponent(tally.mesa),
    tally.electors,
    tally.entries.length,
    Math.floor(now.getTime() / MINUTE),
    phone,
    seq,
  ].join('/')}`;

export interface ScannedTotals {
  mesa: string;
  report: SchoolReport;
}

/** Reads a code; null when it isn't one of ours or says something impossible. */
export const parseTotals = (text: string): ScannedTotals | null => {
  const match = codePattern.exec(text);
  if (!match) return null;
  const [electors, voted, minutes, , seq] = match.slice(2).map(Number);
  try {
    const mesa = decodeURIComponent(match[1]).trim();
    if (!mesa || !areTotals(voted, electors) || !Number.isSafeInteger(seq))
      return null;
    return {
      mesa,
      report: {
        voted,
        electors,
        at: minutes * MINUTE,
        source: 'qr',
        phone: match[5],
        seq,
      },
    };
  } catch {
    return null;
  }
};

/** Finds every shared summary in a text, such as a run of WhatsApp messages. */
export const parseSummaries = (text: string, now: number) => {
  const lines = text
    // WhatsApp adds invisible direction marks and quotes with ">".
    .replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '')
    .replace(/[\u00a0\u202f]/g, ' ')
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s>]+/, '').trimEnd())
    .filter(Boolean);
  const starts = lines.flatMap((line, index) =>
    turnoutLine.test(line) ? [index] : [],
  );
  const summaries: PastedSummary[] = [];
  let otherDayCount = 0;
  let unreadableCount = 0;
  starts.forEach((start, position) => {
    const [, voted, electors] = turnoutLine.exec(lines[start])!.map(Number);
    const next = starts[position + 1] ?? lines.length;
    const rest = lines.slice(start + 1, next).filter((line) => !isTitle(line));
    const find = (pattern: RegExp) =>
      rest.map((line) => pattern.exec(line)).find((match) => match !== null);
    const time = find(timeLine);
    const [hour, minute] = time ? [Number(time[1]), Number(time[2])] : [];
    if (
      !areTotals(voted, electors) ||
      !isCount(hour, 0, 23) ||
      !isCount(minute, 0, 59)
    ) {
      unreadableCount++;
      return;
    }
    const at = timeToday(hour, minute, now);
    const id = find(reportLine);
    if (id) {
      const date = new Date(at);
      if (
        Number(id[2]) !== date.getDate() ||
        Number(id[3]) !== date.getMonth() + 1
      ) {
        otherDayCount++;
        return;
      }
    }
    const mesa = mesaLine.exec(lines[start - 1] ?? '')?.[1].trim();
    summaries.push({
      mesa: mesa || null,
      report: {
        voted,
        electors,
        at,
        source: 'paste',
        ...(id && { phone: id[4], seq: Number(id[1]) }),
      },
    });
  });
  // A phone's own camera shows the QR as text, which can be pasted too.
  for (const line of lines.filter((text) => text.includes('CVT1:'))) {
    const code = parseTotals(line);
    if (!code) unreadableCount++;
    else if (!isSameDay(code.report.at, now)) otherDayCount++;
    else
      summaries.push({
        ...code,
        report: { ...code.report, source: 'paste' },
      });
  }
  return { summaries, otherDayCount, unreadableCount };
};

const warningsOf = (
  report: SchoolReport,
  previous: SchoolReport | undefined,
  now: number,
): Warning[] => [
  ...(report.at > now + 2 * MINUTE ? (['future'] as const) : []),
  ...(previous && report.voted < previous.voted ? (['fewer'] as const) : []),
];

export const judgeRow = (
  existing: SchoolMesa | undefined,
  summary: PastedSummary,
  now: number,
): PasteRow => {
  const previous = current(existing, now);
  return {
    ...summary,
    verdict: judge(existing, summary.report, now),
    warnings: warningsOf(summary.report, previous, now),
    ...(previous && { previous }),
  };
};

/** What the fiscal general has to accept before a scan changes the board. */
export type ScanConcern = 'otherPhone' | 'otherDay' | 'older' | Warning;

/**
 * What a scan does to the board. The scan happens at the mesa, so a clock that
 * is ahead doesn't matter: the number is from now at the latest. A QR left open
 * since before a correction by hand looks the same as a slow clock, so it asks.
 */
export const judgeScan = (
  school: School,
  { mesa, report }: ScannedTotals,
  now: number,
) => {
  const otherDay = !isSameDay(report.at, now);
  const row = judgeRow(
    findMesa(school, mesa),
    {
      mesa,
      report: { ...report, at: otherDay ? now : Math.min(report.at, now) },
    },
    now,
  );
  const older =
    !otherDay &&
    row.previous !== undefined &&
    row.previous.seq === undefined &&
    isLater(row.previous, report);
  const concerns: ScanConcern[] = [
    ...(row.verdict === 'otherPhone' ? (['otherPhone'] as const) : []),
    ...(otherDay ? (['otherDay'] as const) : []),
    ...(older ? (['older'] as const) : []),
    ...row.warnings,
  ];
  return { ...row, mesa, concerns };
};

export const isSafe = ({ verdict, warnings }: PasteRow) =>
  (verdict === 'new' || verdict === 'newer') && warnings.length === 0;

/** What a person saw when accepting a row, to tell when it is another case. */
export const approvalOf = ({ verdict, warnings, previous }: PasteRow) =>
  JSON.stringify([verdict, warnings, previous]);

/** The last report of each phone. Undated ones only count when alone. */
const latestPerPhone = (summaries: PastedSummary[]) => {
  const latest = new Map<string | undefined, PastedSummary>();
  for (const summary of summaries) {
    const { phone, seq = 0 } = summary.report;
    const other = latest.get(phone)?.report;
    if (
      !other ||
      (phone === undefined
        ? !isLater(other, summary.report)
        : seq > (other.seq ?? 0))
    )
      latest.set(phone, summary);
  }
  if (latest.size > 1) latest.delete(undefined);
  return [...latest.values()].sort((a, b) => a.report.at - b.report.at);
};

export const previewPaste = (
  school: School,
  text: string,
  now: number,
): PastePreview => {
  const { summaries, ...counts } = parseSummaries(text, now);
  const groups = new Map<string, PastedSummary[]>();
  const unnamed: PastedSummary[] = [];
  for (const summary of summaries) {
    if (summary.mesa === null) {
      unnamed.push(summary);
      continue;
    }
    const key = mesaNumberKey(summary.mesa);
    groups.set(key, [...(groups.get(key) ?? []), summary]);
  }
  const rows: PasteRow[] = [];
  let kept = 0;
  for (const group of groups.values()) {
    let existing = findMesa(school, group[0].mesa!);
    const latest = latestPerPhone(group);
    // The phone that counts today goes first, so another one is compared to it.
    latest.sort(
      (a, b) =>
        Number(b.report.phone === existing?.phone) -
        Number(a.report.phone === existing?.phone),
    );
    for (const summary of latest) {
      const row = judgeRow(existing, summary, now);
      if (row.verdict === 'old') continue;
      rows.push(row);
      kept++;
      if (isSafe(row))
        existing = applyTo(existing, summary.mesa!, summary.report);
    }
  }
  rows.sort((a, b) => byNumber.compare(a.mesa!, b.mesa!));
  const named = summaries.length - unnamed.length;
  // One phone sends the same unnumbered mesa again and again.
  const phones = new Set(unnamed.map(({ report }) => report.phone));
  const waiting = [...phones].flatMap((phone) => {
    const same = unnamed.filter(({ report }) => report.phone === phone);
    return phone === undefined ? same : latestPerPhone(same);
  });
  rows.push(...waiting.map((summary) => judgeRow(undefined, summary, now)));
  return {
    ...counts,
    rows,
    oldCount: named - kept + (unnamed.length - waiting.length),
    undated: rows.some(({ report }) => report.phone === undefined),
  };
};

export interface HandTotals {
  mesa: string;
  voted: string;
  electors: string;
}

export const readHandTotals = (
  { mesa, voted, electors }: HandTotals,
  now: number,
): { mesa: string; report: SchoolReport } | { error: string } => {
  const [votedCount, electorCount] = [voted, electors].map((value) =>
    /^\d+$/.test(value.trim()) ? Number(value) : NaN,
  );
  if (!mesa.trim()) return { error: copy.school.mesaRequired };
  if (!isCount(electorCount, 1, MAX_ELECTORS))
    return { error: copy.school.electorsInvalid(MAX_ELECTORS) };
  if (!isCount(votedCount, 0, electorCount))
    return { error: copy.school.votedInvalid(electorCount) };
  return {
    mesa: mesa.trim(),
    report: {
      voted: votedCount,
      electors: electorCount,
      at: now,
      source: 'hand',
    },
  };
};

const isReport = (value: unknown): value is SchoolReport => {
  const report = value as Partial<SchoolReport> | null;
  return (
    areTotals(report?.voted, report?.electors) &&
    Number.isFinite(report?.at) &&
    (report?.source === 'qr' ||
      report?.source === 'paste' ||
      report?.source === 'hand') &&
    (report.phone === undefined) === (report.seq === undefined) &&
    (report.phone === undefined || isPhoneId(report.phone)) &&
    (report.seq === undefined || Number.isSafeInteger(report.seq))
  );
};

const isSchoolMesa = (value: unknown): value is SchoolMesa => {
  const mesa = value as Partial<SchoolMesa> | null;
  return (
    typeof mesa?.mesa === 'string' &&
    !!mesa.mesa.trim() &&
    isReport(mesa.report) &&
    (mesa.phone === undefined || isPhoneId(mesa.phone)) &&
    (mesa.seqs === undefined ||
      (typeof mesa.seqs === 'object' &&
        mesa.seqs !== null &&
        Object.values(mesa.seqs).every(Number.isSafeInteger)))
  );
};

/** A board that can't be read starts empty: the mesas still have their numbers. */
export const loadSchool = (now = Date.now()): School => {
  try {
    const school = JSON.parse(localStorage.getItem(SCHOOL_KEY) ?? 'null');
    if (school?.version !== 1 || !Array.isArray(school.mesas))
      return emptySchool();
    const stored: SchoolMesa[] = school.mesas.filter(isSchoolMesa);
    const kept: School = {
      version: 1,
      mesas: stored.filter(({ report }) => now - report.at < KEEP_FOR),
    };
    // Expired numbers leave the phone, not only the screen.
    if (kept.mesas.length < stored.length) saveSchool(kept);
    return kept;
  } catch {
    return emptySchool();
  }
};

export const saveSchool = (school: School): boolean => {
  try {
    localStorage.setItem(SCHOOL_KEY, JSON.stringify(school));
    return true;
  } catch {
    return false;
  }
};
