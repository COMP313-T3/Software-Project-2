import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AddToCalendar from "./AddToCalendar.tsx";
import { getCalendarLink } from "../../lib/calendarApi.ts";
import { CALENDAR_PATH, calendarEvent, HOLIDAY } from "../../test/calendarFixtures.ts";
vi.mock("../../lib/calendarApi.ts", async original => ({ ...await original<typeof import("../../lib/calendarApi.ts")>(), getCalendarLink: vi.fn() }));

const onMessage = vi.fn();
let followed: { href: string; download: string }[];
function openMenu() {
  render(<><AddToCalendar event={calendarEvent()} onMessage={onMessage} /><p>Elsewhere on the page</p></>);
  fireEvent.click(screen.getByRole("button", { name: "Add Riverside Holiday Jam to calendar" }));
  return screen.getByRole("menu", { name: "Add Riverside Holiday Jam to" });
}

beforeEach(() => {
  followed = [];
  vi.mocked(getCalendarLink).mockReset().mockResolvedValue(CALENDAR_PATH);
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function click(this: HTMLAnchorElement) { followed.push({ href: this.href, download: this.download }); });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); onMessage.mockReset(); });

describe("US-038 Add to calendar for one competition", () => {
  it("offers Google Calendar, Apple Calendar, Outlook and a calendar file, and says what it adds", () => {
    const menu = openMenu();
    expect(screen.getByRole("button", { name: "Add Riverside Holiday Jam to calendar" }).getAttribute("aria-expanded")).toBe("true");
    expect(within(menu).getAllByRole("menuitem").map(item => item.textContent)).toEqual([
      "Google CalendarOpens in a new tab", "Apple Calendar.ics file", "OutlookOpens in a new tab", "Download .ics fileAny calendar app",
    ]);
    expect(document.activeElement).toBe(within(menu).getAllByRole("menuitem")[0]);
    expect(within(menu).getByText("Adds the date, the start and end time (Toronto time), the gym's address and a link back to this event.")).toBeTruthy();
  });

  it("opens Google Calendar and Outlook in a new tab, filled in", () => {
    const menu = openMenu();
    const [google, , outlook] = within(menu).getAllByRole("menuitem") as HTMLAnchorElement[];
    expect(google.href).toMatch(/^https:\/\/calendar\.google\.com\/calendar\/render\?action=TEMPLATE&text=Riverside\+Holiday\+Jam&dates=20261219T160000Z%2F20261219T220000Z/);
    expect(outlook.href).toMatch(/^https:\/\/outlook\.live\.com\/calendar\/0\/deeplink\/compose\?/);
    for (const link of [google, outlook]) expect([link.target, link.rel]).toEqual(["_blank", "noopener noreferrer"]);
  });

  it.each(["Apple Calendar.ics file", "Download .ics fileAny calendar app"])("downloads the competition's calendar file from %s", async item => {
    const menu = openMenu();
    fireEvent.click(within(menu).getByRole("menuitem", { name: item }));
    await waitFor(() => expect(onMessage).toHaveBeenCalledWith("Calendar file downloaded: riverside-holiday-jam.ics. Open it to add this competition to your calendar."));
    expect(followed).toEqual([{ href: `${window.location.origin}${CALENDAR_PATH}?competitions=${HOLIDAY}&download=1`, download: "riverside-holiday-jam.ics" }]);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("says so when the calendar file can't be made", async () => {
    vi.mocked(getCalendarLink).mockRejectedValue(new Error("offline"));
    fireEvent.click(within(openMenu()).getByRole("menuitem", { name: "Download .ics fileAny calendar app" }));
    await waitFor(() => expect(onMessage).toHaveBeenCalledWith("Couldn't make the calendar file. Please try again.", true));
    expect(followed).toEqual([]);
  });

  it("moves with the arrow keys, closes on Esc and returns focus to its button", () => {
    const menu = openMenu();
    const items = within(menu).getAllByRole("menuitem");
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(document.activeElement).toBe(items[1]);
    fireEvent.keyDown(menu, { key: "ArrowUp" });
    fireEvent.keyDown(menu, { key: "ArrowUp" });
    expect(document.activeElement).toBe(items[3]);
    fireEvent.keyDown(menu, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Add Riverside Holiday Jam to calendar" }));
  });

  it("closes when the Climber clicks somewhere else", () => {
    openMenu();
    fireEvent.pointerDown(screen.getByText("Elsewhere on the page"));
    expect(screen.queryByRole("menu")).toBeNull();
  });
});
