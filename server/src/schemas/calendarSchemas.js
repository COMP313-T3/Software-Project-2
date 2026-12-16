import { z } from "zod";
import { CALENDAR_MAX_COMPETITIONS, CALENDAR_REMINDERS } from "../constants/calendar.js";
import { objectId } from "./commonFields.js";

const LINK_MESSAGE = "This isn't a calendar link.";
const REMINDER_MESSAGE = `Reminders must be ${CALENDAR_REMINDERS.join(" or ")} minutes before the start.`;

/** A list separated by commas in a query string, such as reminders=1440,120. Empty means none. */
function commaList(value) {
  if (typeof value !== "string") return value;
  const items = value.split(",").map((item) => item.trim()).filter(Boolean);
  return items.length ? items : undefined;
}

/** GET /api/calendar/:file, where the file is the link's token and .ics. */
export const calendarParamsSchema = z
  .object({ file: z.string({ error: LINK_MESSAGE }).regex(/^[A-Za-z0-9_-]{32}\.ics$/, { error: LINK_MESSAGE }) })
  .transform(({ file }) => ({ token: file.slice(0, -".ics".length) }));

/** The reminders, only some competitions, and whether to download the calendar as a file. */
export const calendarQuerySchema = z.object({
  reminders: z.preprocess(
    commaList,
    z
      .array(
        z.coerce
          .number({ error: REMINDER_MESSAGE })
          .int({ error: REMINDER_MESSAGE })
          .refine((minutes) => CALENDAR_REMINDERS.includes(minutes), { error: REMINDER_MESSAGE }),
      )
      .transform((minutes) => [...new Set(minutes)].sort((a, b) => b - a))
      .default([]),
  ),
  competitions: z.preprocess(
    commaList,
    z
      .array(objectId("competition"))
      .max(CALENDAR_MAX_COMPETITIONS, {
        error: `Choose at most ${CALENDAR_MAX_COMPETITIONS} competitions.`,
      })
      .transform((ids) => [...new Set(ids)])
      .optional(),
  ),
  download: z
    .enum(["1"], { error: "Download must be 1 or left out." })
    .optional()
    .transform((value) => value === "1"),
});
