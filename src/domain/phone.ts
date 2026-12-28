export const PHONE_KEY = 'contarvotantes:phone';

/** Tells the reports of one phone apart and puts them in order. */
export interface ReportId {
  /** Random, and only meant to tell phones apart. It proves nothing. */
  phone: string;
  /** Grows with each report of this phone. Says nothing about other phones. */
  seq: number;
}

// Without characters that look alike when read aloud or typed.
const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
export const isPhoneId = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-z0-9]{4}$/.test(value);

const newPhoneId = () =>
  Array.from(
    crypto.getRandomValues(new Uint32Array(4)),
    (part) => alphabet[part % alphabet.length],
  ).join('');

const loadLast = (): ReportId | null => {
  try {
    const last = JSON.parse(localStorage.getItem(PHONE_KEY) ?? 'null');
    return isPhoneId(last?.phone) && Number.isSafeInteger(last.seq)
      ? { phone: last.phone, seq: last.seq }
      : null;
  } catch {
    return null;
  }
};

/** Keeps the order going in this tab while storage is unavailable. */
let unsaved: ReportId | null = null;

export const nextReportId = (): ReportId => {
  const last = unsaved ?? loadLast() ?? { phone: newPhoneId(), seq: 0 };
  const next = { ...last, seq: last.seq + 1 };
  try {
    localStorage.setItem(PHONE_KEY, JSON.stringify(next));
    unsaved = null;
    return next;
  } catch {
    // Reopening the app would give this number again, and boards ignore
    // repeats. As a new phone, they ask instead.
    unsaved = unsaved ? next : { phone: newPhoneId(), seq: 1 };
    return unsaved;
  }
};
