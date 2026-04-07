import nodemailer from 'nodemailer';

export function createTransporter(email, appPassword) {
  return nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 587,
    secure: false, // use STARTTLS on port 587
    auth: {
      user: email,
      pass: appPassword,
    },
    connectionTimeout: 10000,  // 10 seconds to connect
    greetingTimeout: 10000,    // 10 seconds for greeting
    socketTimeout: 15000,      // 15 seconds for socket idle
    tls: {
      rejectUnauthorized: false,
    },
  });
}

export async function sendEmail(email, appPassword, to, subject, htmlBody, attachment) {
  const transporter = createTransporter(email, appPassword);
  const mailOptions = {
    from: email,
    to,
    subject,
    html: htmlBody,
  };
  if (attachment) {
    mailOptions.attachments = [
      {
        filename: attachment.originalname || attachment.filename,
        content: attachment.buffer,
      },
    ];
  }
  const info = await transporter.sendMail(mailOptions);
  return info;
}

export async function testConnection(email, appPassword) {
  const transporter = createTransporter(email, appPassword);
  await transporter.verify();
  return true;
}
