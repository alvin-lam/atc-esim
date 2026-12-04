"use client";

import Link from "next/link";
import { UsagePanel } from "./usage-panel";
import type { EsimUsage } from "@/lib/usage";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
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

  // Data usage, loaded once the eSIMs are delivered and again on Refresh.
  const [usage, setUsage] = useState<Record<string, EsimUsage>>({});
  const [refreshing, setRefreshing] = useState(false);
  const delivered = status.state === "delivered";
  const loadUsage = useCallback(async () => {
    if (!sessionId) return;
    setRefreshing(true);
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(sessionId)}/usage`,
        { cache: "no-store" },
      );
      if (res.ok) {
        const data = (await res.json()) as { usage?: EsimUsage[] };
        setUsage(
          Object.fromEntries((data.usage ?? []).map((u) => [u.iccid, u])),
        );
      }
    } catch {
      /* usage is extra: the page works without it */
    } finally {
      setRefreshing(false);
    }
  }, [sessionId]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads data from the server once
    if (delivered) loadUsage();
  }, [delivered, loadUsage]);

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
          className="size-10 animate-spin rounded-full motion-reduce:animate-none border-4 border-brand-soft border-t-brand"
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
            orderId={status.orderId}
            usage={e.iccid ? usage[e.iccid] : undefined}
            refreshing={refreshing}
            onRefresh={loadUsage}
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
  orderId,
  usage,
  refreshing,
  onRefresh,
}: {
  esim: DeliveredEsim;
  index: number;
  total: number;
  orderId: string;
  usage?: EsimUsage;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const lpa = esim.activationCode;
  const card = lpa ? encodeURIComponent(lpa) : "";
  const device = useDevice();
  const ios = {
    href: `https://esimsetup.apple.com/esim_qrcode_provisioning?carddata=${card}`,
    label: "Install on iPhone",
  };
  const android = {
    href: `https://esimsetup.android.com/esim_qrcode_provisioning?carddata=${card}`,
    label: "Install on Android",
  };
  const mine = device === "ios" ? ios : device === "android" ? android : null;
  // The buyer confirms the one-install rule before the install buttons work.
  // Remembered on this device, so a return visit doesn't ask again.
  const agreeKey = `esim-agreed-${orderId}-${esim.id || index}`;
  const [agreed, setAgreedState] = useState(false);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of a saved choice
      if (localStorage.getItem(agreeKey) === "1") setAgreedState(true);
    } catch {}
  }, [agreeKey]);
  function setAgreed(v: boolean) {
    setAgreedState(v);
    try {
      if (v) localStorage.setItem(agreeKey, "1");
      else localStorage.removeItem(agreeKey);
    } catch {}
  }
  const other = device === "ios" ? android : ios;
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
      {usage && (
        <div className="mt-4">
          <UsagePanel
            usage={usage}
            refreshing={refreshing}
            onRefresh={onRefresh}
          />
        </div>
      )}

      <div className="mt-5 grid gap-6 sm:grid-cols-[220px_1fr]">
        {esim.qrSvg ? (
          <div className="mx-auto w-full max-w-[220px] sm:mx-0">
            <div
              className="aspect-square w-full rounded-xl border border-line bg-white p-2"
              role="img"
              aria-label="eSIM QR code"
              dangerouslySetInnerHTML={{ __html: esim.qrSvg }}
            />
            <div className="mt-2 grid grid-cols-2 gap-2 text-sm font-medium">
              <button
                type="button"
                onClick={() =>
                  saveInstructions({
                    qrSvg: esim.qrSvg!,
                    planName: esim.planName,
                    orderId,
                    iccid: esim.iccid,
                    smdpAddress: esim.smdpAddress,
                    matchingId: esim.matchingId,
                    fileName: `esim-${orderId}${total > 1 ? `-${index + 1}` : ""}`,
                  })
                }
                title="Save the QR code, install steps and guide link as one image"
                className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-line px-1.5 py-2 hover:border-ink/40"
              >
                <svg
                  aria-hidden
                  viewBox="0 0 24 24"
                  className="size-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
                </svg>
                Save image
              </button>
              <a
                href={selfEmail(orderId)}
                title="Email yourself a link to this page and your order number"
                className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-line px-1.5 py-2 hover:border-ink/40"
              >
                <svg
                  aria-hidden
                  viewBox="0 0 24 24"
                  className="size-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="m3 7 9 6 9-6" />
                </svg>
                Email link
              </a>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted">QR code not available yet.</p>
        )}
        <div className="space-y-4 text-sm">
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">
            <strong className="font-semibold">
              Don&apos;t delete this eSIM.
            </strong>{" "}
            It can be installed only once. If you remove it from your phone, it
            can&apos;t be added back, and installed eSIMs can&apos;t be refunded
            or exchanged. Turn it off instead.
          </p>
          {lpa && (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-line px-3 py-2.5">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 size-5 shrink-0 accent-brand"
              />
              <span>
                I understand this eSIM can be installed only once, and I
                won&apos;t delete it from my phone. Installed eSIMs can&apos;t
                be refunded or exchanged; see the{" "}
                <Link
                  href="/faq#refunds"
                  target="_blank"
                  className="font-medium text-brand underline underline-offset-2"
                >
                  Refund Policy
                </Link>
                .
              </span>
            </label>
          )}
          {lpa && mine && (
            <div>
              <a
                href={agreed ? mine.href : undefined}
                aria-disabled={!agreed}
                className={`block rounded-xl px-4 py-3.5 text-center text-base font-semibold ${agreed ? "bg-brand text-white hover:bg-brand-hover" : "cursor-not-allowed bg-line text-muted"}`}
              >
                {device === "ios"
                  ? "Install on this iPhone"
                  : "Install on this phone"}
              </a>
              <p className="mt-1.5 text-muted">
                You&apos;re on the phone you&apos;ll use? Tap to install. No
                scanning needed.{" "}
                <a
                  href={agreed ? other.href : undefined}
                  aria-disabled={!agreed}
                  className={`underline underline-offset-2 ${agreed ? "" : "cursor-not-allowed"}`}
                >
                  {other.label}
                </a>
              </p>
            </div>
          )}
          {lpa && !mine && (
            <div className="flex flex-col gap-2 sm:flex-row">
              <a
                href={agreed ? ios.href : undefined}
                aria-disabled={!agreed}
                className={`rounded-lg px-4 py-2.5 text-center font-medium ${agreed ? "bg-ink text-white hover:bg-ink/85" : "cursor-not-allowed bg-line text-muted"}`}
              >
                {ios.label}
              </a>
              <a
                href={agreed ? android.href : undefined}
                aria-disabled={!agreed}
                className={`rounded-lg border border-line px-4 py-2.5 text-center font-medium ${agreed ? "hover:border-ink/40" : "cursor-not-allowed text-muted"}`}
              >
                {android.label}
              </a>
            </div>
          )}
          <ol className="list-decimal space-y-1 pl-5 text-muted">
            <li>
              {mine
                ? "Tick the box above and tap the install button, or scan the QR code from another phone."
                : "Scan the QR code with the phone you'll travel with, using its camera or its eSIM settings."}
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

/** Which kind of phone this page is open on, so its install button can come first. */
function useDevice(): "ios" | "android" | "other" {
  const [device, setDevice] = useState<"ios" | "android" | "other">("other");
  useEffect(() => {
    const ua = navigator.userAgent;
    // iPads report a Mac user agent, but have touch.
    const ios =
      /iPhone|iPad|iPod/.test(ua) ||
      (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    // The user agent is only readable in the browser, after the first render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDevice(ios ? "ios" : /Android/.test(ua) ? "android" : "other");
  }, []);
  return device;
}

/** A mailto: link with this page's address and the order number, for the buyer's own records. */
function selfEmail(orderId: string): string {
  const url = typeof window === "undefined" ? "" : window.location.href;
  const subject = `My travel eSIM, order ${orderId}`;
  const body = `My eSIM QR code and install buttons:\n${url}\n\nOrder number: ${orderId}\nIf the link stops working, use Find My eSIM with the order number and the email I paid with.`;
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** The install steps saved with the QR code, written for any phone. */
const SAVED_STEPS = [
  "Scan this QR code with the phone you'll travel with, using its camera or its eSIM settings. Install it while you have Wi-Fi.",
  'Label the new line "Travel" and keep your main line for calls and texts.',
  "When you arrive, set Travel as the data line and turn on data roaming for it.",
];

/**
 * Draws one PNG with the QR code, the plan and order number, the three
 * install steps and the link to the full guide, and downloads it. Made in the
 * browser, so nothing is sent to the server.
 */
async function saveInstructions({
  qrSvg,
  planName,
  orderId,
  iccid,
  smdpAddress,
  matchingId,
  fileName,
}: {
  qrSvg: string;
  planName: string;
  orderId: string;
  iccid?: string;
  smdpAddress?: string;
  matchingId?: string;
  fileName: string;
}) {
  const W = 1080;
  const PAD = 72;
  const QR = 560;
  const font = (size: number, weight = 400) =>
    `${weight} ${size}px Inter, system-ui, -apple-system, "Segoe UI", sans-serif`;
  const guideUrl = `${window.location.origin}/install-guide`;

  const qr = new Image();
  const qrUrl = URL.createObjectURL(
    // A set size keeps the code sharp, and some browsers won't draw an SVG without one.
    new Blob([qrSvg.replace("<svg ", `<svg width="${QR}" height="${QR}" `)], {
      type: "image/svg+xml",
    }),
  );
  await new Promise<void>((resolve, reject) => {
    qr.onload = () => resolve();
    qr.onerror = reject;
    qr.src = qrUrl;
  });

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  /** Splits text into lines that fit the given width. */
  const wrap = (text: string, width: number) => {
    const lines: string[] = [];
    let line = "";
    for (const word of text.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width > width && line) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
    return lines;
  };

  // Lay out once to find the height, then draw.
  const draw = (paint: boolean) => {
    let y = PAD;
    const text = (
      t: string,
      size: number,
      color: string,
      weight = 400,
      x = PAD,
    ) => {
      ctx.font = font(size, weight);
      if (paint) {
        ctx.fillStyle = color;
        ctx.fillText(t, x, y + size);
      }
      y += size * 1.4;
    };
    text("Your travel eSIM", 52, "#14171c", 600);
    text(planName, 34, "#14171c", 500);
    text(
      `Order ${orderId}${iccid ? `  ·  ICCID ${iccid}` : ""}`,
      26,
      "#5d6470",
    );
    y += 28;
    if (paint) {
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#e5e2da";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect((W - QR) / 2 - 24, y, QR + 48, QR + 48, 28);
      ctx.fill();
      ctx.stroke();
      ctx.drawImage(qr, (W - QR) / 2, y + 24, QR, QR);
    }
    y += QR + 48 + 48;
    text("How to install", 36, "#14171c", 600);
    y += 8;
    SAVED_STEPS.forEach((step, i) => {
      ctx.font = font(30);
      const lines = wrap(step, W - PAD * 2 - 64);
      if (paint) {
        ctx.fillStyle = "#0e5a4b";
        ctx.beginPath();
        ctx.arc(PAD + 22, y + 22, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = font(26, 600);
        ctx.textAlign = "center";
        ctx.fillText(String(i + 1), PAD + 22, y + 31);
        ctx.textAlign = "left";
      }
      for (const l of lines) text(l, 30, "#3f4650", 400, PAD + 64);
      y += 18;
    });
    y += 16;
    text("Full instructions for iPhone and Android:", 28, "#14171c", 600);
    text(guideUrl, 28, "#0e5a4b", 500);
    y += 12;
    ctx.font = font(24);
    for (const l of wrap(
      "Don't delete this eSIM. It can be installed only once, and installed eSIMs can't be refunded or exchanged. Turn it off instead.",
      W - PAD * 2,
    ))
      text(l, 24, "#92400e");
    // Manual details last and small: a backup for phones that can't scan,
    // such as the one this image is saved on.
    if (smdpAddress && matchingId) {
      y += 28;
      if (paint) {
        ctx.strokeStyle = "#e5e2da";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(PAD, y);
        ctx.lineTo(W - PAD, y);
        ctx.stroke();
      }
      y += 28;
      text(
        "If the QR code won't scan, enter these details manually:",
        24,
        "#5d6470",
        600,
      );
      y += 4;
      const mono = (label: string, value: string) => {
        text(label, 22, "#5d6470");
        ctx.font = `400 24px ui-monospace, Menlo, Consolas, monospace`;
        const lines: string[] = [];
        for (let i = 0; i < value.length; i += 60)
          lines.push(value.slice(i, i + 60));
        for (const l of lines) {
          if (paint) {
            ctx.font = `400 24px ui-monospace, Menlo, Consolas, monospace`;
            ctx.fillStyle = "#14171c";
            ctx.fillText(l, PAD, y + 24);
          }
          y += 24 * 1.4;
        }
        y += 8;
      };
      mono("SM-DP+ address", smdpAddress);
      mono("Activation code", matchingId);
    }
    return y + PAD - 24;
  };

  canvas.width = W;
  canvas.height = 10;
  const H = Math.ceil(draw(false));
  canvas.width = W;
  canvas.height = H;
  ctx.fillStyle = "#f6f4ef";
  ctx.fillRect(0, 0, W, H);
  draw(true);
  URL.revokeObjectURL(qrUrl);

  const blob = await new Promise<Blob | null>((r) =>
    canvas.toBlob(r, "image/png"),
  );
  if (!blob) return;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${fileName}.png`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
