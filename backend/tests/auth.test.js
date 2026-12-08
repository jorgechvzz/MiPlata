import { describe, it, expect } from 'vitest';
import prisma from '../src/config/db.js';
import { EXPIRED_TOKEN, NETWORK_ERROR_TOKEN } from './fakeFirebase.js';
import { api, authHeader, createUser, createAuthenticatedUser, profileData } from './helpers.js';

const bearer = (token) => ({ Authorization: `Bearer ${token}` });

describe('Middleware de autenticación (GET /api/auth/me)', () => {
  it('responde 401 TOKEN_MISSING sin token', async () => {
    const res = await api().get('/api/auth/me');

    expect(res.status).toBe(401);
    expect(res.body.code).toBe('TOKEN_MISSING');
  });

  it('responde 401 TOKEN_INVALID con un token inválido', async () => {
    const res = await api().get('/api/auth/me').set(bearer('token-falso'));

    expect(res.status).toBe(401);
    expect(res.body.code).toBe('TOKEN_INVALID');
  });

  it('responde 401 TOKEN_EXPIRED con un token vencido', async () => {
    const res = await api().get('/api/auth/me').set(bearer(EXPIRED_TOKEN));

    expect(res.status).toBe(401);
    expect(res.body.code).toBe('TOKEN_EXPIRED');
  });

  it('responde 503 si Firebase no está disponible, sin culpar al usuario', async () => {
    const res = await api().get('/api/auth/me').set(bearer(NETWORK_ERROR_TOKEN));

    expect(res.status).toBe(503);
    expect(res.body.code).toBe('AUTH_UNAVAILABLE');
  });

  it('responde 403 EMAIL_NOT_VERIFIED si el correo no está verificado, también en datos financieros', async () => {
    const user = await createUser();
    const headers = authHeader({ uid: user.firebaseUid, email: user.email, verified: false });

    const me = await api().get('/api/auth/me').set(headers);
    const transactions = await api().get('/api/transactions').set(headers);

    expect(me.status).toBe(403);
    expect(me.body.code).toBe('EMAIL_NOT_VERIFIED');
    expect(transactions.status).toBe(403);
    expect(transactions.body.code).toBe('EMAIL_NOT_VERIFIED');
  });

  it('responde 403 PROFILE_REQUIRED si el correo está verificado pero no hay perfil', async () => {
    const headers = authHeader({ uid: 'uid-nuevo', email: 'nuevo@test.com', verified: true });

    const res = await api().get('/api/auth/me').set(headers);

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('PROFILE_REQUIRED');
    expect(await prisma.user.count()).toBe(0); // no crea nada por sí solo
  });

  it('con un token válido devuelve al usuario sin campos internos', async () => {
    const { user, auth } = await createAuthenticatedUser();

    const res = await api().get('/api/auth/me').set(auth);

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({
      id: user.id,
      email: user.email,
      name: 'Ana',
      lastName: 'Pérez',
      emailVerified: true,
    });
    expect(res.body.user).not.toHaveProperty('firebaseUid');
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });
});

describe('Vinculación de cuentas anteriores a Firebase', () => {
  it('vincula una cuenta anterior por correo verificado (sin distinguir mayúsculas) y conserva sus datos', async () => {
    const legacy = await createUser({ email: 'Ana@Test.com', firebaseUid: null });
    const headers = authHeader({ uid: 'uid-nuevo', email: 'ana@test.com', verified: true });

    const res = await api().get('/api/auth/me').set(headers);

    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(legacy.id);
    const saved = await prisma.user.findUnique({ where: { id: legacy.id } });
    expect(saved.firebaseUid).toBe('uid-nuevo');
    expect(saved.name).toBe('Ana');
    expect(await prisma.user.count()).toBe(1);
  });

  it('no vincula con un correo sin verificar', async () => {
    const legacy = await createUser({ firebaseUid: null });
    const headers = authHeader({ uid: 'uid-intruso', email: legacy.email, verified: false });

    const res = await api().get('/api/auth/me').set(headers);

    expect(res.status).toBe(403);
    const saved = await prisma.user.findUnique({ where: { id: legacy.id } });
    expect(saved.firebaseUid).toBeNull();
  });

  it('no permite quedarse con una cuenta ya vinculada a otra identidad', async () => {
    await createUser({ email: 'ana@test.com', firebaseUid: 'uid-duenio' });
    const headers = authHeader({ uid: 'uid-intruso', email: 'ana@test.com', verified: true });

    const res = await api().get('/api/auth/me').set(headers);

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('PROFILE_REQUIRED');
    const saved = await prisma.user.findUnique({ where: { email: 'ana@test.com' } });
    expect(saved.firebaseUid).toBe('uid-duenio');
  });

  it('dos peticiones simultáneas vinculan la cuenta una sola vez', async () => {
    await createUser({ firebaseUid: null });
    const headers = authHeader({ uid: 'uid-nuevo', email: 'ana@test.com', verified: true });

    const [a, b] = await Promise.all([
      api().get('/api/auth/me').set(headers),
      api().get('/api/auth/me').set(headers),
    ]);

    expect([a.status, b.status]).toEqual([200, 200]);
    expect(await prisma.user.count()).toBe(1);
  });
});

describe('POST /api/auth/profile', () => {
  const unverified = (overrides = {}) =>
    authHeader({ uid: 'uid-nuevo', email: 'Nuevo@Test.com', verified: false, ...overrides });

  it('responde 401 sin token', async () => {
    const res = await api().post('/api/auth/profile').send(profileData());

    expect(res.status).toBe(401);
  });

  it('crea el perfil de una cuenta nueva aunque el correo aún no esté verificado', async () => {
    const res = await api().post('/api/auth/profile').set(unverified()).send(profileData());

    expect(res.status).toBe(201);
    expect(res.body.pendingLink).toBe(false);
    expect(res.body.user.email).toBe('nuevo@test.com'); // se guarda en minúsculas

    const saved = await prisma.user.findUnique({ where: { firebaseUid: 'uid-nuevo' } });
    expect(saved.isVerified).toBe(false);
    expect(saved.passwordHash).toBeNull(); // nunca se guarda una contraseña
    expect(saved.name).toBe('Ana');
  });

  it('no da acceso a datos privados hasta verificar el correo', async () => {
    await api().post('/api/auth/profile').set(unverified()).send(profileData()).expect(201);

    const res = await api().get('/api/transactions').set(unverified());

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('EMAIL_NOT_VERIFIED');
  });

  it('es idempotente: repetirlo actualiza el perfil sin duplicarlo', async () => {
    const first = await api().post('/api/auth/profile').set(unverified()).send(profileData());
    const second = await api()
      .post('/api/auth/profile')
      .set(unverified())
      .send(profileData({ location: 'cusco' }));

    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(await prisma.user.count()).toBe(1);
    const saved = await prisma.user.findUnique({ where: { firebaseUid: 'uid-nuevo' } });
    expect(saved.location).toBe('Cusco');
  });

  it('no vincula una cuenta anterior si el correo no está verificado', async () => {
    const legacy = await createUser({ email: 'ana@test.com', firebaseUid: null });

    const res = await api()
      .post('/api/auth/profile')
      .set(authHeader({ uid: 'uid-nuevo', email: 'Ana@Test.com', verified: false }))
      .send(profileData({ name: 'otro nombre' }));

    expect(res.status).toBe(200);
    expect(res.body.pendingLink).toBe(true);
    expect(res.body.user).toBeNull();
    expect(await prisma.user.count()).toBe(1); // sin duplicados
    const saved = await prisma.user.findUnique({ where: { id: legacy.id } });
    expect(saved.firebaseUid).toBeNull();
    expect(saved.name).toBe('Ana');
  });

  it('vincula una cuenta anterior si el correo está verificado y conserva sus datos', async () => {
    const legacy = await createUser({ email: 'ana@test.com', firebaseUid: null });

    const res = await api()
      .post('/api/auth/profile')
      .set(authHeader({ uid: 'uid-nuevo', email: 'ana@test.com', verified: true }))
      .send(profileData({ name: 'otro nombre' }));

    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(legacy.id);
    const saved = await prisma.user.findUnique({ where: { id: legacy.id } });
    expect(saved.firebaseUid).toBe('uid-nuevo');
    expect(saved.name).toBe('Ana'); // no se pisan los datos de la cuenta anterior
  });

  it('responde 409 si el correo ya pertenece a otra identidad', async () => {
    await createUser({ email: 'ana@test.com', firebaseUid: 'uid-duenio' });

    const res = await api()
      .post('/api/auth/profile')
      .set(authHeader({ uid: 'uid-intruso', email: 'ana@test.com', verified: true }))
      .send(profileData());

    expect(res.status).toBe(409);
    const saved = await prisma.user.findUnique({ where: { email: 'ana@test.com' } });
    expect(saved.firebaseUid).toBe('uid-duenio');
  });

  it.each([
    ['falta el nombre', { name: '   ' }],
    ['falta el lugar de residencia', { location: undefined }],
    ['la ocupación no es válida', { occupation: 'ASTRONAUTA' }],
    ['la ocupación es OTHER y no se especifica', { occupation: 'OTHER', occupationOther: '' }],
    ['un texto supera los 100 caracteres', { name: 'a'.repeat(101) }],
  ])('responde 400 si %s', async (_caso, cambios) => {
    const res = await api().post('/api/auth/profile').set(unverified()).send(profileData(cambios));

    expect(res.status).toBe(400);
    expect(res.body.error).toEqual(expect.any(String));
    expect(await prisma.user.count()).toBe(0);
  });

  it('la respuesta no incluye campos internos', async () => {
    const res = await api().post('/api/auth/profile').set(unverified()).send(profileData());

    for (const field of ['firebaseUid', 'passwordHash', 'verificationToken', 'resetPasswordToken']) {
      expect(res.body.user).not.toHaveProperty(field);
    }
  });

  it('rechaza un token cuya sesión tiene más de una hora', async () => {
    const user = await createUser();
    const oldAuthTime = Math.floor(Date.now() / 1000) - 3601;
    const token = `fake|${user.firebaseUid}|${user.email}|1|${oldAuthTime}`;
    const res = await api().get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('SESSION_EXPIRED');
  });
});