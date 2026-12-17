import { useEffect, useId, useRef, useState } from "react";
import { formatCalendarDate, formatTorontoDateTime } from "../../lib/dateFormat.ts";
import { finalResultsProblem, getFinalResults, type FinalResults, type FinalResultsAudience } from "../../lib/finalResultsApi.ts";
import { canvasFile, drawingSurface, fontsReady, loadLogo, logoForPdf } from "../../lib/resultsAssets.ts";
import { chosenDivisions, DEFAULT_CHOICE, FORMATS, resultsCsv, resultsFileName, saveFile, type ResultsChoice, type ResultsFormat } from "../../lib/resultsFiles.ts";
import { IMAGE_SIZE, IMAGE_DIVISIONS, paintResultsImage } from "../../lib/resultsImage.ts";
import { resultsPdf } from "../../lib/resultsPdf.ts";
import workspace from "../gym-admin/GymAdminDashboard.module.css";
import ResultsPreview from "./ResultsPreview.tsx";
import styles from "./DownloadResults.module.css";

type ReadState = { status: "loading" } | { status: "error"; error: unknown } | { status: "ready"; results: FinalResults; logo: HTMLImageElement | null };
const ORDER: ResultsFormat[] = ["pdf", "csv", "png"];

/** Makes the chosen file from the final rankings, entirely in the browser. */
async function makeFile(results: FinalResults, choice: ResultsChoice, logo: HTMLImageElement | null): Promise<Blob> {
  if (choice.format === "csv") return new Blob([resultsCsv(results, choice)], { type: FORMATS.csv.type });
  if (choice.format === "pdf") {
    const now = new Date();
    return new Blob([resultsPdf(results, choice, { downloadedAt: formatTorontoDateTime(now.toISOString()), createdAt: now, logo: logoForPdf(logo) })], { type: FORMATS.pdf.type });
  }
  const surface = drawingSurface(IMAGE_SIZE, IMAGE_SIZE);
  if (!surface) throw new Error("This browser can't draw the picture.");
  paintResultsImage(surface.context, results, choice.divisionId, logo);
  return canvasFile(surface.canvas, FORMATS.png.type);
}

/**
 * US-037 -> AC-025: the Download final results dialog. It reads the final rankings when it opens, so
 * the file always has the latest official results, and the server refuses them before the end.
 * Focus starts on Close and goes back to the button that opened it.
 */
export default function DownloadResultsDialog({ competitionId, audience = "manage", onClose, onDownloaded }: { competitionId: string; audience?: FinalResultsAudience; onClose: () => void; onDownloaded: (fileName: string) => void }) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const closingOnPurpose = useRef(false);
  const [read, setRead] = useState<ReadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [choice, setChoice] = useState<ResultsChoice>(DEFAULT_CHOICE);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [openedAt] = useState(() => formatTorontoDateTime(new Date().toISOString()));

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
    Promise.all([getFinalResults(competitionId, audience, controller.signal), loadLogo(), fontsReady()])
      .then(([results, logo]) => { if (!controller.signal.aborted) setRead({ status: "ready", results, logo }); })
      .catch(error => { if (!controller.signal.aborted) setRead({ status: "error", error }); });
    return () => controller.abort();
  }, [competitionId, audience, attempt]);

  const results = read.status === "ready" ? read.results : null;
  const total = results ? results.divisions.reduce((sum, division) => sum + division.climberCount, 0) : 0;
  const chosenClimbers = results ? chosenDivisions(results, choice.divisionId).reduce((sum, division) => sum + division.standings.length, 0) : 0;
  const climbers = (count: number) => `${count} ${count === 1 ? "Climber" : "Climbers"}`;
  const update = (change: Partial<ResultsChoice>) => { setProblem(""); setChoice(now => ({ ...now, ...change })); };

  async function download() {
    if (!results || busy) return;
    setBusy(true);
    setProblem("");
    try {
      const fileName = resultsFileName(results, choice);
      saveFile(await makeFile(results, choice, read.status === "ready" ? read.logo : null), fileName);
      setBusy(false);
      onDownloaded(fileName);
    } catch {
      setBusy(false);
      setProblem("This browser couldn't make the file. Try another format, or another browser.");
    }
  }

  const subtitle = results ? [results.competition.name, formatCalendarDate(results.competition.date), results.competition.gym?.name].filter(Boolean).join(" · ") : "Final rankings from the official results";
  return <dialog ref={dialog} aria-labelledby={`${id}-title`} aria-describedby={`${id}-subtitle`} className={styles.dialog} aria-busy={busy || undefined}
    onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
    onClose={() => { if (!closingOnPurpose.current && dialog.current?.open === false) onClose(); }}>
    <div className={styles.head}>
      <div><h2 id={`${id}-title`}>Download final results</h2><p id={`${id}-subtitle`}>{subtitle}</p></div>
      <button ref={closeButton} type="button" className={workspace.secondary} disabled={busy} onClick={onClose}>Close</button>
    </div>
    {read.status === "loading" ? <div className={styles.message}><p role="status">Loading the final results…</p></div>
      : read.status === "error" ? <div className={styles.message} role="alert"><p>{finalResultsProblem(read.error)}</p>
        <button type="button" className={workspace.secondary} onClick={() => { setRead({ status: "loading" }); setAttempt(value => value + 1); }}>Try again</button></div>
      : <div className={styles.body}>
        <div className={styles.options}>
          <fieldset className={styles.fieldset}><legend>Format</legend>
            {ORDER.map(format => <label key={format} className={styles.choice}>
              <input type="radio" name={`${id}-format`} value={format} checked={choice.format === format} onChange={() => update({ format })} />
              <span><strong>{FORMATS[format].label}</strong><small>{FORMATS[format].note}</small></span>
              <span className={styles.extension} aria-hidden="true">.{FORMATS[format].extension}</span>
            </label>)}
          </fieldset>
          <div className={styles.field}><label htmlFor={`${id}-divisions`}>Divisions</label>
            <select id={`${id}-divisions`} value={choice.divisionId} onChange={event => update({ divisionId: event.target.value })}>
              <option value="">All divisions ({climbers(total)})</option>
              {read.results.divisions.map(division => <option key={division._id} value={division._id}>{division.name} ({climbers(division.climberCount)})</option>)}
            </select></div>
          {choice.format !== "png" ? <fieldset className={styles.fieldset}><legend>Include</legend>
            <label className={styles.check}><input type="checkbox" checked={choice.metrics} onChange={event => update({ metrics: event.target.checked })} /><span>Sends, flashes and attempts to tops</span></label>
            {choice.format === "pdf" && <label className={styles.check}><input type="checkbox" checked={choice.details} onChange={event => update({ details: event.target.checked })} /><span>Gym, date, times, address and scoring format</span></label>}
          </fieldset> : <p className={styles.small}>The picture shows the top three Climbers of up to {IMAGE_DIVISIONS} divisions, with the competition's date and gym.</p>}
          <p className={styles.small}>File name: <strong>{resultsFileName(read.results, choice)}</strong></p>
        </div>
        {chosenClimbers ? <ResultsPreview results={read.results} choice={choice} logo={read.logo} downloadedAt={openedAt} />
          : <div className={styles.preview}><p className={styles.empty} role="status">No Climbers were ranked in {choice.divisionId ? "this division" : "this competition"}, so there are no results to download.</p></div>}
      </div>}
    <div className={styles.foot}>
      <p className={styles.note}>Final results come from the official result records. Downloading doesn't change them.</p>
      {problem && <p className={styles.problem} role="alert">{problem}</p>}
      <button type="button" className={workspace.secondary} disabled={busy} onClick={onClose}>Cancel</button>
      <button type="button" className={workspace.primary} disabled={!results || !chosenClimbers || busy} onClick={() => void download()}>{busy ? "Preparing the file…" : FORMATS[choice.format].action}</button>
    </div>
  </dialog>;
}
