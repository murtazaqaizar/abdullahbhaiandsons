// Paper sizes a document can be printed on (client: Abdullah Bhai & Sons asked
// for A4 and A5, 2026-12-02).
//
// Every document is laid out for A4. A5 is the same layout shrunk to fit: A5 is
// A4 at 148/210 scale (the two have the same proportions), so the letterhead,
// the margins and the text all shrink together and land in the same places.

export type PaperSize = "A4" | "A5";

export const PAPER_SIZES: PaperSize[] = ["A4", "A5"];

export const PAPER: Record<PaperSize, { widthMm: number; heightMm: number }> = {
  A4: { widthMm: 210, heightMm: 297 },
  A5: { widthMm: 148, heightMm: 210 },
};

/** How much an A4 layout shrinks to fit A5. */
export const A5_SCALE = PAPER.A5.widthMm / PAPER.A4.widthMm;

/**
 * Print text size on A5, against 12pt on A4 (globals.css). A straight shrink
 * would make A4's 10.5pt line text about 7.4pt on A5, too small to read
 * comfortably. 13.5pt before the shrink gives about 8.3pt.
 */
export const A5_ROOT_FONT_PT = 13.5;

/**
 * Text sizes written in px inside printed documents (Tailwind `text-[11px]`).
 * A5 shrinks by changing the root font size, which px ignores, so PaperSelect
 * restates these in rem. Add a size here when a printed document uses a new one.
 */
export const FIXED_TEXT_PX = [11, 12, 13, 14, 15];

export function parsePaper(value: string | null | undefined): PaperSize {
  return value === "A5" ? "A5" : "A4";
}
