/** A name as lowercase words joined by hyphens, with accents dropped, for a file name such as fall-classic-2026. */
export function fileSlug(value: string, fallback: string): string {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || fallback;
}
