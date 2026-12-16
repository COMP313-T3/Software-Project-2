import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { calendarUrl, followLink, getCalendarLink, googleCalendarUrl, outlookCalendarUrl } from "../../lib/calendarApi.ts";
import { fileSlug } from "../../lib/fileNames.ts";
import type { MyEvent } from "../../lib/myEventsApi.ts";
import workspace from "../gym-admin/GymAdminDashboard.module.css";
import styles from "./Calendar.module.css";

/**
 * US-038: Add to calendar for one competition. Google Calendar and Outlook open their own page to
 * add it, in a new tab. Apple Calendar and the calendar file download it as an .ics file, which
 * Apple Calendar, and most other calendar apps, open by themselves. The menu closes on Esc or a
 * click outside it, and the arrow keys move between its items.
 */
export default function AddToCalendar({ event, onMessage }: { event: MyEvent; onMessage: (message: string, problem?: boolean) => void }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const anchor = useRef<HTMLSpanElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const name = event.competition.name;

  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    const away = (pointer: PointerEvent) => { if (!anchor.current?.contains(pointer.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  function close(refocus = true) {
    setOpen(false);
    if (refocus) toggle.current?.focus();
  }
  function move(keyEvent: KeyboardEvent<HTMLDivElement>) {
    if (keyEvent.key === "Escape") { keyEvent.preventDefault(); close(); return; }
    if (keyEvent.key === "Tab") { setOpen(false); return; }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(keyEvent.key)) return;
    keyEvent.preventDefault();
    const items = [...(menu.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const next = keyEvent.key === "Home" ? 0 : keyEvent.key === "End" ? items.length - 1 : (at + (keyEvent.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
    items[next]?.focus();
  }
  async function download() {
    if (busy) return;
    setBusy(true);
    try {
      const fileName = `${fileSlug(name, "competition")}.ics`;
      followLink(calendarUrl(await getCalendarLink(), { competitionIds: [event.competition._id], download: true }), fileName);
      onMessage(`Calendar file downloaded: ${fileName}. Open it to add this competition to your calendar.`);
    } catch {
      onMessage("Couldn't make the calendar file. Please try again.", true);
    } finally {
      setBusy(false);
      close();
    }
  }

  return <span ref={anchor} className={styles.anchor}>
    <button ref={toggle} type="button" className={workspace.secondary} aria-label={`Add ${name} to calendar`} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? `${id}-menu` : undefined} disabled={busy} onClick={() => setOpen(value => !value)}>
      {busy ? "Preparing…" : "Add to calendar"}
    </button>
    {open && <div ref={menu} id={`${id}-menu`} className={styles.menu} role="menu" aria-label={`Add ${name} to`} onKeyDown={move}>
      <p className={styles.menuTitle} aria-hidden="true">Add {name} to</p>
      <a className={styles.item} role="menuitem" href={googleCalendarUrl(event)} target="_blank" rel="noopener noreferrer" onClick={() => close(false)}>Google Calendar<small>Opens in a new tab</small></a>
      <button className={styles.item} type="button" role="menuitem" onClick={() => void download()}>Apple Calendar<small>.ics file</small></button>
      <a className={styles.item} role="menuitem" href={outlookCalendarUrl(event)} target="_blank" rel="noopener noreferrer" onClick={() => close(false)}>Outlook<small>Opens in a new tab</small></a>
      <button className={styles.item} type="button" role="menuitem" onClick={() => void download()}>Download .ics file<small>Any calendar app</small></button>
      <p className={styles.menuNote}>Adds the date, the start and end time (Toronto time), the gym's address and a link back to this event.</p>
    </div>}
  </span>;
}
