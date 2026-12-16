import { formatCalendarDate } from "./dateFormat.ts";
import { finalClimberName, type FinalDivision, type FinalResults } from "./finalResultsApi.ts";
import { chosenDivisions } from "./resultsFiles.ts";

/** US-037: the results picture, a square that fits a social post or a screen at the gym. */
export const IMAGE_SIZE = 1080;
/** More divisions than this would make the names too small to read, so the rest stay in the PDF and the CSV. */
export const IMAGE_DIVISIONS = 6;
const FONT = 'Archivo, "Helvetica Neue", Arial, sans-serif';
const EDGE = 72;
const LOGO_RATIO = 317 / 104;

export function imageDivisions(results: FinalResults, divisionId: string): { shown: FinalDivision[]; hidden: number } {
  const divisions = chosenDivisions(results, divisionId);
  return { shown: divisions.slice(0, IMAGE_DIVISIONS), hidden: Math.max(0, divisions.length - IMAGE_DIVISIONS) };
}

function fit(context: CanvasRenderingContext2D, text: string, width: number): string {
  if (context.measureText(text).width <= width) return text;
  const characters = [...text];
  while (characters.length && context.measureText(characters.join("").trimEnd() + "…").width > width) characters.pop();
  return characters.join("").trimEnd() + "…";
}

/** Letter-spaced capitals, drawn one letter at a time since not every browser spaces canvas text. */
function spaced(context: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number, align: "left" | "right" = "left") {
  const letters = [...text];
  const width = letters.reduce((total, letter) => total + context.measureText(letter).width, 0) + spacing * (letters.length - 1);
  let at = align === "right" ? x - width : x;
  for (const letter of letters) {
    context.fillText(letter, at, y);
    at += context.measureText(letter).width + spacing;
  }
}

function roundedBox(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}

/** TopSend's dark and sunset colors behind two mountain ranges. It's drawn, not loaded, so the picture needs no other image. */
function backdrop(context: CanvasRenderingContext2D) {
  const sky = context.createLinearGradient(0, 0, 0, IMAGE_SIZE);
  sky.addColorStop(0, "#1b140f");
  sky.addColorStop(1, "#271b12");
  context.fillStyle = sky;
  context.fillRect(0, 0, IMAGE_SIZE, IMAGE_SIZE);
  const glow = context.createRadialGradient(820, 1060, 40, 820, 1060, 760);
  glow.addColorStop(0, "rgba(253, 201, 20, 0.2)");
  glow.addColorStop(1, "rgba(253, 201, 20, 0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, IMAGE_SIZE, IMAGE_SIZE);
  const ranges: [string, number[]][] = [
    ["rgba(239, 230, 216, 0.05)", [0, 900, 140, 790, 250, 860, 390, 720, 520, 840, 660, 760, 800, 860, 930, 780, 1080, 850]],
    ["rgba(10, 7, 5, 0.45)", [0, 980, 170, 900, 300, 960, 460, 870, 610, 950, 760, 890, 900, 960, 1080, 910]],
  ];
  for (const [color, points] of ranges) {
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(0, IMAGE_SIZE);
    for (let index = 0; index < points.length; index += 2) context.lineTo(points[index], points[index + 1]);
    context.lineTo(IMAGE_SIZE, IMAGE_SIZE);
    context.closePath();
    context.fill();
  }
}

/** The competition's name, on up to two lines at the largest size that fits. */
function titleLines(context: CanvasRenderingContext2D, name: string): { lines: string[]; size: number } {
  const width = IMAGE_SIZE - EDGE * 2;
  for (const size of [68, 60, 52]) {
    context.font = `700 ${size}px ${FONT}`;
    if (context.measureText(name).width <= width) return { lines: [name], size };
    const words = name.split(/\s+/);
    for (let split = words.length - 1; split > 0; split -= 1) {
      const first = words.slice(0, split).join(" "), second = words.slice(split).join(" ");
      if (context.measureText(first).width <= width && context.measureText(second).width <= width) return { lines: [first, second], size };
    }
  }
  return { lines: [fit(context, name, width)], size: 52 };
}

/**
 * Paints the picture: the TopSend logo, the competition's name, date and gym, and a box for each
 * chosen division with its top three Climbers and their points, in the order of the final standings.
 */
export function paintResultsImage(context: CanvasRenderingContext2D, results: FinalResults, divisionId: string, logo: CanvasImageSource | null): void {
  const { competition } = results;
  const { shown, hidden } = imageDivisions(results, divisionId);
  context.save();
  context.textBaseline = "alphabetic";
  backdrop(context);

  if (logo) context.drawImage(logo, EDGE, 60, 54 * LOGO_RATIO, 54);
  else {
    context.fillStyle = "#efe6d8";
    context.font = `700 40px ${FONT}`;
    context.fillText("TopSend", EDGE, 102);
  }
  context.fillStyle = "#fdc914";
  context.font = `700 24px ${FONT}`;
  spaced(context, "FINAL RESULTS", IMAGE_SIZE - EDGE, 96, 4, "right");

  const title = titleLines(context, competition.name);
  context.fillStyle = "#f6efe4";
  context.font = `700 ${title.size}px ${FONT}`;
  let y = 160;
  for (const line of title.lines) {
    y += title.size * 1.12;
    context.fillText(line, EDGE, y);
  }
  context.fillStyle = "#b8a998";
  context.font = `500 30px ${FONT}`;
  y += 50;
  context.fillText(fit(context, [formatCalendarDate(competition.date), competition.gym?.name].filter(Boolean).join(" · "), IMAGE_SIZE - EDGE * 2), EDGE, y);

  const top = y + 44, bottom = 952, gap = 24;
  const columns = shown.length > 1 ? 2 : 1, rows = Math.max(1, Math.ceil(shown.length / columns));
  const boxWidth = (IMAGE_SIZE - EDGE * 2 - gap * (columns - 1)) / columns;
  const boxHeight = Math.min(250, (bottom - top - gap * (rows - 1)) / rows);
  shown.forEach((division, index) => {
    const x = EDGE + (index % columns) * (boxWidth + gap), boxTop = top + Math.floor(index / columns) * (boxHeight + gap);
    roundedBox(context, x, boxTop, boxWidth, boxHeight, 18);
    context.fillStyle = "rgba(23, 17, 13, 0.8)";
    context.fill();
    context.strokeStyle = "rgba(239, 230, 216, 0.16)";
    context.lineWidth = 2;
    context.stroke();

    const line = Math.min(54, (boxHeight - 64) / 3);
    const size = Math.round(Math.min(30, line * 0.62));
    context.fillStyle = "#fdc914";
    context.font = `700 ${Math.round(size * 0.8)}px ${FONT}`;
    spaced(context, fit(context, division.name.toUpperCase(), boxWidth - 56), x + 28, boxTop + 44, 3);
    const podium = division.standings.slice(0, 3);
    if (!podium.length) {
      context.fillStyle = "#b8a998";
      context.font = `500 ${size}px ${FONT}`;
      context.fillText("No Climbers competed", x + 28, boxTop + 44 + line);
    }
    podium.forEach((entry, place) => {
      const baseline = boxTop + 44 + line * (place + 1);
      context.font = `700 ${size}px ${FONT}`;
      const points = String(entry.totalScore), pointsWidth = context.measureText(points).width;
      context.fillStyle = "#f6efe4";
      context.fillText(String(entry.rank), x + 28, baseline);
      context.fillText(points, x + boxWidth - 28 - pointsWidth, baseline);
      const nameX = x + 28 + size * 1.25;
      context.font = `500 ${size}px ${FONT}`;
      context.fillStyle = "#efe6d8";
      context.fillText(fit(context, finalClimberName(entry), x + boxWidth - 28 - pointsWidth - 20 - nameX), nameX, baseline);
    });
  });

  context.fillStyle = "#b8a998";
  context.font = `500 22px ${FONT}`;
  const note = hidden ? `Showing ${shown.length} of ${shown.length + hidden} divisions` : `Top three in ${shown.length === 1 ? "the division" : "each division"}`;
  context.fillText(`${note} · Full results on TopSend`, EDGE, 1012);
  context.restore();
}
