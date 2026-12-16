import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "./apiClient.ts";
import {
  calendarEntry, calendarUrl, canAddToCalendar, followLink, getCalendarLink, googleCalendarUrl, googleSubscribeUrl,
  outlookCalendarUrl, outlookSubscribeUrl, replaceCalendarLink, webcalUrl,
} from "./calendarApi.ts";
import { CALENDAR_PATH, calendarEvent, HOLIDAY, NEW_YEAR } from "../test/calendarFixtures.ts";
vi.mock("./apiClient.ts", async original => ({ ...await original<typeof import("./apiClient.ts")>(), apiRequest: vi.fn() }));
vi.mock("./sessionClient.ts", () => ({ withAccessToken: (send: (token: string) => unknown) => send("test-token") }));
beforeEach(() => { vi.mocked(apiRequest).mockReset(); });
afterEach(() => { vi.restoreAllMocks(); });
const origin = window.location.origin;

describe("US-038 the Climber's calendar link", () => {
  it("reads the link with the access token, and asks for a new one with POST", async () => {
    vi.mocked(apiRequest).mockResolvedValue({ path: CALENDAR_PATH });
    const signal = new AbortController().signal;
    await expect(getCalendarLink(signal)).resolves.toBe(CALENDAR_PATH);
    expect(apiRequest).toHaveBeenCalledWith("/api/competitions/my-events/calendar-link", { signal, headers: { Authorization: "Bearer test-token" } });
    await expect(replaceCalendarLink()).resolves.toBe(CALENDAR_PATH);
    expect(apiRequest).toHaveBeenLastCalledWith("/api/competitions/my-events/calendar-link", { method: "POST", headers: { Authorization: "Bearer test-token" } });
  });

  it.each([{}, { path: "/api/calendar/short.ics" }, { path: "https://elsewhere.test/a.ics" }, null])("refuses an answer that isn't a calendar link %#", async answer => {
    vi.mocked(apiRequest).mockResolvedValue(answer);
    await expect(getCalendarLink()).rejects.toThrow("The calendar link was incomplete.");
  });

  it("puts the reminders, the chosen competitions and a download in the address, keeping commas readable", () => {
    expect(calendarUrl(CALENDAR_PATH)).toBe(`${origin}${CALENDAR_PATH}`);
    expect(calendarUrl(CALENDAR_PATH, { reminders: [1440, 120] })).toBe(`${origin}${CALENDAR_PATH}?reminders=1440,120`);
    expect(calendarUrl(CALENDAR_PATH, { reminders: [120], competitionIds: [HOLIDAY, NEW_YEAR], download: true }))
      .toBe(`${origin}${CALENDAR_PATH}?reminders=120&competitions=${HOLIDAY},${NEW_YEAR}&download=1`);
  });

  it("offers the link to calendar apps, Google Calendar and Outlook", () => {
    const url = `https://topsend.test${CALENDAR_PATH}?reminders=1440`;
    expect(webcalUrl(url)).toBe(`webcal://topsend.test${CALENDAR_PATH}?reminders=1440`);
    expect(googleSubscribeUrl(url)).toBe(`https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcalUrl(url))}`);
    expect(outlookSubscribeUrl(url)).toBe(`https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(url)}&name=TopSend%20My%20Events`);
  });
});

describe("US-038 adding one competition", () => {
  it("is offered for a published competition that hasn't ended", () => {
    expect(canAddToCalendar(calendarEvent())).toBe(true);
    expect(canAddToCalendar(calendarEvent({ ended: true }))).toBe(false);
    expect(canAddToCalendar(calendarEvent({ status: "CANCELLED" }))).toBe(false);
    expect(canAddToCalendar(calendarEvent({ status: "DRAFT" }))).toBe(false);
    expect(canAddToCalendar(calendarEvent({ startsAt: null, endsAt: null }))).toBe(false);
  });

  it("has the gym and its address, the registration, and a link back to the event", () => {
    expect(calendarEntry(calendarEvent({}, { status: "WAITLIST" }))).toEqual({
      name: "Riverside Holiday Jam",
      startsAt: "2026-12-19T16:00:00.000Z",
      endsAt: "2026-12-19T22:00:00.000Z",
      location: "Riverside Boulder Club, 1 River St, Toronto, ON",
      details: `Bouldering competition at Riverside Boulder Club on Dec 19, 2026.\nYour registration: On the waitlist, Open division.\nYour event in TopSend: ${origin}/my-events/${HOLIDAY}`,
    });
  });

  it("fills in Google Calendar's and Outlook's pages for a new event", () => {
    const google = new URL(googleCalendarUrl(calendarEvent()));
    expect(google.origin + google.pathname).toBe("https://calendar.google.com/calendar/render");
    expect(Object.fromEntries(google.searchParams)).toMatchObject({ action: "TEMPLATE", text: "Riverside Holiday Jam", dates: "20261219T160000Z/20261219T220000Z", location: "Riverside Boulder Club, 1 River St, Toronto, ON", ctz: "America/Toronto" });
    expect(google.searchParams.get("details")).toContain(`/my-events/${HOLIDAY}`);
    const outlook = new URL(outlookCalendarUrl(calendarEvent()));
    expect(outlook.origin + outlook.pathname).toBe("https://outlook.live.com/calendar/0/deeplink/compose");
    expect(Object.fromEntries(outlook.searchParams)).toMatchObject({ rru: "addevent", subject: "Riverside Holiday Jam", startdt: "2026-12-19T16:00:00.000Z", enddt: "2026-12-19T22:00:00.000Z" });
  });

  it("follows a link like a click would, downloading under the file's name", () => {
    const clicked: HTMLAnchorElement[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function click(this: HTMLAnchorElement) { clicked.push(this); });
    followLink(`${origin}${CALENDAR_PATH}?download=1`, "riverside-holiday-jam.ics");
    followLink(`webcal://topsend.test${CALENDAR_PATH}`);
    expect(clicked.map(link => [link.href, link.download, link.isConnected])).toEqual([
      [`${origin}${CALENDAR_PATH}?download=1`, "riverside-holiday-jam.ics", false],
      [`webcal://topsend.test${CALENDAR_PATH}`, "", false],
    ]);
  });
});
