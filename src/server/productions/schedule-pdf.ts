import { PDFDocument, StandardFonts } from "pdf-lib";
import type { ScheduleEvent } from "@/server/productions/schedule-service";

export async function renderSchedulePdf(events: ScheduleEvent[]) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pageWidth = 390;
  const pageHeight = 640;
  const margin = 36;
  let page = doc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;
  const write = (line: string, size = 12) => {
    if (y < margin) {
      page = doc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
    page.drawText(line.slice(0, 80), { x: margin, y, size, font });
    y -= size + 6;
  };
  write("Production schedule", 16);
  for (const event of events) {
    write(event.title, 14);
    write(`${event.kind} ${event.startsAt} ${event.location}`);
  }
  return doc.save({ useObjectStreams: false });
}
