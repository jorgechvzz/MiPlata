// Envío de correos por la API web de Brevo (HTTPS).
// No se usa SMTP (nodemailer + Gmail) porque el plan gratuito de Render bloquea esas conexiones.
//
// Variables de entorno:
//   BREVO_API_KEY → clave de la API de Brevo
//   EMAIL_USER    → dirección remitente; debe estar verificada como "Sender" en Brevo
//   FRONTEND_URL  → URL del frontend, para armar los enlaces de los correos

const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';
const SENDER_NAME = 'MiPlata';

async function sendEmail({ to, subject, html }) {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.EMAIL_USER;
  if (!apiKey || !senderEmail) {
    throw new Error('Falta configurar BREVO_API_KEY y EMAIL_USER para enviar correos');
  }

  const response = await fetch(BREVO_URL, {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      'content-type': 'application/json',
      accept: 'application/json',
    },
    body: JSON.stringify({
      sender: { name: SENDER_NAME, email: senderEmail },
      to: [{ email: to }],
      subject,
      htmlContent: html,
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Brevo respondió ${response.status}: ${detail}`);
  }
}

export async function sendVerificationEmail(to, token) {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  const verificationUrl = `${frontendUrl}/verify-email?token=${token}`;

  await sendEmail({
    to,
    subject: 'Verifica tu cuenta de MiPlata',
    html: `
      <p>¡Gracias por registrarte en MiPlata! Haz clic en el siguiente enlace para verificar tu cuenta:</p>
      <p><a href="${verificationUrl}">Verificar mi cuenta</a></p>
      <p>Si el botón no funciona, copia este enlace en tu navegador:<br>${verificationUrl}</p>
      <p>Este enlace expira en 24 horas.</p>
    `,
  });
}

export async function sendPasswordResetEmail(to, token) {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  const resetUrl = `${frontendUrl}/reset-password?token=${token}`;

  await sendEmail({
    to,
    subject: 'Recupera tu contraseña de MiPlata',
    html: `
      <p>Solicitaste restablecer tu contraseña.</p>
      <p><a href="${resetUrl}">Haz clic aquí para elegir una nueva contraseña</a> (expira en 1 hora).</p>
      <p>Si el enlace no funciona, usa este código en la pantalla de recuperación:</p>
      <p style="font-size: 14px; font-weight: bold; word-break: break-all;">${token}</p>
      <p>Si no solicitaste esto, ignora este correo.</p>
    `,
  });
}