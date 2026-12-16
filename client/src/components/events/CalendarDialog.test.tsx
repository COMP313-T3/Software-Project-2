import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CalendarDialog from "./CalendarDialog.tsx";
import { ApiError } from "../../lib/apiClient.ts";
import { getCalendarLink, replaceCalendarLink } from "../../lib/calendarApi.ts";
import { CALENDAR_PATH, calendarEvent, HOLIDAY, NEW_YEAR, newYearEvent } from "../../test/calendarFixtures.ts";
vi.mock("../../lib/calendarApi.ts", async original => ({ ...await original<typeof import("../../lib/calendarApi.ts")>(), getCalendarLink: vi.fn(), replaceCalendarLink: vi.fn() }));

const NEW_PATH = "/api/calendar/ZyXwVuTsRqPoNmLkJiHgFeDcBa987654.ics";
const origin = window.location.origin, host = window.location.host;
const onClose = vi.fn(), onDone = vi.fn();
let followed: { href: string; download: string }[];
function openDialog() { return render(<CalendarDialog events={[calendarEvent(), newYearEvent()]} onClose={onClose} onDone={onDone} />); }
const linkField = () => screen.findByLabelText("Your private calendar link") as Promise<HTMLInputElement>;

beforeEach(() => {
  followed = [];
  vi.mocked(getCalendarLink).mockReset().mockResolvedValue(CALENDAR_PATH);
  vi.mocked(replaceCalendarLink).mockReset().mockResolvedValue(NEW_PATH);
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function click(this: HTMLAnchorElement) { followed.push({ href: this.href, download: this.download }); });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); onClose.mockReset(); onDone.mockReset(); });

describe("US-038 Add all to calendar", () => {
  it("lists the upcoming competitions and offers the Climber's private link, kept in sync", async () => {
    openDialog();
    expect(screen.getByRole("dialog", { name: "Add My Events to your calendar" })).toBeTruthy();
    expect(screen.getByText("2 upcoming competitions · Times are Toronto time")).toBeTruthy();
    expect(within(screen.getByRole("list", { name: "Upcoming competitions" })).getAllByRole("listitem").map(item => item.querySelector("strong")?.textContent)).toEqual(["Riverside Holiday Jam", "New Year Boulder Bash"]);
    expect((screen.getByRole("radio", { name: /Keep my calendar in sync/ }) as HTMLInputElement).checked).toBe(true);
    expect((await linkField()).value).toBe(`webcal://${host}${CALENDAR_PATH}?reminders=1440,120`);
    expect(screen.getByText("Only you can see this link.")).toBeTruthy();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect((screen.getByRole("link", { name: "Add to Google Calendar" }) as HTMLAnchorElement).href).toBe(`https://calendar.google.com/calendar/render?cid=${encodeURIComponent(`webcal://${host}${CALENDAR_PATH}?reminders=1440,120`)}`);
    expect((screen.getByRole("link", { name: "Add to Outlook" }) as HTMLAnchorElement).href).toContain("https://outlook.live.com/calendar/0/addfromweb?url=");
  });

  it("subscribes the calendar app to the link with the reminders chosen", async () => {
    openDialog(); await linkField();
    fireEvent.change(screen.getByLabelText("Remind me"), { target: { value: "2" } });
    expect((await linkField()).value).toBe(`webcal://${host}${CALENDAR_PATH}?reminders=120`);
    fireEvent.click(screen.getByRole("button", { name: "Add to calendar" }));
    expect(followed).toEqual([{ href: `webcal://${host}${CALENDAR_PATH}?reminders=120`, download: "" }]);
    expect(onDone).toHaveBeenCalledWith("Your calendar app should ask to subscribe to TopSend My Events. If it didn't open, copy your calendar link into your calendar app.");
  });

  it("downloads the competitions the Climber chose as one calendar file", async () => {
    openDialog(); await linkField();
    fireEvent.click(screen.getByRole("radio", { name: /Download a calendar file/ }));
    expect(screen.queryByLabelText("Your private calendar link")).toBeNull();
    const boxes = screen.getAllByRole("checkbox") as HTMLInputElement[];
    expect(boxes.map(box => box.checked)).toEqual([true, true]);
    fireEvent.change(screen.getByLabelText("Remind me"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Add to calendar" }));
    expect(followed).toEqual([{ href: `${origin}${CALENDAR_PATH}?competitions=${HOLIDAY},${NEW_YEAR}&download=1`, download: "topsend-my-events.ics" }]);
    expect(onDone).toHaveBeenCalledWith("Calendar file downloaded: topsend-my-events.ics. Open it to add these competitions to your calendar.");
  });

  it("names a file of one competition after it, and won't download a file of none", async () => {
    openDialog(); await linkField();
    fireEvent.click(screen.getByRole("radio", { name: /Download a calendar file/ }));
    const [holiday, newYear] = screen.getAllByRole("checkbox");
    fireEvent.click(holiday);
    fireEvent.click(screen.getByRole("button", { name: "Add to calendar" }));
    expect(followed[0]).toEqual({ href: `${origin}${CALENDAR_PATH}?reminders=1440,120&competitions=${NEW_YEAR}&download=1`, download: "new-year-boulder-bash.ics" });
    fireEvent.click(newYear);
    expect((screen.getByRole("button", { name: "Add to calendar" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("copies the link, and lets the Climber select it when copying isn't allowed", async () => {
    const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("denied"));
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    openDialog(); await linkField();
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    expect(await screen.findByText("Link copied.")).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith(`webcal://${host}${CALENDAR_PATH}?reminders=1440,120`);
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    expect(await screen.findByText("Select the link and copy it.")).toBeTruthy();
  });

  it("makes a new link only after the Climber confirms, shows it, and keeps focus on the choice", async () => {
    openDialog(); await linkField();
    fireEvent.click(screen.getByRole("button", { name: "Make a new link" }));
    const confirm = screen.getByRole("group", { name: "Make a new link" });
    expect(within(confirm).getByText(/Calendars that follow your current link stop updating/)).toBeTruthy();
    expect(document.activeElement).toBe(within(confirm).getByRole("button", { name: "Keep my link" }));
    fireEvent.click(within(confirm).getByRole("button", { name: "Keep my link" }));
    expect(replaceCalendarLink).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Make a new link" }));
    fireEvent.click(screen.getByRole("button", { name: "Make a new link" }));
    fireEvent.click(within(screen.getByRole("group", { name: "Make a new link" })).getByRole("button", { name: "Make a new link" }));
    await waitFor(() => expect((screen.getByLabelText("Your private calendar link") as HTMLInputElement).value).toBe(`webcal://${host}${NEW_PATH}?reminders=1440,120`));
    expect(screen.getByText("You have a new link. The old one no longer works, so add this one to your calendar.")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Make a new link" }));
  });

  it("explains a link it couldn't get, and tries again", async () => {
    vi.mocked(getCalendarLink).mockRejectedValueOnce(new ApiError(503, "UNAVAILABLE", "Down"));
    openDialog();
    expect((await screen.findByRole("alert")).textContent).toContain("Couldn't get your calendar link. Please try again.");
    expect((screen.getByRole("button", { name: "Add to calendar" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect((await linkField()).value).toContain(CALENDAR_PATH);
  });

  it("closes with Close, Cancel or Esc without adding anything", async () => {
    openDialog(); await linkField();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
    expect(onClose).toHaveBeenCalledTimes(3);
    expect(followed).toEqual([]);
  });
});
