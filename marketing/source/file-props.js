/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node script, not site code */
// Writes document properties into the marketing PDFs and PNG previews, so they
// show a title, author and description in Finder, Explorer and PDF readers.
// Used by the flyer and business card render scripts.
const fs = require("fs");
const zlib = require("zlib");
const { PDFDocument } = require("pdf-lib");

const AUTHOR = "All Trips Considered";
const SITE = "https://esim.alltripsconsidered.com";
const SUBJECT = `Travel eSIMs for 160+ countries and territories. ${SITE}`;
const KEYWORDS = [
  "travel eSIM",
  "eSIM",
  "All Trips Considered",
  "esim.alltripsconsidered.com",
];

/** Sets the title, author, subject and keywords of a PDF, keeping its pages as they are. */
async function setPdfProps(file, title) {
  const doc = await PDFDocument.load(fs.readFileSync(file), {
    updateMetadata: false,
  });
  doc.setTitle(title, { showInWindowTitleBar: true });
  doc.setAuthor(AUTHOR);
  doc.setSubject(SUBJECT);
  doc.setKeywords(KEYWORDS);
  doc.setCreator(AUTHOR);
  doc.setLanguage("en-US");
  fs.writeFileSync(file, await doc.save({ useObjectStreams: false }));
}

function chunk(type, data) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, "latin1");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(
    zlib.crc32(Buffer.concat([head.subarray(4), data])) >>> 0,
    0,
  );
  return Buffer.concat([head, data, crc]);
}

const text = (key, value) =>
  chunk("tEXt", Buffer.from(`${key}\0${value}`, "latin1"));

/**
 * Adds Title, Author, Description and Source text to a PNG, and its print
 * resolution, so it opens at the right physical size. Any older copies of
 * these chunks are replaced.
 */
function setPngProps(file, title, dpi) {
  const png = fs.readFileSync(file);
  const sig = png.subarray(0, 8);
  const kept = [];
  for (let i = 8; i < png.length; ) {
    const len = png.readUInt32BE(i);
    const type = png.toString("latin1", i + 4, i + 8);
    const end = i + 12 + len;
    if (type !== "tEXt" && type !== "pHYs") kept.push(png.subarray(i, end));
    i = end;
  }
  const ppm = Math.round(dpi / 0.0254);
  const phys = Buffer.alloc(9);
  phys.writeUInt32BE(ppm, 0);
  phys.writeUInt32BE(ppm, 4);
  phys.writeUInt8(1, 8); // unit: meters
  const added = [
    chunk("pHYs", phys),
    text("Title", title),
    text("Author", AUTHOR),
    text("Description", SUBJECT),
    text("Source", SITE),
  ];
  // IHDR must stay first, so the new chunks go right after it.
  fs.writeFileSync(
    file,
    Buffer.concat([sig, kept[0], ...added, ...kept.slice(1)]),
  );
}

module.exports = { setPdfProps, setPngProps };
