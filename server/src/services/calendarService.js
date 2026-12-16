import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import { CALENDAR_NAME } from "../constants/calendar.js";
import { COMPETITION_STATUS, REGISTRATION_RECORD_STATUS } from "../constants/competitions.js";
import { ROLES } from "../constants/roles.js";
import { CalendarLink } from "../models/CalendarLink.js";
import { Registration } from "../models/Registration.js";
import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import { endsAtOf, startsAtOf } from "../utils/competitionStart.js";
import { icalendar } from "../utils/icalendar.js";

/** How each registration state reads in a calendar entry, as on My Events. */
const REGISTRATION_LABELS = Object.freeze({
  [REGISTRATION_RECORD_STATUS.CONFIRMED]: "Confirmed",
  [REGISTRATION_RECORD_STATUS.WAITLIST]: "On the waitlist",
  [REGISTRATION_RECORD_STATUS.PENDING]: "Pending",
});

const DUPLICATE_KEY = 11000;

function calendarNotFound() {
  return new AppError(
    404,
    "CALENDAR_NOT_FOUND",
    "This calendar link no longer works. Get your current link from My Events in TopSend.",
  );
}

/** 24 random bytes, as 32 base64url characters, so a link can't be guessed. */
function newToken() {
  return randomBytes(24).toString("base64url");
}

const linkOf = (link) => ({ path: `/api/calendar/${link.token}.ics` });

/**
 * The logged-in Climber's private calendar link (US-038), made the first time they ask for it.
 *
 * @param {string} userId The Climber, from the access token.
 * @returns {Promise<{ path: string }>} The link's path under the API's address.
 */
export async function getCalendarLink(userId) {
  const existing = await CalendarLink.findOne({ userId }, "token").lean();
  if (existing) return linkOf(existing);
  try {
    return linkOf(await CalendarLink.create({ userId, token: newToken() }));
  } catch (error) {
    // Two first requests at once: the other one made the link, so this one answers it too.
    if (error?.code !== DUPLICATE_KEY) throw error;
    const made = await CalendarLink.findOne({ userId }, "token").lean();
    if (!made) throw error;
    return linkOf(made);
  }
}

/**
 * Gives the Climber a new calendar link. The old one stops working at once, so a link shared by
 * mistake can be taken back.
 *
 * @param {string} userId The Climber, from the access token.
 * @returns {Promise<{ path: string }>} The new link's path.
 */
export async function replaceCalendarLink(userId) {
  const link = await CalendarLink.findOneAndUpdate(
    { userId },
    { $set: { token: newToken() } },
    { new: true, upsert: true, projection: "token" },
  ).lean();
  return linkOf(link);
}

/** A file name from a competition's name, such as riverside-holiday-jam.ics. */
function fileNameOf(name) {
  const slug = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${slug || "competition"}.ics`;
}

/** One competition the Climber registered for, as a calendar event. */
function eventOf(registration, { appUrl, reminders }) {
  const competition = registration.competitionId;
  const cancelled = competition.status === COMPETITION_STATUS.CANCELLED;
  const gym = competition.gymId?.name ?? "";
  const division = registration.divisionId?.name;
  const url = `${appUrl}/my-events/${competition._id}`;
  const registered = REGISTRATION_LABELS[registration.status] ?? registration.status;
  return {
    uid: `competition-${competition._id}@topsend`,
    start: startsAtOf(competition),
    end: endsAtOf(competition),
    summary: cancelled ? `Cancelled: ${competition.name}` : competition.name,
    location: [gym, competition.location].filter(Boolean).join(", "),
    description: [
      cancelled
        ? "This competition was cancelled."
        : `Bouldering competition${gym ? ` at ${gym}` : ""}.`,
      `Your registration: ${registered}${division ? `, ${division} division` : ""}.`,
      `Your event in TopSend: ${url}`,
    ].join("\n"),
    url,
    status: cancelled ? "CANCELLED" : "CONFIRMED",
    lastModified: competition.updatedAt,
    reminders: cancelled ? [] : reminders,
  };
}

/**
 * The calendar a private link answers (US-038): every competition its Climber registered for,
 * except drafts, or only the competitions asked for, in date order. A cancelled competition is
 * marked cancelled, so a calendar that follows the link shows it. The link needs no login, so it
 * answers nothing once it was replaced or its Climber's account was deactivated.
 *
 * @param {string} token The link's token, from its address.
 * @param {{ reminders?: number[], competitionIds?: string[] }} choice The reminders, in minutes
 *   before the start, and only these competitions when given.
 * @param {{ appUrl: string, now?: Date }} options The web app's address, for the links back.
 * @returns {Promise<{ fileName: string, text: string }>} The file's name for a download, and the
 *   iCalendar text.
 * @throws {AppError} 404 CALENDAR_NOT_FOUND.
 */
export async function getCalendarFile(token, { reminders = [], competitionIds } = {}, { appUrl, now = new Date() }) {
  const link = await CalendarLink.findOne({ token }, "userId").lean();
  if (!link) throw calendarNotFound();
  const climber = await User.exists({ _id: link.userId, role: ROLES.CLIMBER, isActive: true });
  if (!climber) throw calendarNotFound();

  const registrations = await Registration.find(
    {
      climberId: link.userId,
      // Built by the server from the validated query, so it's trusted past sanitizeFilter.
      ...(competitionIds ? { competitionId: mongoose.trusted({ $in: competitionIds }) } : {}),
    },
    "competitionId divisionId status",
  )
    .populate([
      {
        path: "competitionId",
        select: "gymId name date startTime endTime location status updatedAt",
        populate: { path: "gymId", select: "name" },
      },
      { path: "divisionId", select: "name" },
    ])
    .lean();

  const listed = registrations
    .filter(
      (registration) =>
        registration.competitionId?._id &&
        registration.competitionId.date &&
        registration.competitionId.status !== COMPETITION_STATUS.DRAFT,
    )
    .sort((a, b) => startsAtOf(a.competitionId) - startsAtOf(b.competitionId));
  const events = listed.map((registration) => eventOf(registration, { appUrl, reminders }));
  return {
    fileName: listed.length === 1 ? fileNameOf(listed[0].competitionId.name) : "topsend-my-events.ics",
    text: icalendar({
      name: CALENDAR_NAME,
      description: "The bouldering competitions you registered for in TopSend.",
      events,
      now,
    }),
  };
}
