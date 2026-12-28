import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRegisterSW } from 'virtual:pwa-register/react';
import App from './App';
import { encodeHandoverCode, parseHandoverInput } from './domain/handover';
import { STORAGE_KEY } from './domain/storage';
import {
  emptyTally,
  getActiveMesa,
  singleMesaStore,
  type TallyStore,
} from './domain/tally';
import { DARK_MODE_QUERY, THEME_KEY } from './theme';
import { WAKE_LOCK_KEY } from './useWakeLock';

const setup = () => {
  const user = userEvent.setup();
  const view = render(<App />);
  return { user, ...view };
};

type User = ReturnType<typeof userEvent.setup>;

const orderDisplay = () => screen.getByLabelText('Número de orden');
let pendingWrite: Promise<unknown> | undefined;
const settleWrite = () =>
  act(async () => {
    await pendingWrite;
  });

const addOrder = async (user: User, order: string) => {
  (document.activeElement as HTMLElement | null)?.blur();
  await user.keyboard(`${order}{Enter}`);
  await settleWrite();
};

const openConfig = async (user: User) => {
  await user.click(screen.getByRole('button', { name: 'Configuración' }));
};

const saveTotal = async (user: User, total: string) => {
  await openConfig(user);
  const field = screen.getByRole('textbox', { name: 'Total de electores' });
  await user.clear(field);
  await user.type(field, `${total}{Enter}`);
  await settleWrite();
};

const recentRows = () =>
  within(
    screen.getByRole('region', { name: 'Últimos registros' }),
  ).getAllByRole('listitem');

const storedStore = (): TallyStore | null =>
  JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');

const seedTally = (orders: number[] = [], electors = emptyTally().electors) => {
  const tally = {
    ...emptyTally(),
    electors,
    entries: orders.map((orden) => ({ orden })),
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(singleMesaStore(tally)));
};

const storedTally = () => {
  const store = storedStore();
  return store ? getActiveMesa(store).tally : null;
};

const storedIds = () =>
  (storedTally()?.entries ?? []).map(({ orden }: { orden: number }) => orden);

const turnout = (voted: number, electors: number) =>
  screen.getByLabelText(`Votaron ${voted} de ${electors} electores`);

const choose = (user: User, name: string) =>
  user.click(
    within(screen.getByRole('navigation')).getByRole('button', { name }),
  );

const shareUnnumbered = async (user: User) => {
  await user.click(screen.getByRole('button', { name: 'Compartir resumen' }));
  await user.click(
    screen.getByRole('button', { name: 'Compartir sin número' }),
  );
};

const media = ({ desktop = false, dark = false } = {}) =>
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches:
      query === DARK_MODE_QUERY
        ? dark
        : desktop && query.includes('min-width:900px'),
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }));

beforeEach(() => {
  media();
  pendingWrite = undefined;
  vi.stubGlobal('indexedDB', new IDBFactory());
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: {
      request: (_key: string, run: () => unknown) => {
        pendingWrite = Promise.resolve().then(run);
        return pendingWrite;
      },
    },
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'locks');
  vi.mocked(useRegisterSW).mockReset();
});

describe('PWA status', () => {
  it('only displays the offline status while the browser is offline', () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    setup();
    expect(screen.queryByText('Sin conexión')).not.toBeInTheDocument();

    online.mockReturnValue(false);
    fireEvent(window, new Event('offline'));
    expect(
      within(screen.getByRole('banner')).getByRole('status'),
    ).toHaveTextContent('Sin conexión');

    online.mockReturnValue(true);
    fireEvent(window, new Event('online'));
    expect(screen.queryByText('Sin conexión')).not.toBeInTheDocument();
  });

  const waitingWorker = () => {
    const updateServiceWorker = vi.fn(async () => {});
    vi.mocked(useRegisterSW).mockImplementation(function useWaitingWorker() {
      const needRefresh = useState(true);
      return {
        needRefresh,
        offlineReady: [false, vi.fn()],
        updateServiceWorker,
      };
    });
    return updateServiceWorker;
  };

  it('offers an update without activating it until requested', async () => {
    const updateServiceWorker = waitingWorker();
    const { user } = setup();

    expect(
      within(screen.getByRole('main')).getByRole('alert'),
    ).toHaveTextContent('Hay una versión nueva disponible.');
    expect(updateServiceWorker).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Actualizar' }));
    expect(updateServiceWorker).toHaveBeenCalledWith(true);
  });

  it('can dismiss the available update without activating it', async () => {
    const updateServiceWorker = waitingWorker();
    const { user } = setup();
    await user.click(
      screen.getByRole('button', { name: 'Cerrar aviso de actualización' }),
    );
    expect(
      screen.queryByText('Hay una versión nueva disponible.'),
    ).not.toBeInTheDocument();
    expect(updateServiceWorker).not.toHaveBeenCalled();
  });

  it('offers the update again only after pending attendance is saved', async () => {
    const updateServiceWorker = waitingWorker();
    const { user } = setup();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });

    await addOrder(user, '42');
    expect(turnout(1, 350)).toBeInTheDocument();
    expect(storedIds()).toEqual([]);
    expect(screen.getByText(/No se pudo guardar/)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Actualizar' }),
    ).not.toBeInTheDocument();
    expect(updateServiceWorker).not.toHaveBeenCalled();

    await addOrder(user, '108');
    expect(storedIds()).toEqual([108, 42]);
    await user.click(screen.getByRole('button', { name: 'Actualizar' }));
    expect(updateServiceWorker).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('cancels an update if saving fails while preparing to activate it', async () => {
    const updateServiceWorker = waitingWorker();
    const registration = Promise.withResolvers<{ waiting: object }>();
    const serviceWorker = Object.assign(new EventTarget(), {
      getRegistration: vi.fn(() => registration.promise),
    });
    vi.stubGlobal(
      'navigator',
      new Proxy(navigator, {
        get: (target, key) =>
          key === 'serviceWorker'
            ? serviceWorker
            : Reflect.get(target, key, target),
      }),
    );
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Actualizar' }));
    expect(serviceWorker.getRegistration).toHaveBeenCalledTimes(1);

    vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    await addOrder(user, '42');
    await act(async () => registration.resolve({ waiting: {} }));

    expect(updateServiceWorker).not.toHaveBeenCalled();
    expect(turnout(1, 350)).toBeInTheDocument();
    expect(storedIds()).toEqual([]);
  });

  it('blocks activation while a registration waits for the cross-tab lock', async () => {
    const updateServiceWorker = waitingWorker();
    const registration = Promise.withResolvers<{ waiting: object }>();
    const serviceWorker = Object.assign(new EventTarget(), {
      getRegistration: vi.fn(() => registration.promise),
    });
    vi.stubGlobal(
      'navigator',
      new Proxy(navigator, {
        get: (target, key) =>
          key === 'serviceWorker'
            ? serviceWorker
            : Reflect.get(target, key, target),
      }),
    );
    const release = Promise.withResolvers<void>();
    const request = vi
      .spyOn(navigator.locks, 'request')
      .mockImplementationOnce(((_key: string, run: () => unknown) =>
        release.promise.then(run)) as typeof navigator.locks.request);
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Actualizar' }));
    await addOrder(user, '42');
    expect(request).toHaveBeenCalledOnce();
    expect(storedIds()).toEqual([]);
    expect(
      screen.queryByRole('button', { name: 'Actualizar' }),
    ).not.toBeInTheDocument();
    await act(async () => registration.resolve({ waiting: {} }));
    expect(updateServiceWorker).not.toHaveBeenCalled();

    await act(async () => {
      release.resolve();
      await request.mock.results[0]?.value;
    });
    expect(storedIds()).toEqual([42]);
    await user.click(screen.getByRole('button', { name: 'Actualizar' }));
    expect(updateServiceWorker).toHaveBeenCalledExactlyOnceWith(true);
  });
});

describe('screen wake lock', () => {
  const wakeSwitch = () =>
    screen.getByRole('switch', { name: 'Mantener pantalla encendida' });

  const withWakeLock = (request: () => Promise<object>) => {
    vi.stubGlobal(
      'navigator',
      new Proxy(navigator, {
        get: (target, key) =>
          key === 'wakeLock' ? { request } : Reflect.get(target, key, target),
      }),
    );
    return vi
      .spyOn(document, 'visibilityState', 'get')
      .mockReturnValue('visible');
  };

  it('keeps the lock after closing settings, reacquires on visibility, and releases on disable', async () => {
    const first = { released: false, release: vi.fn(async () => {}) };
    const second = { released: false, release: vi.fn(async () => {}) };
    const request = vi
      .fn()
      .mockResolvedValueOnce(first)
      .mockResolvedValueOnce(second);
    const visibility = withWakeLock(request);
    const { user } = setup();
    await openConfig(user);
    expect(wakeSwitch()).not.toBeChecked();
    expect(request).not.toHaveBeenCalled();

    await user.click(wakeSwitch());
    expect(request).toHaveBeenCalledExactlyOnceWith('screen');
    expect(localStorage.getItem(WAKE_LOCK_KEY)).toBe('true');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(first.release).not.toHaveBeenCalled();

    visibility.mockReturnValue('hidden');
    first.released = true;
    fireEvent(document, new Event('visibilitychange'));
    expect(request).toHaveBeenCalledTimes(1);
    visibility.mockReturnValue('visible');
    fireEvent(document, new Event('visibilitychange'));
    expect(request).toHaveBeenCalledTimes(2);

    await openConfig(user);
    expect(wakeSwitch()).toBeChecked();
    await user.click(wakeSwitch());
    expect(second.release).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(WAKE_LOCK_KEY)).toBe('false');
  });

  it('recovers from a rejected request and syncs the preference across tabs', async () => {
    const sentinel = { released: false, release: vi.fn(async () => {}) };
    const request = vi
      .fn()
      .mockRejectedValueOnce(new Error('Not allowed'))
      .mockResolvedValueOnce(sentinel);
    withWakeLock(request);
    const { user, unmount } = setup();
    await openConfig(user);

    localStorage.setItem(WAKE_LOCK_KEY, 'true');
    await act(async () => {
      fireEvent(window, new StorageEvent('storage', { key: WAKE_LOCK_KEY }));
    });
    expect(wakeSwitch()).toBeChecked();
    expect(request).toHaveBeenCalledTimes(1);
    fireEvent(document, new Event('visibilitychange'));
    expect(request).toHaveBeenCalledTimes(2);
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    unmount();
    expect(sentinel.release).toHaveBeenCalledTimes(1);
  });

  it('disables the option and explains when wake lock is unavailable', async () => {
    const { user } = setup();
    await openConfig(user);

    expect(wakeSwitch()).toBeDisabled();
    expect(wakeSwitch()).toHaveAccessibleDescription(
      'No disponible en este navegador.',
    );
  });
});

describe('adding order numbers', () => {
  it('lists the newest first with its padrón page and counts turnout', async () => {
    const { user } = setup();

    await addOrder(user, '32');
    expect(turnout(1, 350)).toBeInTheDocument();
    await addOrder(user, '33');
    expect(turnout(2, 350)).toBeInTheDocument();

    expect(recentRows()[0]).toHaveTextContent('N° 33pág. 2');
    expect(recentRows()[1]).toHaveTextContent('N° 32pág. 1');
    expect(orderDisplay()).toHaveTextContent('N° de orden');
    expect(storedIds()).toEqual([33, 32]);
  });

  it('shows a live page preview and adds with the keypad', async () => {
    const { user } = setup();

    expect(screen.getByRole('button', { name: 'Registrar' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: '7' }));
    expect(orderDisplay()).toHaveTextContent('7');
    expect(screen.getByText('Padrón: pág. 1')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Borrar dígito' }));
    expect(orderDisplay()).toHaveTextContent('N° de orden');
    await user.click(screen.getByRole('button', { name: '7' }));
    await user.click(screen.getByRole('button', { name: 'Registrar' }));

    await screen.findByText('N° 7 registrado · pág. 1');
    expect(turnout(1, 350)).toBeInTheDocument();
    expect(screen.getByText('N° 7 registrado · pág. 1')).toBeInTheDocument();
    expect(storedIds()).toEqual([7]);
  });

  it('restores saved entries and total', () => {
    seedTally([5, 9], 200);

    setup();

    expect(turnout(2, 200)).toBeInTheDocument();
    expect(recentRows()[0]).toHaveTextContent('N° 5pág. 1');
  });

  it('resumes keyboard entry after using a header button', async () => {
    const { user } = setup();
    await user.click(
      screen.getByRole('button', { name: 'Activar modo oscuro' }),
    );
    expect(
      screen.getByRole('button', { name: 'Activar modo claro' }),
    ).toHaveFocus();
    await user.keyboard('65{Enter}');
    await waitFor(() => expect(storedIds()).toEqual([65]));
    expect(localStorage.getItem(THEME_KEY)).toBe('dark');
  });

  it.each([
    ['0', 'El número debe ser al menos 1.'],
    ['351', 'El número no debe ser mayor que 350.'],
  ])(
    'rejects %s but keeps it available for editing',
    async (order, message) => {
      const { user } = setup();

      await addOrder(user, order);

      expect(await screen.findByText(message)).toBeInTheDocument();
      expect(orderDisplay()).toHaveTextContent(order);
      expect(storedIds()).toEqual([]);
      await user.keyboard('{Backspace}{Escape}');
      expect(orderDisplay()).toHaveTextContent('N° de orden');
      expect(screen.queryByText(message)).not.toBeInTheDocument();
    },
  );

  it('undoes a successful registration and restores the empty state', async () => {
    const { user } = setup();
    await addOrder(user, '214');
    await user.click(await screen.findByRole('button', { name: 'Deshacer' }));
    expect(
      await screen.findByText('Todavía no hay registros.'),
    ).toBeInTheDocument();
    expect(storedIds()).toEqual([]);
  });

  it('dismisses success after five seconds without removing the registration', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const request = vi.spyOn(navigator.locks, 'request');
    render(<App />);
    fireEvent.keyDown(document.body, { key: '7' });
    await act(async () => {
      fireEvent.keyDown(document.body, { key: 'Enter' });
      await request.mock.results[0]?.value;
    });
    expect(
      screen.getByRole('button', { name: 'Deshacer' }),
    ).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(5000));
    expect(
      screen.queryByRole('button', { name: 'Deshacer' }),
    ).not.toBeInTheDocument();
    expect(storedIds()).toEqual([7]);
  });
});

describe('duplicate order numbers', () => {
  it('rejects a number that was already entered', async () => {
    seedTally([12]);
    const { user } = setup();

    await addOrder(user, '12');

    expect(
      await screen.findByText('El N° 12 ya fue registrado'),
    ).toBeInTheDocument();
    expect(turnout(1, 350)).toBeInTheDocument();
    expect(storedIds()).toEqual([12]);
  });

  it('shows the timestamp and takes Ver to the focused registration', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(
        singleMesaStore({
          ...emptyTally(),
          entries: [{ orden: 214, at: new Date(2026, 0, 1, 10, 42).getTime() }],
        }),
      ),
    );
    const { user } = setup();
    await addOrder(user, '214');
    expect(
      screen.getByText('El N° 214 ya fue registrado a las 10:42'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ver' }));
    expect(screen.getByRole('button', { name: 'Padrón' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    const padron = screen.getByRole('region', { name: 'Padrón' });
    expect(
      within(padron).getByRole('heading', { name: 'Pág. 7 de 11' }),
    ).toBeInTheDocument();
    const cell = within(padron).getByRole('button', {
      name: 'N° 214, votó a las 10:42. Quitar',
    });
    expect(cell).toHaveFocus();
    expect(cell).toHaveAttribute('data-highlighted', 'true');
    expect(cell).toHaveAttribute('aria-pressed', 'true');
  });

  it('lets Quitar remove the duplicate while keeping the draft', async () => {
    seedTally([12]);
    const { user } = setup();
    await addOrder(user, '12');
    await user.click(screen.getByRole('button', { name: 'Quitar' }));
    await settleWrite();
    expect(storedIds()).toEqual([]);
    expect(orderDisplay()).toHaveTextContent('12');
  });
});

describe('deleting order numbers', () => {
  const askToDelete = async (user: User) => {
    await user.click(
      within(recentRows()[0]).getByRole('button', { name: 'Quitar N° 40' }),
    );
    return screen.getByRole('dialog', { name: 'Quitar registro' });
  };

  it('deletes after confirmation', async () => {
    seedTally([40, 41]);
    const { user } = setup();

    const dialog = await askToDelete(user);
    expect(dialog).toHaveTextContent('quitar el número de orden 40');
    await user.click(within(dialog).getByRole('button', { name: 'Quitar' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(recentRows()[0]).toHaveTextContent('N° 41pág. 2');
    expect(turnout(1, 350)).toBeInTheDocument();
    expect(storedIds()).toEqual([41]);
  });

  it('keeps the entry when cancelled', async () => {
    seedTally([40]);
    const { user } = setup();

    const dialog = await askToDelete(user);
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(storedIds()).toEqual([40]);
  });

  it.each([
    [
      { orden: 40, at: 10 },
      { orden: 40, at: 20 },
    ],
    [
      { orden: 40, at: 10, id: 'first' },
      { orden: 40, at: 10, id: 'second' },
    ],
  ])(
    'does not remove a replacement registered while confirmation was open (%j → %j)',
    async (entry, replacement) => {
      const tally = { ...emptyTally(), entries: [entry] };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(singleMesaStore(tally)));
      const { user } = setup();
      const dialog = await askToDelete(user);
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(singleMesaStore({ ...tally, entries: [replacement] })),
      );
      fireEvent(window, new StorageEvent('storage', { key: STORAGE_KEY }));

      await user.click(within(dialog).getByRole('button', { name: 'Quitar' }));
      await settleWrite();
      expect(storedTally()?.entries).toEqual([replacement]);
    },
  );
});

describe('configuring the mesa and padrón', () => {
  it('saves a new total and returns to the list', async () => {
    const { user } = setup();

    await saveTotal(user, '200');

    expect(turnout(0, 200)).toBeInTheDocument();
    expect(storedTally()?.electors).toBe(200);
  });

  it.each([
    ['0', 'El total debe ser al menos 1.'],
    ['401', 'El total no debe ser mayor que 400.'],
    ['abc', 'Ingresá un número.'],
  ])('rejects %s', async (total, message) => {
    const { user } = setup();

    await saveTotal(user, total);

    expect(await screen.findByText(message)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(turnout(0, 350)).toBeInTheDocument();
  });

  it('leaves the total unchanged on Cancelar', async () => {
    const { user } = setup();

    await openConfig(user);
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(turnout(0, 350)).toBeInTheDocument();
  });

  it('prefills settings and updates the title and page preview on save', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(
        singleMesaStore({ ...emptyTally(), mesa: '1234', electors: 200 }),
      ),
    );
    const { user } = setup();

    expect(
      screen.getByRole('heading', { name: 'Mesa 1234' }),
    ).toBeInTheDocument();
    await openConfig(user);
    const mesa = screen.getByRole('textbox', { name: 'Número de mesa' });
    const page = screen.getByRole('textbox', { name: 'Electores por página' });
    expect(mesa).toHaveValue('1234');
    expect(page).toHaveValue('32');
    expect(
      screen.getByRole('textbox', { name: 'Total de electores' }),
    ).toHaveValue('200');
    await user.clear(mesa);
    await user.type(mesa, ' 5678 ');
    await user.clear(page);
    await user.type(page, '16');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(
      await screen.findByRole('heading', { name: 'Mesa 5678' }),
    ).toBeInTheDocument();
    expect(storedTally()?.perPage).toBe(16);
    (document.activeElement as HTMLElement)?.blur();
    await user.keyboard('17');
    expect(screen.getByText('Padrón: pág. 2')).toBeInTheDocument();
  });
});

describe('unreadable saved data', () => {
  it.each([
    [STORAGE_KEY, '[1,2'],
    [STORAGE_KEY, '{"a":1}'],
    [STORAGE_KEY, '[1,"2"]'],
    [STORAGE_KEY, 'abc'],
    [STORAGE_KEY, 'null'],
    [STORAGE_KEY, '{"version":2}'],
  ])('shows a recovery screen for %s = %s', (key, raw) => {
    localStorage.setItem(key, raw);

    setup();

    expect(
      screen.getByRole('heading', {
        name: 'No se pudieron leer los datos guardados',
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole<HTMLTextAreaElement>('textbox').value).toContain(
      raw,
    );
    expect(localStorage.getItem(key)).toBe(raw);
  });

  it('starts over only after confirmation', async () => {
    localStorage.setItem(STORAGE_KEY, '[1,2');
    const { user } = setup();

    await user.click(screen.getByRole('button', { name: 'Empezar de nuevo' }));
    expect(localStorage.getItem(STORAGE_KEY)).toBe('[1,2');
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Borrar y empezar',
      }),
    );
    await settleWrite();

    expect(turnout(0, 350)).toBeInTheDocument();
    expect(storedTally()?.entries).toEqual([]);
    expect(localStorage.getItem(STORAGE_KEY)).not.toBe('[1,2');
  });
});

describe('multiple mesas', () => {
  it('keeps the dialog open and leaves mesas unchanged on duplicate numbers', async () => {
    const first = singleMesaStore({ ...emptyTally(), mesa: '17' });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(first));
    const { user } = setup();
    const warning = 'Ya hay una mesa con ese número. Ingresá otro.';

    await openConfig(user);
    await user.click(screen.getByRole('button', { name: '+ Agregar mesa' }));
    const form = screen.getByRole('dialog', { name: 'Mesas' });
    const input = within(form).getByRole('textbox', { name: 'Número de mesa' });
    await user.type(input, '017');
    await user.click(within(form).getByRole('button', { name: 'Crear mesa' }));
    expect(await within(form).findByRole('alert')).toHaveTextContent(warning);
    expect(storedStore()).toEqual(first);

    await user.clear(input);
    await user.type(input, '18');
    await user.click(within(form).getByRole('button', { name: 'Crear mesa' }));
    await waitFor(() => expect(form).not.toBeInTheDocument());
    const created = storedStore();

    await openConfig(user);
    const settings = screen.getByRole('dialog', { name: 'Configuración' });
    const number = within(settings).getByRole('textbox', {
      name: 'Número de mesa',
    });
    await user.clear(number);
    await user.type(number, '17');
    await user.click(within(settings).getByRole('button', { name: 'Guardar' }));
    expect(await within(settings).findByRole('alert')).toHaveTextContent(
      warning,
    );
    expect(storedStore()).toEqual(created);
  });

  it('creates, switches, edits and confirms deletion while keeping votes separate', async () => {
    const { user } = setup();
    expect(
      screen.queryByRole('button', { name: /Cambiar de mesa/ }),
    ).toBeNull();
    await addOrder(user, '6');
    await openConfig(user);
    expect(
      screen.queryByRole('button', { name: 'Eliminar mesa activa' }),
    ).toBeNull();
    await user.click(screen.getByRole('button', { name: '+ Agregar mesa' }));
    const form = screen.getByRole('dialog', { name: 'Mesas' });
    const total = within(form).getByRole('textbox', {
      name: 'Total de electores',
    });
    await user.clear(total);
    await user.click(within(form).getByRole('button', { name: 'Crear mesa' }));
    await settleWrite();
    expect(within(form).getByRole('alert')).toHaveTextContent(
      'Ingresá un número.',
    );
    await user.type(total, '100');
    await user.type(
      within(form).getByRole('textbox', { name: 'Número de mesa' }),
      '42',
    );
    await user.click(within(form).getByRole('button', { name: 'Crear mesa' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(turnout(0, 100)).toBeInTheDocument();
    await addOrder(user, '9');
    await openConfig(user);
    const name = screen.getByRole('textbox', { name: 'Número de mesa' });
    await user.clear(name);
    await user.type(name, '43');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await user.click(
      await screen.findByRole('button', { name: /Cambiar de mesa.*43/ }),
    );
    const mesas = screen.getByRole('dialog', { name: 'Mesas' });
    expect(
      within(mesas).getByText('Votaron 1 de 100 electores · 1 %'),
    ).toBeInTheDocument();
    await user.click(
      within(mesas).getByRole('button', { name: /^Mesa sin número/ }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(storedIds()).toEqual([6]);

    await user.click(screen.getByRole('button', { name: /Cambiar de mesa/ }));
    await user.click(screen.getByRole('button', { name: 'Eliminar: Mesa 43' }));
    let confirmation = screen.getByRole('dialog', { name: 'Eliminar mesa' });
    expect(confirmation).toHaveTextContent('Mesa 43');
    await user.click(
      within(confirmation).getByRole('button', { name: 'Cancelar' }),
    );
    expect(storedStore()?.mesas).toHaveLength(2);
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Eliminar mesa' }),
      ).toBeNull(),
    );
    await user.click(screen.getByRole('button', { name: 'Eliminar: Mesa 43' }));
    confirmation = screen.getByRole('dialog', { name: 'Eliminar mesa' });
    await user.click(
      within(confirmation).getByRole('button', { name: 'Eliminar mesa' }),
    );
    await user.click(await screen.findByRole('button', { name: 'Cerrar' }));
    expect(
      screen.queryByRole('button', { name: /Cambiar de mesa/ }),
    ).toBeNull();
    expect(storedIds()).toEqual([6]);
  });

  it('switches across tabs and discards pending registration and removal UI', async () => {
    const initial = singleMesaStore({
      ...emptyTally(),
      entries: [{ orden: 7 }],
    });
    initial.mesas.push({ id: 'other', tally: { ...emptyTally(), mesa: '52' } });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
    const { user } = setup();
    await user.keyboard('12');
    await user.click(screen.getByRole('button', { name: 'Quitar N° 7' }));
    expect(
      screen.getByRole('dialog', { name: 'Quitar registro' }),
    ).toBeInTheDocument();
    for (const activeId of ['other', initial.activeId]) {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ ...initial, activeId }),
      );
      fireEvent(window, new StorageEvent('storage', { key: STORAGE_KEY }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    }
    expect(orderDisplay()).toHaveTextContent('N° de orden');
    expect(storedIds()).toEqual([7]);
  });
});

describe('device handover', () => {
  it('requires approval to expand the receiving total for an out-of-range code', async () => {
    const target = { ...emptyTally(), electors: 200 };
    const incoming = { ...emptyTally(), entries: [{ orden: 329, at: 10 }] };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(singleMesaStore(target)));
    const { user } = setup();
    await choose(user, 'Resumen');
    await user.click(
      screen.getByRole('button', { name: 'Importar / combinar' }),
    );
    const dialog = within(
      screen.getByRole('dialog', { name: 'Importar / combinar' }),
    );
    const input = dialog.getByRole('textbox', {
      name: 'Código de relevo o respaldo JSON',
    });
    const confirm = dialog.getByRole('button', { name: 'Combinar registros' });
    await user.click(input);
    await user.paste(encodeHandoverCode(incoming));

    expect(confirm).toBeDisabled();
    expect(dialog.getByRole('alert')).toHaveTextContent(/1.*200.*329/);
    const approval = dialog.getByRole('checkbox', {
      name: /ampliar.*200.*329/i,
    });
    expect(approval).not.toBeChecked();
    await user.click(approval);
    await user.clear(input);
    await user.paste(encodeHandoverCode(incoming));
    expect(confirm).toBeDisabled();
    expect(dialog.getByRole('checkbox')).not.toBeChecked();
    await user.click(dialog.getByRole('checkbox'));
    await user.click(confirm);
    await settleWrite();
    expect(storedTally()).toEqual({
      ...target,
      electors: 329,
      entries: incoming.entries,
    });
  });

  it('accepts removals when every other record is out of range', async () => {
    const removed = [{ orden: 5, at: 10 }];
    seedTally([], 200);
    const { user } = setup();
    await choose(user, 'Resumen');
    await user.click(
      screen.getByRole('button', { name: 'Importar / combinar' }),
    );
    await user.click(
      screen.getByRole('textbox', {
        name: 'Código de relevo o respaldo JSON',
      }),
    );
    await user.paste(
      encodeHandoverCode({
        ...emptyTally(),
        entries: [{ orden: 329, at: 20 }],
        removed,
      }),
    );
    await user.click(
      screen.getByRole('button', { name: 'Combinar registros' }),
    );
    await settleWrite();
    expect(storedTally()).toMatchObject({
      electors: 200,
      entries: [],
      removed,
    });
  });

  it('previews a pasted code, warns about the mesa and only merges on confirmation', async () => {
    const target = {
      ...emptyTally(),
      mesa: '42',
      entries: [{ orden: 3, at: 20 }],
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(singleMesaStore(target)));
    const { user } = setup();
    await choose(user, 'Resumen');
    await user.click(
      screen.getByRole('button', { name: 'Importar / combinar' }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Importar / combinar' });
    const confirm = within(dialog).getByRole('button', {
      name: 'Combinar registros',
    });
    expect(confirm).toBeDisabled();
    const input = within(dialog).getByRole('textbox', {
      name: 'Código de relevo o respaldo JSON',
    });
    await user.type(input, 'CV1:errores');
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'No se reconoce',
    );
    expect(confirm).toBeDisabled();
    const code = encodeHandoverCode({
      ...target,
      mesa: '25',
      entries: [
        { orden: 3, at: 10 },
        { orden: 4, at: 30 },
      ],
    });
    await user.clear(input);
    await user.paste(code);
    expect(within(dialog).getByRole('status')).toHaveTextContent(
      '1 nuevo votante, 1 ya registrado',
    );
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'El respaldo corresponde a otra mesa (Mesa 25)',
    );
    expect(storedTally()).toEqual(target);
    await user.click(confirm);
    expect(
      await screen.findByText('Registros combinados.'),
    ).toBeInTheDocument();
    expect(storedTally()).toEqual({
      ...target,
      entries: [
        { orden: 4, at: 30 },
        { orden: 3, at: 10, also: [{ orden: 3, at: 20 }] },
      ],
    });
  });

  it.each([
    ['undone', 'Deshacer'],
    ['removed', 'Quitar N° 5'],
  ])(
    'takes out a voter %s on the other phone after showing it',
    async (_, action) => {
      const { user } = setup();
      await addOrder(user, '4');
      await addOrder(user, '5');
      const shared = storedTally()!;
      await user.click(screen.getByRole('button', { name: action }));
      const confirmation = screen.queryByRole('dialog');
      if (confirmation)
        await user.click(
          within(confirmation).getByRole('button', { name: 'Quitar' }),
        );
      await waitFor(() => expect(storedIds()).toEqual([4]));
      const code = encodeHandoverCode(storedTally()!);
      cleanup();

      vi.stubGlobal('indexedDB', new IDBFactory());
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(singleMesaStore(shared)),
      );
      setup();
      await choose(user, 'Resumen');
      await user.click(
        screen.getByRole('button', { name: 'Importar / combinar' }),
      );
      const dialog = within(
        screen.getByRole('dialog', { name: 'Importar / combinar' }),
      );
      await user.click(
        dialog.getByRole('textbox', {
          name: 'Código de relevo o respaldo JSON',
        }),
      );
      await user.paste(code);
      expect(dialog.getByRole('status')).toHaveTextContent(
        '0 nuevos votantes, 1 ya registrado',
      );
      expect(dialog.getByRole('alert')).toHaveTextContent(
        'Se va a quitar 1 votante que se quitó en el otro teléfono: N° 5.',
      );
      expect(storedIds()).toEqual([5, 4]);
      await user.click(
        dialog.getByRole('button', { name: 'Combinar registros' }),
      );
      await settleWrite();
      expect(storedIds()).toEqual([4]);
    },
  );

  it('loads a JSON file for preview and cancels without saving', async () => {
    const { user } = setup();
    await choose(user, 'Resumen');
    await user.click(
      screen.getByRole('button', { name: 'Importar / combinar' }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Importar / combinar' });
    const file = new File(
      [JSON.stringify({ ...emptyTally(), entries: [{ orden: 6 }] })],
      'respaldo.json',
      { type: 'application/json' },
    );
    await user.upload(
      within(dialog).getByLabelText('Elegir archivo JSON'),
      file,
    );
    expect(await within(dialog).findByRole('status')).toHaveTextContent(
      '1 nuevo votante, 0 ya registrados',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(storedStore()).toBeNull();
  });

  it('copies a usable code for the active mesa', async () => {
    const { user } = setup();
    await addOrder(user, '19');
    await choose(user, 'Resumen');
    await user.click(
      screen.getByRole('button', { name: 'Copiar código de relevo' }),
    );
    expect(
      await screen.findByText(/Código de relevo copiado/),
    ).toBeInTheDocument();
    const tally = storedTally()!;
    expect(parseHandoverInput(await navigator.clipboard.readText())).toEqual({
      tally: {
        ...tally,
        entries: tally.entries.map(({ orden, at }) => ({ orden, at })),
      },
    });
  });
});

describe('storage write errors', () => {
  it('does not publish a registration if its snapshot transaction aborts', async () => {
    const { user } = setup();
    await addOrder(user, '5');
    const put = IDBObjectStore.prototype.put;
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(function (
      this: IDBObjectStore,
      ...args: Parameters<typeof put>
    ) {
      const request = put.apply(this, args);
      this.transaction.abort();
      return request;
    });

    await user.keyboard('6{Enter}');
    expect(
      await screen.findByText(/No se pudo coordinar el guardado/),
    ).toBeInTheDocument();
    expect(turnout(1, 350)).toBeInTheDocument();
    expect(storedIds()).toEqual([5]);

    await user.keyboard('{Escape}');
    await addOrder(user, '7');
    expect(storedIds()).toEqual([7, 5]);
  });

  it('preserves the last saved tally and warns while writing fails', async () => {
    seedTally([5]);
    const setItem = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new DOMException('full', 'QuotaExceededError');
      });
    const { user } = setup();

    await addOrder(user, '6');
    await addOrder(user, '7');

    expect(turnout(3, 350)).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo guardar');
    expect(storedIds()).toEqual([5]);

    setItem.mockRestore();
    await addOrder(user, '8');

    expect(storedIds()).toEqual([8, 7, 6, 5]);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('two tabs', () => {
  const openTab = () => {
    const user = userEvent.setup();
    const { container, unmount } = render(<App />);
    const tab = within(container);
    const add = async (order: string) => {
      for (const digit of order) {
        await user.click(tab.getByRole('button', { name: digit }));
      }
      await user.click(tab.getByRole('button', { name: 'Registrar' }));
      await settleWrite();
    };
    return { user, tab, add, unmount };
  };

  it('waits for the cross-tab lock before acknowledging and persisting both entries', async () => {
    let release!: () => void;
    let queue = new Promise<unknown>((resolve) => {
      release = () => resolve(undefined);
    });
    const request = vi.fn((_key: string, run: () => unknown) => {
      queue = queue.then(run);
      return queue;
    });
    vi.spyOn(navigator.locks, 'request').mockImplementation(
      request as typeof navigator.locks.request,
    );
    const a = openTab();
    const b = openTab();
    await a.add('1');
    await b.add('2');

    expect(storedIds()).toEqual([]);
    expect(a.tab.queryByText(/N° 1 registrado/)).toBeNull();
    expect(b.tab.queryByText(/N° 2 registrado/)).toBeNull();
    expect(request.mock.calls.map(([key]) => key)).toEqual([
      STORAGE_KEY,
      STORAGE_KEY,
    ]);

    await act(async () => {
      release();
      await queue;
    });
    expect(a.tab.getByText(/N° 1 registrado/)).toBeInTheDocument();
    expect(b.tab.getByText(/N° 2 registrado/)).toBeInTheDocument();
    expect(storedIds().sort((a, b) => a - b)).toEqual([1, 2]);
  });

  it('does not acknowledge a registration when locking is unavailable', async () => {
    vi.spyOn(navigator.locks, 'request').mockRejectedValueOnce(
      new DOMException('Unavailable'),
    );
    const a = openTab();
    await a.add('1');

    expect(
      await a.tab.findByText(/No se pudo coordinar el guardado/),
    ).toBeInTheDocument();
    expect(a.tab.queryByText(/N° 1 registrado/)).toBeNull();
    expect(storedIds()).toEqual([]);
  });

  it('does not overwrite entries made in the other tab', async () => {
    const a = openTab();
    const b = openTab();

    await a.add('1');
    await b.add('2');
    a.unmount();
    b.unmount();
    setup();

    expect(turnout(2, 350)).toBeInTheDocument();
  });

  it('uses the last committed snapshot even if a renderer reads stale local storage', async () => {
    const a = openTab();
    const b = openTab();
    await a.add('1');
    expect(await a.tab.findByText(/N° 1 registrado/)).toBeInTheDocument();
    vi.spyOn(Storage.prototype, 'getItem').mockReturnValueOnce(null);
    await b.add('2');
    expect(await b.tab.findByText(/N° 2 registrado/)).toBeInTheDocument();
    expect(storedIds()).toEqual([2, 1]);
  });

  it('rejects a number entered in the other tab', async () => {
    const a = openTab();
    const b = openTab();

    await a.add('1');
    await b.add('1');

    expect(b.tab.getByText(/El N° 1 ya fue registrado/)).toBeInTheDocument();
  });

  const failNextWrite = () =>
    vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });

  it('keeps votes saved elsewhere while this tab could not write', async () => {
    const a = openTab();
    const b = openTab();

    failNextWrite();
    await a.add('1');
    await b.add('2');
    await a.add('3');

    expect(storedIds()).toEqual([3, 2, 1]);
    expect(
      a.tab.getByLabelText('Votaron 3 de 350 electores'),
    ).toBeInTheDocument();
    expect(a.tab.queryByRole('alert')).toBeNull();
  });

  it('keeps an unsaved deletion when merging the other tab', async () => {
    seedTally([1, 2]);
    const a = openTab();
    const b = openTab();

    failNextWrite();
    await a.user.click(a.tab.getByRole('button', { name: 'Quitar N° 1' }));
    await a.user.click(screen.getByRole('button', { name: 'Quitar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await b.add('3');
    await a.add('4');

    expect(storedIds()).toEqual([4, 3, 2]);
  });

  it('refreshes on a storage event', async () => {
    const a = openTab();
    const b = openTab();
    await b.add('2');

    fireEvent(window, new StorageEvent('storage', { key: STORAGE_KEY }));

    expect(
      a.tab.getByLabelText('Votaron 1 de 350 electores'),
    ).toBeInTheDocument();
  });

  it('preserves settings another tab changed while the dialog was open', async () => {
    const initial = emptyTally();
    const { user } = setup();
    await openConfig(user);
    await user.type(
      screen.getByRole('textbox', { name: 'Número de mesa' }),
      '1234',
    );

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(
        singleMesaStore({ ...initial, electors: 200, perPage: 16 }),
      ),
    );
    fireEvent(window, new StorageEvent('storage', { key: STORAGE_KEY }));

    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await settleWrite();
    expect(storedTally()).toEqual({
      ...initial,
      mesa: '1234',
      electors: 200,
      perPage: 16,
    });
    expect(turnout(0, 200)).toBeInTheDocument();
  });
});

describe('order number range', () => {
  it('accepts numbers up to the configured electors', async () => {
    seedTally([], 400);
    const { user } = setup();

    await addOrder(user, '380');

    expect(turnout(1, 400)).toBeInTheDocument();
  });

  it('rejects numbers above the configured electors', async () => {
    seedTally([], 200);
    const { user } = setup();

    await addOrder(user, '201');

    expect(
      screen.getByText('El número no debe ser mayor que 200.'),
    ).toBeInTheDocument();
  });
});

describe('strict digits', () => {
  it('ignores unrelated keys on Cargar', async () => {
    const { user } = setup();
    await user.keyboard('ae-x{Enter}');
    expect(orderDisplay()).toHaveTextContent('N° de orden');
    expect(turnout(0, 350)).toBeInTheDocument();
  });

  it.each(['1.5', '1,5', '1.0'])(
    'keeps %s visible and rejects it instead of registering a different number',
    async (order) => {
      const { user } = setup();
      await user.keyboard(order);
      expect(orderDisplay()).toHaveTextContent(order);
      expect(screen.queryByText(/Padrón: pág\./)).not.toBeInTheDocument();

      await user.keyboard('{Enter}');
      expect(
        await screen.findByText('Ingresá un número de orden entero.'),
      ).toBeInTheDocument();
      expect(orderDisplay()).toHaveTextContent(order);
      expect(storedIds()).toEqual([]);
    },
  );

  it('does not offer to remove a registration when a decimal parses to that number', async () => {
    seedTally([1]);
    const { user } = setup();
    await addOrder(user, '1.0');
    expect(
      screen.getByText('Ingresá un número de orden entero.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Quitar' }),
    ).not.toBeInTheDocument();
    expect(storedIds()).toEqual([1]);
  });

  it.each([
    ['1e2', 'Ingresá un número.'],
    ['0x10', 'Ingresá un número.'],
    ['10.5', 'Ingresá un total de electores entero.'],
  ])('rejects total %s', async (total, message) => {
    const { user } = setup();

    await saveTotal(user, total);

    expect(screen.getByText(message)).toBeInTheDocument();
  });
});

describe('configuration', () => {
  it('retries a pending tally write when saving unchanged settings', async () => {
    const { user } = setup();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });

    await addOrder(user, '65');
    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo guardar');
    expect(storedTally()).toBeNull();

    await openConfig(user);
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await settleWrite();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(storedIds()).toEqual([65]);
  });

  it('keeps Guardar enabled after saving an empty field', async () => {
    const { user } = setup();
    await openConfig(user);
    await user.clear(
      screen.getByRole('textbox', { name: 'Total de electores' }),
    );
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    await settleWrite();
    expect(screen.getByRole('alert')).toHaveTextContent('Ingresá un número.');
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled();
  });

  it('rejects a total below the highest entered number', async () => {
    seedTally([47, 3]);
    const { user } = setup();

    await saveTotal(user, '20');

    expect(
      screen.getByText(
        'El total no puede ser menor que 47, el mayor número de orden ya ingresado.',
      ),
    ).toBeInTheDocument();
  });

  it('rejects electors per page outside 1–100 without saving', async () => {
    const { user } = setup();
    await openConfig(user);
    const page = screen.getByRole('textbox', { name: 'Electores por página' });
    await user.clear(page);
    await user.type(page, '101{Enter}');
    await settleWrite();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Ingresá un número entero del 1 al 100',
    );
    expect(page).toHaveValue('101');
    expect(storedTally()).toBeNull();
  });

  it('does not send settings keyboard input to the keypad', async () => {
    const { user } = setup();
    await user.keyboard('14');
    await openConfig(user);
    await user.type(
      screen.getByRole('textbox', { name: 'Número de mesa' }),
      '78',
    );
    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(orderDisplay()).toHaveTextContent('14');
    expect(storedIds()).toEqual([]);
  });
});

describe('navigation and initial views', () => {
  it('limits Cargar to six and shows the interactive grid by page in Padrón', async () => {
    seedTally([64, 35, 33, 25, 24, 12, 6]);
    const { user } = setup();
    expect(recentRows()).toHaveLength(6);
    await choose(user, 'Padrón');
    const padron = screen.getByRole('region', { name: 'Padrón' });
    expect(
      within(padron).getByRole('heading', { name: 'Pág. 1 de 11' }),
    ).toBeInTheDocument();
    expect(within(padron).getByText('4/32 votaron')).toBeInTheDocument();
    expect(within(padron).getAllByRole('listitem')).toHaveLength(32);

    await user.click(
      within(padron).getByRole('button', { name: 'N° 6, votó. Quitar' }),
    );
    await user.click(screen.getByRole('button', { name: 'Quitar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(within(padron).getByText('3/32 votaron')).toBeInTheDocument();

    await user.click(
      within(padron).getByRole('button', { name: 'Página siguiente' }),
    );
    expect(
      within(padron).getByRole('heading', { name: 'Pág. 2 de 11' }),
    ).toBeInTheDocument();
    expect(within(padron).getByText('3/32 votaron')).toBeInTheDocument();
  });

  it('shows the empty padrón page turnout and a zero participation summary', async () => {
    const { user } = setup();
    await choose(user, 'Padrón');
    const padron = screen.getByRole('region', { name: 'Padrón' });
    expect(within(padron).getByText('0/32 votaron')).toBeInTheDocument();
    await user.keyboard('7{Enter}');
    await choose(user, 'Resumen');
    expect(
      screen.getByRole('heading', { name: 'Resumen de la jornada' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('progressbar', { name: 'Participación' }),
    ).toHaveAttribute('aria-valuenow', '0');
    expect(screen.getByText('Sin configurar')).toBeInTheDocument();
    await choose(user, 'Cargar');
    expect(orderDisplay()).toHaveTextContent('N° de orden');
  });

  it('displays both columns at the desktop breakpoint', () => {
    media({ desktop: true });
    setup();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Cargar asistencia' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Resumen de la jornada' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Padrón' })).toBeInTheDocument();
  });
});

describe('turnout summary', () => {
  const at = (hour: number) => new Date(2026, 9, 25, hour).getTime();
  const fixedNow = () => vi.setSystemTime(at(12));
  const shareApi = (share: Navigator['share'] | undefined) =>
    vi.stubGlobal(
      'navigator',
      new Proxy(navigator, {
        get(target, property) {
          return property === 'share' ? share : Reflect.get(target, property);
        },
      }),
    );

  it('shows the hourly counts, legacy note, current pace and closing projection', async () => {
    fixedNow();
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(
        singleMesaStore({
          ...emptyTally(),
          mesa: '1234',
          entries: [
            { orden: 3, at: at(10) },
            { orden: 2, at: at(8) },
            { orden: 1 },
          ],
        }),
      ),
    );
    const { user } = setup();
    await choose(user, 'Resumen');
    const summary = within(
      screen.getByRole('region', { name: 'Resumen de la jornada' }),
    );
    expect(
      summary.getByRole('img', { name: /08:00, 1 votante; 09:00, 0 votantes/ }),
    ).toBeInTheDocument();
    expect(
      summary.getByText(/1 registro sin hora se incluye/),
    ).toBeInTheDocument();
    expect(summary.getByText('0,3 votantes/h')).toBeInTheDocument();
    expect(summary.getByText('5 votantes')).toBeInTheDocument();
    expect(summary.getByText('0,9 %')).toBeInTheDocument();
  });

  it('shows an empty chart state for an all-legacy tally', async () => {
    seedTally([1, 2]);
    const { user } = setup();
    await choose(user, 'Resumen');
    expect(
      screen.getByText(/no hay registros con hora para graficar/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/2 registros sin hora se incluyen/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getAllByText('—')).toHaveLength(2);
  });

  it('passes an Argentine Spanish summary to native share without copying', async () => {
    fixedNow();
    const share = vi.fn().mockResolvedValue(undefined);
    shareApi(share);
    const { user } = setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText');
    await choose(user, 'Resumen');
    await shareUnnumbered(user);
    expect(share).toHaveBeenCalledWith({
      text: expect.stringMatching(
        /^Resumen de la jornada\nVotaron 0 de 350 electores \(0 %\)\nActualizado a las 12:00\nInforme 1 · \d+\/\d+ · [a-z0-9]{4}$/,
      ),
    });
    expect(writeText).not.toHaveBeenCalled();
  });

  it.each([
    ['is unavailable', undefined],
    ['fails', new DOMException('Unavailable', 'NotAllowedError')],
  ])('copies and confirms when native share %s', async (_, error) => {
    fixedNow();
    shareApi(error ? vi.fn().mockRejectedValue(error) : undefined);
    const { user } = setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText');
    await choose(user, 'Resumen');
    await shareUnnumbered(user);
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining('Votaron 0'),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Resumen copiado/,
    );
  });

  it('does not fall back to the clipboard when native sharing is cancelled', async () => {
    shareApi(
      vi.fn().mockRejectedValue(new DOMException('Cancelled', 'AbortError')),
    );
    const { user } = setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText');
    await choose(user, 'Resumen');
    await shareUnnumbered(user);
    expect(writeText).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows an error if the clipboard is denied', async () => {
    shareApi(undefined);
    const { user } = setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(
      new DOMException('Denied', 'NotAllowedError'),
    );
    await choose(user, 'Resumen');
    await shareUnnumbered(user);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo copiar el resumen.',
    );
  });

  it('downloads the JSON and CSV with dated filenames and invokes print', async () => {
    fixedNow();
    const createObjectURL = vi.fn(() => 'blob:summary');
    const revokeObjectURL = vi.fn();
    const filenames: string[] = [];
    vi.stubGlobal(
      'URL',
      Object.assign(class extends URL {}, { createObjectURL, revokeObjectURL }),
    );
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      filenames.push(this.download);
    });
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    const { user } = setup();
    await choose(user, 'Resumen');
    await user.click(screen.getByRole('button', { name: 'Descargar JSON' }));
    await user.click(screen.getByRole('button', { name: 'Descargar CSV' }));
    expect(createObjectURL).toHaveBeenCalledTimes(2);
    expect(createObjectURL.mock.calls).toEqual([
      [expect.objectContaining({ type: 'application/json' })],
      [expect.objectContaining({ type: 'text/csv;charset=utf-8' })],
    ]);
    expect(filenames).toEqual([
      'contarvotantes-2026-10-25.json',
      'contarvotantes-2026-10-25.csv',
    ]);
    await user.click(screen.getByRole('button', { name: 'Imprimir' }));
    expect(print).toHaveBeenCalledOnce();
  });
});

describe('interactive padrón grid', () => {
  it('moves keyboard focus to the next visible cell after registering in Faltan', async () => {
    const { user } = setup();
    await choose(user, 'Padrón');
    await user.click(screen.getByRole('button', { name: 'Faltan (350)' }));
    const search = screen.getByRole('textbox', {
      name: 'Buscar número de orden',
    });
    await user.type(search, '3{Enter}');
    const cell = screen.getByRole('button', {
      name: 'N° 3, sin votar. Registrar',
    });
    expect(cell).toHaveFocus();

    await user.keyboard('{Enter}');
    await settleWrite();
    expect(cell).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'N° 4, sin votar. Registrar' }),
    ).toHaveFocus();
  });

  it('returns focus to the original cell on cancel and the filter when removing the last visible vote', async () => {
    seedTally([3]);
    const { user } = setup();
    await choose(user, 'Padrón');
    await user.click(screen.getByRole('button', { name: 'Votaron (1)' }));
    const cell = screen.getByRole('button', { name: 'N° 3, votó. Quitar' });
    cell.focus();
    await user.keyboard('{Enter}');
    const firstDialog = screen.getByRole('dialog', { name: 'Quitar registro' });
    await user.keyboard('{Escape}');
    await waitFor(() => expect(cell).toHaveFocus());
    await waitFor(() => expect(firstDialog).not.toBeInTheDocument());

    await user.keyboard('{Enter}');
    const dialog = screen.getByRole('dialog', { name: 'Quitar registro' });
    const release = Promise.withResolvers<void>();
    const request = vi
      .spyOn(navigator.locks, 'request')
      .mockImplementationOnce(((_key: string, run: () => unknown) =>
        release.promise.then(run)) as typeof navigator.locks.request);
    within(dialog).getByRole('button', { name: 'Quitar' }).focus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(cell).toHaveFocus();
    await act(async () => {
      release.resolve();
      await request.mock.results[0]?.value;
    });
    expect(cell).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Votaron (0)' })).toHaveFocus();
  });

  it('suppresses repeated activation on the next focused padrón cell', async () => {
    const { user } = setup();
    await choose(user, 'Padrón');
    await user.click(screen.getByRole('button', { name: 'Faltan (350)' }));
    screen.getByRole('button', { name: 'N° 3, sin votar. Registrar' }).focus();
    await user.keyboard('{Enter}');
    await settleWrite();

    const next = screen.getByRole('button', {
      name: 'N° 4, sin votar. Registrar',
    });
    expect(next).toHaveFocus();
    expect(fireEvent.keyDown(next, { key: 'Enter', repeat: true })).toBe(false);
    expect(fireEvent.keyDown(next, { key: ' ', repeat: true })).toBe(false);
    expect(storedIds()).toEqual([3]);

    await user.keyboard('{Enter}');
    await settleWrite();
    expect(storedIds()).toEqual([4, 3]);
  });

  it('registers a missing voter from a cell and supports Undo', async () => {
    const { user } = setup();
    await choose(user, 'Padrón');
    const padron = screen.getByRole('region', { name: 'Padrón' });

    const cell = within(padron).getByRole('button', {
      name: 'N° 5, sin votar. Registrar',
    });
    await user.click(cell);

    await settleWrite();
    expect(storedIds()).toEqual([5]);
    expect(
      await within(padron).findByText('N° 5 registrado · pág. 1'),
    ).toBeInTheDocument();
    expect(within(padron).getByText('1/32 votaron')).toBeInTheDocument();
    expect(
      within(padron).getByRole('button', { name: /N° 5, votó.*Quitar/ }),
    ).toHaveAttribute('aria-pressed', 'true');

    await user.click(within(padron).getByRole('button', { name: 'Deshacer' }));
    await waitFor(() => expect(storedIds()).toEqual([]));
    expect(within(padron).getByText('0/32 votaron')).toBeInTheDocument();
    expect(
      within(padron).getByRole('button', {
        name: 'N° 5, sin votar. Registrar',
      }),
    ).toHaveAttribute('aria-pressed', 'false');
  });

  it('filters by Todos, Votaron, and Faltan and shows empty-page messages', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(
        singleMesaStore({
          ...emptyTally(),
          electors: 4,
          perPage: 2,
          entries: [
            { orden: 1, at: new Date(2026, 0, 1, 9, 0).getTime() },
            { orden: 2, at: new Date(2026, 0, 1, 9, 15).getTime() },
          ],
        }),
      ),
    );
    const { user } = setup();
    await choose(user, 'Padrón');
    const padron = screen.getByRole('region', { name: 'Padrón' });

    expect(
      within(padron).getByRole('button', { name: 'Todos (4)' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(within(padron).getAllByRole('listitem')).toHaveLength(2);

    await user.click(
      within(padron).getByRole('button', { name: 'Faltan (2)' }),
    );
    expect(
      within(padron).getByText('Ya votaron todos en esta página.'),
    ).toBeInTheDocument();

    await user.click(
      within(padron).getByRole('button', { name: 'Página siguiente' }),
    );
    expect(within(padron).getAllByRole('listitem')).toHaveLength(2);

    await user.click(
      within(padron).getByRole('button', { name: 'Votaron (2)' }),
    );
    expect(
      within(padron).getByText('Nadie votó todavía en esta página.'),
    ).toBeInTheDocument();
  });

  it('searches and jumps directly to an order number, resetting conflicting filters', async () => {
    seedTally([12]);
    const { user } = setup();
    await choose(user, 'Padrón');
    const padron = screen.getByRole('region', { name: 'Padrón' });

    await user.click(
      within(padron).getByRole('button', { name: 'Votaron (1)' }),
    );
    const search = within(padron).getByRole('textbox', {
      name: 'Buscar número de orden',
    });
    await user.type(search, '214');

    expect(
      within(padron).getByRole('heading', { name: 'Pág. 7 de 11' }),
    ).toBeInTheDocument();
    expect(
      within(padron).getByRole('button', { name: 'Todos (350)' }),
    ).toHaveAttribute('aria-pressed', 'true');
    const cell = within(padron).getByRole('button', {
      name: 'N° 214, sin votar. Registrar',
    });
    expect(cell).toHaveAttribute('data-highlighted', 'true');

    await user.clear(search);
    await user.type(search, '999');
    expect(
      within(padron).getByText('Ingresá un número del 1 al 350.'),
    ).toBeInTheDocument();

    await user.click(
      within(padron).getByRole('button', { name: 'Limpiar búsqueda' }),
    );
    expect(search).toHaveValue('');
    expect(cell).not.toHaveAttribute('data-highlighted');
  });

  it('jumps to and focuses a duplicate on desktop without leaking search keys to Cargar', async () => {
    media({ desktop: true });
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(
        singleMesaStore({
          ...emptyTally(),
          entries: [{ orden: 100, at: new Date(2026, 0, 1, 11, 5).getTime() }],
        }),
      ),
    );
    const { user } = setup();
    const padron = screen.getByRole('region', { name: 'Padrón' });

    const search = within(padron).getByRole('textbox', {
      name: 'Buscar número de orden',
    });
    await user.type(search, '35');
    expect(orderDisplay()).toHaveTextContent('N° de orden');
    expect(
      within(padron).getByRole('heading', { name: 'Pág. 2 de 11' }),
    ).toBeInTheDocument();

    await user.click(
      within(padron).getByRole('button', { name: 'Limpiar búsqueda' }),
    );
    expect(search).toHaveFocus();
    await user.keyboard('42{Enter}');
    expect(storedIds()).toEqual([100]);
    expect(orderDisplay()).toHaveTextContent('N° de orden');
    expect(
      within(padron).getByRole('button', {
        name: 'N° 42, sin votar. Registrar',
      }),
    ).toHaveFocus();

    await addOrder(user, '100');
    await user.click(await screen.findByRole('button', { name: 'Ver' }));

    expect(
      within(padron).getByRole('heading', { name: 'Pág. 4 de 11' }),
    ).toBeInTheDocument();
    const cell = within(padron).getByRole('button', {
      name: 'N° 100, votó a las 11:05. Quitar',
    });
    expect(cell).toHaveFocus();
    expect(cell).toHaveAttribute('data-highlighted', 'true');
  });
});

describe('theme', () => {
  it('uses the system preference until the selected theme is saved', async () => {
    media({ dark: true });
    const { user, unmount } = setup();
    expect(localStorage.getItem(THEME_KEY)).toBeNull();
    await user.click(
      screen.getByRole('button', { name: 'Activar modo claro' }),
    );
    expect(localStorage.getItem(THEME_KEY)).toBe('light');
    unmount();
    setup();
    expect(
      screen.getByRole('button', { name: 'Activar modo oscuro' }),
    ).toBeInTheDocument();
  });
});

describe('new election day', () => {
  const askToReset = async (user: User) => {
    await openConfig(user);
    await user.click(screen.getByRole('button', { name: 'Nueva jornada' }));
    return screen.getByRole('dialog', { name: 'Nueva jornada' });
  };

  it('clears the entries and keeps the electors after confirmation', async () => {
    seedTally([1, 2], 200);
    const { user } = setup();

    const dialog = await askToReset(user);
    expect(dialog).toHaveTextContent(
      'Se borrarán los 2 registros de esta jornada',
    );
    await user.click(
      within(dialog).getByRole('button', { name: 'Borrar y empezar' }),
    );

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(turnout(0, 200)).toBeInTheDocument();
    expect(storedIds()).toEqual([]);
  });

  it('keeps the entries when cancelled', async () => {
    seedTally([1, 2]);
    const { user } = setup();

    const dialog = await askToReset(user);
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Nueva jornada' }),
      ).toBeNull(),
    );
    await user.click(
      within(screen.getByRole('dialog', { name: 'Configuración' })).getByRole(
        'button',
        { name: 'Cancelar' },
      ),
    );

    expect(turnout(2, 350)).toBeInTheDocument();
  });
});
