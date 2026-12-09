import { inflateSync } from "node:zlib";
import { PDFDocument, StandardFonts, type PDFFont } from "pdf-lib";

export type PdfScene = {
  actTitle: string;
  title: string;
  locations: string[];
  characters: string[];
  lines: string[];
  notes: string[];
};

export function scenePlainText(showTitle: string, scene: PdfScene) {
  return [
    showTitle,
    scene.actTitle,
    scene.title,
    scene.locations.length ? `Locations: ${scene.locations.join(", ")}` : "",
    scene.characters.length ? `Characters: ${scene.characters.join(", ")}` : "",
    ...scene.lines,
    "Production notes",
    ...scene.notes,
  ]
    .filter((line) => line.length > 0)
    .join("\n");
}

export function scriptPlainText(showTitle: string, scenes: PdfScene[]) {
  return scenes.map((scene) => scenePlainText(showTitle, scene)).join("\n\n");
}

async function drawText(title: string, body: string) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pageWidth = 390;
  const pageHeight = 640;
  const margin = 36;
  const size = 12;
  const leading = 16;
  let page = doc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;
  const write = (line: string, heading = false) => {
    const fontSize = heading ? 16 : size;
    const chunks = wrap(line, font, fontSize, pageWidth - margin * 2);
    for (const chunk of chunks.length ? chunks : [""]) {
      if (y < margin) {
        page = doc.addPage([pageWidth, pageHeight]);
        y = pageHeight - margin;
      }
      page.drawText(chunk, { x: margin, y, size: fontSize, font });
      y -= heading ? 22 : leading;
    }
  };
  write(title, true);
  for (const line of body.split("\n")) write(line);
  return doc.save({ useObjectStreams: false });
}

function wrap(line: string, font: PDFFont, size: number, width: number) {
  const words = line.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) > width && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function renderScenePdf(showTitle: string, scene: PdfScene) {
  return drawText(scene.title, scenePlainText(showTitle, scene));
}

export async function renderScriptPdf(showTitle: string, scenes: PdfScene[]) {
  return drawText(showTitle, scriptPlainText(showTitle, scenes));
}

export function pdfPlainText(bytes: Uint8Array) {
  const raw = Buffer.from(bytes);
  const parts: string[] = [];
  const startMark = Buffer.from("stream\n");
  const endMark = Buffer.from("\nendstream");
  let cursor = 0;
  while (cursor < raw.length) {
    const start = raw.indexOf(startMark, cursor);
    if (start < 0) break;
    const end = raw.indexOf(endMark, start);
    if (end < 0) break;
    const slice = raw.subarray(start + startMark.length, end);
    try {
      parts.push(inflateSync(slice).toString("latin1"));
    } catch {
      parts.push(slice.toString("latin1"));
    }
    cursor = end + endMark.length;
  }
  return parts
    .join("\n")
    .replace(/<([0-9A-Fa-f]+)>/g, (token, hex: string) => (hex.length % 2 === 0 ? Buffer.from(hex, "hex").toString("latin1") : token));
}

export function pdfFilename(title: string) {
  const safe = title.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "") || "script";
  return `${safe}.pdf`;
}
