import nodemailer from "nodemailer";

export type MailSite = { key: string; name: string };

/** A website can have its own mailbox (SMTP_USER_IBOOL / SMTP_PASS_IBOOL); others use the default one. */
function mailAccount(site?: MailSite) {
  const suffix = site?.key.toUpperCase().replace(/[^A-Z0-9]/g, "_");
  const user = suffix && process.env[`SMTP_USER_${suffix}`];
  const pass = suffix && process.env[`SMTP_PASS_${suffix}`];
  if (user && pass) return { user, pass, from: user };
  return { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS, from: process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER };
}

function getTransport({ user, pass }: { user?: string; pass?: string }) {
  const host = process.env.SMTP_HOST;
  if (!host || !user || !pass) throw new Error("SMTP is not configured. Add SMTP_HOST, SMTP_USER and SMTP_PASS.");
  return nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    auth: { user, pass },
  });
}

export async function sendHtmlEmail(input: { to: string; subject: string; html: string; replyTo?: string; site?: MailSite }) {
  const account = mailAccount(input.site);
  const transporter = getTransport(account);
  const fromName = input.site?.name || process.env.SMTP_FROM_NAME || "CMS";
  const fromEmail = account.from;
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
