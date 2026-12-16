/**
 * Climbers' calendars (US-038).
 */

/** The reminders a calendar can have, in minutes before a competition starts: 1 day and 2 hours. */
export const CALENDAR_REMINDERS = Object.freeze([1440, 120]);

/** Calendar requests one network can make in an hour. A calendar app asks every few hours. */
export const CALENDAR_LIMIT_PER_HOUR = 600;

/** The most competitions one downloaded calendar file can be asked for. */
export const CALENDAR_MAX_COMPETITIONS = 50;

/** What calendar apps call a Climber's synced calendar. */
export const CALENDAR_NAME = "TopSend My Events";
