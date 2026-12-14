// Canonical copy of formatStartTime. Used by src/App.jsx and generate-next-class.js.
// netlify/functions/next-class.cjs is CommonJS and keeps a duplicate copy (cross-referenced there);
// keep the two in sync. Tests: tests/formatStartTime.test.mjs (run with plain `node`).
//
// Turns a Sheet "Time" cell into the START TIME ONLY:
//   "10:30 AM - 12:00 PM (90 min)" -> "10:30 AM"
// Rules: drop any "(...)" note, split on - / en dash / em dash / " to ", and return the first part
// if it carries AM/PM. If the first part has no AM/PM (e.g. "10:30-12:00 PM") we do not guess the
// period and return the whole cleaned text instead. Single times and words ("noon") pass through.
// Empty / null / undefined -> "".
export function formatStartTime(timeStr) {
  if (timeStr === null || timeStr === undefined) return ''
  const cleaned = String(timeStr).replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim()
  if (!cleaned) return ''
  const first = cleaned.split(/\s*[-–—]\s*|\s+to\s+/i)[0].trim()
  if (/(am|pm)$/i.test(first)) return first
  return cleaned
}
