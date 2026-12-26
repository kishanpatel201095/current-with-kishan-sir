/* Tests written into the server itself (same fields as in maha/config.json of the app). */
export const FALLBACK = [
  { id: "lrd-2026-12-27", start: "2026-12-27T15:00:00+05:30", min: 180, res: 195, n: 200, parts: [{ n: 80 }, { n: 120 }], pass: 40 }
];
// only for the load test of 26 December: lt-1230, lt-1300, … ; removed afterwards
for (let m = 750; m <= 1410; m += 30) {
  const h = String(Math.floor(m / 60)).padStart(2, "0"), x = String(m % 60).padStart(2, "0");
  FALLBACK.push({ id: "lt-" + h + x, start: `2026-12-26T${h}:${x}:00+05:30`, min: 2, res: 10, n: 200, parts: [{ n: 80 }, { n: 120 }], pass: 40 });
}
