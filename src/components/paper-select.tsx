"use client";

// The A4 / A5 picker above every printed document, and the print rules for A5.
//
// The choice is remembered on this device, because a shop usually keeps one
// paper size in its printer. It never leaves the browser: the server always
// lays the document out for A4, and A5 is that layout shrunk (see lib/paper.ts).
//
// The <style> below comes AFTER PrintSheet's own, so its @page size and sizes
// win when A5 is picked.

import { useSyncExternalStore } from "react";
import { A5_ROOT_FONT_PT, A5_SCALE, FIXED_TEXT_PX, PAPER_SIZES, parsePaper, type PaperSize } from "@/lib/paper";

const KEY = "print-paper";
const CHANGED = "print-paper-changed";

// The saved choice, read straight from localStorage. The server (and a browser
// that blocks storage) always sees A4.
function readPaper(): PaperSize {
  try {
    return parsePaper(localStorage.getItem(KEY));
  } catch {
    return "A4";
  }
}
function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

export function PaperSelect({
  artwork,
  marginsMm,
  dateField,
}: {
  /** True when the letterhead image is printed behind the document. */
  artwork: boolean;
  /** The saved A4 margins: top, side, bottom. */
  marginsMm: { top: number; side: number; bottom: number };
  /** Where the letterhead's "Date: ____" rule sits on A4, if it has one. */
  dateField: { xMm: number; yMm: number } | null;
}) {
  const paper = useSyncExternalStore(subscribe, readPaper, () => "A4" as PaperSize);

  const choose = (p: PaperSize) => {
    try {
      localStorage.setItem(KEY, p);
    } catch {}
    window.dispatchEvent(new Event(CHANGED));
  };

  const k = A5_SCALE;
  const { top, side, bottom } = marginsMm;
  const mm = (n: number) => `${(n * k).toFixed(2)}mm`;

  return (
    <>
      {paper === "A5" && (
        <style>{`
          @page { size: A5; margin: ${artwork ? "0" : `${mm(top)} ${mm(side)} ${mm(bottom)}`}; }
          @media print {
            /* Scale root font-size (rem) and letterhead padding directly instead
               of CSS zoom: Safari ignores zoom on rem units, leaving tables and
               totals oversized while margins shrink. */
            html, body { font-size: ${(A5_ROOT_FONT_PT * k).toFixed(2)}pt !important; }
            ${FIXED_TEXT_PX.map((px) => `.print-sheet [class~="text-[${px}px]"] { font-size: ${px / 16}rem; }`).join("\n            ")}
            /* A5 text is raised before the shrink, so item rows give a little back. */
            .print-sheet td.py-2 { padding-top: 0.4rem; padding-bottom: 0.4rem; }
            /* The sales report's ten columns need a little more squeezing here:
               smaller text, and the date on two lines. */
            .print-sheet table.print-compact { font-size: 0.6rem; }
            .print-sheet table.print-compact :is(th, td) { font-size: inherit; }
            .print-sheet table.print-compact .print-year { display: block; }
            /* Shrink letterhead padding only on browsers that honour @page size.
               iOS Safari still prints an A4/Letter sheet, so keeping A4 padding
               there keeps the text clear of the letterhead header. */
            @supports not (-webkit-touch-callout: none) {
              .print-sheet.has-letterhead {
                padding: ${mm(top)} ${mm(side)} ${mm(bottom)} !important;
              }
              ${
                dateField
                  ? `.letterhead-date { top: ${mm(dateField.yMm)} !important; left: ${mm(dateField.xMm)} !important; font-size: ${(10 * k).toFixed(2)}pt !important; }`
                  : ""
              }
            }
          }
        `}</style>
      )}
      <div className="no-print mb-2 flex items-center justify-end gap-2 text-sm text-ink-muted">
        <label htmlFor="print-paper">Paper</label>
        <select
          id="print-paper"
          className="rounded-control border border-line-strong bg-surface px-2 py-1 text-sm text-ink"
          value={paper}
          onChange={(e) => choose(parsePaper(e.target.value))}
        >
          {PAPER_SIZES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        {paper === "A5" && <span className="text-[13px]">Prints the page below shrunk to fit A5.</span>}
      </div>
    </>
  );
}
