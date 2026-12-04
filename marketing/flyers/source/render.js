/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node script, not site code */
// Rebuilds the half-sheet flyers in marketing/flyers from flyer.html.
// Run from the repo root: node marketing/flyers/source/render.js
// Needs Playwright with Chromium. It is not a dependency of the site.
const { chromium } = require("playwright");
const { setPdfProps, setPngProps } = require("../../source/file-props");
const fs = require("fs");
const os = require("os");
const path = require("path");

const REPO = path.resolve(__dirname, "../../..");
const OUT = path.resolve(__dirname, "..");
const tpl = fs.readFileSync(path.join(__dirname, "flyer.html"), "utf8");
const VARIANTS = [
  ["travel-logo", path.join(REPO, "marketing/qr/qr-travel-logo.svg")],
  ["esim", path.join(REPO, "marketing/qr/qr-esim.svg")],
];
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "flyers-"));
const QR_LABEL = { "travel-logo": "travel logo QR code", esim: "eSIM artwork QR code" };

/** One flyer's page, with the given QR code. */
function flyerHtml(qr) {
  return tpl
    .replace("LOGO_SRC", `file://${path.join(REPO, "public/logo.png")}`)
    .replace("QR_SRC", `file://${qr}`);
}

/** The flyer's content, without the page around it. */
function sheetOf(html) {
  return html.match(/<div class="sheet">[\s\S]*<\/div>\s*(?=<\/body>)/)[0];
}

/** Two flyers side by side on one US Letter sheet, with a dashed cut line. */
function twoUpHtml(left, right) {
  return flyerHtml("")
    .replace("@page { size: 5.5in 8.5in; margin: 0; }", "@page { size: 11in 8.5in; margin: 0; }")
    .replace(
      "html, body { width: 5.5in; height: 8.5in; }",
      'html, body { width: 11in; height: 8.5in; } .pair { display: flex; position: relative; } .pair::after { content: ""; position: absolute; left: 50%; top: 0; bottom: 0; border-left: 1px dashed #9aa0a8; }',
    )
    .replace(/<body>[\s\S]*<\/body>/, `<body><div class="pair">${left}${right}</div></body>`);
}

(async () => {
  const browser = await chromium.launch();

  /** Writes the PDF and a PNG preview at 288 px per inch. */
  async function render(name, html, widthIn, title) {
    const file = path.join(TMP, `${name}.html`);
    fs.writeFileSync(file, html);
    const page = await browser.newPage({ viewport: { width: widthIn * 96, height: 816 }, deviceScaleFactor: 3 });
    await page.goto(`file://${file}`, { waitUntil: "networkidle" });
    await page.pdf({ path: path.join(OUT, `${name}.pdf`), width: `${widthIn}in`, height: "8.5in", printBackground: true });
    await page.screenshot({ path: path.join(OUT, `${name}.png`) });
    await page.close();
    await setPdfProps(path.join(OUT, `${name}.pdf`), title);
    setPngProps(path.join(OUT, `${name}.png`), title, 288);
  }

  const sheets = {};
  for (const [name, qr] of VARIANTS) {
    const html = flyerHtml(qr);
    sheets[name] = sheetOf(html);
    const label = QR_LABEL[name];
    await render(`flyer-${name}`, html, 5.5, `eSIM by All Trips Considered flyer, ${label}`);
    await render(
      `flyer-${name}-2up-letter`,
      twoUpHtml(sheets[name], sheets[name]),
      11,
      `eSIM by All Trips Considered flyers, two per US Letter sheet, ${label}`,
    );
  }
  // One of each on the same sheet.
  await render(
    "flyer-both-2up-letter",
    twoUpHtml(sheets["travel-logo"], sheets.esim),
    11,
    "eSIM by All Trips Considered flyers, one of each QR code on a US Letter sheet",
  );

  await browser.close();
  fs.rmSync(TMP, { recursive: true, force: true });
  console.log("Flyers written to", OUT);
})();
