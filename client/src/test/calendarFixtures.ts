import type { MyEvent } from "../lib/myEventsApi.ts";

export const HOLIDAY = "6650000000000000000000c1";
export const NEW_YEAR = "6650000000000000000000c2";
export const CALENDAR_PATH = "/api/calendar/AbCdEfGhIjKlMnOpQrStUvWxYz012345.ics";

/** A competition the Climber registered for, upcoming unless the fields say otherwise. */
export function calendarEvent(fields: Partial<MyEvent["competition"]> = {}, registration: Partial<MyEvent["registration"]> = {}): MyEvent {
  return {
    competition: {
      _id: HOLIDAY, name: "Riverside Holiday Jam", date: "2026-12-19", location: "1 River St, Toronto, ON",
      gym: { _id: "6650000000000000000000a1", name: "Riverside Boulder Club" }, status: "PUBLISHED", registrationStatus: "OPEN",
      startTime: "11:00", startsAt: "2026-12-19T16:00:00.000Z", started: false, endTime: "17:00", endsAt: "2026-12-19T22:00:00.000Z", ended: false,
      ...fields,
    },
    registration: { registrationId: "6650000000000000000000f1", status: "CONFIRMED", registeredAt: "2026-12-01T15:00:00Z", division: { _id: "6650000000000000000000d1", name: "Open" }, ...registration },
  };
}

export const newYearEvent = () => calendarEvent(
  { _id: NEW_YEAR, name: "New Year Boulder Bash", date: "2027-01-09", startTime: "10:00", startsAt: "2027-01-09T15:00:00.000Z", endTime: "16:00", endsAt: "2027-01-09T21:00:00.000Z", gym: { _id: "6650000000000000000000a2", name: "Granite Lane Bouldering" }, location: "270 Spadina Ave, Toronto, ON" },
  { registrationId: "6650000000000000000000f2", status: "WAITLIST", division: { _id: "6650000000000000000000d2", name: "Advanced" } },
);
