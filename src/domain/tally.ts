export const MAX_ELECTORS = 400;

export interface Entry {
  orden: number;
  /** Epoch milliseconds; missing for entries migrated from the old format. */
  at?: number;
}

export interface Tally {
  version: 1;
  mesa: string;
  electors: number;
  /** Order numbers on each padrón page. */
  perPage: number;
  /** Newest first. */
  entries: Entry[];
}

export type Change = { tally: Tally } | { error: string };

export const emptyTally = (): Tally => ({
  version: 1,
  mesa: '',
  electors: 350,
  perPage: 32,
  entries: [],
});

export const highestOrden = (entries: Entry[]) =>
  entries.reduce((highest, { orden }) => Math.max(highest, orden), 0);

export const padronPage = (orden: number, perPage: number) =>
  Math.ceil(orden / perPage);

export const turnoutPercentage = ({ entries, electors }: Tally) =>
  Math.floor((entries.length / electors) * 100);

/** Three-way merge: applies what `mine` changed since `base` onto `theirs`. */
export const mergeTally = (base: Tally, mine: Tally, theirs: Tally): Tally => {
  const ordenes = ({ entries }: Tally) =>
    new Set(entries.map((entry) => entry.orden));
  const [before, kept, saved] = [base, mine, theirs].map(ordenes);
  const entries = [
    ...mine.entries.filter(
      ({ orden }) => !before.has(orden) && !saved.has(orden),
    ),
    ...theirs.entries.filter(
      ({ orden }) => !before.has(orden) || kept.has(orden),
    ),
  ].sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
  const electors =
    mine.electors === base.electors ? theirs.electors : mine.electors;
  return {
    ...theirs,
    electors: Math.max(electors, highestOrden(entries)),
    entries,
  };
};

/** Accepts plain digits only, unlike Number(), which reads '1e2' or '0x10'. */
const parseDigits = (
  text: string,
  notInteger: string,
): { value: number } | { error: string } => {
  const trimmed = text.trim();
  if (/^\d+$/.test(trimmed)) return { value: Number(trimmed) };
  if (/^-?\d*[.,]\d+$/.test(trimmed)) return { error: notInteger };
  return { error: 'Debe ingresar un número' };
};

export const addEntry = (tally: Tally, text: string, at: number): Change => {
  const parsed = parseDigits(text, 'El número debe ser entero');
  if ('error' in parsed) return parsed;
  const orden = parsed.value;
  if (orden < 1) return { error: 'El número debe ser al menos 1' };
  if (orden > tally.electors) {
    return { error: `El número no debe ser mayor que ${tally.electors}` };
  }
  if (tally.entries.some((entry) => entry.orden === orden)) {
    return {
      error:
        'Este número de orden ya fue ingresado, busque en la lista y borre el anterior o revise que sucedio',
    };
  }
  return { tally: { ...tally, entries: [{ orden, at }, ...tally.entries] } };
};

export const removeEntry = (tally: Tally, orden: number): Change => ({
  tally: {
    ...tally,
    entries: tally.entries.filter((entry) => entry.orden !== orden),
  },
});

export const setElectors = (tally: Tally, text: string): Change => {
  const parsed = parseDigits(text, 'El total debe ser entero');
  if ('error' in parsed) return parsed;
  const electors = parsed.value;
  if (electors < 1) return { error: 'El total debe ser al menos 1' };
  if (electors > MAX_ELECTORS) {
    return { error: `El total no debe ser mayor que ${MAX_ELECTORS}` };
  }
  const highest = highestOrden(tally.entries);
  if (electors < highest) {
    return {
      error: `El total no puede ser menor que ${highest}, el mayor número de orden ya ingresado`,
    };
  }
  return { tally: { ...tally, electors } };
};

export const startNewDay = (tally: Tally): Change => ({
  tally: { ...tally, entries: [] },
});
