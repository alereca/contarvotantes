import { copy } from '../copy';
import { type ReportId } from './phone';
import { padronPage, type Entry, type Tally } from './tally';

const HOUR = 60 * 60 * 1000;

const entryDate = ({ at }: Entry) => {
  if (at === undefined) return null;
  const date = new Date(at);
  return Number.isFinite(date.getTime()) ? date : null;
};

export const hourlyTurnout = (entries: Entry[]) => {
  const counts = Array<number>(24).fill(0);
  let firstHour = 8;
  let lastHour = 17;
  let timestampedCount = 0;
  for (const entry of entries) {
    const date = entryDate(entry);
    if (!date) continue;
    const hour = date.getHours();
    counts[hour]++;
    timestampedCount++;
    firstHour = Math.min(firstHour, hour);
    lastHour = Math.max(lastHour, hour);
  }
  return {
    buckets: counts
      .slice(firstHour, lastHour + 1)
      .map((count, index) => ({ hour: firstHour + index, count })),
    timestampedCount,
    untimestampedCount: entries.length - timestampedCount,
    peakCount: Math.max(...counts),
  };
};

export const turnoutPace = (tally: Tally, now: Date) => {
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const close = new Date(now);
  close.setHours(18, 0, 0, 0);
  let first = now.getTime();
  let count = 0;
  for (const entry of tally.entries) {
    const at = entryDate(entry)?.getTime();
    if (at !== undefined && at >= dayStart.getTime() && at <= now.getTime()) {
      first = Math.min(first, at);
      count++;
    }
  }
  const elapsed = now.getTime() - first;
  if (count < 2 || elapsed < HOUR / 60) {
    return { votersPerHour: null, projectedTurnout: null };
  }
  const votersPerHour = ((count - 1) * HOUR) / elapsed;
  const projectedTurnout =
    now > close
      ? null
      : Math.min(
          tally.electors,
          Math.round(
            tally.entries.length +
              (votersPerHour * (close.getTime() - now.getTime())) / HOUR,
          ),
        );
  return { votersPerHour, projectedTurnout };
};

export const formatShareSummary = (
  tally: Tally,
  now: Date,
  report?: ReportId,
) => {
  const voted = tally.entries.length;
  const percentage = Math.min(100, (voted / tally.electors) * 100);
  const { votersPerHour } = turnoutPace(tally, now);
  return [
    tally.mesa ? copy.mesa(tally.mesa) : copy.summaryTitle,
    `${copy.turnoutCount(voted, tally.electors)} (${copy.percent(percentage)})`,
    votersPerHour === null
      ? null
      : `${copy.currentPace}: ${copy.paceValue(votersPerHour)}`,
    copy.shareTime(now.getTime()),
    // The school board reads this line; see `parseSummaries`.
    report ? copy.shareReport(report.seq, now, report.phone) : null,
  ]
    .filter((line) => line !== null)
    .join('\n');
};

export const buildJsonBackup = (tally: Tally, exportedAt: Date) =>
  JSON.stringify({ ...tally, exportedAt: exportedAt.toISOString() }, null, 2);

export const buildCsvExport = (tally: Tally) =>
  [
    copy.csvColumns.join(','),
    ...tally.entries
      .slice()
      .sort((a, b) => a.orden - b.orden)
      .map((entry) =>
        [
          entry.orden,
          padronPage(entry.orden, tally.perPage),
          entryDate(entry)?.toISOString() ?? '',
        ].join(','),
      ),
  ].join('\r\n') + '\r\n';

export const exportFilename = (
  tally: Tally,
  ext: 'json' | 'csv',
  now: Date,
) => {
  const mesa = tally.mesa
    .replace(/[^\p{L}\p{N}-]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  const date = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
  return `contarvotantes${mesa ? `-mesa-${mesa}` : ''}-${date}.${ext}`;
};
