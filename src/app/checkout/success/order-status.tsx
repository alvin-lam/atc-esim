"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useCart } from "@/components/cart";
import type {
  DeliveredEsim,
  FulfillmentResult,
  Shortfall,
} from "@/lib/fulfillment";
import { SUPPORT_EMAIL } from "@/lib/config";
import { formatPrice } from "@/lib/format";

type Status =
  | FulfillmentResult
  | { state: "not_found" }
  | { state: "loading" }
  | { state: "timeout"; paid: boolean };

/** Check often at first, then less often, so a slow order doesn't flood the server. */
const pollDelay = (polls: number) => (polls < 10 ? 3000 : 8000);
const MAX_WAIT_MS = 3 * 60_000;

export function OrderStatus() {
  const sessionId = useSearchParams().get("session_id");
  const { clear } = useCart();
  const [status, setStatus] = useState<Status>({ state: "loading" });
  const cleared = useRef(false);

  useEffect(() => {
    if (!sessionId) return;
    let polls = 0;
    let paid = false;
    const started = Date.now();
    let timer: ReturnType<typeof setTimeout>;
    let cancelled = false;

    async function tick() {
      polls++;
      try {
        const res = await fetch(
          `/api/orders/${encodeURIComponent(sessionId!)}`,
          { cache: "no-store" },
        );
        if (!res.ok && res.status !== 404)
          throw new Error(`status ${res.status}`);
        const data = (await res.json()) as Status;
        if (cancelled) return;
        setStatus(data);
        if (
          data.state === "delivered" ||
          data.state === "failed" ||
          data.state === "not_found"
        )
          return;
        if (data.state === "processing" || data.state === "provisioning")
          paid = true;
      } catch {
        /* network blip: keep polling */
      }
      if (Date.now() - started >= MAX_WAIT_MS)
        setStatus({ state: "timeout", paid });
      else timer = setTimeout(tick, pollDelay(polls));
    }
    tick();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [sessionId]);

  // Empty the cart once payment is confirmed.
  useEffect(() => {
    const paid = ["processing", "provisioning", "delivered", "failed"].includes(
      status.state,
    );
    if (paid && !cleared.current) {
      cleared.current = true;
      clear();
    }
  }, [status.state, clear]);

  const contact = SUPPORT_EMAIL ? (
    <>
      {" "}
      Contact{" "}
      <a className="underline" href={`mailto:${SUPPORT_EMAIL}`}>
        {SUPPORT_EMAIL}
      </a>{" "}
      and quote your order number or the payment reference on your receipt.
    </>
  ) : null;

  if (!sessionId || status.state === "not_found") {
    return (
      <Message
        title="Order not found"
        body="This link doesn't match an order. Use Find My eSIM with your order number and the email you paid with."
      />
    );
  }
  if (status.state === "failed") {
    const money = {
      succeeded:
        " Your payment has been refunded in full. It can take 5 to 10 business days to appear on your statement.",
      pending:
        " Your refund is being processed. It can take 5 to 10 business days to appear on your statement.",
      failed:
        " We couldn't refund your card automatically, but we will make sure you get your money back.",
      none: "",
    }[status.refund];
    // Show the support contact unless the refund is confirmed.
    return (
      <Message
        title="We couldn't issue your eSIM"
        tone="error"
        body={
          <>
            {status.reason}
            {money}
            {status.refund !== "succeeded" && (
              <>
                {status.orderId && (
                  <>
                    {" "}
                    Your order number is{" "}
                    <strong className="font-semibold text-ink">
                      {status.orderId}
                    </strong>
                    .
                  </>
                )}
                {contact}
              </>
            )}
          </>
        }
      />
    );
  }
  if (status.state === "timeout") {
    // Only say the payment went through if Stripe confirmed it.
    return status.paid ? (
      <Message
        title="Your eSIM is taking longer than usual"
        body={
          <>
            Your payment went through. Refresh this page in a few minutes to see
            your QR code. Keep this link.{contact}
          </>
        }
      />
    ) : (
      <Message
        title="We haven't received your payment yet"
        body={
          <>
            If you completed payment, refresh this page in a few minutes. If you
            didn&apos;t, nothing has been charged and you can return to your
            cart to try again.
          </>
        }
      />
    );
  }
  if (status.state !== "delivered") {
    const text =
      status.state === "loading"
        ? "Checking your order…"
        : status.state === "awaiting_payment"
          ? "Waiting for your payment to be confirmed…"
          : status.state === "provisioning"
            ? "Payment received. Setting up your eSIM…"
            : "Payment received. Placing your order…";
    return (
      <div className="flex flex-col items-center py-16 text-center">
        <span
          className="size-10 animate-spin rounded-full border-4 border-brand-soft border-t-brand"
          aria-hidden
        />
        <p className="mt-5 text-lg font-medium" role="status">
          {text}
        </p>
        <p className="mt-1 text-sm text-muted">
          {status.state === "loading"
            ? "One moment."
            : "This usually takes under a minute. Keep this page open."}
        </p>
      </div>
    );
  }

  return (
    <div>
      <p className="inline-flex rounded-full bg-brand-soft px-3 py-1 text-sm font-medium text-brand">
        Order {status.orderId}
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">
        Your eSIM is ready
      </h1>
      <p className="mt-2 text-muted">
        Install it now while you have Wi-Fi, then turn it on when you land.
        Bookmark this page: it is your copy of the QR code
        {status.email ? `, and your receipt was sent to ${status.email}` : ""}.
      </p>
      <p className="mt-3 rounded-xl bg-paper px-4 py-3 text-sm text-muted">
        <strong className="font-semibold text-ink">
          Save your order number: {status.orderId}.
        </strong>{" "}
        If you lose this page, you can get back to it from{" "}
        <Link
          href="/find-my-esim"
          className="font-medium text-brand underline underline-offset-2"
        >
          Find My eSIM
        </Link>{" "}
        with this number and the email you paid with.
      </p>
      {status.shortfall && (
        <ShortfallNotice shortfall={status.shortfall} contact={contact} />
      )}
      <div className="mt-8 space-y-6">
        {status.esims.map((e, i) => (
          <EsimCard
            key={e.id || i}
            esim={e}
            index={i}
            total={status.esims.length}
          />
        ))}
      </div>
      <Link
        href="/"
        className="mt-10 inline-block text-sm font-medium text-brand hover:underline"
      >
        ← Back to the store
      </Link>
    </div>
  );
}

function EsimCard({
  esim,
  index,
  total,
}: {
  esim: DeliveredEsim;
  index: number;
  total: number;
}) {
  const lpa = esim.activationCode;
  const card = lpa ? encodeURIComponent(lpa) : "";
  return (
    <section className="rounded-2xl border border-line bg-card p-6">
      <h2 className="font-semibold">
        {esim.planName}
        {total > 1 && (
          <span className="ml-2 text-sm font-normal text-muted">
            eSIM {index + 1} of {total}
          </span>
        )}
      </h2>
      {esim.iccid && (
        <p className="mt-0.5 font-mono text-xs text-muted">
          ICCID {esim.iccid}
        </p>
      )}

      <div className="mt-5 grid gap-6 sm:grid-cols-[220px_1fr]">
        {esim.qrSvg ? (
          <div
            className="aspect-square w-full max-w-[220px] rounded-xl border border-line bg-white p-2"
            role="img"
            aria-label="eSIM QR code"
            dangerouslySetInnerHTML={{ __html: esim.qrSvg }}
          />
        ) : (
          <p className="text-sm text-muted">QR code not available yet.</p>
        )}
        <div className="space-y-4 text-sm">
          {lpa && (
            <div className="flex flex-col gap-2 sm:flex-row">
              <a
                href={`https://esimsetup.apple.com/esim_qrcode_provisioning?carddata=${card}`}
                className="rounded-lg bg-ink px-4 py-2.5 text-center font-medium text-white hover:bg-ink/85"
              >
                Install on iPhone
              </a>
              <a
                href={`https://esimsetup.android.com/esim_qrcode_provisioning?carddata=${card}`}
                className="rounded-lg border border-line px-4 py-2.5 text-center font-medium hover:border-ink/40"
              >
                Install on Android
              </a>
            </div>
          )}
          <ol className="list-decimal space-y-1 pl-5 text-muted">
            <li>
              Scan the QR code from another screen, or tap the install button on
              your phone.
            </li>
            <li>
              Label the new line &quot;Travel&quot; and keep your main line for
              calls and texts.
            </li>
            <li>
              When you arrive, set Travel as the data line and turn on data
              roaming for it.
            </li>
          </ol>
          <p>
            <Link
              href="/install-guide"
              target="_blank"
              className="font-medium text-brand underline underline-offset-2"
            >
              Full installation guide for iPhone and Android
            </Link>
          </p>
          {esim.smdpAddress && (
            <details className="rounded-lg bg-paper px-3 py-2">
              <summary className="cursor-pointer font-medium">
                Enter details manually
              </summary>
              <dl className="mt-2 space-y-1 break-all font-mono text-xs">
                <dt className="text-muted">SM-DP+ address</dt>
                <dd>{esim.smdpAddress}</dd>
                <dt className="text-muted">Activation code</dt>
                <dd>{esim.matchingId}</dd>
              </dl>
            </details>
          )}
        </div>
      </div>
    </section>
  );
}

function Message({
  title,
  body,
  tone,
}: {
  title: string;
  body: React.ReactNode;
  tone?: "error";
}) {
  return (
    <div
      className={`rounded-2xl border p-8 ${tone === "error" ? "border-red-200 bg-red-50" : "border-line bg-card"}`}
    >
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 text-muted">{body}</p>
      <Link
        href="/"
        className="mt-6 inline-block text-sm font-medium text-brand hover:underline"
      >
        ← Back to the store
      </Link>
    </div>
  );
}

/** Shown when ROAM issued only some of the eSIMs paid for. */
function ShortfallNotice({
  shortfall,
  contact,
}: {
  shortfall: Shortfall;
  contact: React.ReactNode;
}) {
  const missing = shortfall.ordered - shortfall.issued;
  const amount = formatPrice(
    shortfall.refundCents,
    shortfall.currency.toUpperCase(),
  );
  const money = {
    succeeded: `We've refunded ${amount} for the missing ${missing === 1 ? "eSIM" : "eSIMs"}. It can take 5 to 10 business days to appear on your statement.`,
    pending: `A refund of ${amount} for the missing ${missing === 1 ? "eSIM" : "eSIMs"} is being processed. It can take 5 to 10 business days to appear on your statement.`,
    failed: `We couldn't refund ${amount} for the missing ${missing === 1 ? "eSIM" : "eSIMs"} automatically, but we will make sure you get it back.`,
    none: "",
  }[shortfall.refund];
  return (
    <div
      role="status"
      className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
    >
      <strong className="font-semibold">
        We could issue {shortfall.issued} of the {shortfall.ordered} eSIMs you
        ordered.
      </strong>{" "}
      {money}
      {shortfall.refund !== "succeeded" && contact}
    </div>
  );
}
