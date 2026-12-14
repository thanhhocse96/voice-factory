import { SEL } from './selectors.mjs';

/** Parse a Vietnamese-formatted integer: "13.589.911" -> 13589911. */
export function parseViInt(text) {
  if (text == null) return null;
  const digits = String(text).replace(/[^\d]/g, '');
  return digits === '' ? null : Number(digits);
}

/**
 * Parse the editor counter, e.g.
 * "31/100.000 ký tự → 00:00:02 · 31 điểm"
 * -> { characters: 31, estimatedDuration: "00:00:02", costPoints: 31 }
 */
export function parseCounter(text) {
  const m = String(text ?? '').match(SEL.counterPattern);
  if (!m) return null;
  return {
    characters: parseViInt(m[1]),
    estimatedDuration: m[2],
    costPoints: parseViInt(m[3]),
  };
}

/** Parse "Lịch sử · 9 audio" -> 9. */
export function parseHistoryCount(text) {
  const m = String(text ?? '').match(SEL.historyHeadingPattern);
  return m ? Number(m[1]) : null;
}

/** Random pacing delay between jobs (rate courtesy, not disguise). */
export function pacingDelayMs(minMs, maxMs, random = Math.random) {
  const lo = Math.max(0, Math.min(minMs, maxMs));
  const hi = Math.max(lo, Math.max(minMs, maxMs));
  return Math.round(lo + random() * (hi - lo));
}

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
