import logoUrl from "../assets/brand/topsend-logo.png";
import type { PdfLogo } from "./resultsPdf.ts";

/** US-037: what the PDF and the picture are made with besides the results: the logo and the app's font. */
export async function loadLogo(): Promise<HTMLImageElement | null> {
  try {
    const image = new Image();
    image.src = logoUrl;
    await image.decode();
    return image;
  } catch {
    return null;
  }
}

/** The picture uses Archivo, so it waits for the font. Without it, the picture falls back to a system font. */
export async function fontsReady(): Promise<void> {
  try {
    await Promise.all(["700 68px Archivo", "500 30px Archivo"].map(font => document.fonts.load(font)));
  } catch {
    return;
  }
}

/** A canvas to draw on, or null in a browser that can't draw. */
export function drawingSurface(width: number, height: number): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } | null {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  try {
    const context = canvas.getContext("2d");
    return context ? { canvas, context } : null;
  } catch {
    return null;
  }
}

/** The logo as a JPEG on the PDF band's dark color, so its transparent edges blend into the band without a separate mask. */
export function logoForPdf(image: HTMLImageElement | null): PdfLogo | null {
  if (!image) return null;
  const width = image.naturalWidth || 317, height = image.naturalHeight || 104;
  const surface = drawingSurface(width, height);
  if (!surface) return null;
  try {
    surface.context.fillStyle = "#17110d";
    surface.context.fillRect(0, 0, width, height);
    surface.context.drawImage(image, 0, 0, width, height);
    const data = surface.canvas.toDataURL("image/jpeg", 0.92);
    if (!data.startsWith("data:image/jpeg;base64,")) return null;
    const binary = atob(data.slice(data.indexOf(",") + 1));
    const jpeg = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) jpeg[index] = binary.charCodeAt(index);
    return { jpeg, width, height };
  } catch {
    return null;
  }
}

export function canvasFile(canvas: HTMLCanvasElement, type: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error("The picture couldn't be made."))), type);
  });
}
