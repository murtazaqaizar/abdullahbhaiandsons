"use client";

import { useEffect, useReducer } from "react";

// Nudges start this soon after an answer from the server, and each wait is a quarter
// longer than the last. Close together at first, because one page can need several;
// further apart later, so a slow computer gets time to finish a long redraw.
const FIRST_MS = 30;
const GROWTH = 1.25;
const STOP_MS = 3000; // no more once the wait has grown to this (about 14 s in all)

/**
 * Stops saves from hanging on "Saving…" with the old page still showing.
 *
 * The React that ships inside Next 16.2.10 (19.3.0-canary-3f0b9e61) can miss its own
 * wake-up: the new page arrives while React is waiting for it, React is never told,
 * and the update waits for good. Everything saved in a transition is affected: forms
 * using useTransition or useActionState, router.refresh() and router.push().
 * See https://github.com/vercel/next.js/issues/98303.
 *
 * Any other state change makes React look at waiting updates again. So this makes a
 * run of empty ones after each answer from the server. It draws nothing.
 *
 * It sits once in the root layout and covers every page. It can go once the software
 * is on a Next whose React does not do this, after repeating 25 saves in a row on
 * /settings in a production build (`next dev` never shows the problem).
 */
export function RedrawNudge() {
  const [, nudge] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    let timer: number | undefined;
    let wait = FIRST_MS;

    const schedule = () => {
      timer = window.setTimeout(() => {
        nudge();
        wait *= GROWTH;
        if (wait < STOP_MS) schedule();
        else timer = undefined;
      }, wait);
    };

    // "fetch" is saves, refreshes and page changes; "script" is code a new page needs.
    const observer = new PerformanceObserver((list) => {
      const answered = (list.getEntries() as PerformanceResourceTiming[]).some(
        (e) => e.initiatorType === "fetch" || e.initiatorType === "script"
      );
      if (!answered) return;
      // Already about to nudge: leave it, or a burst of answers would keep putting it off.
      if (timer !== undefined && wait === FIRST_MS) return;
      window.clearTimeout(timer);
      wait = FIRST_MS;
      schedule();
    });
    observer.observe({ type: "resource", buffered: true });

    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, []);

  return null;
}
