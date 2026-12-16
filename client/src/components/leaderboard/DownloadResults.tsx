import { useState } from "react";
import workspace from "../gym-admin/GymAdminDashboard.module.css";
import DownloadResultsDialog from "./DownloadResultsDialog.tsx";
import styles from "./DownloadResults.module.css";

/**
 * US-037: Download results, for a Gym Admin, on an ended competition's leaderboard. The page says
 * which file was downloaded until the Gym Admin leaves it.
 */
export default function DownloadResults({ competitionId }: { competitionId: string }) {
  const [open, setOpen] = useState(false);
  const [downloaded, setDownloaded] = useState("");
  return <>
    <div className={styles.actions}>
      <button type="button" className={workspace.primary} aria-haspopup="dialog" onClick={() => setOpen(true)}>Download results</button>
      <span className={styles.hint}>Save the final rankings as a PDF, a spreadsheet (CSV) or an image.</span>
    </div>
    <DownloadedNotice fileName={downloaded} />
    {open && <DownloadResultsDialog competitionId={competitionId} onClose={() => setOpen(false)} onDownloaded={fileName => { setDownloaded(fileName); setOpen(false); }} />}
  </>;
}

export function DownloadedNotice({ fileName }: { fileName: string }) {
  return <p className={fileName ? styles.status : undefined} role="status">{fileName ? `Results downloaded: ${fileName}` : ""}</p>;
}

/** The same option as a link-styled button, for a row of links such as a competition's page in Competition History. */
export function DownloadResultsLink({ onOpen }: { onOpen: () => void }) {
  return <button type="button" className={styles.linkButton} aria-haspopup="dialog" onClick={onOpen}>Download results</button>;
}
