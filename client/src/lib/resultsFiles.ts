import { finalClimberName, type FinalDivision, type FinalResults } from "./finalResultsApi.ts";

/** US-037: the three files a Gym Admin can download from the final rankings. */
export type ResultsFormat = "pdf" | "csv" | "png";
export interface ResultsChoice {
  format: ResultsFormat;
  /** One division, or "" for every division. */
  divisionId: string;
  /** Sends, flashes and attempts to tops, in the PDF and the CSV. */
  metrics: boolean;
  /** The gym, date, times, address and scoring format, in the PDF. */
  details: boolean;
}
export const DEFAULT_CHOICE: ResultsChoice = { format: "pdf", divisionId: "", metrics: true, details: true };

export const FORMATS: Record<ResultsFormat, { label: string; note: string; extension: string; action: string; type: string }> = {
  pdf: { label: "PDF document", note: "A print-ready results sheet with every chosen division.", extension: "pdf", action: "Download PDF", type: "application/pdf" },
  csv: { label: "Spreadsheet (CSV)", note: "One row per Climber. Opens in Excel or Google Sheets.", extension: "csv", action: "Download CSV", type: "text/csv;charset=utf-8" },
  png: { label: "Image (PNG)", note: "A results picture to share or post at the gym.", extension: "png", action: "Download image", type: "image/png" },
};

export function chosenDivisions(results: FinalResults, divisionId: string): FinalDivision[] {
  return divisionId ? results.divisions.filter(division => division._id === divisionId) : results.divisions;
}

/** A name as plain lowercase words joined by hyphens, with accents dropped, for a file name. */
function slug(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/** Named after the competition, and the division when only one is chosen, such as fall-classic-2026-youth-final-results.csv. */
export function resultsFileName(results: FinalResults, choice: Pick<ResultsChoice, "format" | "divisionId">): string {
  const division = choice.divisionId ? results.divisions.find(item => item._id === choice.divisionId) : undefined;
  const name = [slug(results.competition.name) || "competition", division ? slug(division.name) : ""].filter(Boolean).join("-");
  return `${name}-final-results.${FORMATS[choice.format].extension}`;
}

/**
 * One cell of the CSV. A spreadsheet runs a cell that starts with =, +, -, @, a tab or a carriage
 * return as a formula, and a Climber chooses their own name, so such a cell is written as text.
 */
export function csvCell(value: string | number): string {
  if (typeof value === "number") return String(value);
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function csvColumns(metrics: boolean): string[] {
  return ["Division", "Position", "Climber", "Points", ...(metrics ? ["Sends", "Flashes", "Attempts to tops"] : [])];
}

export function csvRows(results: FinalResults, choice: Pick<ResultsChoice, "divisionId" | "metrics">): (string | number)[][] {
  return chosenDivisions(results, choice.divisionId).flatMap(division => division.standings.map(entry => [
    division.name, entry.rank, finalClimberName(entry), entry.totalScore,
    ...(choice.metrics ? [entry.sends, entry.flashes, entry.attemptsToTops] : []),
  ]));
}

/** RFC 4180 lines, with a byte order mark so Excel reads the names as UTF-8. */
export function resultsCsv(results: FinalResults, choice: Pick<ResultsChoice, "divisionId" | "metrics">): string {
  const lines = [csvColumns(choice.metrics), ...csvRows(results, choice)].map(row => row.map(csvCell).join(","));
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

/** Hands the browser a file to save. The address is released once the download has had time to start. */
export function saveFile(contents: Blob, fileName: string): void {
  const url = URL.createObjectURL(contents);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.rel = "noopener";
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
