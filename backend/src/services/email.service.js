import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_APP_PASSWORD,
  },
});

export async function sendVerificationEmail(to, token) {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  const verificationUrl = `${frontendUrl}/verify-email?token=${token}`;

  await transporter.sendMail({
    from: `"Gestor de Finanzas" <${process.env.EMAIL_USER}>`,
    to,
    subject: 'Verifica tu cuenta',
    html: `
      <p>¡Gracias por registrarte! Haz clic en el siguiente enlace para verificar tu cuenta:</p>
      <p><a href="${verificationUrl}">Verificar mi cuenta</a></p>
      <p>Si el botón no funciona, copia este enlace en tu navegador:<br>${verificationUrl}</p>
      <p>Este enlace expira en 24 horas.</p>
    `,
  });
}

export async function sendPasswordResetEmail(to, token) {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  const resetUrl = `${frontendUrl}/reset-password?token=${token}`;

  await transporter.sendMail({
    from: `"Gestor de Finanzas" <${process.env.EMAIL_USER}>`,
    to,
    subject: 'Recupera tu contraseña',
    html: `
      <p>Solicitaste restablecer tu contraseña.</p>
      <p><a href="${resetUrl}">Haz clic aquí para elegir una nueva contraseña</a> (expira en 1 hora).</p>
      <p>Si el enlace no funciona, usa este código en la pantalla de recuperación:</p>
      <p style="font-size: 14px; font-weight: bold; word-break: break-all;">${token}</p>
      <p>Si no solicitaste esto, ignora este correo.</p>
    `,
  });
}