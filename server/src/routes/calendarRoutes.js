import { Router } from "express";
import { CALENDAR_LIMIT_PER_HOUR } from "../constants/calendar.js";
import { createCalendarHandlers } from "../controllers/calendarController.js";
import { hourlyRateLimit } from "../middleware/hourlyRateLimit.js";
import { noStore } from "../middleware/noStore.js";
import { validateParams } from "../middleware/validateParams.js";
import { validateQuery } from "../middleware/validateQuery.js";
import { calendarParamsSchema, calendarQuerySchema } from "../schemas/calendarSchemas.js";

/**
 * Routes under /api/calendar, the Climbers' private calendar links (US-038). A calendar app can't
 * log in, so the link's token is its key: GET /:token.ics answers the Climber's competitions as an
 * iCalendar file (?reminders=1440,120 for reminders, ?competitions= for only some of them, and
 * ?download=1 to save it as a file). It's read-only, never cached, and limited per IP address.
 *
 * @param {{ appUrl: string }} options The web app's address, for the links back to each event.
 * @returns {import("express").Router} The router.
 */
export function createCalendarRoutes({ appUrl }) {
  const router = Router();
  const handlers = createCalendarHandlers({ appUrl });

  router.get(
    "/:file",
    hourlyRateLimit(
      CALENDAR_LIMIT_PER_HOUR,
      "Too many calendar requests from this network. Please try again later.",
    ),
    noStore,
    validateParams(calendarParamsSchema),
    validateQuery(calendarQuerySchema),
    handlers.getCalendar,
  );

  return router;
}
