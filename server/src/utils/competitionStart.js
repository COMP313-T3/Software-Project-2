import mongoose from "mongoose";
import { COMPETITION_STATUS, REGISTRATION_STATUS } from "../constants/competitions.js";
import { AppError } from "./AppError.js";

/**
 * When a competition starts and ends (FR-004, AC-021): its calendar date at its start and end
 * times, in Toronto. Until the start a Climber sees a countdown and only their registration status,
 * so everything a Climber opens during the competition checks hasStarted first. Climbers record
 * their own results until the end, and a countdown to it shows while the competition is on.
 */

const TORONTO = "America/Toronto";

/** A start or end time as it's saved: 24-hour HH:mm, such as 10:00 or 18:30. */
export const START_TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

const TORONTO_CLOCK = new Intl.DateTimeFormat("en-CA", {
  timeZone: TORONTO,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

const TORONTO_DAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: TORONTO,
  year: "numeric",
  month: "long",
  day: "numeric",
});

const TORONTO_TIME = new Intl.DateTimeFormat("en-CA", {
  timeZone: TORONTO,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

/** How far Toronto's clock is from UTC at an instant, in milliseconds. Negative: behind UTC. */
function torontoOffset(instant) {
  const parts = Object.fromEntries(
    TORONTO_CLOCK.formatToParts(new Date(instant)).map(({ type, value }) => [type, Number(value)]),
  );
  const shown = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return shown - Math.floor(instant / 1000) * 1000;
}

/**
 * The instant a Toronto clock shows a date and time. The offset is looked up twice, since the
 * first guess can land on the other side of a clock change. A time the fall change repeats is its
 * first occurrence, and a time the spring change skips is moved an hour later, past the gap.
 */
function torontoInstant(year, month, day, hour, minute) {
  const wall = Date.UTC(year, month, day, hour, minute);
  const guess = wall - torontoOffset(wall);
  const instant = wall - torontoOffset(guess);
  return wall - torontoOffset(instant) === instant ? instant : Math.max(guess, instant);
}

/**
 * The start time a competition has, or null for one saved before start times existed.
 *
 * @param {{ startTime?: string | null }} competition The competition.
 * @returns {string | null} HH:mm, or null.
 */
export function startTimeOf(competition) {
  return typeof competition.startTime === "string" && START_TIME_PATTERN.test(competition.startTime)
    ? competition.startTime
    : null;
}

/**
 * The moment a competition starts. Without a start time, that's 12:00 a.m. on its date.
 *
 * @param {{ date: Date, startTime?: string | null }} competition Its date, at midnight UTC as
 *   competition dates are stored, and its start time.
 * @returns {Date} The start, as an instant.
 */
export function startsAtOf(competition) {
  const [hour, minute] = (startTimeOf(competition) ?? "00:00").split(":").map(Number);
  const { date } = competition;
  return new Date(torontoInstant(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), hour, minute));
}

/**
 * The end time a competition has, or null for one saved before end times existed.
 *
 * @param {{ endTime?: string | null }} competition The competition.
 * @returns {string | null} HH:mm, or null.
 */
export function endTimeOf(competition) {
  return typeof competition.endTime === "string" && START_TIME_PATTERN.test(competition.endTime)
    ? competition.endTime
    : null;
}

/**
 * The moment a competition ends. Without an end time, that's the end of its date: 12:00 a.m. the
 * next day.
 *
 * @param {{ date: Date, endTime?: string | null }} competition Its date, at midnight UTC as
 *   competition dates are stored, and its end time.
 * @returns {Date} The end, as an instant.
 */
export function endsAtOf(competition) {
  const { date } = competition;
  const endTime = endTimeOf(competition);
  const [hour, minute] = (endTime ?? "00:00").split(":").map(Number);
  const day = date.getUTCDate() + (endTime ? 0 : 1);
  return new Date(torontoInstant(date.getUTCFullYear(), date.getUTCMonth(), day, hour, minute));
}

/**
 * Whether a competition has ended, so Climbers can no longer record their own results.
 *
 * @param {{ date: Date, endTime?: string | null }} competition The competition.
 * @param {Date} [now] The moment to check.
 * @returns {boolean} True from its end on.
 */
export function hasEnded(competition, now = new Date()) {
  return now.getTime() >= endsAtOf(competition).getTime();
}

/**
 * Whether a competition has started.
 *
 * @param {{ date: Date, startTime?: string | null }} competition The competition.
 * @param {Date} [now] The moment to check.
 * @returns {boolean} True from its start on.
 */
export function hasStarted(competition, now = new Date()) {
  return now.getTime() >= startsAtOf(competition).getTime();
}

/**
 * Toronto's calendar date at an instant, as the midnight-UTC Date that competition dates are stored
 * as, and the time its clock shows, as HH:mm.
 *
 * @param {Date} now The instant.
 * @returns {{ date: Date, time: string }}
 */
function torontoClockAt(now) {
  const parts = Object.fromEntries(TORONTO_CLOCK.formatToParts(now).map(({ type, value }) => [type, value]));
  return {
    date: new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day))),
    time: `${parts.hour}:${parts.minute}`,
  };
}

/**
 * The part of a competition query that keeps the ones that have ended: those on an earlier date,
 * and those on today's date whose end time has come. One saved without an end time ends at the end
 * of its date, so it hasn't ended on that date. Saved times are zero-padded HH:mm, so they compare
 * as text. The operators are built here, so they're marked trusted for sanitizeFilter.
 *
 * @param {Date} [now] The moment to check.
 * @returns {{ $or: object[] }}
 */
export function endedFilter(now = new Date()) {
  const { date, time } = torontoClockAt(now);
  return {
    $or: [
      { date: mongoose.trusted({ $lt: date }) },
      { date, endTime: mongoose.trusted({ $lte: time }) },
    ],
  };
}

/**
 * The part of a competition query that keeps the ones that haven't ended: those on a later date,
 * and those on today's date whose end time is still to come or that have none.
 *
 * @param {Date} [now] The moment to check.
 * @returns {{ $or: object[] }}
 */
export function notEndedFilter(now = new Date()) {
  const { date, time } = torontoClockAt(now);
  return {
    $or: [
      { date: mongoose.trusted({ $gt: date }) },
      { date, endTime: mongoose.trusted({ $gt: time }) },
      { date, endTime: null },
    ],
  };
}

/**
 * The part of a competition query that keeps the ones that haven't started: those on a later date,
 * and those on today's date whose start time is still to come. One saved without a start time
 * starts at 12:00 a.m., so it has started on its date.
 *
 * @param {Date} [now] The moment to check.
 * @returns {{ $or: object[] }}
 */
export function notStartedFilter(now = new Date()) {
  const { date, time } = torontoClockAt(now);
  return {
    $or: [
      { date: mongoose.trusted({ $gt: date }) },
      { date, startTime: mongoose.trusted({ $gt: time }) },
    ],
  };
}

/**
 * Whether Climbers can register for a competition now: its Gym Administrator has registration
 * open, and it hasn't started. Registration closes for good at the start, whatever is saved.
 *
 * @param {{ registrationStatus: string, date: Date, startTime?: string | null }} competition The competition.
 * @param {Date} [now] The moment to check.
 * @returns {boolean}
 */
export function registrationOpenNow(competition, now = new Date()) {
  return competition.registrationStatus === REGISTRATION_STATUS.OPEN && !hasStarted(competition, now);
}

/**
 * The registration status every page shows for a competition: OPEN only while registrationOpenNow.
 *
 * @param {{ registrationStatus: string, date: Date, startTime?: string | null }} competition The competition.
 * @param {Date} [now] The moment to check.
 * @returns {"OPEN" | "CLOSED"}
 */
export function registrationStatusOf(competition, now = new Date()) {
  return registrationOpenNow(competition, now) ? REGISTRATION_STATUS.OPEN : REGISTRATION_STATUS.CLOSED;
}

/**
 * What a Climber's pages need to show a competition's start and end: its start and end times, the
 * instants they come, for countdowns that are right in any time zone, and whether each has come.
 *
 * @param {{ date: Date, startTime?: string | null, endTime?: string | null }} competition The competition.
 * @param {Date} [now] The moment to check.
 * @returns {{ startTime: string | null, startsAt: string, started: boolean, endTime: string | null, endsAt: string, ended: boolean }}
 */
export function startFields(competition, now = new Date()) {
  const startsAt = startsAtOf(competition);
  const endsAt = endsAtOf(competition);
  return {
    startTime: startTimeOf(competition),
    startsAt: startsAt.toISOString(),
    started: now.getTime() >= startsAt.getTime(),
    endTime: endTimeOf(competition),
    endsAt: endsAt.toISOString(),
    ended: now.getTime() >= endsAt.getTime(),
  };
}

/**
 * The refusal for something that opens at the start. details.startsAt lets the page count down
 * and ask again by itself.
 *
 * @param {{ date: Date, startTime?: string | null }} competition The competition.
 * @param {string} [opens] What opens at the start, as a sentence.
 * @returns {AppError} 409 COMPETITION_NOT_STARTED.
 */
export function competitionNotStarted(competition, opens = "Your scorecard and the leaderboard open then.") {
  const startsAt = startsAtOf(competition);
  // The time ends with a period of its own, as in "10:00 a.m.", so the sentence adds none after it.
  const time = TORONTO_TIME.format(startsAt);
  const starts = `This competition starts on ${TORONTO_DAY.format(startsAt)} at ${time}`;
  const error = new AppError(409, "COMPETITION_NOT_STARTED", `${starts}${time.endsWith(".") ? "" : "."} ${opens}`);
  error.details = { startsAt: startsAt.toISOString() };
  return error;
}

/**
 * The refusal for a competition's final results before its end time (US-037). Until then results
 * can still be recorded, so the standings aren't final yet.
 *
 * @param {{ date: Date, endTime?: string | null }} competition The competition.
 * @returns {AppError} 409 COMPETITION_NOT_ENDED, with details.endsAt for the page.
 */
export function competitionNotEnded(competition) {
  const endsAt = endsAtOf(competition);
  // The time ends with a period of its own, as in "5:00 p.m.", so the sentence adds none after it.
  const time = TORONTO_TIME.format(endsAt);
  const error = new AppError(
    409,
    "COMPETITION_NOT_ENDED",
    `This competition ends on ${TORONTO_DAY.format(endsAt)} at ${time}${time.endsWith(".") ? "" : "."} Its final results can be downloaded then.`,
  );
  error.details = { endsAt: endsAt.toISOString() };
  return error;
}

/**
 * Holds a Climber or a Visitor back until a PUBLISHED competition starts (AC-021). A cancelled
 * competition has no start to wait for, so it's never held back, and neither is a draft, which
 * the access checks before this one already refuse.
 *
 * @param {{ status: string, date: Date, startTime?: string | null }} competition The competition.
 * @param {{ now?: Date, opens?: string }} [options] The moment to check, and what opens.
 * @throws {AppError} 409 COMPETITION_NOT_STARTED.
 */
export function assertStarted(competition, { now = new Date(), opens } = {}) {
  if (competition.status !== COMPETITION_STATUS.PUBLISHED) return;
  if (!hasStarted(competition, now)) throw competitionNotStarted(competition, opens);
}

/**
 * The refusal for a Climber's scorecard once its competition has ended (AC-024). The results are
 * final then, and the Climber's final place is on the leaderboard, which stays open.
 *
 * @returns {AppError} 409 SCORECARD_CLOSED.
 */
export function scorecardClosed() {
  return new AppError(
    409,
    "SCORECARD_CLOSED",
    "This competition is over, so your scorecard is closed. Your final place is on the leaderboard.",
  );
}

/**
 * Closes a Climber's scorecard for good from a PUBLISHED competition's end time (AC-024), so no
 * page, reload, or live update shows it after the end. A cancelled competition has no final
 * results, so its scorecard stays readable.
 *
 * @param {{ status: string, date: Date, endTime?: string | null }} competition The competition.
 * @param {{ now?: Date }} [options] The moment to check.
 * @throws {AppError} 409 SCORECARD_CLOSED.
 */
export function assertScorecardOpen(competition, { now = new Date() } = {}) {
  if (competition.status !== COMPETITION_STATUS.PUBLISHED) return;
  if (hasEnded(competition, now)) throw scorecardClosed();
}
