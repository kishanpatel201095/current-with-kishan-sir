/* Tests written into the server itself (same fields as in maha/config.json of the app). */
export const FALLBACK = [
  { id: "lrd-2026-12-27", start: "2026-12-27T15:00:00+05:30", min: 180, res: 195, n: 200, parts: [{ n: 80 }, { n: 120 }], pass: 40 },
  { id: "tet1-2026-12-30", start: "2026-12-30T21:00:00+05:30", min: 120, res: 135, n: 150, parts: [{ n: 30 }, { n: 30 }, { n: 30 }, { n: 30 }, { n: 30 }], neg: 0 },
  { id: "helper-2027-01-03", start: "2027-01-03T21:00:00+05:30", min: 120, res: 135, n: 100, parts: [{ n: 100 }] },
  { id: "tet1-2027-01-06", start: "2027-01-06T21:00:00+05:30", min: 120, res: 135, n: 150, parts: [{ n: 30 }, { n: 30 }, { n: 30 }, { n: 30 }, { n: 30 }], neg: 0 }
];
