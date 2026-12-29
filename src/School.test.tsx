import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { SCHOOL_KEY, type School } from './domain/school';
import { SCHOOL_BOARD_KEY } from './useSchool';

type User = ReturnType<typeof userEvent.setup>;

const setup = (enabled = true) => {
  if (enabled) localStorage.setItem(SCHOOL_BOARD_KEY, 'true');
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  return { user, ...render(<App />) };
};
const board = () => screen.getByRole('region', { name: 'Escuela' });
const stored = (): School =>
  JSON.parse(localStorage.getItem(SCHOOL_KEY) ?? 'null');
const click = (user: User, name: string | RegExp) =>
  user.click(screen.getByRole('button', { name }));
const paste = async (user: User, text: string) => {
  await click(user, 'Pegar resúmenes');
  await user.click(
    screen.getByRole('textbox', { name: 'Resúmenes de las mesas' }),
  );
  await user.paste(text);
};
const summary = (
  mesa: string,
  voted: number,
  time: string,
  report = 'Informe 1 · 13/6 · k3f9',
) =>
  [
    mesa,
    `Votaron ${voted} de 350 electores (1 %)`,
    `Actualizado a las ${time}`,
    report,
  ]
    .filter(Boolean)
    .join('\n');

/** Saves from another tab, before this one hears about it. */
const changeElsewhere = (
  mesa: string,
  voted: number,
  phone: string,
  seq: number,
) => {
  const at = Date.now() - 60_000;
  const report = { voted, electors: 350, at, source: 'paste', phone, seq };
  localStorage.setItem(
    SCHOOL_KEY,
    JSON.stringify({
      version: 1,
      mesas: [{ mesa, report, phone, seqs: { [phone]: seq } }],
    }),
  );
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(new Date(2027, 5, 13, 14, 30));
  vi.stubGlobal('indexedDB', new IDBFactory());
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('school board', () => {
  it('is off until it is turned on in the settings, and then opens first', async () => {
    const { user, unmount } = setup(false);
    const tab = () => screen.queryByRole('button', { name: 'Escuela' });
    expect(tab()).not.toBeInTheDocument();
    await click(user, 'Configuración');
    await user.click(
      screen.getByRole('switch', { name: 'Tablero de la escuela' }),
    );
    await click(user, 'Cancelar');
    await user.click(tab()!);
    expect(board()).toHaveTextContent('Todavía no hay mesas en el tablero.');
    unmount();
    render(<App />);
    expect(board()).toBeInTheDocument();
  });

  it('fills from pasted messages only after the preview is confirmed', async () => {
    const { user } = setup();
    await paste(
      user,
      [
        `[14:02, 13/6/2027] Ana: ${summary('Mesa 1234', 214, '14:02')}`,
        `[13:40, 13/6/2027] Beto: ${summary('Mesa 7', 100, '13:40', 'Informe 3 · 13/6 · bbbb')}`,
        summary('Mesa 9', 10, '12:00', 'Informe 3 · 12/6 · cccc'),
      ].join('\n'),
    );
    expect(stored()).toBeNull();
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('1 resumen es de otro día');
    await click(user, 'Actualizar 2 mesas');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(board()).toHaveTextContent(
      'Votaron 314 de 700 electores en 2 mesas',
    );
    const [first, second] = within(board()).getAllByRole('listitem');
    expect(first).toHaveTextContent('Mesa 7100 / 35013:40 · hace 50 min');
    expect(second).toHaveTextContent('14:02 · hace 28 min · pegado');

    act(() => vi.advanceTimersByTime(3 * 60_000));
    expect(second).toHaveTextContent('hace 31 min');
  });

  it('waits for a tick when a mesa changes phone', async () => {
    const { user } = setup();
    await paste(user, summary('Mesa 1', 100, '13:00'));
    await click(user, 'Actualizar 1 mesa');
    await paste(
      user,
      summary('Mesa 1', 120, '14:00', 'Informe 1 · 13/6 · bbbb'),
    );
    expect(screen.getByRole('dialog')).toHaveTextContent(
      'La mesa 1 cambió de teléfono. Marcala si es el relevo.',
    );
    expect(
      screen.getByRole('button', { name: 'Actualizar 0 mesas' }),
    ).toBeDisabled();
    await user.click(screen.getByRole('checkbox', { name: /Mesa 1/ }));
    await click(user, 'Actualizar 1 mesa');
    expect(stored().mesas[0]).toMatchObject({
      phone: 'bbbb',
      seqs: { k3f9: 1, bbbb: 1 },
      report: { voted: 120 },
    });
  });

  it('asks which mesa it is when the summary has no number', async () => {
    const { user } = setup();
    await paste(
      user,
      [
        summary('Mesa 5', 80, '13:00', 'Informe 1 · 13/6 · bbbb'),
        summary('Resumen de la jornada', 100, '14:00'),
      ].join('\n'),
    );
    const number = screen.getByRole('textbox', { name: 'Número de mesa' });
    const unnamed = screen.getByRole('checkbox', { name: /Mesa sin número/ });
    expect(unnamed).toBeDisabled();
    await user.type(number, '05');
    expect(screen.getByRole('dialog')).toHaveTextContent(
      'Esa mesa ya está en la lista.',
    );
    await user.clear(number);
    await user.type(number, '6');
    await click(user, 'Actualizar 2 mesas');
    expect(stored().mesas.map(({ mesa }) => mesa)).toEqual(['5', '6']);
  });

  it('counts a mesa as taken only while its row is ticked', async () => {
    const { user } = setup();
    await paste(
      user,
      [
        summary('Mesa 7', 100, '13:00'),
        summary(
          'Resumen de la jornada',
          120,
          '14:00',
          'Informe 1 · 13/6 · bbbb',
        ),
      ].join('\n'),
    );
    await user.type(
      screen.getByRole('textbox', { name: 'Número de mesa' }),
      '7',
    );
    expect(screen.getByText('Esa mesa ya está en la lista.')).toBeVisible();
    await user.click(screen.getAllByRole('checkbox')[0]);
    await click(user, 'Actualizar 1 mesa');
    expect(stored().mesas).toMatchObject([
      { mesa: '7', report: { voted: 120, phone: 'bbbb' } },
    ]);
  });

  it('asks again when another tab changed the phone of a mesa', async () => {
    const { user } = setup();
    await paste(user, summary('Mesa 1', 120, '14:00'));
    changeElsewhere('1', 140, 'bbbb', 1);
    await click(user, 'Actualizar 1 mesa');
    expect(stored().mesas[0].report.voted).toBe(140);
    expect(screen.getByRole('dialog')).toHaveTextContent('cambió de teléfono');
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    await user.click(screen.getByRole('checkbox'));
    await click(user, 'Actualizar 1 mesa');
    expect(stored().mesas[0].report.voted).toBe(120);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks again when the phone being replaced is another one', async () => {
    const { user } = setup();
    await paste(user, summary('Mesa 1', 100, '13:00'));
    await click(user, 'Actualizar 1 mesa');
    await paste(
      user,
      summary('Mesa 1', 120, '14:00', 'Informe 1 · 13/6 · bbbb'),
    );
    await user.click(screen.getByRole('checkbox'));
    changeElsewhere('1', 110, 'cccc', 1);
    await click(user, 'Actualizar 1 mesa');
    expect(stored().mesas[0].report.voted).toBe(110);
    expect(
      screen.getByRole('checkbox', { name: /110 → 120/ }),
    ).not.toBeChecked();
    await user.click(screen.getByRole('checkbox'));
    await click(user, 'Actualizar 1 mesa');
    expect(stored().mesas[0].report.voted).toBe(120);
  });

  it('applies two phones of one mesa in the same paste', async () => {
    const { user } = setup();
    await paste(
      user,
      [
        summary('Mesa 1', 100, '13:00'),
        summary('Mesa 1', 120, '14:00', 'Informe 1 · 13/6 · bbbb'),
      ].join('\n'),
    );
    await user.click(screen.getByRole('checkbox', { name: /120/ }));
    await click(user, 'Actualizar 1 mesa');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(stored().mesas[0].report).toMatchObject({
      voted: 120,
      phone: 'bbbb',
    });
  });

  it('keeps a typed total over an older report, whatever is unticked', async () => {
    const { user } = setup();
    await paste(user, summary('Mesa 1', 90, '12:00'));
    await click(user, 'Actualizar 1 mesa');
    vi.setSystemTime(new Date(2027, 5, 13, 13, 0));
    await click(user, 'Corregir Mesa 1');
    const voted = screen.getByRole('textbox', { name: 'Votaron' });
    await user.clear(voted);
    await user.type(voted, '100');
    await click(user, 'Guardar');
    vi.setSystemTime(new Date(2027, 5, 13, 14, 30));
    await paste(
      user,
      [
        summary('Mesa 1', 110, '13:15', 'Informe 2 · 13/6 · k3f9'),
        summary('Mesa 1', 95, '12:45', 'Informe 1 · 13/6 · bbbb'),
      ].join('\n'),
    );
    await user.click(screen.getByRole('checkbox', { name: /→ 110/ }));
    await user.click(screen.getByRole('checkbox', { name: /→ 95/ }));
    await click(user, 'Actualizar 1 mesa');
    expect(stored().mesas[0].report).toMatchObject({
      voted: 100,
      source: 'hand',
    });
  });

  it('keeps a row unticked when its mesa is the same number', async () => {
    const { user } = setup();
    await paste(user, summary('Resumen de la jornada', 80, '13:00'));
    const number = screen.getByRole('textbox', { name: 'Número de mesa' });
    await user.type(number, '7');
    await user.click(screen.getByRole('checkbox'));
    await user.type(number, '0', { initialSelectionStart: 0 });
    expect(number).toHaveValue('07');
    expect(screen.getByRole('checkbox')).not.toBeChecked();
  });

  it('drops a tick when its row gets another mesa', async () => {
    const { user } = setup();
    changeElsewhere('1', 120, 'k3f9', 5);
    act(
      () =>
        void window.dispatchEvent(
          new StorageEvent('storage', { key: SCHOOL_KEY }),
        ),
    );
    await paste(
      user,
      summary('Resumen de la jornada', 80, '13:00', 'Informe 1 · 13/6 · cccc'),
    );
    const number = screen.getByRole('textbox', { name: 'Número de mesa' });
    await user.type(number, '1');
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    await user.click(screen.getByRole('checkbox'));
    expect(screen.getByRole('checkbox')).toBeChecked();
    await user.clear(number);
    await user.type(number, '01');
    expect(screen.getByRole('checkbox')).not.toBeChecked();
  });

  it('keeps what was unticked and typed when another tab saves', async () => {
    const { user } = setup();
    await paste(
      user,
      [
        summary('Mesa 1', 100, '13:00'),
        summary('Mesa 2', 90, '13:00', 'Informe 1 · 13/6 · bbbb'),
        summary(
          'Resumen de la jornada',
          80,
          '13:00',
          'Informe 1 · 13/6 · cccc',
        ),
      ].join('\n'),
    );
    await user.click(screen.getByRole('checkbox', { name: /Mesa 2/ }));
    await user.type(
      screen.getByRole('textbox', { name: 'Número de mesa' }),
      '3',
    );
    changeElsewhere('1', 120, 'k3f9', 5);
    act(
      () =>
        void window.dispatchEvent(
          new StorageEvent('storage', { key: SCHOOL_KEY }),
        ),
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByRole('checkbox', { name: /Mesa 2/ })).not.toBeChecked();
    await click(user, 'Actualizar 1 mesa');
    expect(
      stored().mesas.map(({ mesa, report }) => [mesa, report.voted]),
    ).toEqual([
      ['1', 120],
      ['3', 80],
    ]);
  });

  it('says when there is nothing to use', async () => {
    const { user } = setup();
    await paste(user, 'Buenas, ¿alguien tiene agua?');
    expect(screen.getByRole('status')).toHaveTextContent(
      'No se encontró ningún resumen',
    );
    await click(user, 'Cancelar');
    const text = summary('Mesa 1', 100, '13:00');
    await paste(user, text);
    await click(user, 'Actualizar 1 mesa');
    await paste(user, text);
    expect(screen.getByRole('dialog')).toHaveTextContent(
      'No hay nada nuevo para el tablero.',
    );
  });

  it('warns about summaries with no date', async () => {
    const { user } = setup();
    await paste(user, summary('Mesa 1', 100, '13:00', ''));
    expect(screen.getByRole('dialog')).toHaveTextContent(
      'Algunos resúmenes no dicen de qué día son.',
    );
  });

  it('takes typed totals, corrects them, and removes a mesa', async () => {
    const { user } = setup();
    await click(user, 'Cargar a mano');
    const fill = async (name: string, value: string) => {
      const field = screen.getByRole('textbox', { name });
      await user.clear(field);
      await user.type(field, value);
    };
    await fill('Número de mesa', '22');
    await fill('Votaron', '400');
    await fill('Total de electores', '350');
    await click(user, 'Guardar');
    expect(screen.getByRole('alert')).toHaveTextContent('del 0 al 350');
    await fill('Votaron', '150');
    await click(user, 'Guardar');
    expect(board()).toHaveTextContent('recién · a mano');

    await click(user, 'Corregir Mesa 22');
    await fill('Votaron', '149');
    await click(user, 'Guardar');
    expect(stored().mesas[0].report.voted).toBe(149);

    await click(user, 'Corregir Mesa 22');
    await click(user, 'Quitar del tablero');
    expect(stored().mesas).toEqual([]);
  });

  it('keeps another day out of the total and clears only the board', async () => {
    const { user, unmount } = setup();
    await paste(user, summary('Mesa 1', 100, '13:00'));
    await click(user, 'Actualizar 1 mesa');
    unmount();
    const tally = localStorage.getItem('contarvotantes:v2');
    vi.setSystemTime(new Date(2027, 5, 14, 9));
    render(<App />);
    expect(board()).toHaveTextContent('Votaron 0 de 0 electores en 0 mesas');
    expect(board()).toHaveTextContent('Hay números de otro día.');
    expect(board()).toHaveTextContent('del 13/6');
    await click(user, 'Vaciar tablero');
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Vaciar tablero',
      }),
    );
    expect(stored().mesas).toEqual([]);
    expect(localStorage.getItem('contarvotantes:v2')).toBe(tally);
  });

  it('says when the board could not be saved, and keeps it on screen', async () => {
    const { user } = setup();
    await paste(user, summary('Mesa 1', 100, '13:00'));
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError');
    });
    await click(user, 'Actualizar 1 mesa');
    expect(board()).toHaveTextContent('No se pudo guardar');
    expect(board()).toHaveTextContent('100 / 350');
  });

  it('saves the mesa number before sharing, so that the board can use it', async () => {
    const { user } = setup();
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: share,
    });
    await click(user, 'Resumen');
    await click(user, 'Compartir resumen');
    await click(user, 'Guardar y compartir');
    expect(share).not.toHaveBeenCalled();
    await user.type(
      screen.getByRole('textbox', { name: 'Número de mesa' }),
      '1234',
    );
    await click(user, 'Guardar y compartir');
    await vi.waitFor(() => expect(share).toHaveBeenCalledOnce());
    const [{ text }] = share.mock.calls[0];
    Reflect.deleteProperty(navigator, 'share');
    await vi.waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );

    await click(user, 'Escuela');
    await paste(user, text);
    await click(user, 'Actualizar 1 mesa');
    expect(board()).toHaveTextContent('Votaron 0 de 350 electores en 1 mesa');
    expect(stored().mesas[0].mesa).toBe('1234');
  });
});
