import * as calendarService from "../services/calendarService.js";

/**
 * GET /api/competitions/my-events/calendar-link (US-038). Answers the logged-in Climber's private
 * calendar link, making it the first time.
 *
 * @param {import("express").Request} req Request with req.auth from requireAuth.
 * @param {import("express").Response} res Outgoing response.
 */
export async function getCalendarLink(req, res) {
  res.json(await calendarService.getCalendarLink(req.auth.userId));
}

/**
 * POST /api/competitions/my-events/calendar-link (US-038). Replaces the Climber's calendar link,
 * so the old one stops working.
 *
 * @param {import("express").Request} req Request with req.auth from requireAuth.
 * @param {import("express").Response} res Outgoing response.
 */
export async function replaceCalendarLink(req, res) {
  res.json(await calendarService.replaceCalendarLink(req.auth.userId));
}

/**
 * The calendar app's route, GET /api/calendar/:token.ics (US-038), which needs the web app's
 * address for the links back to each event.
 *
 * @param {{ appUrl: string }} options The web app's address.
 * @returns {{ getCalendar: import("express").RequestHandler }} The handler.
 */
export function createCalendarHandlers({ appUrl }) {
  return {
    async getCalendar(req, res) {
      const { reminders, competitions, download } = res.locals.query;
      const { fileName, text } = await calendarService.getCalendarFile(
        res.locals.params.token,
        { reminders, competitionIds: competitions },
        { appUrl },
      );
      res.type("text/calendar; charset=utf-8");
      if (download) res.attachment(fileName);
      res.send(text);
    },
  };
}
