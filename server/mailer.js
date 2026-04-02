import nodemailer from 'nodemailer';

export function createTransporter(email, appPassword) {
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: email,
      pass: appPassword,
    },
  });
}

export async function sendEmail(email, appPassword, to, subject, htmlBody) {
  const transporter = createTransporter(email, appPassword);
  const info = await transporter.sendMail({
    from: email,
    to,
    subject,
    html: htmlBody,
  });
  return info;
}

export async function testConnection(email, appPassword) {
  const transporter = createTransporter(email, appPassword);
  await transporter.verify();
  return true;
}
