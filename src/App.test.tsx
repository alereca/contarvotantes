import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import App from './App';

const setup = () => {
  const user = userEvent.setup();
  const view = render(<App />);
  return { user, ...view };
};

type User = ReturnType<typeof userEvent.setup>;

const orderInput = () => screen.getByLabelText('Ingrese número de orden');

const addOrder = async (user: User, order: string) => {
  await user.type(orderInput(), `${order}{Enter}`);
};

const openConfig = async (user: User) => {
  await user.click(screen.getByTestId('SettingsIcon'));
};

const saveTotal = async (user: User, total: string) => {
  await openConfig(user);
  await user.type(
    screen.getByLabelText('Ingrese numero de electores'),
    `${total}{Enter}`,
  );
};

const bodyRows = () => screen.getAllByRole('row').slice(1);

const cellTexts = (row: HTMLElement) =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);

const storedTally = () =>
  JSON.parse(localStorage.getItem('contarvotantes') ?? 'null');

const storedIds = () =>
  (storedTally()?.entries ?? []).map(({ orden }: { orden: number }) => orden);

const turnout = (voted: number, electors: number) =>
  screen.getByText(`Votaron ${voted} de ${electors} electores`);

describe('adding order numbers', () => {
  it('lists the newest first with its padrón page and counts turnout', async () => {
    const { user } = setup();

    await addOrder(user, '32');
    await screen.findByText('Votaron 1 de 350 electores');
    await addOrder(user, '33');
    await screen.findByText('Votaron 2 de 350 electores');

    expect(cellTexts(bodyRows()[0])).toEqual(['33', '2', '']);
    expect(cellTexts(bodyRows()[1])).toEqual(['32', '1', '']);
    expect(orderInput()).toHaveValue('');
    expect(storedIds()).toEqual([33, 32]);
  });

  it('adds with the send button', async () => {
    const { user } = setup();

    await user.type(orderInput(), '7');
    await user.click(screen.getByTestId('SendIcon'));

    await screen.findByText('Votaron 1 de 350 electores');
    expect(storedIds()).toEqual([7]);
  });

  it('restores saved entries and total', () => {
    localStorage.setItem('ids', '[5,9]');
    localStorage.setItem('total', '200');

    setup();

    expect(screen.getByText('Votaron 2 de 200 electores')).toBeInTheDocument();
    expect(cellTexts(bodyRows()[0])).toEqual(['5', '1', '']);
  });

  it.each([
    ['abc', 'Debe ingresar un número'],
    ['1.5', 'El número debe ser entero'],
    ['0', 'El número debe ser al menos 1'],
    ['351', 'El número no debe ser mayor que 350'],
  ])('rejects %s', async (order, message) => {
    const { user } = setup();

    await addOrder(user, order);

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(storedIds()).toEqual([]);
  });
});

describe('duplicate order numbers', () => {
  it('rejects a number that was already entered', async () => {
    localStorage.setItem('ids', '[12]');
    const { user } = setup();

    await addOrder(user, '12');

    expect(
      await screen.findByText(/Este número de orden ya fue ingresado/),
    ).toBeInTheDocument();
    expect(screen.getByText('Votaron 1 de 350 electores')).toBeInTheDocument();
    expect(storedIds()).toEqual([12]);
  });
});

describe('deleting order numbers', () => {
  const askToDelete = async (user: User) => {
    await user.click(within(bodyRows()[0]).getByRole('button'));
    return screen.getByRole('dialog', { name: 'Confirmar borrado' });
  };

  it('deletes after confirmation', async () => {
    localStorage.setItem('ids', '[40,41]');
    const { user } = setup();

    const dialog = await askToDelete(user);
    expect(dialog).toHaveTextContent('eliminar el numero de orden 40');
    await user.click(within(dialog).getByRole('button', { name: 'Borrar' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(cellTexts(bodyRows()[0])).toEqual(['41', '2', '']);
    expect(screen.getByText('Votaron 1 de 350 electores')).toBeInTheDocument();
    expect(storedIds()).toEqual([41]);
  });

  it('keeps the entry when cancelled', async () => {
    localStorage.setItem('ids', '[40]');
    const { user } = setup();

    const dialog = await askToDelete(user);
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(storedIds()).toEqual([40]);
  });
});

describe('configuring the total', () => {
  it('saves a new total and returns to the list', async () => {
    const { user } = setup();

    await saveTotal(user, '200');

    expect(
      await screen.findByText('Votaron 0 de 200 electores'),
    ).toBeInTheDocument();
    expect(storedTally().electors).toBe(200);
  });

  it.each([
    ['0', 'El total debe ser al menos 1'],
    ['401', 'El total no debe ser mayor que 400'],
    ['abc', 'Debe ingresar un número'],
  ])('rejects %s', async (total, message) => {
    const { user } = setup();

    await saveTotal(user, total);

    expect(await screen.findByText(message)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Volver' }));
    expect(turnout(0, 350)).toBeInTheDocument();
  });

  it('leaves the total unchanged on Volver', async () => {
    const { user } = setup();

    await openConfig(user);
    await user.click(screen.getByRole('button', { name: 'Volver' }));

    expect(screen.getByText('Votaron 0 de 350 electores')).toBeInTheDocument();
  });

  it('returns to the list from the title', async () => {
    const { user } = setup();

    await openConfig(user);
    await user.click(screen.getByText('contarvotantes'));

    expect(orderInput()).toBeInTheDocument();
  });
});

describe('unreadable saved data', () => {
  it.each([
    ['ids', '[1,2'],
    ['ids', '{"a":1}'],
    ['ids', '[1,"2"]'],
    ['total', 'abc'],
    ['contarvotantes', 'null'],
    ['contarvotantes', '{"version":2}'],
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
    localStorage.setItem('ids', '[1,2');
    const { user } = setup();

    await user.click(screen.getByRole('button', { name: 'Empezar de nuevo' }));
    expect(localStorage.getItem('ids')).toBe('[1,2');
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Borrar y empezar',
      }),
    );

    expect(turnout(0, 350)).toBeInTheDocument();
    expect(storedTally().entries).toEqual([]);
    expect(localStorage.getItem('ids')).toBeNull();
  });
});

describe('legacy data', () => {
  it('migrates ids and total without timestamps and drops the old keys', () => {
    localStorage.setItem('ids', '[5,9]');
    localStorage.setItem('total', '200');

    setup();

    expect(storedTally()).toEqual({
      version: 1,
      mesa: '',
      electors: 200,
      perPage: 32,
      entries: [{ orden: 5 }, { orden: 9 }],
    });
    expect(localStorage.getItem('ids')).toBeNull();
    expect(localStorage.getItem('total')).toBeNull();
  });

  it('never loads more than 100% turnout', () => {
    localStorage.setItem('ids', '[47,3,1]');
    localStorage.setItem('total', '2');

    setup();

    expect(turnout(3, 47)).toBeInTheDocument();
  });

  it('keeps the old keys and warns while writing fails', async () => {
    localStorage.setItem('ids', '[5]');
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
    expect(localStorage.getItem('ids')).toBe('[5]');

    setItem.mockRestore();
    await addOrder(user, '8');

    expect(storedIds()).toEqual([8, 7, 6, 5]);
    expect(localStorage.getItem('ids')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('two tabs', () => {
  const openTab = () => {
    const user = userEvent.setup();
    const { container, unmount } = render(<App />);
    const tab = within(container);
    const add = (order: string) =>
      user.type(
        tab.getByLabelText('Ingrese número de orden'),
        `${order}{Enter}`,
      );
    return { user, tab, add, unmount };
  };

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

  it('rejects a number entered in the other tab', async () => {
    const a = openTab();
    const b = openTab();

    await a.add('1');
    await b.add('1');

    expect(
      b.tab.getByText(/Este número de orden ya fue ingresado/),
    ).toBeInTheDocument();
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
    expect(a.tab.getByText('Votaron 3 de 350 electores')).toBeInTheDocument();
    expect(a.tab.queryByRole('alert')).toBeNull();
  });

  it('keeps an unsaved deletion when merging the other tab', async () => {
    localStorage.setItem('ids', '[1,2]');
    const a = openTab();
    const b = openTab();

    failNextWrite();
    await a.user.click(
      within(a.tab.getAllByRole('row')[1]).getByRole('button'),
    );
    await a.user.click(screen.getByRole('button', { name: 'Borrar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await b.add('3');
    await a.add('4');

    expect(storedIds()).toEqual([4, 3, 2]);
  });

  it('refreshes on a storage event', async () => {
    const a = openTab();
    const b = openTab();
    await b.add('2');

    fireEvent(window, new StorageEvent('storage', { key: 'contarvotantes' }));

    expect(a.tab.getByText('Votaron 1 de 350 electores')).toBeInTheDocument();
  });
});

describe('order number range', () => {
  it('accepts numbers up to the configured electors', async () => {
    localStorage.setItem('total', '400');
    const { user } = setup();

    await addOrder(user, '380');

    expect(turnout(1, 400)).toBeInTheDocument();
  });

  it('rejects numbers above the configured electors', async () => {
    localStorage.setItem('total', '200');
    const { user } = setup();

    await addOrder(user, '201');

    expect(
      screen.getByText('El número no debe ser mayor que 200'),
    ).toBeInTheDocument();
  });
});

describe('strict digits', () => {
  it.each([
    ['1e2', 'Debe ingresar un número'],
    ['0x10', 'Debe ingresar un número'],
    ['10.5', 'El número debe ser entero'],
  ])('rejects order %s', async (order, message) => {
    const { user } = setup();

    await addOrder(user, order);

    expect(screen.getByText(message)).toBeInTheDocument();
    expect(turnout(0, 350)).toBeInTheDocument();
  });

  it.each([
    ['1e2', 'Debe ingresar un número'],
    ['0x10', 'Debe ingresar un número'],
    ['10.5', 'El total debe ser entero'],
  ])('rejects total %s', async (total, message) => {
    const { user } = setup();

    await saveTotal(user, total);

    expect(screen.getByText(message)).toBeInTheDocument();
  });
});

describe('configuration', () => {
  it('keeps Guardar enabled after saving an empty field', async () => {
    const { user } = setup();
    await openConfig(user);

    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled();
  });

  it('rejects a total below the highest entered number', async () => {
    localStorage.setItem('ids', '[47,3]');
    const { user } = setup();

    await saveTotal(user, '20');

    expect(
      screen.getByText(
        'El total no puede ser menor que 47, el mayor número de orden ya ingresado',
      ),
    ).toBeInTheDocument();
  });
});

describe('pagination', () => {
  it('goes back a page when its last row is deleted', async () => {
    localStorage.setItem('ids', '[1,2,3,4,5,6,7,8,9]');
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: /next page/i }));

    await user.click(within(bodyRows()[0]).getByRole('button'));
    await user.click(screen.getByRole('button', { name: 'Borrar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    expect(screen.getByText('1-8 de 8')).toBeInTheDocument();
    expect(cellTexts(bodyRows()[0])).toEqual(['1', '1', '']);
  });
});

describe('new election day', () => {
  const askToReset = async (user: User) => {
    await openConfig(user);
    await user.click(screen.getByRole('button', { name: 'Nueva jornada' }));
    return screen.getByRole('dialog');
  };

  it('clears the entries and keeps the electors after confirmation', async () => {
    localStorage.setItem('ids', '[1,2]');
    localStorage.setItem('total', '200');
    const { user } = setup();

    const dialog = await askToReset(user);
    expect(dialog).toHaveTextContent('Se borrarán los 2 votantes registrados');
    await user.click(
      within(dialog).getByRole('button', { name: 'Borrar y empezar' }),
    );

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(turnout(0, 200)).toBeInTheDocument();
    expect(storedIds()).toEqual([]);
  });

  it('keeps the entries when cancelled', async () => {
    localStorage.setItem('ids', '[1,2]');
    const { user } = setup();

    const dialog = await askToReset(user);
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await user.click(screen.getByRole('button', { name: 'Volver' }));

    expect(turnout(2, 350)).toBeInTheDocument();
  });
});
