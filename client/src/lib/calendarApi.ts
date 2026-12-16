import { apiRequest } from "./apiClient.ts";
import { formatCalendarDate } from "./dateFormat.ts";
import type { MyEvent } from "./myEventsApi.ts";
import { withAccessToken } from "./sessionClient.ts";

/** US-038 -> FR-014 -> AC-026. Reminders are minutes before a competition starts. */
export type Reminder = 1440 | 120;
export const REMINDER_CHOICES: { label: string; minutes: Reminder[] }[] = [
  { label: "1 day before and 2 hours before", minutes: [1440, 120] },
  { label: "1 day before", minutes: [1440] },
  { label: "2 hours before", minutes: [120] },
  { label: "No reminder", minutes: [] },
];
export const CALENDAR_NAME = "TopSend My Events";
const LINK = /^\/api\/calendar\/[A-Za-z0-9_-]{32}\.ics$/;

function checkedLink(value: unknown): string {
  const path = value && typeof value === "object" ? (value as { path?: unknown }).path : undefined;
  if (typeof path !== "string" || !LINK.test(path)) throw new Error("The calendar link was incomplete.");
  return path;
}

/** The Climber's private calendar link, made the first time they ask for it. */
export async function getCalendarLink(signal?: AbortSignal): Promise<string> {
  return checkedLink(await withAccessToken(token => apiRequest<unknown>("/api/competitions/my-events/calendar-link", { signal, headers: { Authorization: `Bearer ${token}` } })));
}

/** A new link for the Climber. The old one stops working. */
export async function replaceCalendarLink(): Promise<string> {
  return checkedLink(await withAccessToken(token => apiRequest<unknown>("/api/competitions/my-events/calendar-link", { method: "POST", headers: { Authorization: `Bearer ${token}` } })));
}

/** Without VITE_API_BASE_URL, the API answers on the web app's own address, which forwards /api. */
function apiOrigin(): string {
  return (import.meta.env.VITE_API_BASE_URL || window.location.origin).replace(/\/+$/, "");
}

/**
 * The full address of a calendar link, with the reminders, only some competitions, or a download.
 * Commas stay as they are, so the address a Climber copies stays readable.
 */
export function calendarUrl(path: string, { reminders = [], competitionIds = [], download = false }: { reminders?: Reminder[]; competitionIds?: string[]; download?: boolean } = {}): string {
  const query = [
    reminders.length ? `reminders=${reminders.join(",")}` : "",
    competitionIds.length ? `competitions=${competitionIds.map(encodeURIComponent).join(",")}` : "",
    download ? "download=1" : "",
  ].filter(Boolean).join("&");
  return `${apiOrigin()}${path}${query ? `?${query}` : ""}`;
}

/** The same address as a webcal link, which a calendar app opens to subscribe to it. */
export const webcalUrl = (url: string) => url.replace(/^https?:/, "webcal:");
export const googleSubscribeUrl = (url: string) => `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcalUrl(url))}`;
export const outlookSubscribeUrl = (url: string) => `https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(url)}&name=${encodeURIComponent(CALENDAR_NAME)}`;

/** A competition can be added while it's published and hasn't ended, once the API says when it runs. */
export function canAddToCalendar(event: MyEvent): boolean {
  const { status, ended, startsAt, endsAt } = event.competition;
  return status === "PUBLISHED" && !ended && Boolean(startsAt && endsAt);
}

const REGISTRATION = { CONFIRMED: "Confirmed", WAITLIST: "On the waitlist", PENDING: "Pending" } as const;

/** One competition's calendar entry, with the same details as the calendar link gives it. */
export function calendarEntry(event: MyEvent) {
  const { competition, registration } = event;
  const gym = competition.gym?.name ?? "";
  const link = `${window.location.origin}/my-events/${encodeURIComponent(competition._id)}`;
  return {
    name: competition.name,
    startsAt: competition.startsAt ?? "",
    endsAt: competition.endsAt ?? "",
    location: [gym, competition.location].filter(Boolean).join(", "),
    details: [
      `Bouldering competition${gym ? ` at ${gym}` : ""} on ${formatCalendarDate(competition.date)}.`,
      `Your registration: ${REGISTRATION[registration.status]}${registration.division ? `, ${registration.division.name} division` : ""}.`,
      `Your event in TopSend: ${link}`,
    ].join("\n"),
  };
}

/** A moment as Google Calendar writes it in UTC, such as 20261219T160000Z. */
const compact = (value: string) => new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/** Google Calendar's page for adding one event, filled in. */
export function googleCalendarUrl(event: MyEvent): string {
  const entry = calendarEntry(event);
  const query = new URLSearchParams({ action: "TEMPLATE", text: entry.name, dates: `${compact(entry.startsAt)}/${compact(entry.endsAt)}`, details: entry.details, location: entry.location, ctz: "America/Toronto" });
  return `https://calendar.google.com/calendar/render?${query}`;
}

/** Outlook's page for adding one event, filled in. */
export function outlookCalendarUrl(event: MyEvent): string {
  const entry = calendarEntry(event);
  const query = new URLSearchParams({ path: "/calendar/action/compose", rru: "addevent", subject: entry.name, startdt: new Date(entry.startsAt).toISOString(), enddt: new Date(entry.endsAt).toISOString(), body: entry.details, location: entry.location });
  return `https://outlook.live.com/calendar/0/deeplink/compose?${query}`;
}

/**
 * Follows a link the way a click on it would: a webcal link opens the calendar app, and a calendar
 * file downloads under its name.
 */
export function followLink(url: string, fileName?: string): void {
  const link = document.createElement("a");
  link.href = url;
  if (fileName) link.download = fileName;
  link.rel = "noopener";
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
}
