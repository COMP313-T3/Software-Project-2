import mongoose from "mongoose";

const calendarLinkSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    token: { type: String, required: true, unique: true },
  },
  { timestamps: true },
);

/**
 * A Climber's private calendar link (US-038): the token in the address their calendar app reads
 * My Events from. The token is the whole key to that address, so it's 24 random bytes, and
 * replacing it stops the old address at once. The calendar itself is built from the Climber's
 * registrations each time it's read, so nothing else is stored.
 */
export const CalendarLink = mongoose.model("CalendarLink", calendarLinkSchema);
