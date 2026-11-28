import nodemailer from "nodemailer";
import { SITE } from "@/lib/site";

/**
 * Sends email through any SMTP account. Set up for Gmail by default:
 * SMTP_USER = the Gmail address, SMTP_PASS = a Gmail "app password" (not the normal password).
 * Without these two, emails are simply skipped and the rest of the site works as before.
 */
export function emailReady() {
  return Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
}

let transport: ReturnType<typeof nodemailer.createTransport> | null = null;
function smtp() {
  const port = Number(process.env.SMTP_PORT || 465);
  transport ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  return transport;
}

export type Mail = {
  to: string;
  subject: string;
  heading: string;
  /** Plain sentences. They are escaped, so names typed by users are safe. */
  lines: string[];
  action?: { label: string; url: string };
  /** Where the person can switch these emails off. */
  settingsUrl: string;
};

export async function sendMail(m: Mail) {
  const from = process.env.EMAIL_FROM || `${SITE.name} <${process.env.SMTP_USER}>`;
  const footer = `You get this email because email reminders are on in your ${SITE.name} account. You can switch them off at ${m.settingsUrl}. ${SITE.name} is not an emergency service: in an emergency call 108.`;
  const text = [m.heading, "", ...m.lines, "", m.action ? `${m.action.label}: ${m.action.url}` : "", "", footer].join("\n");
  await smtp().sendMail({ from, to: m.to, subject: m.subject, text, html: html(m, footer) });
}

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

// Plain, table-based HTML so it looks the same in Gmail, Outlook and phone mail apps.
function html(m: Mail, footer: string) {
  const p = (s: string) => `<p style="margin:0 0 12px;font:16px/1.55 Arial,sans-serif;color:#111513">${esc(s)}</p>`;
  const button = m.action
    ? `<p style="margin:20px 0 4px"><a href="${esc(m.action.url)}" style="display:inline-block;background:#17463c;color:#ffffff;text-decoration:none;font:600 15px Arial,sans-serif;padding:11px 18px;border-radius:6px">${esc(m.action.label)}</a></p>`
    : "";
  return `<!doctype html><html><body style="margin:0;background:#f4f4f0;padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="padding:0 4px 12px;font:600 20px Georgia,serif;color:#17463c">${esc(SITE.name)}</td></tr>
<tr><td style="background:#ffffff;border:1px solid #deded8;border-radius:8px;padding:24px">
<h1 style="margin:0 0 14px;font:500 24px/1.2 Georgia,serif;color:#111513">${esc(m.heading)}</h1>
${m.lines.map(p).join("\n")}${button}
</td></tr>
<tr><td style="padding:14px 4px;font:12px/1.5 Arial,sans-serif;color:#666c68">${esc(footer)}</td></tr>
</table></td></tr></table></body></html>`;
}
