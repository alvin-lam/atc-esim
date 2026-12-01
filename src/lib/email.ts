import "server-only";
import { buildEsimEmail, type EsimEmailInput } from "./esim-email";

/**
 * Sends email through Resend's HTTP API. Turned off until both
 * RESEND_API_KEY and EMAIL_FROM are set, so the store works without it.
 */

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

const RESEND_URL = (process.env.RESEND_API_URL || "https://api.resend.com").replace(/\/$/, "");

/**
 * Emails the QR code(s) to the customer. Returns true when Resend accepted it.
 * Never throws: email is a convenience, and the order page always has the QR code.
 * The idempotency key makes Resend drop duplicates if fulfillment runs twice.
 */
export async function sendEsimEmail(to: string, idempotencyKey: string, input: EsimEmailInput): Promise<boolean> {
  if (!emailConfigured()) return false;
  try {
    const email = await buildEsimEmail(input);
    const res = await fetch(`${RESEND_URL}/emails`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [to],
        ...(process.env.EMAIL_REPLY_TO ? { reply_to: process.env.EMAIL_REPLY_TO } : {}),
        ...(process.env.EMAIL_BCC ? { bcc: [process.env.EMAIL_BCC] } : {}),
        subject: email.subject,
        html: email.html,
        text: email.text,
        attachments: email.attachments,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      console.error("[email] Resend rejected the eSIM email", res.status, (await res.text()).slice(0, 500));
      return false;
    }
    return true;
  } catch (err) {
    console.error("[email] failed to send the eSIM email", err);
    return false;
  }
}
