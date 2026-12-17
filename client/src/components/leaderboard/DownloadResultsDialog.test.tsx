import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DownloadResultsDialog from "./DownloadResultsDialog.tsx";
import { ApiError } from "../../lib/apiClient.ts";
import { getFinalResults } from "../../lib/finalResultsApi.ts";
import { finalResultsFixture, installFakeCanvas } from "../../test/finalResultsFixtures.ts";
import { BOARD_COMPETITION as id } from "../../test/leaderboardFixtures.ts";
vi.mock("../../lib/finalResultsApi.ts", async original => ({ ...await original<typeof import("../../lib/finalResultsApi.ts")>(), getFinalResults: vi.fn() }));
vi.mock("../../lib/resultsAssets.ts", async original => ({ ...await original<typeof import("../../lib/resultsAssets.ts")>(), loadLogo: vi.fn(async () => null), fontsReady: vi.fn(async () => undefined) }));

let saved: { blob: Blob; name: string }[];
const onClose = vi.fn(), onDownloaded = vi.fn();
function openDialog() { return render(<DownloadResultsDialog competitionId={id} onClose={onClose} onDownloaded={onDownloaded} />); }
const ready = () => screen.findByRole("radio", { name: /PDF document/ });

beforeEach(() => {
  saved = [];
  installFakeCanvas();
  vi.mocked(getFinalResults).mockReset().mockResolvedValue(finalResultsFixture());
  const objects = new Map<string, Blob>();
  Object.assign(URL, { createObjectURL: vi.fn((blob: Blob) => { const url = `blob:${objects.size}`; objects.set(url, blob); return url; }), revokeObjectURL: vi.fn() });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function click(this: HTMLAnchorElement) { saved.push({ blob: objects.get(this.href)!, name: this.download }); });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); onClose.mockReset(); onDownloaded.mockReset(); });

describe("US-037 the Download final results dialog", () => {
  it("reads a Climber's final results when a Climber opens it", async () => {
    render(<DownloadResultsDialog competitionId={id} audience="climber" onClose={onClose} onDownloaded={onDownloaded} />);
    await ready();
    expect(getFinalResults).toHaveBeenCalledExactlyOnceWith(id, "climber", expect.any(AbortSignal));
  });

  it("reads the final results when it opens, and offers a PDF, a CSV or a picture with a preview", async () => {
    openDialog();
    expect(screen.getByRole("status").textContent).toBe("Loading the final results…");
    await ready();
    expect(getFinalResults).toHaveBeenCalledWith(id, "manage", expect.any(AbortSignal));
    expect(screen.getByRole("dialog", { name: "Download final results" })).toBeTruthy();
    expect(screen.getByText("Brian Boulder Open · Nov 5, 2026 · Brian Test Gym")).toBeTruthy();
    expect((screen.getByRole("radio", { name: /PDF document/ }) as HTMLInputElement).checked).toBe(true);
    expect(within(screen.getByLabelText("Divisions")).getAllByRole("option").map(option => option.textContent)).toEqual(["All divisions (4 Climbers)", "Open (3 Climbers)", "Youth (1 Climber)"]);
    expect(screen.getByText("brian-boulder-open-final-results.pdf")).toBeTruthy();
    expect(screen.getByText("Letter, 1 page")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Page 1 of 1 of the results sheet" })).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: "Sends, flashes and attempts to tops" })).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: "Gym, date, times, address and scoring format" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Download PDF" })).toBeTruthy();
  });

  it("downloads a CSV of the chosen division and says which file it was", async () => {
    openDialog(); await ready();
    fireEvent.click(screen.getByRole("radio", { name: /Spreadsheet \(CSV\)/ }));
    expect(screen.queryByRole("checkbox", { name: /Gym, date/ })).toBeNull();
    fireEvent.change(screen.getByLabelText("Divisions"), { target: { value: "youth" } });
    expect(screen.getByText("brian-boulder-open-youth-final-results.csv")).toBeTruthy();
    expect(screen.getByText("2 rows, 7 columns")).toBeTruthy();
    expect(within(screen.getByRole("table", { name: "First rows of the spreadsheet" })).getByText("Dev Young")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Download CSV" }));

    await waitFor(() => expect(onDownloaded).toHaveBeenCalledWith("brian-boulder-open-youth-final-results.csv"));
    expect(saved).toHaveLength(1);
    expect(saved[0].name).toBe("brian-boulder-open-youth-final-results.csv");
    expect(saved[0].blob.type).toBe("text/csv;charset=utf-8");
    expect([...new Uint8Array(await saved[0].blob.arrayBuffer()).slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(await saved[0].blob.text()).toBe("Division,Position,Climber,Points,Sends,Flashes,Attempts to tops\r\nYouth,1,Dev Young,120,1,1,4\r\n");
  });

  it("makes the PDF and the picture in the browser", async () => {
    openDialog(); await ready();
    fireEvent.click(screen.getByRole("button", { name: "Download PDF" }));
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0]).toMatchObject({ name: "brian-boulder-open-final-results.pdf" });
    expect(saved[0].blob.type).toBe("application/pdf");
    expect((await saved[0].blob.text()).startsWith("%PDF-1.4")).toBe(true);

    fireEvent.click(screen.getByRole("radio", { name: /Image \(PNG\)/ }));
    expect(screen.getByText("1080 x 1080 px")).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Include" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Download image" }));
    await waitFor(() => expect(saved).toHaveLength(2));
    expect(saved[1]).toMatchObject({ name: "brian-boulder-open-final-results.png" });
    expect(saved[1].blob.type).toBe("image/png");
  });

  it("explains a refusal from the server, and tries again", async () => {
    vi.mocked(getFinalResults).mockRejectedValueOnce(new ApiError(409, "COMPETITION_NOT_ENDED", "This competition ends on November 5, 2026 at 4:00 p.m. Its final results can be downloaded then."));
    openDialog();
    expect((await screen.findByRole("alert")).textContent).toContain("Its final results can be downloaded then.");
    expect((screen.getByRole("button", { name: "Download PDF" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await ready();
    expect(getFinalResults).toHaveBeenCalledTimes(2);
  });

  it("has nothing to download when nobody was ranked", async () => {
    const results = finalResultsFixture();
    results.divisions = results.divisions.map(division => ({ ...division, climberCount: 0, standings: [] }));
    vi.mocked(getFinalResults).mockResolvedValue(results);
    openDialog(); await ready();
    expect(screen.getByText("No Climbers were ranked in this competition, so there are no results to download.")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Download PDF" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("says so when the browser can't make the file, and keeps the dialog open", async () => {
    vi.mocked(HTMLCanvasElement.prototype.toBlob).mockImplementation(callback => callback(null));
    openDialog(); await ready();
    fireEvent.click(screen.getByRole("radio", { name: /Image \(PNG\)/ }));
    fireEvent.click(screen.getByRole("button", { name: "Download image" }));
    expect((await screen.findByRole("alert")).textContent).toBe("This browser couldn't make the file. Try another format, or another browser.");
    expect(onDownloaded).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("closes with Close, Cancel or Esc without downloading", async () => {
    openDialog(); await ready();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
    expect(onClose).toHaveBeenCalledTimes(3);
    expect(saved).toHaveLength(0);
  });
});
