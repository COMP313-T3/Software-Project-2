/**
 * Writing iCalendar files (RFC 5545), which every calendar app reads (US-038).
 */

const encoder = new TextEncoder();

/**
 * Text for a property value, with backslashes, semicolons, commas and line breaks escaped.
 *
 * @param {string} value The text.
 * @returns {string} The escaped text.
 */
export function icalText(value) {
  return String(value)
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n");
}

/**
 * A moment in UTC, such as 20261219T160000Z.
 *
 * @param {Date} date The moment.
 * @returns {string} The iCalendar date and time.
 */
export function icalTime(date) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/**
 * Folds a line longer than 75 bytes onto lines that start with a space, as RFC 5545 asks. It never
 * splits a character, so a name with accents stays whole.
 *
 * @param {string} line One content line.
 * @returns {string} The line, folded with CRLF and a space.
 */
export function foldLine(line) {
  const parts = [];
  let current = "";
  let size = 0;
  for (const character of line) {
    const bytes = encoder.encode(character).length;
    // A continuation line starts with a space, which counts toward its 75 bytes.
    if (size + bytes > (parts.length ? 74 : 75)) {
      parts.push(current);
      current = "";
      size = 0;
    }
    current += character;
    size += bytes;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/**
 * @typedef {object} CalendarEvent
 * @property {string} uid Stays the same for the same event, so a calendar updates it in place.
 * @property {Date} start When it starts.
 * @property {Date} end When it ends.
 * @property {string} summary Its title.
 * @property {string} location Where it is, or "".
 * @property {string} description Its notes.
 * @property {string} url A link back to it.
 * @property {"CONFIRMED" | "CANCELLED"} status Whether it's still on.
 * @property {Date} [lastModified] When it last changed.
 * @property {number[]} reminders Minutes before the start of each reminder.
 */

/**
 * A whole calendar file. Its lines end with CRLF, as calendar apps expect, and it asks apps that
 * follow it to read it again every 6 hours.
 *
 * @param {{ name: string, description: string, events: CalendarEvent[], now?: Date }} calendar
 * @returns {string} The iCalendar text.
 */
export function icalendar({ name, description, events, now = new Date() }) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//TopSend//My Events//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${icalText(name)}`,
    `X-WR-CALDESC:${icalText(description)}`,
    "REFRESH-INTERVAL;VALUE=DURATION:PT6H",
    "X-PUBLISHED-TTL:PT6H",
  ];
  for (const event of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${event.uid}`,
      `DTSTAMP:${icalTime(now)}`,
      `DTSTART:${icalTime(event.start)}`,
      `DTEND:${icalTime(event.end)}`,
      `SUMMARY:${icalText(event.summary)}`,
      ...(event.location ? [`LOCATION:${icalText(event.location)}`] : []),
      `DESCRIPTION:${icalText(event.description)}`,
      `URL:${event.url}`,
      `STATUS:${event.status}`,
      ...(event.lastModified ? [`LAST-MODIFIED:${icalTime(event.lastModified)}`] : []),
    );
    for (const minutes of event.reminders) {
      lines.push(
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        `DESCRIPTION:${icalText(event.summary)}`,
        `TRIGGER:-PT${minutes}M`,
        "END:VALARM",
      );
    }
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}
