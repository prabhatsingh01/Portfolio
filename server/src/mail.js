import nodemailer from 'nodemailer';
import { config } from './config.js';

const { smtp } = config;
const transport = smtp.host
  ? nodemailer.createTransport({
      host: smtp.host, port: smtp.port, secure: smtp.secure,
      auth: smtp.user ? { user: smtp.user, pass: smtp.pass } : undefined,
      connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 10000,
    })
  : null;

const oneLine = (value) => String(value).replace(/[\r\n]+/g, ' ');

export async function sendMail({ to, ...message }) {
  if (!transport || !to) return 'not_configured';
  try {
    await transport.sendMail({ from: smtp.from || smtp.to || to, to, ...message });
    return 'sent';
  } catch (error) {
    console.error('Email failed:', error.message);
    return 'failed';
  }
}

export const notifyAdmin = (message) => sendMail({
  to: smtp.to,
  replyTo: { name: oneLine(message.name), address: message.email },
  subject: `Portfolio enquiry: ${oneLine(message.subject)}`,
  text: `From: ${oneLine(message.name)} <${message.email}>\n\n${message.message}`,
});
