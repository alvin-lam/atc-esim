/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node script, not site code */
// Builds the US business cards (3.5 x 2 in) in marketing/business-cards.
// Run from the repo root: node marketing/business-cards/source/render.js
// Needs Playwright with Chromium and the Inter font. Neither is a site dependency.
//
// For each QR version it writes:
//   card-<name>.pdf               print-shop file: page 1 front, page 2 back,
//                                 3.75 x 2.25 in with a 0.125 in bleed
//   card-<name>-10up-letter.pdf   home printing: page 1 ten fronts, page 2 ten
//                                 backs, on US Letter in the standard 2 x 5
//                                 business card layout, with crop marks
//   card-<name>-back.png         preview of the back at trim size
// plus card-front.png, a preview of the front, which both versions share.
//
// Vertical cards (2 x 3.5 in) use the same names with "vertical": card-vertical-<name>.pdf,
// card-vertical-<name>-10up-letter.pdf, card-vertical-<name>-back.png and card-vertical-front.png.
// On the Letter sheet each vertical card is turned sideways in a standard 3.5 x 2 in slot,
// fronts one way and backs the other, so they line up when the printer flips on the long edge.
const { chromium } = require("playwright");
const { setPdfProps, setPngProps } = require("../../source/file-props");
const fs = require("fs");
const os = require("os");
const path = require("path");

const REPO = path.resolve(__dirname, "../../..");
const OUT = path.resolve(__dirname, "..");
const file = (p) => `file://${path.join(REPO, p)}`;
const VARIANTS = [
  ["travel-logo", "marketing/qr/qr-travel-logo.svg"],
  ["esim", "marketing/qr/qr-esim.svg"],
];

const QR_LABEL = { "travel-logo": "travel logo QR code", esim: "eSIM artwork QR code" };
const CARD = "eSIM by All Trips Considered business card";

const W = 3.5; // trim width, inches
const H = 2; // trim height, inches
const BLEED = 0.125;
const SAFE = 0.15; // keep text this far inside the trim line
// The logo's airplane sits outside its round badge, so each white circle is
// about 1.45 times the logo's width (set with padding). The plane's tip needs at
// least 1.27, so this leaves a clear white margin around it.

const CSS = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: "Inter", sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .card { position: relative; overflow: hidden; }
  .front { background: linear-gradient(135deg, #0e5a4b 0%, #0a4739 100%); color: #fff; }
  .back { background: #fff; color: #14171c; }
  .inner { position: absolute; }
  .brand { display: flex; align-items: center; gap: 0.07in; font-weight: 600; font-size: 8pt; }
  .brand img { width: 0.38in; height: 0.38in; background: #fff; border-radius: 50%; padding: 0.059in; }
  .headline { position: absolute; left: 0; bottom: 0; font-weight: 700; font-size: 12.5pt; line-height: 1.08; letter-spacing: -0.01em; }
  .headline span { color: #e9a83a; }
  .art { position: absolute; right: 0; top: 50%; transform: translateY(-50%); width: 1.05in; height: 1.05in; }
  .qr { position: absolute; top: 50%; transform: translateY(-50%); height: 1.62in; }
  .side { position: absolute; right: 0; top: 0; bottom: 0; display: flex; flex-direction: column; justify-content: center; gap: 0.07in; }
  .side h2 { font-size: 10.5pt; line-height: 1.12; font-weight: 700; color: #0e5a4b; letter-spacing: -0.01em; }
  .side p { font-size: 7pt; line-height: 1.32; color: #5d6470; }
  .side .contact { margin-top: 0.03in; padding-top: 0.07in; border-top: 1px solid #e5e2da; font-size: 7pt; line-height: 1.5; color: #14171c; }
  .side .contact b { font-weight: 600; }
  .v .stack { position: absolute; display: flex; flex-direction: column; align-items: center; text-align: center; }
  .v.front .stack { justify-content: space-between; }
  .v .brandmark { display: flex; flex-direction: column; align-items: center; gap: 0.07in; font-weight: 600; font-size: 8pt; line-height: 1.2; }
  .v .brandmark img { width: 0.56in; height: 0.56in; background: #fff; border-radius: 50%; padding: 0.087in; }
  .v .vart { width: 1.2in; height: 1.2in; }
  .v .vhead { font-weight: 700; font-size: 12pt; line-height: 1.1; letter-spacing: -0.01em; }
  .v .vhead span { color: #e9a83a; }
  .v.back .stack { gap: 0.08in; }
  .v .vqr { width: 1.6in; }
  .v h2 { margin-top: 0.04in; font-size: 10.5pt; line-height: 1.12; font-weight: 700; color: #0e5a4b; letter-spacing: -0.01em; }
  .v p { font-size: 7pt; line-height: 1.32; color: #5d6470; }
  .v .contact { margin-top: 0.02in; padding-top: 0.07in; border-top: 1px solid #e5e2da; font-size: 7pt; line-height: 1.5; color: #14171c; }
  .v .contact b { font-weight: 600; }
`;

/** One card face. `bleed` is the extra background around the trim line. */
function face(kind, qr, bleed) {
  const w = W + 2 * bleed;
  const h = H + 2 * bleed;
  const pad = bleed + SAFE;
  const box = `left:${pad}in;top:${pad}in;width:${W - 2 * SAFE}in;height:${H - 2 * SAFE}in`;
  if (kind === "front")
    return `<div class="card front" style="width:${w}in;height:${h}in">
      <div class="inner" style="${box}">
        <div class="brand"><img src="${file("public/logo.png")}" alt="">eSIM by All Trips Considered</div>
        <div class="headline">Arrive connected.<br><span>Skip the roaming bill.</span></div>
        <img class="art" src="${file("public/hero-esim.png")}" alt="">
      </div>
    </div>`;
  // The QR image already prints the address below the code.
  return `<div class="card back" style="width:${w}in;height:${h}in">
    <div class="inner" style="left:${bleed + 0.08}in;top:${pad}in;width:${W - 0.08 - SAFE}in;height:${H - 2 * SAFE}in">
      <img class="qr" src="${file(qr)}" alt="QR code for esim.alltripsconsidered.com">
      <div class="side" style="width:1.62in">
        <h2>Scan to find your plan</h2>
        <p>Travel eSIMs for 160+ countries and territories.</p>
        <div class="contact"><b>Questions?</b><br>esim@alltripsconsidered.com</div>
      </div>
    </div>
  </div>`;
}

/** One vertical card face (2 x 3.5 in at trim). */
function vface(kind, qr, bleed) {
  const w = H + 2 * bleed;
  const h = W + 2 * bleed;
  const pad = bleed + SAFE;
  const box = `left:${pad}in;top:${pad}in;width:${H - 2 * SAFE}in;height:${W - 2 * SAFE}in`;
  if (kind === "front")
    return `<div class="card v front" style="width:${w}in;height:${h}in">
      <div class="stack" style="${box}">
        <div class="brandmark"><img src="${file("public/logo.png")}" alt="">eSIM by<br>All Trips Considered</div>
        <img class="vart" src="${file("public/hero-esim.png")}" alt="">
        <div class="vhead">Arrive connected.<br><span>Skip the roaming bill.</span></div>
      </div>
    </div>`;
  return `<div class="card v back" style="width:${w}in;height:${h}in">
    <div class="stack" style="${box};justify-content:center">
      <img class="vqr" src="${file(qr)}" alt="QR code for esim.alltripsconsidered.com">
      <h2>Scan to find your plan</h2>
      <p>Travel eSIMs for 160+ countries<br>and territories.</p>
      <div class="contact"><b>Questions?</b><br>esim@alltripsconsidered.com</div>
    </div>
  </div>`;
}

const page = (body, w, h) => `<!doctype html><html><head><meta charset="utf-8">
  <style>@page { size: ${w}in ${h}in; margin: 0; } html, body { width: ${w}in; height: ${h}in; } ${CSS}</style>
  </head><body>${body}</body></html>`;

/** Ten cards on US Letter: 2 columns x 5 rows, 0.75 in side and 0.5 in top margins. */
// `vertical` turns each 2 x 3.5 card sideways to fill a 3.5 x 2 slot: fronts
// with their top to the left, backs with their top to the right. The card's
// unrotated box sits flush with the slot's bottom and is moved back by the
// transform, so the bottom row never runs past the page and splits in print.
function sheet(kind, qr, vertical = false) {
  const left = 0.75;
  const top = 0.5;
  let cards = "";
  for (let r = 0; r < 5; r++)
    for (let c = 0; c < 2; c++)
      cards += vertical
        ? `<div style="position:absolute;left:${left + c * W}in;top:${top + r * H}in;width:${W}in;height:${H}in;overflow:hidden">
            <div style="position:absolute;left:${(W - H) / 2}in;top:${H - W}in;transform:translateY(${(W - H) / 2}in) rotate(${kind === "front" ? -90 : 90}deg)">${vface(kind, qr, 0)}</div>
          </div>`
        : `<div style="position:absolute;left:${left + c * W}in;top:${top + r * H}in">${face(kind, qr, 0)}</div>`;
  // Crop marks in the margins, at every cut line, kept 0.06 in off the cards.
  const mark = (x, y, w, h) =>
    `<div style="position:absolute;left:${x}in;top:${y}in;width:${w}in;height:${h}in;background:#9aa0a8"></div>`;
  let marks = "";
  for (const x of [left, left + W, left + 2 * W]) {
    marks += mark(x - 0.0035, 0.1, 0.007, top - 0.16);
    marks += mark(x - 0.0035, top + 5 * H + 0.06, 0.007, 0.34);
  }
  for (let r = 0; r <= 5; r++) {
    const y = top + r * H;
    marks += mark(0.1, y - 0.0035, left - 0.16, 0.007);
    marks += mark(left + 2 * W + 0.06, y - 0.0035, 0.34, 0.007);
  }
  return `<div style="position:relative;width:8.5in;height:11in">${cards}${marks}</div>`;
}

(async () => {
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "cards-"));
  const browser = await chromium.launch();

  async function pdf(name, pages, w, h, title) {
    const html = page(pages.map((p) => `<div style="break-after:page">${p}</div>`).join(""), w, h);
    const f = path.join(TMP, `${name}.html`);
    fs.writeFileSync(f, html);
    const p = await browser.newPage();
    await p.goto(`file://${f}`, { waitUntil: "networkidle" });
    await p.pdf({ path: path.join(OUT, `${name}.pdf`), width: `${w}in`, height: `${h}in`, printBackground: true });
    await p.close();
    await setPdfProps(path.join(OUT, `${name}.pdf`), title);
  }

  async function png(name, title, body, w = W, h = H) {
    const f = path.join(TMP, `${name}.html`);
    fs.writeFileSync(f, page(body, w, h));
    // 600 px per inch: 2100 x 1200 (1200 x 2100 for vertical cards).
    const p = await browser.newPage({ viewport: { width: w * 96, height: h * 96 }, deviceScaleFactor: 6.25 });
    await p.goto(`file://${f}`, { waitUntil: "networkidle" });
    await p.screenshot({ path: path.join(OUT, `${name}.png`) });
    await p.close();
    setPngProps(path.join(OUT, `${name}.png`), title, 600);
  }

  for (const [name, qr] of VARIANTS) {
    const label = QR_LABEL[name];
    await pdf(
      `card-${name}`,
      [face("front", qr, BLEED), face("back", qr, BLEED)],
      W + 2 * BLEED,
      H + 2 * BLEED,
      `${CARD}, ${label}, print-shop file with bleed`,
    );
    await pdf(
      `card-${name}-10up-letter`,
      [sheet("front", qr), sheet("back", qr)],
      8.5,
      11,
      `${CARD}s, ten per US Letter sheet, ${label}`,
    );
    await png(`card-${name}-back`, `${CARD} back, ${label}`, face("back", qr, 0));
  }
  await png("card-front", `${CARD} front`, face("front", "", 0));

  for (const [name, qr] of VARIANTS) {
    const label = QR_LABEL[name];
    const vb = [vface("front", qr, BLEED), vface("back", qr, BLEED)];
    await pdf(
      `card-vertical-${name}`,
      vb,
      H + 2 * BLEED,
      W + 2 * BLEED,
      `Vertical ${CARD}, ${label}, print-shop file with bleed`,
    );
    await pdf(
      `card-vertical-${name}-10up-letter`,
      [sheet("front", qr, true), sheet("back", qr, true)],
      8.5,
      11,
      `Vertical ${CARD}s, ten per US Letter sheet, ${label}`,
    );
    await png(`card-vertical-${name}-back`, `Vertical ${CARD} back, ${label}`, vface("back", qr, 0), H, W);
  }
  await png("card-vertical-front", `Vertical ${CARD} front`, vface("front", "", 0), H, W);
  await browser.close();
  fs.rmSync(TMP, { recursive: true, force: true });
  console.log("Business cards written to", OUT);
})();
