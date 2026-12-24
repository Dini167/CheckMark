import { env } from '../config/env';

export interface Email {
  to: string;
  subject: string;
  /** Plain text. It is also sent as simple right-to-left HTML. */
  text: string;
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * תוספת של Claude: שליחת מייל דרך Resend (https://resend.com).
 * בלי RESEND_API_KEY המייל לא נשלח, והפונקציה מחזירה false — כך שהשרת עובד גם בלי שירות מיילים.
 */
/** In tests, emails are kept here instead of being sent, so tests can read the links in them. */
export const testOutbox: Email[] = [];

export async function sendEmail(email: Email): Promise<boolean> {
  if (env.NODE_ENV === 'test') {
    testOutbox.push(email);
    return false;
  }
  if (!env.RESEND_API_KEY) return false;
  const html = `<div dir="rtl" style="font-family:Arial,sans-serif;line-height:1.6">${escapeHtml(email.text).replace(/\n/g, '<br>')}</div>`;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.MAIL_FROM, to: email.to, subject: email.subject, text: email.text, html }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error(`Email to ${email.to} failed: ${res.status} ${await res.text()}`);
    return res.ok;
  } catch (err) {
    console.error(`Email to ${email.to} failed:`, err);
    return false;
  }
}
