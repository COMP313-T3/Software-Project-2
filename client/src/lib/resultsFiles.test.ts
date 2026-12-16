import { afterEach, describe, expect, it, vi } from "vitest";
import { csvCell, DEFAULT_CHOICE, resultsCsv, resultsFileName, saveFile } from "./resultsFiles.ts";
import { finalResultsFixture } from "../test/finalResultsFixtures.ts";
import { BOARD_DIVISION } from "../test/leaderboardFixtures.ts";

afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

describe("US-037 the CSV of the final results", () => {
  it("has one row per ranked Climber, in the server's order, with shared positions as they are", () => {
    const csv = resultsCsv(finalResultsFixture(), DEFAULT_CHOICE);
    expect(csv.startsWith("\ufeff")).toBe(true);
    expect(csv.slice(1).split("\r\n")).toEqual([
      "Division,Position,Climber,Points,Sends,Flashes,Attempts to tops",
      "Open,1,Ada Climber,180,2,1,4",
      "Open,2,Ben Sender,80,1,1,4",
      "Open,2,Cara Climber,80,1,1,4",
      "Youth,1,Dev Young,120,1,1,4",
      "",
    ]);
  });

  it("leaves out sends, flashes and attempts to tops when they aren't chosen, and keeps one division", () => {
    const csv = resultsCsv(finalResultsFixture(), { ...DEFAULT_CHOICE, metrics: false, divisionId: "youth" });
    expect(csv.slice(1).split("\r\n")).toEqual(["Division,Position,Climber,Points", "Youth,1,Dev Young,120", ""]);
  });

  it("quotes commas, quotes and line breaks, and keeps a name from running as a spreadsheet formula", () => {
    expect(csvCell("Smith, Jo")).toBe('"Smith, Jo"');
    expect(csvCell('Jo "Crimp" Smith')).toBe('"Jo ""Crimp"" Smith"');
    expect(csvCell("Two\nLines")).toBe('"Two\nLines"');
    expect(csvCell("=HYPERLINK(\"http://example.com\")")).toBe("\"'=HYPERLINK(\"\"http://example.com\"\")\"");
    for (const start of ["+1", "-1", "@SUM(A1)", "\tTab", "\rReturn"]) expect(csvCell(start).replace(/^"/, "").startsWith("'")).toBe(true);
    expect(csvCell(42)).toBe("42");
    const results = finalResultsFixture();
    results.divisions[0].standings[0].climber = { firstName: "=cmd|' /C calc'!A0", lastName: null };
    expect(resultsCsv(results, DEFAULT_CHOICE)).toContain("Open,1,'=cmd|' /C calc'!A0,180");
  });
});

describe("US-037 file names", () => {
  it("names the file after the competition, and the division when only one is chosen", () => {
    const results = finalResultsFixture();
    expect(resultsFileName(results, { format: "pdf", divisionId: "" })).toBe("brian-boulder-open-final-results.pdf");
    expect(resultsFileName(results, { format: "csv", divisionId: BOARD_DIVISION })).toBe("brian-boulder-open-open-final-results.csv");
    expect(resultsFileName(results, { format: "png", divisionId: "youth" })).toBe("brian-boulder-open-youth-final-results.png");
  });

  it("drops accents and symbols, and still has a name when nothing readable is left", () => {
    const results = finalResultsFixture();
    results.competition.name = "Coupe d'Été 2026: Finale!";
    expect(resultsFileName(results, { format: "pdf", divisionId: "" })).toBe("coupe-d-ete-2026-finale-final-results.pdf");
    results.competition.name = "攀岩赛";
    expect(resultsFileName(results, { format: "csv", divisionId: "" })).toBe("competition-final-results.csv");
  });
});

describe("US-037 saving the file", () => {
  it("hands the browser the file under its name, and releases it after the download starts", () => {
    vi.useFakeTimers();
    const create = vi.fn(() => "blob:results"), revoke = vi.fn();
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
    const clicked: HTMLAnchorElement[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function click(this: HTMLAnchorElement) { clicked.push(this); });
    const file = new Blob(["a,b"], { type: "text/csv" });

    saveFile(file, "results.csv");

    expect(create).toHaveBeenCalledWith(file);
    expect(clicked).toHaveLength(1);
    expect(clicked[0].download).toBe("results.csv");
    expect(clicked[0].href).toBe("blob:results");
    expect(clicked[0].isConnected).toBe(false);
    expect(revoke).not.toHaveBeenCalled();
    vi.advanceTimersByTime(30_000);
    expect(revoke).toHaveBeenCalledWith("blob:results");
  });
});
