// ============================================================
// Claims: the one sentence each chart says, written from the data
// (five Cs method: the title is the message, not a description of
// the axes). Every function takes plain numbers and returns a plain
// sentence, with a neutral branch for when nothing stands out, so a
// refresh can never leave a false headline. No DOM, no imports:
//   node -e "import('./js/claims.js').then(m => m.demo())"
// ============================================================

const f = (p) => Math.abs(p) < 0.05 ? "0.0%" : (p > 0 ? "+" : "-") + Math.abs(p).toFixed(1) + "%";
const moved = (p) => Math.abs(p) < 0.05 ? "flat" : (p > 0 ? "up " : "down ") + Math.abs(p).toFixed(1) + "%";
const money = (v) => "$" + Math.round(v).toLocaleString("en-US");
const short = (v) => v >= 1e6 ? "$" + +(v / 1e6).toFixed(2) + "M" : v >= 1e3 ? "$" + +(v / 1e3).toFixed(1) + "K" : "$" + Math.round(v);
const n = (k, one, many = one + "s") => `${k} ${k === 1 ? one : many}`;
const THE = { gold: "gold", spx: "the S&P 500", tasi: "TASI" };
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// The performance chart. fund / bench: % over the range shown; since: "since May 19" or "in the last month".
export function raceClaim(fund, bench, key, since) {
  const b = THE[key] || key;
  if (Math.abs(fund - bench) < 1) return `Our fund and ${b} are level ${since}: ${f(fund)} and ${f(bench)}`;
  return fund > bench ? `Our fund is ${moved(fund)} ${since}, while ${b} is ${moved(bench)}`
    : `Our fund is ${moved(fund)} ${since}, behind ${b} at ${f(bench)}`;
}

// The scoreboard: what is banked against where the fund stands.
export function scoreClaim(total, banked, open) {
  if (!open) return `The fund stands at ${f(total)}, all of it banked`;
  if (Math.abs(banked) < 0.05) return `The fund stands at ${f(total)} with ${n(open, "call")} open at today's price; nothing is banked yet`;
  return `Sales have banked ${f(banked)}; with open calls at today's price the fund stands at ${f(total)}`;
}

// Top calls. best: { ticker, p, open } or null.
export function topClaim(best) {
  if (!best) return "No sized call yet";
  return best.p > 0 ? `${best.ticker} is our best call at ${f(best.p)}${best.open ? ", still open" : ""}`
    : `No call is up yet; ${best.ticker} is the closest at ${f(best.p)}`;
}

export const orbitClaim = (closed, open) => !(closed + open) ? "No calls on the record yet"
  : `${n(closed + open, "call")} on the record: ${closed} closed, ${open} open`;

// What if: the same money in our fund and in the S&P 500.
export const whatIfClaim = (amt, fundEnd, spxEnd, since) =>
  `${short(amt)} on ${since} is ${money(fundEnd)} in our fund and ${money(spxEnd)} in the S&P 500`;

// The forecast: always conditional, never a result.
export const forecastClaim = (ratePct, years, pot, end) =>
  `At ${f(ratePct)} a year, ${short(pot)} would be ${end >= 1e6 ? short(end) : money(end)} in ${n(years, "year")}`;

// The record. closed: [{ ticker, p }].
export function recordClaim(closed) {
  if (!closed.length) return "No call has closed yet";
  const low = closed.reduce((a, b) => (b.p < a.p ? b : a)), won = closed.filter(t => t.p > 0).length;
  if (closed.length === 1) return `The one closed call, ${low.ticker}, ended at ${f(low.p)}`;
  return won === closed.length ? `All ${closed.length} closed calls ended up; the smallest was ${low.ticker} at ${f(low.p)}`
    : `${won} of ${closed.length} closed calls ended up; the worst was ${low.ticker} at ${f(low.p)}`;
}

// On the book. open: [{ ticker, p, w }], w = share of today's pot in %.
export function bookClaim(open) {
  if (!open.length) return "No call is open: the pot is all cash";
  const big = open.reduce((a, b) => (b.w > a.w ? b : a)), down = open.filter(t => t.p < -0.05).length;
  if (open.length === 1) return `One open call: ${big.ticker}, ${f(big.p)}${big.w > 0 ? `, ${+big.w.toFixed(1)}% of the pot` : ""}`;
  return `${open.length} open calls, ${down ? down : "none"} of them down` + (big.w > 0 ? `; ${big.ticker} is ${+big.w.toFixed(1)}% of the pot` : "");
}

// The podium. s: { fund, gold, spx, tasi } in %.
export function podiumClaim(s) {
  const rank = ["fund", "gold", "spx", "tasi"].sort((a, b) => s[b] - s[a]), at = rank.indexOf("fund");
  const cap = (k) => THE[k][0].toUpperCase() + THE[k].slice(1);
  return at === 0 ? `Our fund is first of the four at ${f(s.fund)}; ${THE[rank[1]]} is next at ${f(s[rank[1]])}`
    : `${cap(rank[0])} leads the four at ${f(s[rank[0]])}; our fund is ${["", "second", "third", "last"][at]} at ${f(s.fund)}`;
}

// The numbers table. ret / dd: { fund, gold, spx, tasi }.
export function numbersClaim(ret, dd) {
  const others = ["gold", "spx", "tasi"], ahead = others.filter(k => ret.fund > ret[k]).length;
  const deepest = others.every(k => dd.fund < dd[k]);
  if (ahead === 3) return deepest ? `Our fund leads all three on return, and its deepest drop, ${f(dd.fund)}, is also the largest`
    : `Our fund leads all three on return; its deepest drop was ${f(dd.fund)}`;
  return `Our fund returned ${f(ret.fund)}, ahead of ${ahead} of the 3 benchmarks; its deepest drop was ${f(dd.fund)}`;
}

// Month by month. M: [{ m: "2026-11", fund, spx }].
export function monthsClaim(M) {
  if (!M.length) return "The first month is still running";
  const name = (m) => MONTHS[+m.slice(5, 7) - 1] + (M[0].m.slice(0, 4) !== M.at(-1).m.slice(0, 4) ? " " + m.slice(0, 4) : "");
  if (M.length === 1) return `One month so far, ${name(M[0].m)}: our fund ${f(M[0].fund)}, the S&P 500 ${f(M[0].spx)}`;
  const beat = M.filter(x => x.fund > x.spx).length, worst = M.reduce((a, b) => (b.fund < a.fund ? b : a));
  return `Our fund beat the S&P 500 in ${beat} of ${M.length} months; ` +
    (worst.fund < -0.05 ? `${name(worst.m)}, ${f(worst.fund)}, is its worst` : "it has no losing month");
}

// Year by year. c: { pct, full } from cagr(); span: "6.3 months".
export const yearsClaim = (total, c, span, year) => !c ? `${year} so far: ${f(total)}`
  : c.full ? `${f(c.pct)} a year since the start (CAGR over ${span})`
  : `${year} so far: ${f(total)}, a pace of ${f(c.pct)} a year from ${span}`;

// Attribution. rows: [{ ticker, pts, open }], pts = % added to the fund.
export function attributionClaim(rows) {
  if (!rows.length) return "No sized call yet";
  const top = rows.reduce((a, b) => (b.pts > a.pts ? b : a)), low = rows.reduce((a, b) => (b.pts < a.pts ? b : a));
  const lead = top.pts > 0 ? `${top.ticker} added the most, ${f(top.pts)} on the fund` : "No call has added to the fund yet";
  return low.pts < -0.05 ? `${lead}; ${low.ticker}${low.open ? ", still open," : ""} takes ${Math.abs(low.pts).toFixed(1)}% off` : lead;
}

// The monthly recap. cur: { m, fund, gold, spx, tasi }.
export function recapClaim(cur, running) {
  const beat = ["gold", "spx", "tasi"].filter(k => cur.fund > cur[k]).length, mo = MONTHS[+cur.m.slice(5, 7) - 1];
  const vs = Math.abs(cur.fund - cur.spx) < 0.05 ? "level with" : cur.fund > cur.spx ? "ahead of" : "behind";
  return `Our fund is ${moved(cur.fund)} ${running ? "so far in" : "for"} ${mo}, ${vs} the S&P 500 (${f(cur.spx)}) and ahead of ${beat} of the 3 benchmarks`;
}

// One runnable check: the sentences for the record as it stood on Nov 27, 2026, and the neutral branches.
export function demo() {
  const eq = (a, b) => { if (a !== b) throw new Error(`claims: got "${a}"\n        want "${b}"`); };
  eq(raceClaim(28.64, -1.43, "spx", "since May 19"), "Our fund is up 28.6% since May 19, while the S&P 500 is down 1.4%");
  eq(raceClaim(-3, 4, "gold", "in the last month"), "Our fund is down 3.0% in the last month, behind gold at +4.0%");
  eq(raceClaim(2.1, 2.4, "tasi", "since May 19"), "Our fund and TASI are level since May 19: +2.1% and +2.4%");
  eq(scoreClaim(28.6, 58.5, 3), "Sales have banked +58.5%; with open calls at today's price the fund stands at +28.6%");
  eq(scoreClaim(65, 65, 0), "The fund stands at +65.0%, all of it banked");
  eq(topClaim({ ticker: "AAOI", p: 77.1 }), "AAOI is our best call at +77.1%");
  eq(orbitClaim(10, 3), "13 calls on the record: 10 closed, 3 open");
  eq(whatIfClaim(1e5, 128640, 98574, "May 19"), "$100K on May 19 is $128,640 in our fund and $98,574 in the S&P 500");
  eq(forecastClaim(28.64, 5, 1e5, 352273), "At +28.6% a year, $100K would be $352,273 in 5 years");
  eq(recordClaim([{ ticker: "AAOI", p: 77.1 }, { ticker: "MSTR", p: 0.9 }]), "All 2 closed calls ended up; the smallest was MSTR at +0.9%");
  eq(recordClaim([{ ticker: "A", p: 5 }, { ticker: "B", p: -9 }]), "1 of 2 closed calls ended up; the worst was B at -9.0%");
  eq(bookClaim([{ ticker: "NVDA", p: 10.4, w: 11.3 }, { ticker: "SNDK", p: -12.7, w: 23.3 }, { ticker: "NBIS", p: -23, w: 65.3 }]), "3 open calls, 2 of them down; NBIS is 65.3% of the pot");
  eq(bookClaim([]), "No call is open: the pot is all cash");
  const s = { fund: 28.6, gold: -19.9, spx: -1.4, tasi: -9.4 };
  eq(podiumClaim(s), "Our fund is first of the four at +28.6%; the S&P 500 is next at -1.4%");
  eq(podiumClaim({ ...s, fund: -5 }), "The S&P 500 leads the four at -1.4%; our fund is second at -5.0%");
  eq(numbersClaim(s, { fund: -29.4, gold: -24.6, spx: -11.6, tasi: -16.2 }), "Our fund leads all three on return, and its deepest drop, -29.4%, is also the largest");
  const M = [["05", 31.1, 2.4], ["06", 16.9, -1.1], ["07", -7.1, -0.1], ["08", 15.9, 2.6], ["09", 0, -0.5], ["10", -1.4, -0.9], ["11", -20.9, -3.7]].map(([m, fund, spx]) => ({ m: "2026-" + m, fund, spx }));
  eq(monthsClaim(M), "Our fund beat the S&P 500 in 4 of 7 months; November, -20.9%, is its worst");
  eq(yearsClaim(28.6, { pct: 61, full: false }, "6.3 months", 2026), "2026 so far: +28.6%, a pace of +61.0% a year from 6.3 months");
  eq(attributionClaim([{ ticker: "MU", pts: 25.71 }, { ticker: "NBIS", pts: -33.53, open: true }]), "MU added the most, +25.7% on the fund; NBIS, still open, takes 33.5% off");
  eq(recapClaim({ m: "2026-10", fund: -1.4, gold: -6.6, spx: -0.9, tasi: -5 }), "Our fund is down 1.4% for October, behind the S&P 500 (-0.9%) and ahead of 2 of the 3 benchmarks");
  console.log("claims: ok");
}
