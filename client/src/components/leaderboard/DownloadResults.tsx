import { useState } from "react";
import workspace from "../gym-admin/GymAdminDashboard.module.css";
import type { FinalResultsAudience } from "../../lib/finalResultsApi.ts";
import DownloadResultsDialog from "./DownloadResultsDialog.tsx";
import styles from "./DownloadResults.module.css";

/**
 * US-037: Download results, on an ended competition's leaderboard for a Gym Admin, and on a
 * Climber's final leaderboard. The page says which file was downloaded until they leave it.
 */
export default function DownloadResults({ competitionId, audience = "manage" }: { competitionId: string; audience?: FinalResultsAudience }) {
  const [open, setOpen] = useState(false);
  const [downloaded, setDownloaded] = useState("");
  return <>
    <div className={styles.actions}>
      <button type="button" className={workspace.primary} aria-haspopup="dialog" onClick={() => setOpen(true)}>Download results</button>
      <span className={styles.hint}>Save the final rankings as a PDF, a spreadsheet (CSV) or an image.</span>
    </div>
    <DownloadedNotice fileName={downloaded} />
    {open && <DownloadResultsDialog competitionId={competitionId} audience={audience} onClose={() => setOpen(false)} onDownloaded={fileName => { setDownloaded(fileName); setOpen(false); }} />}
  </>;
}

export function DownloadedNotice({ fileName }: { fileName: string }) {
  return <p className={fileName ? styles.status : undefined} role="status">{fileName ? `Results downloaded: ${fileName}` : ""}</p>;
}

/** The same option as a link-styled button, for a row of links such as a competition's page in Competition History. */
export function DownloadResultsLink({ onOpen }: { onOpen: () => void }) {
  return <button type="button" className={styles.linkButton} aria-haspopup="dialog" onClick={onOpen}>Download results</button>;
}
