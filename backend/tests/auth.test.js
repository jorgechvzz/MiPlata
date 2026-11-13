import { describe, it, expect } from 'vitest';
import jwt from 'jsonwebtoken';
import prisma from '../src/config/db.js';
import { sendVerificationEmail } from '../src/services/email.service.js';
import { api, createUser, createAuthenticatedUser, newUserData, PASSWORD } from './helpers.js';

describe('POST /api/auth/register', () => {
  it('crea la cuenta sin verificar y sin exponer la contraseña', async () => {
    const res = await api().post('/api/auth/register').send(newUserData());

    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe('ana@test.com');
    expect(res.body.user.passwordHash).toBeUndefined();

    const saved = await prisma.user.findUnique({ where: { email: 'ana@test.com' } });
    expect(saved.isVerified).toBe(false);
    expect(saved.passwordHash).not.toBe(PASSWORD); // se guarda el hash, no la contraseña
    expect(saved.name).toBe('Ana'); // la primera letra se capitaliza
  });

  it('envía el correo de verificación con el token guardado', async () => {
    await api().post('/api/auth/register').send(newUserData());

    const saved = await prisma.user.findUnique({ where: { email: 'ana@test.com' } });
    expect(saved.verificationToken).toEqual(expect.any(String));
    expect(sendVerificationEmail).toHaveBeenCalledWith('ana@test.com', saved.verificationToken);
  });

  it('responde 409 si el correo ya está registrado', async () => {
    await createUser({ email: 'ana@test.com' });

    const res = await api().post('/api/auth/register').send(newUserData());

    expect(res.status).toBe(409);
    expect(res.body.error).toBe('Ya existe una cuenta con ese correo');
  });

  it.each([
    ['falta el correo', { email: undefined }],
    ['el nombre está vacío', { name: '   ' }],
    ['la contraseña tiene menos de 8 caracteres', { password: '1234567' }],
    ['la ocupación no es válida', { occupation: 'ASTRONAUTA' }],
    ['la ocupación es OTHER y no se especifica', { occupation: 'OTHER', occupationOther: '' }],
  ])('responde 400 si %s', async (_caso, cambios) => {
    const res = await api().post('/api/auth/register').send(newUserData(cambios));

    expect(res.status).toBe(400);
    expect(res.body.error).toEqual(expect.any(String));
    expect(await prisma.user.count()).toBe(0); // no se crea nada
  });
});

describe('POST /api/auth/login', () => {
  it('devuelve un token válido y los datos del usuario', async () => {
    const user = await createUser();

    const res = await api().post('/api/auth/login').send({ email: user.email, password: PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(user.email);
    expect(res.body.user.passwordHash).toBeUndefined();

    const payload = jwt.verify(res.body.token, process.env.JWT_SECRET);
    expect(payload.userId).toBe(user.id);
  });

  it('responde 401 con la contraseña incorrecta', async () => {
    const user = await createUser();

    const res = await api().post('/api/auth/login').send({ email: user.email, password: 'otra-clave-1' });

    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Correo o contraseña incorrectos');
  });

  it('responde lo mismo si el correo no existe (no revela qué correos hay)', async () => {
    const res = await api().post('/api/auth/login').send({ email: 'nadie@test.com', password: PASSWORD });

    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Correo o contraseña incorrectos');
  });

  it('responde 403 si la cuenta no está verificada', async () => {
    const user = await createUser({ isVerified: false });

    const res = await api().post('/api/auth/login').send({ email: user.email, password: PASSWORD });

    expect(res.status).toBe(403);
  });

  it('responde 400 si faltan datos', async () => {
    const res = await api().post('/api/auth/login').send({ email: 'ana@test.com' });

    expect(res.status).toBe(400);
  });
});

describe('Flujo completo de acceso', () => {
  it('registrarse, verificar el correo e iniciar sesión', async () => {
    const data = newUserData();
    await api().post('/api/auth/register').send(data).expect(201);

    // Antes de verificar, el login se rechaza
    await api().post('/api/auth/login').send({ email: data.email, password: data.password }).expect(403);

    const { verificationToken } = await prisma.user.findUnique({ where: { email: data.email } });
    await api().get('/api/auth/verify-email').query({ token: verificationToken }).expect(200);

    const login = await api()
      .post('/api/auth/login')
      .send({ email: data.email, password: data.password })
      .expect(200);
    expect(login.body.token).toEqual(expect.any(String));
  });

  it('rechaza un token de verificación inválido', async () => {
    const res = await api().get('/api/auth/verify-email').query({ token: 'no-existe' });

    expect(res.status).toBe(400);
  });
});

describe('Rutas protegidas (GET /api/auth/me)', () => {
  it('responde 401 sin token', async () => {
    const res = await api().get('/api/auth/me');

    expect(res.status).toBe(401);
  });

  it('responde 401 con un token falso', async () => {
    const res = await api().get('/api/auth/me').set('Authorization', 'Bearer token-falso');

    expect(res.status).toBe(401);
  });

  it('devuelve al usuario con un token válido', async () => {
    const { user, auth } = await createAuthenticatedUser();

    const res = await api().get('/api/auth/me').set(auth);

    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(user.id);
  });
});