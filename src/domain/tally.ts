import { copy } from '../copy';

export const MAX_ELECTORS = 400;

export interface Entry {
  orden: number;
  /** Epoch milliseconds; missing for untimed entries. */
  at?: number;
  id?: string;
  /** Later registrations of the same number, made on other phones. */
  also?: Entry[];
}

export interface Tally {
  version: 1;
  mesa: string;
  electors: number;
  /** Order numbers on each padrón page. */
  perPage: number;
  /** Newest first. */
  entries: Entry[];
  /** Registrations taken out by hand, so that a handover does not restore them. */
  removed?: Entry[];
}

export interface Mesa {
  id: string;
  tally: Tally;
}

export interface TallyStore {
  version: 2;
  activeId: string;
  mesas: Mesa[];
}

export type Change = { tally: Tally } | { error: string };
export type StoreChange = { store: TallyStore } | { error: string };

export interface TallyConfig {
  mesa: string;
  electors: string;
  perPage: string;
}

export const getConfig = ({ mesa, electors, perPage }: Tally): TallyConfig => ({
  mesa,
  electors: String(electors),
  perPage: String(perPage),
});

export const emptyTally = (): Tally => ({
  version: 1,
  mesa: '',
  electors: 350,
  perPage: 32,
  entries: [],
});

export const singleMesaStore = (tally = emptyTally()): TallyStore => ({
  version: 2,
  activeId: 'mesa-1',
  mesas: [{ id: 'mesa-1', tally }],
});

export const getActiveMesa = (store: TallyStore): Mesa =>
  store.mesas.find(({ id }) => id === store.activeId)!;

const highestOrden = (entries: Entry[]) =>
  entries.reduce((highest, { orden }) => Math.max(highest, orden), 0);

export const padronPage = (orden: number, perPage: number) =>
  Math.ceil(orden / perPage);

export const padronPageCount = (electors: number, perPage: number) =>
  Math.max(1, Math.ceil(electors / perPage));

export const padronPageRange = (
  page: number,
  electors: number,
  perPage: number,
) => {
  const safePage = Math.min(
    Math.max(1, page),
    padronPageCount(electors, perPage),
  );
  const start = (safePage - 1) * perPage + 1;
  return { start, end: Math.min(safePage * perPage, electors) };
};

export const turnoutPercentage = ({ entries, electors }: Tally) =>
  Math.floor((entries.length / electors) * 100);

/** Phones do not share ids, so the number and its time identify a registration. */
const sameRegistration = (a: Entry, b: Entry) =>
  a.orden === b.orden && a.at === b.at;

const uniqueRegistrations = (entries: Entry[]) =>
  entries.filter(
    (entry, index) =>
      entries.findIndex((other) => sameRegistration(other, entry)) === index,
  );

export const registrations = ({ also = [], ...entry }: Entry): Entry[] => [
  entry,
  ...also,
];

/** Joins the entries of one number, earliest known time first, unless all were removed. */
export const joinEntries = (
  entries: Entry[],
  removed: Entry[] = [],
): Entry | undefined => {
  const [first, ...also] = uniqueRegistrations(entries.flatMap(registrations))
    .filter((entry) => !removed.some((other) => sameRegistration(other, entry)))
    .sort((a, b) => (a.at ?? Infinity) - (b.at ?? Infinity));
  return first && also.length ? { ...first, also } : first;
};

/** Leaves the key out while nothing was removed. */
export const joinRemoved = (...tallies: Tally[]): Pick<Tally, 'removed'> => {
  const removed = uniqueRegistrations(
    tallies.flatMap((tally) => tally.removed ?? []),
  );
  return removed.length ? { removed } : {};
};

export const sameEntry = (a: Entry | undefined, b: Entry): boolean =>
  a?.orden === b.orden &&
  a.at === b.at &&
  a.id === b.id &&
  JSON.stringify(a.also) === JSON.stringify(b.also);

/** Three-way merge: applies what `mine` changed since `base` onto `theirs`. */
export const mergeTally = (base: Tally, mine: Tally, theirs: Tally): Tally => {
  const byOrden = ({ entries }: Tally) =>
    new Map(entries.map((entry) => [entry.orden, entry]));
  const [before, kept, saved] = [base, mine, theirs].map(byOrden);
  const wasRemoved = ({ removed = [] }: Tally, entry: Entry) =>
    removed.some((other) => sameRegistration(other, entry));
  // Only a new day clears removals, so one missing since `base` stays cleared.
  const removed = joinRemoved(mine, theirs).removed?.filter(
    (entry) =>
      !wasRemoved(base, entry) ||
      (wasRemoved(mine, entry) && wasRemoved(theirs, entry)),
  );
  const entries = [
    ...mine.entries.filter(
      ({ orden }) => !before.has(orden) && !saved.has(orden),
    ),
    ...theirs.entries
      .filter((entry) => {
        const previous = before.get(entry.orden);
        return !sameEntry(previous, entry) || kept.has(entry.orden);
      })
      .map((entry) => {
        const local = kept.get(entry.orden);
        if (!local) return entry;
        const previous = before.get(entry.orden);
        if (sameEntry(previous, local)) return entry;
        if (sameEntry(previous, entry)) return local;
        return joinEntries([entry, local]) ?? entry;
      }),
  ]
    .flatMap((entry) => joinEntries([entry], removed) ?? [])
    .sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
  const electors =
    mine.electors === base.electors ? theirs.electors : mine.electors;
  return {
    ...theirs,
    mesa: mine.mesa === base.mesa ? theirs.mesa : mine.mesa,
    perPage: mine.perPage === base.perPage ? theirs.perPage : mine.perPage,
    electors: Math.max(electors, highestOrden(entries)),
    entries,
    removed: removed?.length ? removed : undefined,
  };
};

export const mergeStore = (
  base: TallyStore,
  mine: TallyStore,
  theirs: TallyStore,
): TallyStore => {
  const before = new Map(base.mesas.map((mesa) => [mesa.id, mesa.tally]));
  const local = new Map(mine.mesas.map((mesa) => [mesa.id, mesa.tally]));
  const saved = new Set(theirs.mesas.map(({ id }) => id));
  const mesas = theirs.mesas.flatMap((mesa) => {
    const previous = before.get(mesa.id);
    const tally = local.get(mesa.id);
    if (tally) {
      return [
        {
          ...mesa,
          tally: mergeTally(previous ?? emptyTally(), tally, mesa.tally),
        },
      ];
    }
    return previous ? [] : [mesa];
  });
  mesas.push(
    ...mine.mesas.filter(({ id }) => !before.has(id) && !saved.has(id)),
  );
  if (!mesas.length) mesas.push(getActiveMesa(theirs));
  const activeIds =
    mine.activeId === base.activeId
      ? [theirs.activeId, mine.activeId]
      : [mine.activeId, theirs.activeId];
  const activeId =
    activeIds.find((active) => mesas.some(({ id }) => active === id)) ??
    mesas[0].id;
  return { version: 2, activeId, mesas };
};

/** Accepts plain digits only, unlike Number(), which reads '1e2' or '0x10'. */
const parseDigits = (
  text: string,
  notInteger: string,
): { value: number } | { error: string } => {
  const trimmed = text.trim();
  if (/^\d+$/.test(trimmed)) return { value: Number(trimmed) };
  if (/^-?\d*[.,]\d+$/.test(trimmed)) return { error: notInteger };
  return { error: copy.validation.digits };
};

export const addEntry = (
  tally: Tally,
  text: string,
  at: number,
  id?: string,
): Change => {
  const parsed = parseDigits(text, copy.validation.orderInteger);
  if ('error' in parsed) return parsed;
  const orden = parsed.value;
  if (orden < 1) return { error: copy.validation.orderMin };
  if (orden > tally.electors) {
    return { error: copy.validation.orderMax(tally.electors) };
  }
  const duplicate = tally.entries.find((entry) => entry.orden === orden);
  if (duplicate) {
    return { error: copy.duplicate(orden, duplicate.at) };
  }
  return {
    tally: {
      ...tally,
      entries: [
        { orden, at, ...(id === undefined ? {} : { id }) },
        ...tally.entries,
      ],
    },
  };
};

export const removeEntry = (tally: Tally, orden: number): Change => ({
  tally: {
    ...tally,
    entries: tally.entries.filter((entry) => entry.orden !== orden),
    removed: [
      ...(tally.removed ?? []),
      ...tally.entries
        .filter((entry) => entry.orden === orden)
        .flatMap(registrations),
    ],
  },
});

const setElectors = (tally: Tally, text: string): Change => {
  const parsed = parseDigits(text, copy.validation.electorsInteger);
  if ('error' in parsed) return parsed;
  const electors = parsed.value;
  if (electors < 1) return { error: copy.validation.electorsMin };
  if (electors > MAX_ELECTORS) {
    return { error: copy.validation.electorsMax(MAX_ELECTORS) };
  }
  const highest = highestOrden(tally.entries);
  if (electors < highest) {
    return {
      error: copy.validation.electorsBelowHighest(highest),
    };
  }
  return { tally: { ...tally, electors } };
};

export const updateConfig = (
  tally: Tally,
  config: Partial<TallyConfig>,
): Change => {
  const result =
    config.electors === undefined
      ? { tally }
      : setElectors(tally, config.electors);
  if ('error' in result) return result;
  let perPage = tally.perPage;
  if (config.perPage !== undefined) {
    const text = config.perPage.trim();
    perPage = Number(text);
    if (!/^\d+$/.test(text) || perPage < 1 || perPage > 100) {
      return { error: copy.validation.perPage };
    }
  }
  return {
    tally: {
      ...result.tally,
      mesa: config.mesa?.trim() ?? tally.mesa,
      perPage,
    },
  };
};

export const startNewDay = (tally: Tally): Change => ({
  tally: { ...tally, entries: [], removed: undefined },
});

export const mesaNumberKey = (name: string) =>
  name.trim().replace(/^0+(?=\d+$)/, '');

const duplicateMesaError = (
  store: TallyStore,
  name: string,
  exceptId?: string,
) =>
  store.mesas.some(
    ({ id, tally }) =>
      id !== exceptId && mesaNumberKey(tally.mesa) === mesaNumberKey(name),
  )
    ? name
      ? copy.mesas.duplicateNumber
      : copy.mesas.numberRequired
    : null;

export const createMesa = (
  store: TallyStore,
  config: TallyConfig,
): StoreChange => {
  const result = updateConfig(emptyTally(), config);
  if ('error' in result) return result;
  const duplicate = duplicateMesaError(store, result.tally.mesa);
  if (duplicate) return { error: duplicate };
  const id = crypto.randomUUID();
  return {
    store: {
      ...store,
      activeId: id,
      mesas: [...store.mesas, { id, tally: result.tally }],
    },
  };
};

export const selectMesa = (store: TallyStore, id: string): StoreChange =>
  store.mesas.some((mesa) => mesa.id === id)
    ? { store: { ...store, activeId: id } }
    : { error: copy.mesas.unavailable };

export const deleteMesa = (store: TallyStore, id: string): StoreChange => {
  const mesas = store.mesas.filter((mesa) => mesa.id !== id);
  if (!mesas.length) return { error: copy.mesas.last };
  const activeId = store.activeId === id ? mesas[0].id : store.activeId;
  return { store: { ...store, activeId, mesas } };
};

export const updateActiveTally = (
  store: TallyStore,
  change: (tally: Tally) => Change,
): StoreChange => {
  const active = getActiveMesa(store);
  const result = change(active.tally);
  if ('error' in result) return result;
  if (result.tally.mesa !== active.tally.mesa) {
    const duplicate = duplicateMesaError(store, result.tally.mesa, active.id);
    if (duplicate) return { error: duplicate };
  }
  const mesas = store.mesas.map((mesa) =>
    mesa.id === store.activeId ? { ...mesa, tally: result.tally } : mesa,
  );
  return { store: { ...store, mesas } };
};
