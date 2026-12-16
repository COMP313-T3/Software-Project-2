import { formatCalendarDate, formatTimeRange } from "./dateFormat.ts";
import { finalClimberName, type FinalDivision, type FinalResults, type FinalStanding } from "./finalResultsApi.ts";
import { chosenDivisions, type ResultsChoice } from "./resultsFiles.ts";

/**
 * US-037: the final results sheet as a PDF. The layout is a list of drawing steps in points, so the
 * same pages are written to the PDF and painted for the preview. The PDF uses Helvetica, one of the
 * fonts every PDF reader has, so nothing has to be embedded but the logo.
 */
export const PAGE = { width: 612, height: 792 } as const;

export type PdfColor = readonly [number, number, number];
export type PdfOp =
  | { kind: "text"; x: number; y: number; text: string; size: number; bold: boolean; color: PdfColor; spacing?: number }
  | { kind: "rect"; x: number; y: number; width: number; height: number; color: PdfColor }
  | { kind: "line"; x1: number; y1: number; x2: number; y2: number; width: number; color: PdfColor }
  | { kind: "logo"; x: number; y: number; width: number; height: number };
export interface PdfPage { ops: PdfOp[] }
/** The TopSend logo as a JPEG on the dark band's color, with its size in pixels. */
export interface PdfLogo { jpeg: Uint8Array; width: number; height: number }

const INK: PdfColor = [29, 25, 21], MUTED: PdfColor = [98, 92, 82], RULE: PdfColor = [227, 224, 217];
const NIGHT: PdfColor = [23, 17, 13], SUMMIT: PdfColor = [253, 201, 20], PAPER: PdfColor = [239, 230, 216];
const MARGIN = 48, RIGHT = PAGE.width - MARGIN, BAND = 52, BOTTOM = 66, ROW = 17;
export const LOGO_RATIO = 317 / 104;

/** Helvetica and Helvetica-Bold advance widths, in thousandths of the font size, for WinAnsi codes 32 to 255. */
const REGULAR = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,0,556,0,222,556,333,1000,556,556,333,1000,667,333,1000,0,611,0,0,222,222,333,333,350,556,1000,333,1000,500,333,944,0,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500];
const BOLD = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,0,556,0,278,556,500,1000,556,556,333,1000,667,333,1000,0,611,0,0,278,278,500,500,350,556,1000,333,1000,556,333,944,0,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556];

/** WinAnsiEncoding: the characters a standard PDF font can show, and their codes. */
const WIN_ANSI = new Map<string, number>();
for (let code = 32; code < 127; code += 1) WIN_ANSI.set(String.fromCharCode(code), code);
[0x20ac, 0, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6, 0x2030, 0x0160, 0x2039, 0x0152, 0, 0x017d, 0,
  0, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x02dc, 0x2122, 0x0161, 0x203a, 0x0153, 0, 0x017e, 0x0178]
  .forEach((point, index) => { if (point) WIN_ANSI.set(String.fromCodePoint(point), 0x80 + index); });
for (let code = 0xa0; code <= 0xff; code += 1) WIN_ANSI.set(String.fromCharCode(code), code);
/** Letters with a stroke instead of an accent, which Helvetica doesn't have, written without the stroke. */
const PLAIN: Record<string, string> = { "Ł": "L", "ł": "l", "Đ": "D", "đ": "d", "ı": "i", "Ħ": "H", "ħ": "h" };

/**
 * Text a standard PDF font can show. An accent outside WinAnsi is dropped, as in a name with a
 * letter Helvetica doesn't have, and anything else becomes a question mark, so a name never breaks
 * the file. Narrow and no-break spaces, which dates are formatted with, become plain spaces.
 */
export function pdfText(value: string): string {
  return [...value.normalize("NFC").replace(/[\u00a0\u2007\u2009\u202f]/g, " ")].map(character => {
    if (WIN_ANSI.has(character)) return character;
    const plain = PLAIN[character] ?? character.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
    return [...plain].every(part => WIN_ANSI.has(part)) && plain ? plain : "?";
  }).join("");
}

export function textWidth(text: string, size: number, bold = false, spacing = 0): number {
  const widths = bold ? BOLD : REGULAR;
  let total = 0;
  for (const character of text) total += widths[(WIN_ANSI.get(character) ?? 63) - 32] ?? 556;
  return total * size / 1000 + spacing * [...text].length;
}

/** The text cut to fit a width, ending with an ellipsis when it was cut. */
export function fitted(text: string, width: number, size: number, bold = false): string {
  if (textWidth(text, size, bold) <= width) return text;
  const characters = [...text];
  while (characters.length && textWidth(characters.join("").trimEnd() + "…", size, bold) > width) characters.pop();
  return characters.join("").trimEnd() + "…";
}

interface Column { label: string; edge: number; align: "left" | "right"; value: (entry: FinalStanding) => string }

function columnsFor(metrics: boolean): { columns: Column[]; nameWidth: number } {
  const position: Column = { label: "Position", edge: MARGIN, align: "left", value: entry => String(entry.rank) };
  const climber: Column = { label: "Climber", edge: MARGIN + 56, align: "left", value: entry => pdfText(finalClimberName(entry)) };
  const points = (edge: number): Column => ({ label: "Points", edge, align: "right", value: entry => String(entry.totalScore) });
  if (!metrics) return { columns: [position, climber, points(RIGHT)], nameWidth: RIGHT - MARGIN - 56 - 64 };
  return {
    columns: [position, climber, points(MARGIN + 330),
      { label: "Sends", edge: MARGIN + 385, align: "right", value: entry => String(entry.sends) },
      { label: "Flashes", edge: MARGIN + 440, align: "right", value: entry => String(entry.flashes) },
      { label: "Attempts to tops", edge: RIGHT, align: "right", value: entry => String(entry.attemptsToTops) }],
    nameWidth: 330 - 56 - 46,
  };
}

/** The competition's date and times, gym and address, and how it was ranked, for the sheet's heading. */
export function detailLines(results: FinalResults): string[] {
  const { competition, scoring, routeCount } = results;
  const times = formatTimeRange(competition.startTime, competition.endTime);
  const when = [formatCalendarDate(competition.date) + (times ? `, ${times}` : ""), `${routeCount} ${routeCount === 1 ? "problem" : "problems"}`].join(" · ");
  const where = [competition.gym?.name, competition.location.trim()].filter(Boolean).join(" · ");
  const rule = scoring ? ` ${scoring.label.replace(/\.?$/, ".")}` : "";
  return [when, where, `Ranked within each division.${rule} Equal totals share a place.`].filter(Boolean);
}

/**
 * The pages of the results sheet: a dark band with the logo on every page, the competition's name
 * and, when chosen, its details, then each chosen division's standings. A division that doesn't fit
 * continues on the next page under its name again, and every page ends with its number.
 */
export function layoutResultsPdf(results: FinalResults, choice: ResultsChoice, downloadedAt: string): PdfPage[] {
  const pages: PdfOp[][] = [];
  const { columns, nameWidth } = columnsFor(choice.metrics);
  let ops: PdfOp[] = [];
  let y = 0;
  const text = (x: number, baseline: number, value: string, size: number, bold: boolean, color: PdfColor, spacing?: number) =>
    ops.push({ kind: "text", x, y: baseline, text: value, size, bold, color, ...(spacing ? { spacing } : {}) });
  const rightText = (edge: number, baseline: number, value: string, size: number, bold: boolean, color: PdfColor, spacing = 0) =>
    text(edge - textWidth(value, size, bold, spacing) + spacing, baseline, value, size, bold, color, spacing);

  function newPage() {
    ops = [];
    pages.push(ops);
    ops.push({ kind: "rect", x: 0, y: PAGE.height - BAND, width: PAGE.width, height: BAND, color: NIGHT });
    ops.push({ kind: "logo", x: MARGIN, y: PAGE.height - BAND / 2 - 11, width: 22 * LOGO_RATIO, height: 22 });
    rightText(RIGHT, PAGE.height - BAND / 2 - 3, "FINAL RESULTS", 8.5, true, SUMMIT, 1.3);
    y = PAGE.height - BAND - 12;
  }
  function heading(division: FinalDivision, continued: boolean) {
    y -= continued ? 18 : 22;
    const count = `${division.climberCount} ${division.climberCount === 1 ? "Climber" : "Climbers"}`;
    text(MARGIN, y, fitted(pdfText(division.name) + (continued ? " (continued)" : ""), RIGHT - MARGIN - 80, 11.5, true), 11.5, true, INK);
    rightText(RIGHT, y, count, 8.5, false, MUTED);
    ops.push({ kind: "line", x1: MARGIN, y1: y - 5, x2: RIGHT, y2: y - 5, width: 1, color: INK });
    if (!division.standings.length) return;
    y -= 17;
    for (const column of columns) {
      if (column.align === "left") text(column.edge, y, column.label, 7.5, false, MUTED);
      else rightText(column.edge, y, column.label, 7.5, false, MUTED);
    }
  }
  function row(entry: FinalStanding) {
    y -= ROW;
    for (const column of columns) {
      const value = column.label === "Climber" ? fitted(column.value(entry), nameWidth, 9.5) : column.value(entry);
      const bold = column.label === "Position" || column.label === "Points";
      if (column.align === "left") text(column.edge, y, value, 9.5, bold, INK);
      else rightText(column.edge, y, value, 9.5, bold, INK);
      if (column.label === "Position" && entry.tied) text(column.edge + textWidth(value, 9.5, true) + 3, y, "tied", 7, false, MUTED);
    }
    ops.push({ kind: "line", x1: MARGIN, y1: y - 6, x2: RIGHT, y2: y - 6, width: 0.5, color: RULE });
  }

  newPage();
  y -= 26;
  text(MARGIN, y, fitted(pdfText(results.competition.name), RIGHT - MARGIN, 19, true), 19, true, INK);
  if (choice.details) {
    y -= 6;
    for (const line of detailLines(results)) {
      y -= 13;
      text(MARGIN, y, fitted(pdfText(line), RIGHT - MARGIN, 9.5), 9.5, false, MUTED);
    }
  }
  const divisions = chosenDivisions(results, choice.divisionId);
  if (!divisions.length) {
    y -= 30;
    text(MARGIN, y, "This competition has no divisions, so it has no rankings.", 9.5, false, MUTED);
  }
  for (const division of divisions) {
    const room = 22 + 17 + Math.min(Math.max(division.standings.length, 1), 2) * ROW;
    if (y - room < BOTTOM) newPage();
    heading(division, false);
    if (!division.standings.length) {
      y -= 18;
      text(MARGIN, y, "No Climbers competed in this division.", 9, false, MUTED);
      continue;
    }
    for (const entry of division.standings) {
      if (y - ROW < BOTTOM) {
        newPage();
        heading(division, true);
      }
      row(entry);
    }
  }
  pages.forEach((page, index) => {
    page.push({ kind: "line", x1: MARGIN, y1: 46, x2: RIGHT, y2: 46, width: 0.5, color: RULE });
    page.push({ kind: "text", x: MARGIN, y: 32, text: pdfText(`Official results from TopSend · Downloaded ${downloadedAt}`), size: 7.5, bold: false, color: MUTED });
    const number = `Page ${index + 1} of ${pages.length}`;
    page.push({ kind: "text", x: RIGHT - textWidth(number, 7.5), y: 32, text: number, size: 7.5, bold: false, color: MUTED });
  });
  return pages.map(page => ({ ops: page }));
}

const number = (value: number) => String(Math.round(value * 100) / 100);
const fill = (color: PdfColor) => color.map(part => number(part / 255)).join(" ");

/** A PDF string literal: parentheses and backslashes escaped, and codes above 127 as octal. */
function pdfString(value: string): string {
  let out = "(";
  for (const character of value) {
    const code = WIN_ANSI.get(character) ?? 63;
    if (code === 40 || code === 41 || code === 92) out += "\\" + character;
    else if (code < 128) out += character;
    else out += "\\" + code.toString(8).padStart(3, "0");
  }
  return out + ")";
}

function contentStream(page: PdfPage, logo: boolean): string {
  return page.ops.map(op => {
    switch (op.kind) {
      case "rect": return `q ${fill(op.color)} rg ${number(op.x)} ${number(op.y)} ${number(op.width)} ${number(op.height)} re f Q`;
      case "line": return `q ${fill(op.color)} RG ${number(op.width)} w ${number(op.x1)} ${number(op.y1)} m ${number(op.x2)} ${number(op.y2)} l S Q`;
      case "logo": return logo
        ? `q ${number(op.width)} 0 0 ${number(op.height)} ${number(op.x)} ${number(op.y)} cm /Logo Do Q`
        : `q ${fill(PAPER)} rg BT /F2 15 Tf ${number(op.x)} ${number(op.y + 5)} Td (TopSend) Tj ET Q`;
      case "text": return `q ${fill(op.color)} rg BT /${op.bold ? "F2" : "F1"} ${number(op.size)} Tf ${number(op.spacing ?? 0)} Tc ${number(op.x)} ${number(op.y)} Td ${pdfString(op.text)} Tj ET Q`;
    }
  }).join("\n");
}

/** PDF dates are written D:YYYYMMDDHHmmSS, here in UTC. */
function pdfDate(date: Date): string {
  return "D:" + date.toISOString().replace(/[-:T]/g, "").slice(0, 14) + "Z";
}

/**
 * Writes the pages as a PDF 1.4 file: the catalog, the page tree, the two Helvetica fonts, the
 * document information, the logo when there is one, and each page with its content, followed by
 * the cross-reference table of every object's byte offset.
 */
export function writeResultsPdf(pages: PdfPage[], { title, createdAt, logo }: { title: string; createdAt: Date; logo?: PdfLogo | null }): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const add = (part: string | Uint8Array) => {
    const bytes = typeof part === "string" ? encoder.encode(part) : part;
    chunks.push(bytes);
    length += bytes.length;
  };
  const object = (id: number, ...parts: (string | Uint8Array)[]) => {
    offsets[id] = length;
    add(`${id} 0 obj\n`);
    parts.forEach(add);
    add("\nendobj\n");
  };
  const firstPage = logo ? 7 : 6;
  const pageIds = pages.map((_, index) => firstPage + index * 2);

  add(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(2, `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`);
  object(3, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  object(4, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  object(5, `<< /Title ${pdfString(pdfText(title))} /Creator (TopSend) /CreationDate (${pdfDate(createdAt)}) >>`);
  if (logo) {
    object(6, `<< /Type /XObject /Subtype /Image /Width ${logo.width} /Height ${logo.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logo.jpeg.length} >>\nstream\n`, logo.jpeg, "\nendstream");
  }
  const resources = `/Resources << /Font << /F1 3 0 R /F2 4 0 R >>${logo ? " /XObject << /Logo 6 0 R >>" : ""} >>`;
  pages.forEach((page, index) => {
    const id = pageIds[index];
    const content = encoder.encode(contentStream(page, Boolean(logo)));
    object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE.width} ${PAGE.height}] ${resources} /Contents ${id + 1} 0 R >>`);
    object(id + 1, `<< /Length ${content.length} >>\nstream\n`, content, "\nendstream");
  });
  const size = firstPage + pages.length * 2;
  const xref = length;
  add(`xref\n0 ${size}\n0000000000 65535 f \n`);
  for (let id = 1; id < size; id += 1) add(`${String(offsets[id] ?? 0).padStart(10, "0")} 00000 ${offsets[id] === undefined ? "f" : "n"} \n`);
  add(`trailer\n<< /Size ${size} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  const file = new Uint8Array(length);
  let at = 0;
  for (const chunk of chunks) {
    file.set(chunk, at);
    at += chunk.length;
  }
  return file;
}

/** The whole PDF for a choice of divisions and columns. */
export function resultsPdf(results: FinalResults, choice: ResultsChoice, { downloadedAt, createdAt, logo }: { downloadedAt: string; createdAt: Date; logo?: PdfLogo | null }): Uint8Array<ArrayBuffer> {
  return writeResultsPdf(layoutResultsPdf(results, choice, downloadedAt), { title: `${results.competition.name} final results`, createdAt, logo });
}

/**
 * Paints one page for the preview, from the same steps the PDF is written from. Helvetica, Arial
 * and Liberation Sans have the same character widths, so the preview lines up with the file.
 */
export function paintPdfPage(context: CanvasRenderingContext2D, page: PdfPage, scale: number, logo: CanvasImageSource | null): void {
  const top = (y: number) => (PAGE.height - y) * scale;
  const color = (value: PdfColor) => `rgb(${value.join(",")})`;
  context.save();
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, PAGE.width * scale, PAGE.height * scale);
  for (const op of page.ops) {
    if (op.kind === "rect") {
      context.fillStyle = color(op.color);
      context.fillRect(op.x * scale, top(op.y + op.height), op.width * scale, op.height * scale);
    } else if (op.kind === "line") {
      context.strokeStyle = color(op.color);
      context.lineWidth = op.width * scale;
      context.beginPath();
      context.moveTo(op.x1 * scale, top(op.y1));
      context.lineTo(op.x2 * scale, top(op.y2));
      context.stroke();
    } else if (op.kind === "logo") {
      if (logo) context.drawImage(logo, op.x * scale, top(op.y + op.height), op.width * scale, op.height * scale);
    } else {
      context.fillStyle = color(op.color);
      context.font = `${op.bold ? 700 : 400} ${op.size * scale}px Helvetica, Arial, "Liberation Sans", sans-serif`;
      context.textBaseline = "alphabetic";
      let x = op.x;
      for (const character of op.spacing ? [...op.text] : [op.text]) {
        context.fillText(character, x * scale, top(op.y));
        x += textWidth(character, op.size, op.bold, op.spacing ?? 0);
      }
    }
  }
  context.restore();
}
