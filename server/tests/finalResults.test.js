import express from "express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { errorHandler } from "../src/middleware/errorHandler.js";
import { Competition } from "../src/models/Competition.js";
import { Gym } from "../src/models/Gym.js";
import { createCompetitionRoutes } from "../src/routes/competitionRoutes.js";
import { createGymAdminRoutes } from "../src/routes/gymAdminRoutes.js";
import {
  CLIMBERS,
  COMPETITION,
  GYM,
  installStandingsDatabase,
  standingsData,
} from "./helpers/standingsDatabase.js";

const ADMIN = "6650000000000000000000aa";
const OTHER_GYM = "6650000000000000000000a2";
const AFTER_THE_END = new Date("2026-11-15T12:00:00Z");
const BEFORE_THE_END = new Date("2026-11-14T22:30:00Z");
const PATH = `/api/gym-admin/competitions/${COMPETITION}`;

let data;

function api(role = "GYM_ADMIN") {
  const auth = {
    accessTokens: { verify: vi.fn(async () => ({ userId: ADMIN, role, sessionId: "session-id" })) },
    sessions: { findActive: vi.fn(async () => ({})), recordRequest: vi.fn(async () => ({})) },
  };
  const app = express();
  app.use(express.json());
  app.use("/api/gym-admin", createGymAdminRoutes({ auth }));
  app.use(errorHandler);
  return app;
}

const read = (path = `${PATH}/final-results`, role) =>
  request(api(role)).get(path).set("Authorization", "Bearer test.access.token");

function chain(value) {
  const result = { sort: () => result, lean: async () => structuredClone(value) };
  return result;
}

/** The Gym Admin's gyms and the competitions in them, as requireGymAdmin and its lookups read them. */
function installGymAdmin() {
  vi.spyOn(Gym, "find").mockImplementation(() =>
    chain(data.gym.adminIds.includes(ADMIN) && data.gym.status === "ACTIVE" ? [data.gym] : []),
  );
  vi.spyOn(Competition, "findOne").mockImplementation(({ _id, gymId }) => {
    const gymIds = gymId.$in.map(String);
    const competition = data.competitions.find(
      (row) => String(row._id) === String(_id) && gymIds.includes(String(row.gymId)),
    );
    return chain(competition ?? null);
  });
}

const rows = (division) =>
  division.standings.map((entry) => [
    `${entry.climber.firstName} ${entry.climber.lastName}`,
    entry.rank,
    entry.tied,
    entry.totalScore,
  ]);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: AFTER_THE_END });
  data = standingsData();
  Object.assign(data.competitions[0], {
    startTime: "10:00",
    endTime: "18:00",
    location: "270 Spadina Ave, Toronto, ON",
  });
  data.gym.adminIds = [ADMIN];
  installStandingsDatabase(data);
  installGymAdmin();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("US-037 final results API", () => {
  it("answers an ended competition's final rankings by division, with its details for the file", async () => {
    const response = await read();

    expect(response.status).toBe(200);
    expect(response.body.competition).toEqual({
      _id: COMPETITION,
      name: "Fall Boulder Bash",
      date: "2026-11-14",
      startTime: "10:00",
      endTime: "18:00",
      endsAt: "2026-11-14T23:00:00.000Z",
      location: "270 Spadina Ave, Toronto, ON",
      gym: { _id: GYM, name: "North Wall" },
    });
    expect(response.body.scoring).toMatchObject({ deductionPercent: 20, maxAttempts: 5 });
    expect(response.body.scoring.label).toEqual(expect.any(String));
    expect(response.body.routeCount).toBe(3);
    expect(response.body.divisions.map((division) => [division.name, division.climberCount])).toEqual([
      ["Open", 4],
      ["Youth", 1],
    ]);
    expect(rows(response.body.divisions[0])).toEqual([
      ["Alex Moreau", 1, false, 460],
      ["Kim Chen", 2, true, 260],
      ["Sam Rivera", 2, true, 260],
      ["Lee Park", 4, false, 0],
    ]);
    expect(response.body.divisions[0].standings[0]).toEqual({
      rank: 1,
      tied: false,
      climber: { firstName: "Alex", lastName: "Moreau" },
      totalScore: 460,
      sends: 2,
      flashes: 1,
      attemptsToTops: 3,
      problemsRecorded: 2,
    });
    expect(rows(response.body.divisions[1])).toEqual([["Max Young", 1, false, 100]]);
    expect(response.body.lastResultAt).toEqual(expect.any(String));
    expect(response.body.generatedAt).toBe(AFTER_THE_END.toISOString());
  });

  it("has the same positions, shared places and totals as the leaderboard", async () => {
    const [final, leaderboard] = await Promise.all([read(), read(`${PATH}/leaderboard`)]);

    expect(leaderboard.status).toBe(200);
    expect(final.body.divisions.map(rows)).toEqual(leaderboard.body.divisions.map(rows));
  });

  it("leaves out account and registration IDs, so a shared file carries names and results only", async () => {
    const response = await read();
    const text = JSON.stringify(response.body);

    for (const climber of Object.values(CLIMBERS)) expect(text).not.toContain(climber._id);
    for (const registration of data.registrations) expect(text).not.toContain(registration._id);
    expect(text).not.toContain("entryId");
    expect(text).not.toContain("email");
    expect(response.body.competition).not.toHaveProperty("publicLeaderboard");
  });

  it("refuses them before the end time, and says when they can be downloaded", async () => {
    vi.setSystemTime(BEFORE_THE_END);

    const response = await read();

    expect(response.status).toBe(409);
    expect(response.body.error).toBe("COMPETITION_NOT_ENDED");
    expect(response.body.message).toBe(
      "This competition ends on November 14, 2026 at 6:00 p.m. Its final results can be downloaded then.",
    );
    expect(response.body.details).toEqual({ endsAt: "2026-11-14T23:00:00.000Z" });
  });

  it("opens them at the end time itself", async () => {
    vi.setSystemTime(new Date("2026-11-14T23:00:00Z"));

    expect((await read()).status).toBe(200);
  });

  it.each([
    ["DRAFT", "This competition is still a draft, so it has no final results."],
    ["CANCELLED", "This competition was cancelled, so it has no final results."],
  ])("has no final results for a %s competition", async (status, message) => {
    data.competitions[0].status = status;

    const response = await read();

    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ error: "FINAL_RESULTS_UNAVAILABLE", message });
  });

  it("answers 404 for a competition of a gym the Gym Admin doesn't administer", async () => {
    data.competitions[0].gymId = OTHER_GYM;

    const response = await read();

    expect(response.status).toBe(404);
    expect(response.body.error).toBe("COMPETITION_NOT_FOUND");
  });

  it("refuses a Climber, and an address that isn't a competition ID", async () => {
    expect((await read(undefined, "CLIMBER")).status).toBe(403);

    const invalid = await read("/api/gym-admin/competitions/not-an-id/final-results");
    expect(invalid.status).toBe(400);
    expect(invalid.body.error).toBe("VALIDATION_ERROR");
  });
});

describe("US-037 final results for a Climber's final leaderboard", () => {
  function climberApi(userId, role) {
    const auth = {
      accessTokens: { verify: vi.fn(async () => ({ userId, role, sessionId: "session-id" })) },
      sessions: { findActive: vi.fn(async () => ({})), recordRequest: vi.fn(async () => ({})) },
    };
    const app = express();
    app.use(express.json());
    app.use("/api/competitions", createCompetitionRoutes({ auth }));
    app.use(errorHandler);
    return app;
  }
  const readAsClimber = (climber = CLIMBERS.sam, { role = "CLIMBER", path = `/api/competitions/${COMPETITION}/final-results` } = {}) =>
    request(climberApi(climber._id, role)).get(path).set("Authorization", "Bearer test.access.token");

  it("answers a registered Climber the same final rankings the Gym Admin downloads", async () => {
    const [climber, admin] = await Promise.all([readAsClimber(), read()]);

    expect(climber.status).toBe(200);
    expect(climber.headers["cache-control"]).toBe("no-store");
    expect(climber.body).toEqual(admin.body);
  });

  it("answers every Climber the leaderboard shows the final rankings to, whatever their registration status", async () => {
    for (const climber of [CLIMBERS.max, CLIMBERS.pat, CLIMBERS.ola]) {
      expect((await readAsClimber(climber)).status).toBe(200);
    }
  });

  it("answers a Climber who didn't register only when the competition's leaderboard is public", async () => {
    const hidden = await readAsClimber(CLIMBERS.una);

    expect(hidden.status).toBe(404);
    expect(hidden.body.error).toBe("REGISTRATION_NOT_FOUND");

    data.competitions[0].publicLeaderboard = true;
    expect((await readAsClimber(CLIMBERS.una)).status).toBe(200);
  });

  it("refuses them before the end time, and says when they can be downloaded", async () => {
    vi.setSystemTime(BEFORE_THE_END);

    const response = await readAsClimber();

    expect(response.status).toBe(409);
    expect(response.body.error).toBe("COMPETITION_NOT_ENDED");
    expect(response.body.message).toBe(
      "This competition ends on November 14, 2026 at 6:00 p.m. Its final results can be downloaded then.",
    );
  });

  it("finds no draft, and has no final results for a cancelled competition", async () => {
    data.competitions[0].status = "DRAFT";
    const draft = await readAsClimber();
    expect(draft.status).toBe(404);
    expect(draft.body.error).toBe("COMPETITION_NOT_FOUND");

    data.competitions[0].status = "CANCELLED";
    const cancelled = await readAsClimber();
    expect(cancelled.status).toBe(409);
    expect(cancelled.body).toMatchObject({
      error: "FINAL_RESULTS_UNAVAILABLE",
      message: "This competition was cancelled, so it has no final results.",
    });
  });

  it("refuses a Gym Admin on the Climber's address, and an address that isn't a competition ID", async () => {
    expect((await readAsClimber(CLIMBERS.sam, { role: "GYM_ADMIN" })).status).toBe(403);

    const invalid = await readAsClimber(CLIMBERS.sam, { path: "/api/competitions/not-an-id/final-results" });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error).toBe("VALIDATION_ERROR");
  });
});
