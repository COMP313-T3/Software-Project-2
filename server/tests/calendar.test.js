import express from "express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { errorHandler } from "../src/middleware/errorHandler.js";
import { CalendarLink } from "../src/models/CalendarLink.js";
import { Registration } from "../src/models/Registration.js";
import { User } from "../src/models/User.js";
import { createCalendarRoutes } from "../src/routes/calendarRoutes.js";
import { createCompetitionRoutes } from "../src/routes/competitionRoutes.js";

const APP_URL = "https://topsend.test";
const CLIMBER = "6650000000000000000000e1";
const OTHER_CLIMBER = "6650000000000000000000e2";
const HOLIDAY = "6650000000000000000000c1";
const NEW_YEAR = "6650000000000000000000c2";
const CANCELLED = "6650000000000000000000c3";
const DRAFT = "6650000000000000000000c4";
const OTHERS_ONLY = "6650000000000000000000c5";
const NOW = new Date("2026-12-15T12:00:00Z");

let links;
let users;
let registrations;

const competition = (_id, name, fields = {}) => ({
  _id,
  name,
  date: new Date("2026-12-19T00:00:00Z"),
  startTime: "11:00",
  endTime: "17:00",
  location: "1 River St, Toronto, ON",
  status: "PUBLISHED",
  gymId: { _id: "6650000000000000000000a1", name: "Riverside Boulder Club" },
  updatedAt: new Date("2026-12-01T15:00:00Z"),
  ...fields,
});
const registration = (climberId, competitionRow, status = "CONFIRMED", division = "Open") => ({
  climberId,
  competitionId: competitionRow,
  divisionId: { _id: "6650000000000000000000d1", name: division },
  status,
});

function chain(value) {
  const result = { populate: () => result, lean: async () => structuredClone(value) };
  return result;
}

function installDatabase() {
  vi.spyOn(CalendarLink, "findOne").mockImplementation((filter) =>
    chain(links.find((link) => (filter.userId ? String(link.userId) === String(filter.userId) : link.token === filter.token)) ?? null),
  );
  vi.spyOn(CalendarLink, "create").mockImplementation(async (doc) => {
    if (links.some((link) => String(link.userId) === String(doc.userId))) throw Object.assign(new Error("duplicate"), { code: 11000 });
    links.push({ ...doc });
    return { ...doc };
  });
  vi.spyOn(CalendarLink, "findOneAndUpdate").mockImplementation((filter, update) => {
    let link = links.find((item) => String(item.userId) === String(filter.userId));
    if (!link) links.push((link = { userId: filter.userId }));
    link.token = update.$set.token;
    return chain(link);
  });
  vi.spyOn(User, "exists").mockImplementation(async ({ _id, role, isActive }) => {
    const user = users.find((item) => String(item._id) === String(_id) && item.role === role && item.isActive === isActive);
    return user ? { _id: user._id } : null;
  });
  vi.spyOn(Registration, "find").mockImplementation((filter) =>
    chain(registrations.filter((row) =>
      String(row.climberId) === String(filter.climberId) &&
      (!filter.competitionId || filter.competitionId.$in.includes(String(row.competitionId._id))))),
  );
}

function api(role = "CLIMBER", userId = CLIMBER) {
  const auth = {
    accessTokens: { verify: vi.fn(async () => ({ userId, role, sessionId: "session-id" })) },
    sessions: { findActive: vi.fn(async () => ({})), recordRequest: vi.fn(async () => ({})) },
  };
  const app = express();
  app.use(express.json());
  app.use("/api/competitions", createCompetitionRoutes({ auth }));
  app.use("/api/calendar", createCalendarRoutes({ appUrl: APP_URL }));
  app.use(errorHandler);
  return app;
}

const linkFor = (app = api(), method = "get") =>
  request(app)[method]("/api/competitions/my-events/calendar-link").set("Authorization", "Bearer test.access.token");
const calendarAt = (path, app = api()) => request(app).get(path);
const lines = (text) => text.split("\r\n");
const events = (text) => text.split("BEGIN:VEVENT").slice(1);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  links = [];
  users = [
    { _id: CLIMBER, role: "CLIMBER", isActive: true },
    { _id: OTHER_CLIMBER, role: "CLIMBER", isActive: true },
  ];
  registrations = [
    registration(CLIMBER, competition(NEW_YEAR, "New Year Boulder Bash", { date: new Date("2027-01-09T00:00:00Z"), startTime: "10:00", endTime: "16:00", gymId: { _id: "a2", name: "Granite Lane Bouldering" }, location: "270 Spadina Ave, Toronto, ON" }), "WAITLIST", "Advanced"),
    registration(CLIMBER, competition(HOLIDAY, "Riverside Holiday Jam")),
    registration(CLIMBER, competition(CANCELLED, "Winter Open", { status: "CANCELLED", date: new Date("2027-01-23T00:00:00Z") })),
    registration(CLIMBER, competition(DRAFT, "Spring Draft", { status: "DRAFT" })),
    registration(OTHER_CLIMBER, competition(OTHERS_ONLY, "North York Flash Series")),
  ];
  installDatabase();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("US-038 a Climber's private calendar link", () => {
  it("is made the first time the Climber asks, and stays the same after", async () => {
    const first = await linkFor();
    const again = await linkFor();

    expect(first.status).toBe(200);
    expect(first.body.path).toMatch(/^\/api\/calendar\/[A-Za-z0-9_-]{32}\.ics$/);
    expect(again.body).toEqual(first.body);
    expect(CalendarLink.create).toHaveBeenCalledTimes(1);
  });

  it("can be replaced, and the old link stops working at once", async () => {
    const old = (await linkFor()).body.path;
    const replaced = await linkFor(api(), "post");

    expect(replaced.status).toBe(200);
    expect(replaced.body.path).not.toBe(old);
    const stale = await calendarAt(old);
    expect(stale.status).toBe(404);
    expect(stale.body.error).toBe("CALENDAR_NOT_FOUND");
    expect((await calendarAt(replaced.body.path)).status).toBe(200);
  });

  it("is only for Climbers", async () => {
    for (const role of ["GYM_ADMIN", "ADMIN"]) expect((await linkFor(api(role))).status).toBe(403);
    expect((await request(api()).get("/api/competitions/my-events/calendar-link")).status).toBe(401);
  });
});

describe("US-038 the calendar a link answers", () => {
  it("is an iCalendar file of the Climber's competitions in date order, never cached", async () => {
    const response = await calendarAt((await linkFor()).body.path);

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toBe("text/calendar; charset=utf-8");
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.headers["content-disposition"]).toBeUndefined();
    expect(lines(response.text)).toContain("X-WR-CALNAME:TopSend My Events");
    expect(response.text.match(/^SUMMARY:.*$/gm)).toEqual(["SUMMARY:Riverside Holiday Jam", "SUMMARY:New Year Boulder Bash", "SUMMARY:Cancelled: Winter Open"]);
    expect(response.text).not.toContain("Spring Draft");
    expect(response.text).not.toContain("North York Flash Series");
  });

  it("has each competition's start and end, place, registration and a link back to the event", async () => {
    const [holiday, newYear] = events((await calendarAt((await linkFor()).body.path)).text);

    expect(lines(holiday)).toEqual(expect.arrayContaining([
      `UID:competition-${HOLIDAY}@topsend`,
      "DTSTAMP:20261215T120000Z",
      "DTSTART:20261219T160000Z",
      "DTEND:20261219T220000Z",
      "LOCATION:Riverside Boulder Club\\, 1 River St\\, Toronto\\, ON",
      `URL:${APP_URL}/my-events/${HOLIDAY}`,
      "STATUS:CONFIRMED",
      "LAST-MODIFIED:20261201T150000Z",
    ]));
    expect(holiday.replace(/\r\n /g, "")).toContain(`DESCRIPTION:Bouldering competition at Riverside Boulder Club.\\nYour registration: Confirmed\\, Open division.\\nYour event in TopSend: ${APP_URL}/my-events/${HOLIDAY}`);
    expect(newYear).toContain("DTSTART:20270109T150000Z");
    expect(newYear.replace(/\r\n /g, "")).toContain("Your registration: On the waitlist\\, Advanced division.");
  });

  it("marks a cancelled competition as cancelled, without reminders", async () => {
    const [, , cancelled] = events((await calendarAt(`${(await linkFor()).body.path}?reminders=1440`)).text);

    expect(lines(cancelled)).toEqual(expect.arrayContaining(["SUMMARY:Cancelled: Winter Open", "STATUS:CANCELLED"]));
    expect(cancelled.replace(/\r\n /g, "")).toContain("DESCRIPTION:This competition was cancelled.");
    expect(cancelled).not.toContain("VALARM");
  });

  it("adds the reminders asked for to each competition, the earliest first", async () => {
    const [holiday] = events((await calendarAt(`${(await linkFor()).body.path}?reminders=120,1440`)).text);

    expect(holiday.match(/TRIGGER:-PT\d+M/g)).toEqual(["TRIGGER:-PT1440M", "TRIGGER:-PT120M"]);
    expect(lines(holiday)).toContain("ACTION:DISPLAY");
  });

  it("downloads only the competitions asked for, named after the competition when there's one", async () => {
    const path = (await linkFor()).body.path;
    const one = await calendarAt(`${path}?competitions=${HOLIDAY}&download=1`);

    expect(one.status).toBe(200);
    expect(one.headers["content-disposition"]).toBe('attachment; filename="riverside-holiday-jam.ics"');
    expect(events(one.text)).toHaveLength(1);
    expect(one.text).toContain("SUMMARY:Riverside Holiday Jam");

    const two = await calendarAt(`${path}?competitions=${HOLIDAY},${NEW_YEAR}&download=1`);
    expect(two.headers["content-disposition"]).toBe('attachment; filename="topsend-my-events.ics"');
    expect(events(two.text)).toHaveLength(2);
  });

  it("never shows another Climber's competitions, even when asked for them", async () => {
    const response = await calendarAt(`${(await linkFor()).body.path}?competitions=${OTHERS_ONLY}`);

    expect(response.status).toBe(200);
    expect(events(response.text)).toHaveLength(0);
    expect(response.text).not.toContain("North York Flash Series");
  });

  it("stops working when the Climber's account is deactivated", async () => {
    const path = (await linkFor()).body.path;
    users[0].isActive = false;

    const response = await calendarAt(path);
    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ error: "CALENDAR_NOT_FOUND", message: "This calendar link no longer works. Get your current link from My Events in TopSend." });
  });

  it("answers 404 for a link that was never made, and 400 for an address or a query it can't read", async () => {
    expect((await calendarAt(`/api/calendar/${"x".repeat(32)}.ics`)).status).toBe(404);
    expect((await calendarAt("/api/calendar/not-a-link.ics")).status).toBe(400);
    const path = (await linkFor()).body.path;
    for (const query of ["reminders=30", "competitions=not-an-id", "download=yes"]) {
      const response = await calendarAt(`${path}?${query}`);
      expect(response.status).toBe(400);
      expect(response.body.error).toBe("VALIDATION_ERROR");
    }
  });
});
