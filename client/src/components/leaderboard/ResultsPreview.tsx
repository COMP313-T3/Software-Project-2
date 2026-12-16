import { useEffect, useMemo, useRef } from "react";
import type { FinalResults } from "../../lib/finalResultsApi.ts";
import { IMAGE_SIZE, imageDivisions, paintResultsImage } from "../../lib/resultsImage.ts";
import { csvColumns, csvRows, type ResultsChoice } from "../../lib/resultsFiles.ts";
import { layoutResultsPdf, PAGE, paintPdfPage } from "../../lib/resultsPdf.ts";
import styles from "./DownloadResults.module.css";

const PREVIEW_ROWS = 14;
const PAGE_SCALE = 1.5;

/**
 * US-037: what the chosen file will look like. The PDF's first page and the picture are painted
 * from the same steps as the files, and the CSV shows its first rows as a spreadsheet would.
 */
export default function ResultsPreview({ results, choice, logo, downloadedAt }: { results: FinalResults; choice: ResultsChoice; logo: HTMLImageElement | null; downloadedAt: string }) {
  const pages = useMemo(() => choice.format === "pdf" ? layoutResultsPdf(results, choice, downloadedAt) : [], [results, choice, downloadedAt]);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current;
    if (!element || choice.format === "csv") return;
    let context: CanvasRenderingContext2D | null = null;
    try { context = element.getContext("2d"); } catch { context = null; }
    if (!context) return;
    if (choice.format === "pdf") paintPdfPage(context, pages[0], PAGE_SCALE, logo);
    else paintResultsImage(context, results, choice.divisionId, logo);
  }, [choice.format, choice.divisionId, pages, results, logo]);

  if (choice.format === "csv") {
    const columns = csvColumns(choice.metrics), rows = csvRows(results, choice);
    return <div className={styles.preview}>
      <p className={styles.previewLabel}><span>Preview</span><span>{rows.length + 1} rows, {columns.length} columns</span></p>
      <div className={styles.grid}><table>
        <caption>First rows of the spreadsheet</caption>
        <thead><tr>{columns.map(column => <th key={column} scope="col" className={column === "Division" || column === "Climber" ? undefined : styles.number}>{column}</th>)}</tr></thead>
        <tbody>{rows.slice(0, PREVIEW_ROWS).map((row, index) => <tr key={index}>{row.map((cell, column) => <td key={column} className={typeof cell === "number" ? styles.number : undefined}>{cell}</td>)}</tr>)}</tbody>
      </table></div>
      {rows.length > PREVIEW_ROWS && <p className={styles.more}>And {rows.length - PREVIEW_ROWS} more {rows.length - PREVIEW_ROWS === 1 ? "row" : "rows"} in the file.</p>}
    </div>;
  }
  if (choice.format === "pdf") {
    return <div className={styles.preview}>
      <p className={styles.previewLabel}><span>Preview</span><span>Letter, {pages.length} {pages.length === 1 ? "page" : "pages"}</span></p>
      <canvas ref={canvas} className={styles.page} width={PAGE.width * PAGE_SCALE} height={PAGE.height * PAGE_SCALE} role="img" aria-label={`Page 1 of ${pages.length} of the results sheet`} />
      {pages.length > 1 && <p className={styles.more}>Showing page 1. The file has {pages.length} pages.</p>}
    </div>;
  }
  const { shown, hidden } = imageDivisions(results, choice.divisionId);
  return <div className={styles.preview}>
    <p className={styles.previewLabel}><span>Preview</span><span>{IMAGE_SIZE} x {IMAGE_SIZE} px</span></p>
    <canvas ref={canvas} className={styles.picture} width={IMAGE_SIZE} height={IMAGE_SIZE} role="img" aria-label={`Results picture with the top three Climbers of ${shown.length} ${shown.length === 1 ? "division" : "divisions"}`} />
    {hidden > 0 && <p className={styles.more}>The picture shows the first {shown.length} divisions. Choose one division to make a picture of another.</p>}
  </div>;
}
