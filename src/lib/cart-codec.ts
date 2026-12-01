/**
 * Compact encoding of purchased lines for Stripe metadata (values are limited
 * to 500 characters). Format: "CODE:qty:wholesaleCents,CODE:qty:wholesaleCents".
 * The wholesale price is captured at checkout so fulfillment sends the same
 * expectedPrice the customer was quoted against.
 */
export type PaidLine = { code: string; quantity: number; wholesaleCents: number };

export function encodeLines(lines: PaidLine[]): string {
  return lines.map((l) => `${l.code}:${l.quantity}:${l.wholesaleCents}`).join(",");
}

export function decodeLines(value: string | undefined | null): PaidLine[] {
  if (!value) return [];
  return value.split(",").map((part) => {
    const [code, qty, cents] = part.split(":");
    return { code, quantity: Number(qty), wholesaleCents: Number(cents) };
  });
}
