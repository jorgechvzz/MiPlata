import { describe, it, expect, beforeEach } from 'vitest';
import { api, createUser, createAuthenticatedUser, createCategory } from './helpers.js';

let user;
let auth;

beforeEach(async () => {
  ({ user, auth } = await createAuthenticatedUser());
  await createCategory({ name: 'Comida', type: 'EXPENSE' });
  await createCategory({ name: 'Sueldo', type: 'INCOME' });
  await createCategory({ name: 'Mascotas', type: 'EXPENSE', userId: user.id });
});

describe('GET /api/categories', () => {
  it('responde 401 sin token', async () => {
    const res = await api().get('/api/categories');

    expect(res.status).toBe(401);
  });

  it('lista las categorías globales y las propias, ordenadas por nombre', async () => {
    const res = await api().get('/api/categories').set(auth);

    expect(res.status).toBe(200);
    expect(res.body.categories.map((c) => c.name)).toEqual(['Comida', 'Mascotas', 'Sueldo']);
  });

  it('no muestra las categorías personales de otro usuario', async () => {
    const other = await createUser({ email: 'otro@test.com' });
    await createCategory({ name: 'Secreta', type: 'EXPENSE', userId: other.id });

    const res = await api().get('/api/categories').set(auth);

    expect(res.body.categories.map((c) => c.name)).not.toContain('Secreta');
  });

  it('filtra por tipo', async () => {
    const res = await api().get('/api/categories').query({ type: 'INCOME' }).set(auth);

    expect(res.status).toBe(200);
    expect(res.body.categories.map((c) => c.name)).toEqual(['Sueldo']);
  });

  it('responde 400 si el tipo no es válido', async () => {
    const res = await api().get('/api/categories').query({ type: 'OTRO' }).set(auth);

    expect(res.status).toBe(400);
  });
});