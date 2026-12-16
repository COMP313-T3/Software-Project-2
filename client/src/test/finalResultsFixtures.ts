import { vi } from "vitest";
import type { FinalResults, FinalStanding } from "../lib/finalResultsApi.ts";
import { BOARD_COMPETITION, BOARD_DIVISION } from "./leaderboardFixtures.ts";

const standing = (rank: number, firstName: string | null, lastName: string | null, totalScore: number, tied = false): FinalStanding =>
  ({ rank, tied, climber: { firstName, lastName }, totalScore, sends: Math.round(totalScore / 100), flashes: 1, attemptsToTops: 4, problemsRecorded: 3 });

/** The final rankings of the leaderboard fixtures' competition, once it has ended. */
export function finalResultsFixture(): FinalResults {
  return {
    competition: {
      _id: BOARD_COMPETITION, name: "Brian Boulder Open", date: "2026-11-05", startTime: "10:00", endTime: "16:00",
      endsAt: "2026-11-05T21:00:00.000Z", location: "270 Spadina Ave, Toronto, ON", gym: { _id: "gym", name: "Brian Test Gym" },
    },
    scoring: { deductionPercent: 20, maxAttempts: 5, label: "20% off for each failed attempt, up to 5 attempts" },
    tiebreakers: ["Highest total score"], routeCount: 3,
    divisions: [
      { _id: BOARD_DIVISION, name: "Open", climberCount: 3, standings: [standing(1, "Ada", "Climber", 180), standing(2, "Ben", "Sender", 80, true), standing(2, "Cara", "Climber", 80, true)] },
      { _id: "youth", name: "Youth", climberCount: 1, standings: [standing(1, "Dev", "Young", 120)] },
    ],
    lastResultAt: "2026-11-05T20:30:00.000Z", generatedAt: "2026-11-05T22:00:00.000Z",
  };
}

/** Many Climbers in one division, enough for the results sheet to need more than one page. */
export function crowdedResultsFixture(climbers: number): FinalResults {
  const results = finalResultsFixture();
  results.divisions = [{ _id: BOARD_DIVISION, name: "Open", climberCount: climbers, standings: Array.from({ length: climbers }, (_, index) => standing(index + 1, "Climber", String(index + 1), 5000 - index * 10)) }];
  return results;
}

/**
 * A 2D canvas for jsdom, which can't draw. It keeps every text drawn, so a test can read what a
 * picture or a page preview shows, and measures text at about half its font size per character.
 */
export function fakeCanvas() {
  const texts: string[] = [];
  const images: unknown[] = [];
  const gradient = { addColorStop: vi.fn() };
  const context = {
    font: "10px sans-serif", fillStyle: "", strokeStyle: "", lineWidth: 1, textBaseline: "alphabetic",
    save: vi.fn(), restore: vi.fn(), fillRect: vi.fn(), beginPath: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), arcTo: vi.fn(),
    closePath: vi.fn(), fill: vi.fn(), stroke: vi.fn(),
    drawImage: vi.fn((image: unknown) => { images.push(image); }),
    createLinearGradient: vi.fn(() => gradient), createRadialGradient: vi.fn(() => gradient),
    fillText: vi.fn((text: string) => { texts.push(text); }),
    measureText(text: string) {
      const size = Number(/(\d+(?:\.\d+)?)px/.exec(this.font)?.[1] ?? 10);
      return { width: [...text].length * size * 0.5 };
    },
  };
  return { context: context as unknown as CanvasRenderingContext2D, texts, images };
}

/** Every canvas in the document draws on its own fake context, and toBlob answers a small PNG. */
export function installFakeCanvas() {
  const drawn: ReturnType<typeof fakeCanvas>[] = [];
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function getContext() {
    const canvas = fakeCanvas();
    drawn.push(canvas);
    return canvas.context as never;
  });
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function toBlob(callback: BlobCallback, type?: string) {
    callback(new Blob(["picture"], { type: type ?? "image/png" }));
  });
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/png;base64,");
  return drawn;
}
