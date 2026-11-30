import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// tests/setup.js reemplaza el servicio de correo en todas las pruebas; aquí se usa el real.
const { sendVerificationEmail, sendPasswordResetEmail } = await vi.importActual(
  '../src/services/email.service.js',
);

let fetchMock;

beforeEach(() => {
  vi.stubEnv('BREVO_API_KEY', 'clave-de-prueba');
  fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 201, text: async () => '' });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('Servicio de correo (API de Brevo)', () => {
  it('envía el correo de verificación con el enlace y el remitente correctos', async () => {
    await sendVerificationEmail('ana@test.com', 'abc123');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(options.method).toBe('POST');
    expect(options.headers['api-key']).toBe('clave-de-prueba');

    const body = JSON.parse(options.body);
    expect(body.to).toEqual([{ email: 'ana@test.com' }]);
    expect(body.sender.email).toBe(process.env.EMAIL_USER);
    expect(body.htmlContent).toContain('http://localhost:5173/verify-email?token=abc123');
  });

  it('envía el correo de recuperación con el enlace y el código', async () => {
    await sendPasswordResetEmail('ana@test.com', 'tok456');

    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.htmlContent).toContain('http://localhost:5173/reset-password?token=tok456');
    expect(body.htmlContent).toContain('tok456');
  });

  it('falla con un mensaje claro si Brevo rechaza el envío', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 401, text: async () => 'Key not found' });

    await expect(sendVerificationEmail('ana@test.com', 'abc123')).rejects.toThrow('401');
  });

  it('falla sin llamar a Brevo si falta la clave de API', async () => {
    vi.stubEnv('BREVO_API_KEY', '');

    await expect(sendVerificationEmail('ana@test.com', 'abc123')).rejects.toThrow(/BREVO_API_KEY/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});