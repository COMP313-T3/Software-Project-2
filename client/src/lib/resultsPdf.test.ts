import { describe, expect, it } from "vitest";
import { DEFAULT_CHOICE } from "./resultsFiles.ts";
import { detailLines, fitted, layoutResultsPdf, paintPdfPage, pdfText, resultsPdf, textWidth, type PdfPage } from "./resultsPdf.ts";
import { crowdedResultsFixture, fakeCanvas, finalResultsFixture } from "../test/finalResultsFixtures.ts";

const CREATED = new Date("2026-12-15T21:00:00Z");
const DOWNLOADED = "Dec 15, 2026, 4:00\u202fp.m.";
/** The file as text: everything in it is ASCII except the logo's JPEG, and the binary marker after the header. */
const read = (bytes: Uint8Array) => Array.from(bytes, byte => String.fromCharCode(byte)).join("");
const texts = (page: PdfPage) => page.ops.flatMap(op => op.kind === "text" ? [op.text] : []);

describe("US-037 the PDF file", () => {
  it("is a PDF 1.4 file whose cross-reference table points at every object", () => {
    const file = read(resultsPdf(finalResultsFixture(), DEFAULT_CHOICE, { downloadedAt: DOWNLOADED, createdAt: CREATED }));
    expect(file.startsWith("%PDF-1.4\n%")).toBe(true);
    expect(file.endsWith("%%EOF\n")).toBe(true);
    const xref = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(file)?.[1]);
    expect(file.slice(xref, xref + 4)).toBe("xref");
    const entries = file.slice(xref).split("\n").slice(3).filter(line => / 00000 n $/.test(line));
    expect(entries.length).toBeGreaterThan(5);
    entries.forEach((line, index) => expect(file.slice(Number(line.slice(0, 10)))).toMatch(new RegExp(`^${index + 1} 0 obj\\n`)));
    expect(file).toContain("/Type /Pages /Kids [6 0 R] /Count 1");
    expect(file).toContain("/Title (Brian Boulder Open final results) /Creator (TopSend) /CreationDate (D:20261215210000Z)");
  });

  it("writes the competition, every division's standings and the page number as text", () => {
    const file = read(resultsPdf(finalResultsFixture(), DEFAULT_CHOICE, { downloadedAt: DOWNLOADED, createdAt: CREATED }));
    for (const text of ["Brian Boulder Open", "Open", "Youth", "Ada Climber", "Ben Sender", "Cara Climber", "Dev Young", "Attempts to tops", "tied", "Page 1 of 1"]) {
      expect(file).toContain(`(${text}) Tj`);
    }
    expect(file).toContain("(Official results from TopSend \\267 Downloaded Dec 15, 2026, 4:00 p.m.) Tj");
    expect(file).toContain("(Brian Test Gym \\267 270 Spadina Ave, Toronto, ON) Tj");
  });

  it("lists the details of the competition the sheet is for", () => {
    expect(detailLines(finalResultsFixture()).map(line => line.replace(/\u202f/g, " "))).toEqual([
      "Nov 5, 2026, 10:00 a.m. to 4:00 p.m. \u00b7 3 problems",
      "Brian Test Gym \u00b7 270 Spadina Ave, Toronto, ON",
      "Ranked within each division. 20% off for each failed attempt, up to 5 attempts. Equal totals share a place.",
    ]);
  });

  it("leaves out the extra columns and the details when they aren't chosen", () => {
    const [page] = layoutResultsPdf(finalResultsFixture(), { ...DEFAULT_CHOICE, metrics: false, details: false }, DOWNLOADED);
    expect(texts(page)).toEqual(expect.arrayContaining(["Position", "Climber", "Points"]));
    expect(texts(page)).not.toEqual(expect.arrayContaining(["Sends"]));
    expect(texts(page).join(" ")).not.toContain("Spadina");
  });

  it("continues a long division on the next pages under its name, with every page numbered", () => {
    const pages = layoutResultsPdf(crowdedResultsFixture(90), DEFAULT_CHOICE, DOWNLOADED);
    expect(pages.length).toBe(3);
    pages.forEach((page, index) => expect(texts(page)).toContain(`Page ${index + 1} of 3`));
    expect(texts(pages[1])).toContain("Open (continued)");
    const names = pages.flatMap(texts).filter(text => text.startsWith("Climber "));
    expect(names).toHaveLength(90);
    expect(new Set(names).size).toBe(90);
    for (const page of pages) for (const op of page.ops) if (op.kind === "text" && op.text.startsWith("Climber ")) expect(op.y).toBeGreaterThan(60);
  });

  it("says when a chosen division had nobody competing", () => {
    const results = finalResultsFixture();
    results.divisions.push({ _id: "beginner", name: "Beginner", climberCount: 0, standings: [] });
    expect(texts(layoutResultsPdf(results, { ...DEFAULT_CHOICE, divisionId: "beginner" }, DOWNLOADED)[0])).toContain("No Climbers competed in this division.");
  });

  it("draws the logo when there is one, and the TopSend name in its place when there isn't", () => {
    const logo = { jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), width: 317, height: 104 };
    const withLogo = read(resultsPdf(finalResultsFixture(), DEFAULT_CHOICE, { downloadedAt: DOWNLOADED, createdAt: CREATED, logo }));
    expect(withLogo).toContain("/Subtype /Image /Width 317 /Height 104 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length 4");
    expect(withLogo).toContain("/Logo Do");
    const without = read(resultsPdf(finalResultsFixture(), DEFAULT_CHOICE, { downloadedAt: DOWNLOADED, createdAt: CREATED }));
    expect(without).not.toContain("/Logo Do");
    expect(without).toContain("(TopSend) Tj");
  });

  it("escapes parentheses and backslashes, and writes accented letters in the PDF's own encoding", () => {
    const results = finalResultsFixture();
    results.divisions[0].standings[0].climber = { firstName: "Zoë (Z)", lastName: "Déjà\\Vu" };
    const file = read(resultsPdf(results, DEFAULT_CHOICE, { downloadedAt: DOWNLOADED, createdAt: CREATED }));
    expect(file).toContain("(Zo\\353 \\(Z\\) D\\351j\\340\\\\Vu) Tj");
  });
});

describe("US-037 text in a standard PDF font", () => {
  it("keeps what Helvetica has, drops accents it hasn't, and marks anything else", () => {
    expect(pdfText("Zoë François")).toBe("Zoë François");
    expect(pdfText("Łukasz Šimon Ćirić")).toBe("Lukasz Šimon Ciric");
    expect(pdfText("王芳 Li")).toBe("?? Li");
    expect(pdfText("4:00\u202fp.m.")).toBe("4:00 p.m.");
  });

  it("measures text with Helvetica's widths, and cuts a long name to fit with an ellipsis", () => {
    expect(textWidth("0000", 10)).toBeCloseTo(22.24);
    expect(textWidth("W", 10, true)).toBeCloseTo(9.44);
    const name = "Bartholomew Alexander Montgomery-Wellington";
    const cut = fitted(name, 100, 9.5);
    expect(cut.endsWith("…")).toBe(true);
    expect(textWidth(cut, 9.5)).toBeLessThanOrEqual(100);
    expect(fitted("Ada", 100, 9.5)).toBe("Ada");
  });
});

describe("US-037 the PDF preview", () => {
  it("paints the same text as the file, at the preview's scale", () => {
    const { context, texts: painted, images } = fakeCanvas();
    const [page] = layoutResultsPdf(finalResultsFixture(), DEFAULT_CHOICE, DOWNLOADED);
    const logo = {} as CanvasImageSource;
    paintPdfPage(context, page, 1.5, logo);
    expect(painted).toEqual(expect.arrayContaining(["Brian Boulder Open", "Ada Climber", "Page 1 of 1"]));
    expect(painted.join("")).toContain("FINAL RESULTS");
    expect(images).toEqual([logo]);
  });
});
