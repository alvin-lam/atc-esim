import "server-only";
import { createHash } from "node:crypto";

/**
 * The order number customers see, such as "ATC-K7Q4-9XPM".
 *
 * ROAM numbers its orders in sequence (ALL-ORD000123), which lets anyone guess
 * other order numbers. This reference is random-looking instead: it is derived
 * from the Stripe Checkout Session id, which is secret, so it can't be guessed,
 * and every server computes the same reference for the same order.
 */

// Crockford base 32: no I, L, O or U, so it reads aloud and types cleanly.
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

export function orderRefFor(sessionId: string): string {
  const bytes = createHash("sha256").update(`atc-order-ref:${sessionId}`).digest();
  let chars = "";
  for (let i = 0; i < 8; i++) chars += ALPHABET[bytes[i] % 32];
  return `ATC-${chars.slice(0, 4)}-${chars.slice(4)}`;
}

/** Matches our references, ignoring case and a missing dash. */
export function normalizeOrderRef(input: string): string | null {
  const m = /^ATC-?([0-9A-Z]{4})-?([0-9A-Z]{4})$/.exec(input.trim().toUpperCase());
  return m ? `ATC-${m[1]}-${m[2]}` : null;
}
