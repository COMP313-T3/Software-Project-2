import { useEffect, useId, useRef, useState } from "react";
import { ApiError } from "../../lib/apiClient.ts";
import { calendarUrl, followLink, getCalendarLink, googleSubscribeUrl, outlookSubscribeUrl, REMINDER_CHOICES, replaceCalendarLink, webcalUrl } from "../../lib/calendarApi.ts";
import { formatCalendarDate, formatTimeRange } from "../../lib/dateFormat.ts";
import { fileSlug } from "../../lib/fileNames.ts";
import type { MyEvent } from "../../lib/myEventsApi.ts";
import workspace from "../gym-admin/GymAdminDashboard.module.css";
import styles from "./Calendar.module.css";

type LinkState = { status: "loading" } | { status: "error" } | { status: "ready"; path: string };
type How = "sync" | "file";

const linkProblem = (error: unknown) => error instanceof ApiError && error.status === 401 ? "Your session has expired. Sign in again to get your calendar link." : "Couldn't get your calendar link. Please try again.";

/**
 * US-038 -> AC-026: Add all to calendar, for every upcoming competition in My Events. The Climber
 * keeps their calendar in sync through their private calendar link, or downloads the competitions
 * they choose as one calendar file, with the reminders they choose either way. Focus starts on
 * Close and goes back to the button that opened it.
 */
export default function CalendarDialog({ events, onClose, onDone }: { events: MyEvent[]; onClose: () => void; onDone: (message: string) => void }) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const linkField = useRef<HTMLInputElement>(null);
  const askButton = useRef<HTMLButtonElement>(null);
  const keepButton = useRef<HTMLButtonElement>(null);
  const asked = useRef(false);
  const closingOnPurpose = useRef(false);
  const [link, setLink] = useState<LinkState>({ status: "loading" });
  const [problem, setProblem] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [how, setHow] = useState<How>("sync");
  const [chosen, setChosen] = useState(() => new Set(events.map(event => event.competition._id)));
  const [reminder, setReminder] = useState(0);
  const [copied, setCopied] = useState("");
  const [replacing, setReplacing] = useState<"" | "asking" | "busy">("");

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closingOnPurpose.current = false;
    if (!element.open) element.showModal();
    closeButton.current?.focus();
    return () => {
      closingOnPurpose.current = true;
      if (element.open) element.close();
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    getCalendarLink(controller.signal)
      .then(path => { if (!controller.signal.aborted) setLink({ status: "ready", path }); })
      .catch(error => { if (!controller.signal.aborted) { setLink({ status: "error" }); setProblem(linkProblem(error)); } });
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    if (replacing === "asking") keepButton.current?.focus();
    else if (!replacing && asked.current) askButton.current?.focus();
    asked.current = replacing !== "";
  }, [replacing]);

  const reminders = REMINDER_CHOICES[reminder].minutes;
  const feed = link.status === "ready" ? calendarUrl(link.path, { reminders }) : "";
  const picked = events.filter(event => chosen.has(event.competition._id));
  const count = (number: number) => `${number} upcoming ${number === 1 ? "competition" : "competitions"}`;

  function toggle(competitionId: string, on: boolean) {
    setChosen(now => { const next = new Set(now); if (on) next.add(competitionId); else next.delete(competitionId); return next; });
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(webcalUrl(feed));
      setCopied("Link copied.");
    } catch {
      linkField.current?.select();
      setCopied("Select the link and copy it.");
    }
  }
  async function replace() {
    setReplacing("busy");
    setProblem("");
    try {
      setLink({ status: "ready", path: await replaceCalendarLink() });
      setCopied("You have a new link. The old one no longer works, so add this one to your calendar.");
    } catch (error) {
      setProblem(error instanceof ApiError && error.status === 401 ? "Your session has expired. Sign in again to make a new link." : "Couldn't make a new link. Please try again.");
    } finally {
      setReplacing("");
    }
  }
  function add() {
    if (link.status !== "ready") return;
    if (how === "sync") {
      followLink(webcalUrl(feed));
      onDone("Your calendar app should ask to subscribe to TopSend My Events. If it didn't open, copy your calendar link into your calendar app.");
      return;
    }
    const fileName = picked.length === 1 ? `${fileSlug(picked[0].competition.name, "competition")}.ics` : "topsend-my-events.ics";
    followLink(calendarUrl(link.path, { reminders, competitionIds: picked.map(event => event.competition._id), download: true }), fileName);
    onDone(`Calendar file downloaded: ${fileName}. Open it to add ${picked.length === 1 ? "this competition" : "these competitions"} to your calendar.`);
  }

  return <dialog ref={dialog} className={styles.dialog} aria-labelledby={`${id}-title`} aria-describedby={`${id}-subtitle`}
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClose={() => { if (!closingOnPurpose.current && dialog.current?.open === false) onClose(); }}>
    <div className={styles.head}>
      <div><h2 id={`${id}-title`}>Add My Events to your calendar</h2><p id={`${id}-subtitle`}>{count(events.length)} · Times are Toronto time</p></div>
      <button ref={closeButton} type="button" className={workspace.secondary} onClick={onClose}>Close</button>
    </div>
    <div className={styles.body}>
      <ul className={styles.events} aria-label="Upcoming competitions">{events.map(event => {
        const times = formatTimeRange(event.competition.startTime, event.competition.endTime);
        const when = `${formatCalendarDate(event.competition.date)}${times ? `, ${times}` : ""} · ${event.competition.gym?.name ?? "Gym unavailable"}`;
        return <li key={event.competition._id}>{how === "file"
          ? <label className={styles.event}><input type="checkbox" checked={chosen.has(event.competition._id)} onChange={change => toggle(event.competition._id, change.target.checked)} /><span><strong>{event.competition.name}</strong><small>{when}</small></span></label>
          : <div className={styles.event}><span aria-hidden="true" /><span><strong>{event.competition.name}</strong><small>{when}</small></span></div>}</li>;
      })}</ul>
      {how === "sync" && <p className={styles.small}>Your synced calendar has every competition you register for, including the ones you register for later.</p>}
      <div className={styles.field}><label htmlFor={`${id}-remind`}>Remind me</label>
        <select id={`${id}-remind`} value={reminder} onChange={change => setReminder(Number(change.target.value))}>
          {REMINDER_CHOICES.map((choice, index) => <option key={choice.label} value={index}>{choice.label}</option>)}
        </select></div>
      <fieldset className={styles.fieldset}><legend>How to add</legend>
        <label className={styles.choice}><input type="radio" name={`${id}-how`} checked={how === "sync"} onChange={() => setHow("sync")} />
          <span><strong>Keep my calendar in sync</strong><small>Your calendar updates by itself when a gym changes a date or time, or when you register for another competition.</small></span><span className={styles.tag}>Stays updated</span></label>
        <label className={styles.choice}><input type="radio" name={`${id}-how`} checked={how === "file"} onChange={() => setHow("file")} />
          <span><strong>Download a calendar file</strong><small>Adds the selected competitions once. Later changes are not updated.</small></span><span className={styles.tag}>.ics</span></label>
      </fieldset>
      {link.status === "loading" ? <p role="status">Getting your calendar link…</p>
        : link.status === "error" ? <div role="alert"><p className={styles.problem}>{problem}</p><button type="button" className={workspace.secondary} onClick={() => { setProblem(""); setLink({ status: "loading" }); setAttempt(value => value + 1); }}>Try again</button></div>
        : how === "sync" && <div className={styles.field}><label htmlFor={`${id}-link`}>Your private calendar link</label>
          <div className={styles.linkRow}><input ref={linkField} id={`${id}-link`} readOnly value={webcalUrl(feed)} onFocus={focus => focus.target.select()} /><button type="button" className={workspace.secondary} onClick={() => void copy()}>Copy link</button></div>
          <p className={styles.subscribe}><a href={googleSubscribeUrl(feed)} target="_blank" rel="noopener noreferrer">Add to Google Calendar</a><a href={outlookSubscribeUrl(feed)} target="_blank" rel="noopener noreferrer">Add to Outlook</a>
            {!replacing && <button ref={askButton} type="button" className={styles.textButton} onClick={() => setReplacing("asking")}>Make a new link</button>}</p>
          {replacing && <div className={styles.confirm} role="group" aria-label="Make a new link"><p>Make a new link? Calendars that follow your current link stop updating, so you add the new one instead.</p>
            <div><button ref={keepButton} type="button" className={workspace.secondary} disabled={replacing === "busy"} onClick={() => setReplacing("")}>Keep my link</button><button type="button" className={workspace.primary} disabled={replacing === "busy"} onClick={() => void replace()}>{replacing === "busy" ? "Making a new link…" : "Make a new link"}</button></div></div>}
          <p className={styles.small} role="status">{copied}</p>
        </div>}
      {link.status === "ready" && problem && <p className={styles.problem} role="alert">{problem}</p>}
    </div>
    <div className={styles.foot}>
      <p className={styles.note}>{how === "sync" ? "Only you can see this link." : "The file has the competitions you chose, with your reminders."}</p>
      <button type="button" className={workspace.secondary} onClick={onClose}>Cancel</button>
      <button type="button" className={workspace.primary} disabled={link.status !== "ready" || (how === "file" && !picked.length)} onClick={add}>Add to calendar</button>
    </div>
  </dialog>;
}
