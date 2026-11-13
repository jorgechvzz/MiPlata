import { describe, it, expect, beforeEach } from 'vitest';
import { getSuggestions } from '../src/services/suggestion.service.js';
import { createUser, createCategory, addTransactions } from './helpers.js';

// "Hoy" fijo: 12 de noviembre de 2026 (hora local). Se pasa como argumento a la función,
// así que no hace falta simular el reloj.
const TODAY = new Date(2026, 10, 12);

let user;
let food;
let transport;

beforeEach(async () => {
  user = await createUser();
  food = await createCategory({ name: 'Comida', type: 'EXPENSE' });
  transport = await createCategory({ name: 'Transporte', type: 'EXPENSE' });
});

const run = (month = 11, year = 2026) => getSuggestions(user.id, month, year, TODAY);
const ids = (result) => result.suggestions.map((s) => s.id);
const find = (result, id) => result.suggestions.find((s) => s.id === id);
const spend = (amount, date, categoryId = food.id) => ['EXPENSE', amount, date, categoryId];

describe('Gasto total contra el mes anterior', () => {
  it('avisa si el gasto sube 10% o más', async () => {
    await addTransactions(user.id, [spend(200, '2026-10-05'), spend(300, '2026-11-05')]);

    const result = await run();

    expect(find(result, 'total-up')).toMatchObject({ type: 'warning' });
  });

  it('felicita si el gasto baja 10% o más', async () => {
    await addTransactions(user.id, [spend(400, '2026-10-05'), spend(200, '2026-11-05')]);

    const result = await run();

    expect(find(result, 'total-down')).toMatchObject({ type: 'positive' });
  });

  it('dice que va parecido si la variación es menor al 10%', async () => {
    await addTransactions(user.id, [spend(200, '2026-10-05'), spend(210, '2026-11-05')]);

    const result = await run();

    expect(find(result, 'total-similar')).toMatchObject({ type: 'info' });
    expect(ids(result)).not.toContain('total-up');
    expect(ids(result)).not.toContain('total-down');
  });

  it('el mes en curso se compara con el mismo tramo del mes anterior (día 1 al 12)', async () => {
    await addTransactions(user.id, [
      spend(100, '2026-10-05'),
      spend(5000, '2026-10-20'), // después del día 12: no debe contar
      spend(105, '2026-11-05'),
    ]);

    const result = await run();

    expect(ids(result)).toContain('total-similar');
    expect(result).toMatchObject({
      comparedUntilDay: 12,
      isPartial: true,
      comparedWith: 'octubre 2026',
    });
  });

  it('un mes terminado se compara completo, incluido el último día', async () => {
    await addTransactions(user.id, [spend(100, '2026-09-30'), spend(300, '2026-10-31')]);

    const result = await run(10);

    expect(ids(result)).toContain('total-up');
    expect(result).toMatchObject({
      comparedUntilDay: 31,
      isPartial: false,
      comparedWith: 'septiembre 2026',
    });
  });
});

describe('Categorías que suben o bajan', () => {
  it('avisa de una categoría que sube 30% o más', async () => {
    await addTransactions(user.id, [spend(100, '2026-10-05'), spend(160, '2026-11-05')]);

    const result = await run();

    expect(find(result, `category-up-${food.id}`)).toMatchObject({ type: 'warning' });
  });

  it('ignora cambios de poca plata aunque el porcentaje sea alto (S/ 10 → S/ 20)', async () => {
    await addTransactions(user.id, [spend(10, '2026-10-05'), spend(20, '2026-11-05')]);

    const result = await run();

    expect(ids(result).some((id) => id.startsWith('category-up'))).toBe(false);
  });

  it('felicita por una categoría que baja 30% o más', async () => {
    await addTransactions(user.id, [spend(200, '2026-10-05'), spend(50, '2026-11-05')]);

    const result = await run();

    expect(find(result, `category-down-${food.id}`)).toMatchObject({ type: 'positive' });
  });

  it('una categoría que dejaste de usar cuenta como baja del 100%', async () => {
    await addTransactions(user.id, [
      spend(200, '2026-10-05'),
      spend(50, '2026-11-05', transport.id),
    ]);

    const result = await run();

    expect(ids(result)).toContain(`category-down-${food.id}`);
  });

  it('no felicita si el mes recién empieza y todavía no hay gastos', async () => {
    await addTransactions(user.id, [spend(200, '2026-10-05')]);

    const result = await run();

    expect(result.suggestions).toEqual([]);
  });
});

describe('Categoría con mayor gasto', () => {
  it('es una advertencia si concentra la mitad o más de los gastos', async () => {
    await addTransactions(user.id, [
      spend(600, '2026-11-05'),
      spend(400, '2026-11-06', transport.id),
    ]);

    const result = await run();

    expect(find(result, 'top-category')).toMatchObject({ type: 'warning' });
    expect(find(result, 'top-category').title).toContain('Comida');
  });

  it('es solo informativa si está más repartido', async () => {
    const leisure = await createCategory({ name: 'Ocio', type: 'EXPENSE' });
    await addTransactions(user.id, [
      spend(400, '2026-11-05'),
      spend(300, '2026-11-06', transport.id),
      spend(300, '2026-11-07', leisure.id),
    ]);

    const result = await run();

    expect(find(result, 'top-category')).toMatchObject({ type: 'info' });
  });
});

describe('Gasto contra ingresos del periodo', () => {
  it.each([
    ['los gastos superan los ingresos', 1200, 'over-income'],
    ['los gastos igualan los ingresos', 1000, 'over-income'],
    ['se gasta el 80% de los ingresos', 800, 'high-ratio'],
    ['se gasta el 50% de los ingresos', 500, 'good-saving'],
  ])('regla de ingresos: %s', async (_caso, gasto, esperado) => {
    await addTransactions(user.id, [['INCOME', 1000, '2026-11-02'], spend(gasto, '2026-11-05')]);

    const result = await run();

    expect(ids(result)).toContain(esperado);
  });

  it('no dice nada si se gasta entre el 50% y el 80%', async () => {
    await addTransactions(user.id, [['INCOME', 1000, '2026-11-02'], spend(600, '2026-11-05')]);

    const result = await run();

    for (const id of ['over-income', 'high-ratio', 'good-saving']) {
      expect(ids(result)).not.toContain(id);
    }
  });
});

describe('Resultado general', () => {
  it('ordena advertencias, luego buenas noticias y al final lo informativo', async () => {
    await addTransactions(user.id, [
      spend(200, '2026-10-05'),
      spend(300, '2026-11-05'),
      ['INCOME', 1000, '2026-11-02'],
    ]);

    const result = await run();

    const rank = { warning: 0, positive: 1, info: 2 };
    const types = result.suggestions.map((s) => s.type);
    expect(types).toContain('warning');
    expect(types).toContain('positive');
    expect(types).toEqual([...types].sort((a, b) => rank[a] - rank[b]));
  });

  it('sin movimientos no hay sugerencias', async () => {
    const result = await run();

    expect(result.suggestions).toEqual([]);
  });

  it('no mezcla los datos de otros usuarios', async () => {
    const other = await createUser({ email: 'otro@test.com' });
    await addTransactions(other.id, [['EXPENSE', 5000, '2026-11-05']]);

    const result = await run();

    expect(result.suggestions).toEqual([]);
  });
});