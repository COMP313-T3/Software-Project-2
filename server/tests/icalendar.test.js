import { describe, expect, it } from "vitest";
import { foldLine, icalendar, icalText, icalTime } from "../src/utils/icalendar.js";

const bytes = (line) => new TextEncoder().encode(line).length;

describe("US-038 writing iCalendar files", () => {
  it("escapes backslashes, semicolons, commas and line breaks in text", () => {
    expect(icalText("North Wall; Toronto, ON\nBring chalk \\ tape")).toBe("North Wall\\; Toronto\\, ON\\nBring chalk \\\\ tape");
  });

  it("writes a moment in UTC", () => {
    expect(icalTime(new Date("2026-12-19T16:00:00.000Z"))).toBe("20261219T160000Z");
  });

  it("folds a long line at 75 bytes without splitting a character", () => {
    const line = `SUMMARY:${"Coupe d'Été ".repeat(12)}`;
    const folded = foldLine(line);
    const parts = folded.split("\r\n");
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.every((part, index) => bytes(part) <= 75 && (index === 0 || part.startsWith(" ")))).toBe(true);
    expect(parts.map((part, index) => (index ? part.slice(1) : part)).join("")).toBe(line);
    expect(foldLine("SHORT:line")).toBe("SHORT:line");
  });

  it("writes a calendar whose apps read it again every 6 hours, with each event and its reminders", () => {
    const text = icalendar({
      name: "TopSend My Events",
      description: "Competitions",
      now: new Date("2026-12-15T12:00:00Z"),
      events: [{
        uid: "competition-1@topsend",
        start: new Date("2026-12-19T16:00:00Z"),
        end: new Date("2026-12-19T22:00:00Z"),
        summary: "Riverside Holiday Jam",
        location: "Riverside Boulder Club, 1 River St",
        description: "Line one\nLine two",
        url: "https://topsend.test/my-events/1",
        status: "CONFIRMED",
        reminders: [1440, 120],
      }],
    });
    expect(text.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(text.split("\r\n").slice(0, 3)).toEqual(["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//TopSend//My Events//EN"]);
    expect(text).toContain("\r\nREFRESH-INTERVAL;VALUE=DURATION:PT6H\r\n");
    expect(text).toContain("\r\nDTSTAMP:20261215T120000Z\r\nDTSTART:20261219T160000Z\r\nDTEND:20261219T220000Z\r\n");
    expect(text).toContain("\r\nLOCATION:Riverside Boulder Club\\, 1 River St\r\n");
    expect(text).toContain("\r\nDESCRIPTION:Line one\\nLine two\r\n");
    expect(text.match(/TRIGGER:-PT\d+M/g)).toEqual(["TRIGGER:-PT1440M", "TRIGGER:-PT120M"]);
    expect(text.replace(/\r\n/g, "").includes("\n")).toBe(false);
  });
});
