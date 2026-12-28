import nodemailer from "nodemailer";

function getTransport() {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || !user || !pass) throw new Error("SMTP is not configured. Add SMTP_HOST, SMTP_USER and SMTP_PASS.");
  return nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    auth: { user, pass },
  });
}

export async function sendHtmlEmail(input: { to: string; subject: string; html: string; replyTo?: string }) {
  const transporter = getTransport();
  const fromName = process.env.SMTP_FROM_NAME || "CMS";
  const fromEmail = process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER;
  const sent = await transporter.sendMail({
    from: { name: fromName, address: fromEmail! },
    to: input.to,
    replyTo: input.replyTo || fromEmail,
    subject: input.subject,
    html: input.html,
  });
  return sent.messageId;
}

export { escapeHtml } from "@/lib/email-tokens";
