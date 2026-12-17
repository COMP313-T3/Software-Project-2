import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiRequest, ApiError } from "./apiClient.ts";
import { checkedFinalResults, finalClimberName, finalResultsProblem, getFinalResults, type FinalResults } from "./finalResultsApi.ts";
import { finalResultsFixture } from "../test/finalResultsFixtures.ts";
import { BOARD_COMPETITION as id } from "../test/leaderboardFixtures.ts";
vi.mock("./apiClient.ts", async original => ({ ...await original<typeof import("./apiClient.ts")>(), apiRequest: vi.fn() }));
vi.mock("./sessionClient.ts", () => ({ withAccessToken: (send: (token: string) => unknown) => send("test-token") }));
beforeEach(() => { vi.mocked(apiRequest).mockReset(); });

describe("US-037 final results API adapter", () => {
  it("reads the Gym Admin's final results endpoint with the access token", async () => {
    const value = finalResultsFixture(), signal = new AbortController().signal;
    vi.mocked(apiRequest).mockResolvedValue(value);
    await expect(getFinalResults(id, "manage", signal)).resolves.toEqual(value);
    expect(apiRequest).toHaveBeenCalledExactlyOnceWith(`/api/gym-admin/competitions/${id}/final-results`, { signal, headers: { Authorization: "Bearer test-token" } });
  });

  it("reads a Climber's final results from the Climber's endpoint", async () => {
    vi.mocked(apiRequest).mockResolvedValue(finalResultsFixture());
    await getFinalResults(id, "climber");
    expect(apiRequest).toHaveBeenCalledExactlyOnceWith(`/api/competitions/${id}/final-results`, { signal: undefined, headers: { Authorization: "Bearer test-token" } });
  });

  it("encodes the competition ID in the address", async () => {
    const value = finalResultsFixture(); value.competition._id = "comp/id";
    vi.mocked(apiRequest).mockResolvedValue(value);
    await getFinalResults("comp/id", "manage");
    expect(apiRequest).toHaveBeenCalledWith("/api/gym-admin/competitions/comp%2Fid/final-results", expect.anything());
  });

  it("accepts a competition without times, scoring or a gym, and a division nobody competed in", () => {
    const value = finalResultsFixture();
    Object.assign(value.competition, { startTime: null, endTime: null, gym: null, location: "" });
    value.scoring = null; value.lastResultAt = null;
    value.divisions.push({ _id: "beginner", name: "Beginner", climberCount: 0, standings: [] });
    expect(checkedFinalResults(value, id)).toBe(value);
  });

  it.each([
    (r: FinalResults) => { r.competition._id = "another"; },
    (r: FinalResults) => { r.competition.date = "Nov 5"; },
    (r: FinalResults) => { r.competition.endTime = "25:00"; },
    (r: FinalResults) => { r.generatedAt = "later"; },
    (r: FinalResults) => { r.divisions[0].standings[0].rank = 0; },
    (r: FinalResults) => { r.divisions[0].standings[0].totalScore = -5; },
    (r: FinalResults) => { r.divisions[0].standings[0].sends = 1.5; },
    (r: FinalResults) => { r.divisions[0].climberCount = 9; },
    (r: FinalResults) => { r.divisions.push(r.divisions[0]); },
    (r: FinalResults) => { (r.divisions[0].standings[0].climber as { firstName: unknown }).firstName = 7; },
  ])("refuses incomplete results or another competition's %#", alter => {
    const value = finalResultsFixture(); alter(value);
    expect(() => checkedFinalResults(value, id)).toThrow();
  });

  it("explains a refusal in the server's words, and anything else in general terms", () => {
    expect(finalResultsProblem(new ApiError(409, "COMPETITION_NOT_ENDED", "This competition ends on November 5, 2026 at 4:00 p.m. Its final results can be downloaded then.")))
      .toBe("This competition ends on November 5, 2026 at 4:00 p.m. Its final results can be downloaded then.");
    expect(finalResultsProblem(new ApiError(503, "UNAVAILABLE", "Database host db-7 is down"))).toBe("Couldn't load the final results. Please try again.");
    expect(finalResultsProblem(new TypeError("Failed to fetch"))).toBe("Couldn't load the final results. Please try again.");
  });

  it("names a Climber whose account has no name as Climber", () => {
    const [entry] = finalResultsFixture().divisions[0].standings;
    expect(finalClimberName(entry)).toBe("Ada Climber");
    expect(finalClimberName({ ...entry, climber: { firstName: null, lastName: "" } })).toBe("Climber");
  });
});
