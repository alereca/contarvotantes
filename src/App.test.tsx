import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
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

const storedIds = () => JSON.parse(localStorage.getItem('ids') ?? 'null');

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
    expect(localStorage.getItem('total')).toBe('200');
  });

  it.each([
    ['0', 'El total debe ser al menos 1'],
    ['401', 'El total no debe ser mayor que 400'],
    ['abc', 'Debe ingresar un número'],
  ])('rejects %s', async (total, message) => {
    const { user } = setup();

    await saveTotal(user, total);

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(localStorage.getItem('total')).toBe('350');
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
