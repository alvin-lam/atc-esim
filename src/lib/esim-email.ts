import QRCode from "qrcode";
import type { DeliveredEsim } from "./fulfillment";

/**
 * Builds the "your eSIM is ready" email. Kept free of server-only imports so
 * it can be rendered and checked outside Next.js.
 *
 * The QR code is attached as a PNG and shown inline with a cid: reference,
 * because most email clients (Gmail, Outlook) block SVG and data: images.
 */

export type EsimEmailInput = {
  storeName: string;
  siteUrl: string;
  orderId: string;
  orderUrl: string;
  esims: DeliveredEsim[];
  supportEmail?: string;
};

export type EmailAttachment = { filename: string; content: string; content_id: string };

export type EsimEmail = { subject: string; html: string; text: string; attachments: EmailAttachment[] };

const BRAND = "#0e5a4b";
const INK = "#14171c";
const MUTED = "#5d6470";
const LINE = "#e5e2da";

function esc(s: string | undefined): string {
  return (s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function installLinks(lpa: string) {
  const card = encodeURIComponent(lpa);
  return {
    ios: `https://esimsetup.apple.com/esim_qrcode_provisioning?carddata=${card}`,
    android: `https://esimsetup.android.com/esim_qrcode_provisioning?carddata=${card}`,
  };
}

export async function buildEsimEmail(input: EsimEmailInput): Promise<EsimEmail> {
  const { storeName, siteUrl, orderId, orderUrl, esims, supportEmail } = input;
  const multiple = esims.length > 1;
  const attachments: EmailAttachment[] = [];

  const blocks: string[] = [];
  const textBlocks: string[] = [];

  for (const [i, e] of esims.entries()) {
    const label = multiple ? `eSIM ${i + 1} of ${esims.length}: ${e.planName}` : e.planName;
    let qrHtml = "";
    let linksHtml = "";
    if (e.activationCode) {
      const cid = `esim-qr-${i + 1}`;
      const png = await QRCode.toBuffer(e.activationCode, { type: "png", width: 400, margin: 2, errorCorrectionLevel: "M" });
      attachments.push({ filename: `esim-${i + 1}-qr-code.png`, content: png.toString("base64"), content_id: cid });
      qrHtml = `<img src="cid:${cid}" width="200" height="200" alt="eSIM QR code" style="display:block;width:200px;height:200px;border:1px solid ${LINE};border-radius:12px;">`;
      const links = installLinks(e.activationCode);
      linksHtml = `
        <a href="${esc(links.ios)}" style="display:inline-block;background:${INK};color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:10px 16px;border-radius:8px;margin:0 8px 8px 0;">Install on iPhone</a>
        <a href="${esc(links.android)}" style="display:inline-block;background:#ffffff;color:${INK};text-decoration:none;font-weight:600;font-size:14px;padding:9px 15px;border-radius:8px;border:1px solid ${LINE};margin:0 0 8px 0;">Install on Android</a>`;
    }
    const manual =
      e.smdpAddress && e.matchingId
        ? `<p style="margin:12px 0 0;font-size:13px;color:${MUTED};">Manual setup<br>
             SM-DP+ address: <span style="font-family:monospace;color:${INK};">${esc(e.smdpAddress)}</span><br>
             Activation code: <span style="font-family:monospace;color:${INK};word-break:break-all;">${esc(e.matchingId)}</span></p>`
        : "";

    blocks.push(`
      <tr><td style="padding:20px;border:1px solid ${LINE};border-radius:16px;background:#ffffff;">
        <p style="margin:0 0 4px;font-size:16px;font-weight:600;color:${INK};">${esc(label)}</p>
        ${e.iccid ? `<p style="margin:0 0 16px;font-size:12px;font-family:monospace;color:${MUTED};">ICCID ${esc(e.iccid)}</p>` : ""}
        ${qrHtml}
        <div style="margin-top:16px;">${linksHtml}</div>
        ${manual}
      </td></tr>
      <tr><td style="height:16px;"></td></tr>`);

    textBlocks.push(
      [
        label,
        e.iccid ? `ICCID: ${e.iccid}` : "",
        e.activationCode ? `Install on iPhone: ${installLinks(e.activationCode).ios}` : "",
        e.activationCode ? `Install on Android: ${installLinks(e.activationCode).android}` : "",
        e.smdpAddress ? `SM-DP+ address: ${e.smdpAddress}` : "",
        e.matchingId ? `Activation code: ${e.matchingId}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    );
  }

  const subject = multiple ? `Your ${esims.length} eSIMs are ready (order ${orderId})` : `Your eSIM is ready (order ${orderId})`;
  const contact = supportEmail
    ? `Questions? Write to <a href="mailto:${esc(supportEmail)}" style="color:${BRAND};">${esc(supportEmail)}</a>.`
    : "";

  const html = `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#f8f7f3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${INK};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8f7f3;">
    <tr><td align="center" style="padding:24px 12px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
        <tr><td style="padding:0 4px 20px;">
          <a href="${esc(siteUrl)}" style="text-decoration:none;color:${INK};font-weight:600;font-size:16px;">
            <img src="${esc(siteUrl)}/logo.png" width="40" height="40" alt="" style="vertical-align:middle;margin-right:8px;">${esc(storeName)}
          </a>
        </td></tr>
        <tr><td style="padding:0 4px 8px;">
          <h1 style="margin:0;font-size:24px;line-height:1.25;">${multiple ? "Your eSIMs are ready" : "Your eSIM is ready"}</h1>
          <p style="margin:8px 0 0;font-size:15px;line-height:1.5;color:${MUTED};">Order ${esc(orderId)}. Install ${multiple ? "them" : "it"} now while you're on Wi-Fi, then switch ${multiple ? "them" : "it"} on when you land.</p>
        </td></tr>
        <tr><td style="height:20px;"></td></tr>
        ${blocks.join("")}
        <tr><td style="padding:4px 4px 0;font-size:14px;line-height:1.6;color:${MUTED};">
          <p style="margin:0 0 8px;font-weight:600;color:${INK};">How to install</p>
          <ol style="margin:0 0 16px;padding-left:20px;">
            <li>Scan the QR code from another screen, or open this email on your phone and tap the install button.</li>
            <li>Name the new line "Travel" and keep your main line for calls and texts.</li>
            <li>When you arrive, set Travel as your mobile data line and turn on data roaming for it.</li>
          </ol>
          <p style="margin:0 0 16px;">You can also see your QR code${multiple ? "s" : ""} anytime on your <a href="${esc(orderUrl)}" style="color:${BRAND};">order page</a>. Don't delete the eSIM after installing it; it may not be possible to reinstall.</p>
          <p style="margin:0 0 16px;font-size:13px;">All sales are final. No refunds or exchanges once an eSIM has been activated. <a href="${esc(siteUrl)}/faq#refunds" style="color:${BRAND};">Refund policy</a></p>
          ${contact ? `<p style="margin:0 0 16px;font-size:13px;">${contact}</p>` : ""}
          <p style="margin:0;font-size:12px;color:#8a909a;">Sent by ${esc(storeName)} · <a href="${esc(siteUrl)}" style="color:#8a909a;">${esc(siteUrl.replace(/^https?:\/\//, ""))}</a></p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

  const text = [
    `${multiple ? "Your eSIMs are ready" : "Your eSIM is ready"} (order ${orderId})`,
    "",
    multiple
      ? "Install them now while you're on Wi-Fi, then switch them on when you land. Your QR codes are attached to this email."
      : "Install it now while you're on Wi-Fi, then switch it on when you land. Your QR code is attached to this email.",
    "",
    ...textBlocks.flatMap((b) => [b, ""]),
    `Order page: ${orderUrl}`,
    "",
    "All sales are final. No refunds or exchanges once an eSIM has been activated.",
    `Refund policy: ${siteUrl}/faq#refunds`,
    supportEmail ? `Questions? Write to ${supportEmail}.` : "",
  ]
    .filter((l, i, a) => !(l === "" && a[i - 1] === ""))
    .join("\n");

  return { subject, html, text, attachments };
}
