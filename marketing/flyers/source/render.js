/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node script, not site code */
// Rebuilds the half-sheet flyers in marketing/flyers from flyer.html.
// Run from the repo root: node marketing/flyers/source/render.js
// Needs Playwright with Chromium. It is not a dependency of the site.
const { chromium } = require("playwright");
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

(async () => {
  const browser = await chromium.launch();
  for (const [name, qr] of VARIANTS) {
    const html = tpl
      .replace("LOGO_SRC", `file://${path.join(REPO, "public/logo.png")}`)
      .replace("QR_SRC", `file://${qr}`);
    const single = path.join(TMP, `flyer-${name}.html`);
    fs.writeFileSync(single, html);

    // Two flyers side by side on one US Letter sheet, with a dashed cut line.
    const sheet = html.match(/<div class="sheet">[\s\S]*<\/div>\s*(?=<\/body>)/)[0];
    const twoUp = html
      .replace("@page { size: 5.5in 8.5in; margin: 0; }", "@page { size: 11in 8.5in; margin: 0; }")
      .replace(
        "html, body { width: 5.5in; height: 8.5in; }",
        'html, body { width: 11in; height: 8.5in; } .pair { display: flex; position: relative; } .pair::after { content: ""; position: absolute; left: 50%; top: 0; bottom: 0; border-left: 1px dashed #9aa0a8; }',
      )
      .replace(/<body>[\s\S]*<\/body>/, `<body><div class="pair">${sheet}${sheet}</div></body>`);
    const pair = path.join(TMP, `flyer-${name}-2up.html`);
    fs.writeFileSync(pair, twoUp);

    const page = await browser.newPage();
    await page.goto(`file://${single}`, { waitUntil: "networkidle" });
    await page.pdf({ path: path.join(OUT, `flyer-${name}.pdf`), width: "5.5in", height: "8.5in", printBackground: true });
    await page.goto(`file://${pair}`, { waitUntil: "networkidle" });
    await page.pdf({ path: path.join(OUT, `flyer-${name}-2up-letter.pdf`), width: "11in", height: "8.5in", printBackground: true });
    await page.close();

    // Preview at 288 px per inch (5.5 x 8.5 in = 1584 x 2448 px).
    const shot = await browser.newPage({ viewport: { width: 528, height: 816 }, deviceScaleFactor: 3 });
    await shot.goto(`file://${single}`, { waitUntil: "networkidle" });
    await shot.screenshot({ path: path.join(OUT, `flyer-${name}.png`) });
    await shot.close();
  }
  await browser.close();
  fs.rmSync(TMP, { recursive: true, force: true });
  console.log("Flyers written to", OUT);
})();
