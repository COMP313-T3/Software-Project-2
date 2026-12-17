import { apiRequest, ApiError } from "./apiClient.ts";
import { withAccessToken } from "./sessionClient.ts";

/** US-037 -> FR-013 -> AC-025. The final rankings a Gym Admin or a Climber downloads. Ranks and totals are the server's. */
export interface FinalStanding {
  rank: number; tied: boolean;
  climber: { firstName: string | null; lastName: string | null };
  totalScore: number; sends: number; flashes: number; attemptsToTops: number; problemsRecorded: number;
}
export interface FinalDivision { _id: string; name: string; climberCount: number; standings: FinalStanding[] }
export interface FinalResults {
  competition: {
    _id: string; name: string; date: string; startTime: string | null; endTime: string | null; endsAt: string;
    location: string; gym: { _id: string; name: string } | null;
  };
  scoring: { deductionPercent: number; maxAttempts: number; label: string } | null;
  tiebreakers: string[]; routeCount: number; divisions: FinalDivision[];
  lastResultAt: string | null; generatedAt: string;
}

const object = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === "object";
const text = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const count = (v: unknown): v is number => Number.isSafeInteger(v) && Number(v) >= 0;
const timestamp = (v: unknown): v is string => typeof v === "string" && Number.isFinite(Date.parse(v));
const clock = (v: unknown) => v === null || (typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v));

function standing(v: unknown): v is FinalStanding {
  return object(v) && count(v.rank) && v.rank > 0 && typeof v.tied === "boolean" && object(v.climber) &&
    [v.climber.firstName, v.climber.lastName].every(name => name === null || typeof name === "string") &&
    [v.totalScore, v.sends, v.flashes, v.attemptsToTops, v.problemsRecorded].every(count);
}

/** Checks the final rankings before a file is made from them, so a file never shows another competition. */
export function checkedFinalResults(value: unknown, competitionId: string): FinalResults {
  if (!object(value) || !object(value.competition) || value.competition._id !== competitionId ||
    !text(value.competition.name) || !/^\d{4}-\d{2}-\d{2}$/.test(String(value.competition.date)) ||
    !clock(value.competition.startTime) || !clock(value.competition.endTime) || !timestamp(value.competition.endsAt) ||
    typeof value.competition.location !== "string" ||
    !(value.competition.gym === null || (object(value.competition.gym) && text(value.competition.gym._id) && text(value.competition.gym.name))) ||
    !(value.scoring === null || (object(value.scoring) && count(value.scoring.deductionPercent) && count(value.scoring.maxAttempts) && text(value.scoring.label))) ||
    !Array.isArray(value.tiebreakers) || !value.tiebreakers.every(text) || !count(value.routeCount) ||
    !(value.lastResultAt === null || timestamp(value.lastResultAt)) || !timestamp(value.generatedAt) ||
    !Array.isArray(value.divisions)) throw new Error("The final results were incomplete or did not match this competition.");
  const divisionIds = new Set<string>();
  for (const division of value.divisions) {
    if (!object(division) || !text(division._id) || divisionIds.has(division._id) || !text(division.name) || !count(division.climberCount) ||
      !Array.isArray(division.standings) || division.climberCount !== division.standings.length || !division.standings.every(standing)) {
      throw new Error("The final standings of a division were incomplete.");
    }
    divisionIds.add(division._id);
  }
  return value as unknown as FinalResults;
}

/** Who downloads them: a Gym Admin of the competition's gym, or a Climber from their final leaderboard. */
export type FinalResultsAudience = "manage" | "climber";

export async function getFinalResults(competitionId: string, audience: FinalResultsAudience, signal?: AbortSignal): Promise<FinalResults> {
  const prefix = audience === "manage" ? "/api/gym-admin/competitions/" : "/api/competitions/";
  const path = `${prefix}${encodeURIComponent(competitionId)}/final-results`;
  const value = await withAccessToken(token => apiRequest<unknown>(path, { signal, headers: { Authorization: "Bearer " + token } }));
  return checkedFinalResults(value, competitionId);
}

/** The server explains a refusal, such as a competition that hasn't ended. Anything else gets a general message. */
export function finalResultsProblem(error: unknown): string {
  return error instanceof ApiError && error.status >= 400 && error.status < 500 ? error.message : "Couldn't load the final results. Please try again.";
}

export const finalClimberName = (entry: FinalStanding) => [entry.climber.firstName, entry.climber.lastName].filter(Boolean).join(" ") || "Climber";
