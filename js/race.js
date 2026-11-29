// ============================================================
// The Race page: the big chart, the headline strip, the numbers
// table, the month grid and the "where our lead came from" bars.
// Everything re-renders from live(): trades, pot and quotes.
// ============================================================

import { initShell, observeReveals, onReveal, roll, countTo, usd0, pct1, shortUsd, day, dayYear, month, esc, logoHtml, pctClass, onPot } from "./shell.js?v=53";
import { live, state } from "./live.js?v=53";
import { statPct, share, contribPts, simulate } from "./roi.js?v=53";
import { loadRace, raceSummary, seriesStats, monthly, cagr, yearly, yearsOn } from "./series.js?v=53";
import { raceChart, bindRaceControls, viewValues, chartClaim } from "./chart.js?v=53";
import { podiumClaim, numbersClaim, monthsClaim, yearsClaim, attributionClaim } from "./claims.js?v=53";

const $ = (id) => document.getElementById(id);
// a chart's title is its claim: one sentence from the data, rewritten on every refresh (claims.js)
const say = (id, text) => { const el = $(id); if (el.textContent !== text) el.textContent = text; };
const FAIL = "Analytics could not load right now. Try again in a minute.";
const EMPTY = "Nothing to show until the first sized call.";
// [key, name]: our fund is drawn solid ink, gold dashed grey, the S&P dotted grey (site.css)
const SERIES = [["fund", "Our fund"], ["gold", "Gold"], ["spx", "S&amp;P 500"], ["tasi", "TASI"]];

initShell();
const chart = raceChart($("race"));
const controls = $("raceControls");
bindRaceControls(controls, chart);
controls.addEventListener("click", () => race && legend());   // runs after the chart has taken the new view

let race = null, status = "loading", key = "", seq = 0;

/* ---------- header: the line maze, our fund's path climbing out of it ---------- */
let maze = null;
const phone = innerWidth < 720;
import("./maze.js?v=53")
  .then(m => m.startMaze($("rhMaze"), { labelsEl: $("rhLabels"), cols: phone ? 8 : 12, rows: phone ? 7 : 9, seed: 20260712, spin: 0.035,
    box: m.freeBox($("rhMaze"), document.querySelector(".rh-copy"), undefined, { top: 128, bottom: 80 }) }))   // 128: under the CAGR pill; 80: the chart panel overlaps the header
  .then(mz => { maze = mz; feedMaze(); })
  .catch(err => console.warn("3D maze unavailable:", err));
function feedMaze() {
  if (maze && status === "ok") maze.setPath(race.fund, `<b>${pct1(raceSummary(race).fund)}</b> our fund`);
}

async function onLive(what) {
  if (!state.ready) return;                         // settings can land before the first trades
  bars();
  const sized = state.trades.filter(t => t.wt > 0 && t.opened);
  const live = [...sized.filter(t => t.status === "active").map(t => state.quotes[t.ticker]?.c), state.quotes.GLD?.c, state.quotes[".SPX"]?.c];
  const k = JSON.stringify([state.pot, sized.map(t => [t.ticker, t.status, t.opened, t.closed, t.finalPct, t.wt, t.txns]), live]);
  if (k === key) return;
  key = k;
  const my = ++seq;
  if (!sized.length) { race = null; status = "empty"; chart.set(null); return paint(); }
  let r = null;
  try { r = await loadRace(state.trades, state.pot, state.quotes); } catch (e) { console.warn("race failed:", e); }
  if (my !== seq) return;                           // a newer load started meanwhile
  race = r; status = r ? "ok" : "failed";
  if (r) chart.set(r); else chart.fail(FAIL);
  paint();
}

function paint() {
  strip(); cagrChip(); legend(); numbers(); months(); years(); podium(); feedMaze();
  observeReveals(document);
}

/* ---------- the podium: four 3D towers ---------- */
let towers = null;
function podium() {
  if (!towers || status !== "ok") return;
  const s = raceSummary(race), n = race.days.length - 1;
  say("pdTitle", podiumClaim(s));
  const rows = [["fund", "Our fund", race.fund[n], 0x0b0b0c], ["gold", "Gold", race.gold[n], 0xb07c0a], ["spx", "S&amp;P 500", race.spx[n], 0xc8102e], ["tasi", "TASI", race.tasi[n], 0x1d5fd0]];
  const max = Math.max(...rows.map(r => r[2]));
  towers.set(rows.map(([k, name, v, color], i) => ({ id: k, x: (i - 1.5) * 1.6, z: 0, h: 0.4 + v / max * 4, color, w: 1.05,
    label: `${name} <b>${pct1((v / race.pot - 1) * 100)}</b>`, labelClass: k })));
  document.querySelectorAll("[data-pot]").forEach(el => (el.textContent = shortUsd(race.pot)));
}
new IntersectionObserver(async ([e], obs) => {
  if (!e.isIntersecting) return;
  obs.disconnect();
  try {
    const { startTowers } = await import("./bars3d.js?v=53");
    towers = await startTowers($("pdCanvas"), $("pdLabels"), { yaw0: -0.45, pitch: 0.35, spin: 0.06 });
    podium();
  } catch (err) { console.warn("3D podium unavailable:", err); $("pdStage").classList.add("fallback"); }
}, { rootMargin: "500px 0px" }).observe($("pdStage"));

const pc = (v) => `<span class="v ${pctClass(v)}">${pct1(v)}</span>`;
// how long a CAGR covers, rounded down: the day before the anniversary never reads "12.0 months"
// (+1e-9 only absorbs float noise: 4.6 * 100 is 459.99999999999994, and a real fraction of a year is never that close to the next step)
const howLong = (y) => (y >= 1 ? `${(Math.floor(y * 100 + 1e-9) / 100).toFixed(2)} years` : `${(Math.floor(y * 120 + 1e-9) / 10).toFixed(1)} months`);
const note = (msg) => `<p class="state-note${status === "loading" ? " busy" : ""}">${msg}</p>`;
const stateMsg = () => status === "empty" ? EMPTY : status === "failed" ? FAIL : "Loading…";

/* ---------- headline strip under the lede ---------- */
function strip() {
  const el = $("strip");
  el.dataset.state = status;
  if (status !== "ok") { $("since").textContent = stateMsg(); return; }
  const s = raceSummary(race);
  $("since").textContent = `Since ${dayYear(race.first)}`;
  const top = Math.max(...SERIES.map(([k]) => s[k]), 1e-9);
  for (const [k] of SERIES) {
    const dd = el.querySelector(`[data-k="${k}"]`);
    dd.classList.toggle("neg", s[k] < 0);
    countTo(dd, s[k], pct1, 1800);
    dd.parentElement.style.setProperty("--w", Math.min(1, Math.max(0.03, s[k] / top)).toFixed(3));   // the lane's runner
  }
}

/* ---------- the CAGR, top left of the first screen (the same number as the table below) ---------- */
function cagrChip() {
  const el = $("rhCagr"), n = race && race.days.length - 1;
  const c = status === "ok" ? cagr(race.fund[0], race.fund[n], race.days[0], race.days[n]) : null;
  el.hidden = !c;
  if (!c) return;
  el.innerHTML = `<span>${c.full ? "CAGR" : "CAGR pace"}</span><b class="${c.pct < 0 ? "neg" : ""}">${pct1(c.pct)}</b><small>${howLong(c.years)}</small>`;
  el.title = c.full ? `Compound annual growth rate, a year at a time, over ${howLong(c.years)}`
    : `Compound annual growth rate as a pace: from ${howLong(c.years)} of history, not a full year yet`;
}

/* ---------- around the chart: its claim, what is measured, three numbers, the source ---------- */
// No legend: the lines are named at their ends (chart.js). The claim follows the view; the tiles cover the whole record.
function legend() {
  if (status !== "ok") { $("rcSub").textContent = stateMsg(); $("rcTiles").innerHTML = $("legend").textContent = ""; return; }
  const o = chart.opts, v = viewValues(race, o), n = race.days.length - 1;
  say("rcClaim", chartClaim(race, o));
  say("rcSub", `Each line is ${o.unit === "usd" ? "the same money at the start, in dollars" : "the return on the same starting pot, in %"}, ${day(o.range === "ALL" ? race.first : v.from)} to ${dayYear(v.asOf)}. Open calls count at today's price.`);
  let pk = 0, dd = [0, 0, 0];   // the deepest drop, with its two dates
  race.fund.forEach((x, i) => { if (x > race.fund[pk]) pk = i; const d = (x / race.fund[pk] - 1) * 100; if (d < dd[0]) dd = [d, pk, i]; });
  const sim = simulate(state.trades, state.quotes, state.pot), closed = state.trades.filter(t => t.status === "closed" && t.finalPct != null);
  const open = state.trades.filter(t => t.status === "active"), down = open.filter(t => statPct(t, state.quotes) < -0.05).length;
  $("rcTiles").innerHTML = [
    dd[0] < -0.05 && [pct1(dd[0]), `Our fund's deepest drop on the way, from ${day(race.days[dd[1]])} to ${dayYear(race.days[dd[2]])}.`],
    [pct1(sim.realizedPct), open.length ? `Banked from sales. Open calls, at today's price, bring the total to ${pct1(sim.totalPct)}.` : "Banked from sales. No call is open."],
    closed.length && [`${closed.filter(t => t.finalPct > 0).length} of ${closed.length}`, "Closed calls won. " + (open.length ? `${open.length} still open, ${down || "none"} of them down.` : "No call is open.")],
  ].filter(Boolean).map(([b, t]) => `<div><b>${b}</b><span>${t}</span></div>`).join("");
  say("legend", `Source: the fund's own record and daily closes (GLD for gold, the S&P 500 index, TASI), through ${dayYear(race.days[n])}. Calls made before Jul 3, 2026 carry the dates of their WhatsApp messages; their sizes are estimates. Hover or touch the chart for any day.`);
}

/* ---------- the numbers behind the lines ---------- */
function numbers() {
  const box = $("nbBox");
  if (status !== "ok") { box.innerHTML = note(stateMsg()); $("nbSpan").textContent = ""; return; }
  const own = race.tasiOwn?.v.length > 2 ? race.tasiOwn : null;   // TASI's own Sun-Thu sessions
  const S = Object.fromEntries(SERIES.map(([k]) => [k, k === "tasi" && own ? seriesStats(own.days, own.v) : seriesStats(race.days, race[k])]));
  $("nbSpan").textContent = `${dayYear(race.first)} to ${dayYear(race.days[race.days.length - 1])}`;
  const pick = (f) => Object.fromEntries(SERIES.map(([k]) => [k, S[k][f]]));
  say("nbTitle", numbersClaim(pick("ret"), pick("maxDD")));
  const dayCell = (x) => x ? `${pc(x.pct)}<small>${day(x.d)}</small>` : `<span class="muted">Too early</span>`;
  // CAGR from each Return above, over the same dates (all four share them)
  const n = race.days.length - 1, C = Object.fromEntries(SERIES.map(([k]) => [k, cagr(1, 1 + S[k].ret / 100, race.days[0], race.days[n])]));
  const c = C.fund, cagrLabel = !c ? "Per year (CAGR)" : c.full ? `Per year (CAGR)<small>over ${howLong(c.years)}</small>`
    : `Yearly pace (CAGR)<small>from ${howLong(c.years)} of history</small>`;   // under a year it is a pace, not a result
  const rows = [
    ["Return", k => `${pc(S[k].ret)}<small>${shortUsd(race.pot)} → ${usd0(S[k].end)}</small>`],   // the money only as an example
    [cagrLabel, k => (C[k] ? pc(C[k].pct) : "…")],
    ["Deepest drop", k => pc(S[k].maxDD)],
    ["Best day", k => dayCell(S[k].best)],
    ["Worst day", k => dayCell(S[k].worst)],
  ];
  box.innerHTML = `<table class="nb-table">
    <thead><tr><td></td>${SERIES.map(([k, name]) => k === "fund"
      ? `<th scope="col" class="us"><span class="grad-text">${name}</span></th>` : `<th scope="col" class="${k}">${name}</th>`).join("")}</tr></thead>
    <tbody>${rows.map(([label, f], i) => `<tr style="--i:${i}"><th scope="row">${label}</th>${SERIES.map(([k]) =>
      `<td class="${k === "fund" ? "us" : ""}">${f(k)}</td>`).join("")}</tr>`).join("")}</tbody>
  </table>`;
  playOnce(box.closest("[data-reveal]"), ".v");
}

/* ---------- month by month ---------- */
function months() {
  const box = $("mmBox");
  if (status !== "ok") { box.innerHTML = note(stateMsg()); return; }
  const M = monthly(race);
  if (!M.length) { box.innerHTML = note("The first month is still running."); return; }
  say("mmTitle", monthsClaim(M));
  const max = Math.max(...M.flatMap(m => [m.fund, m.gold, m.spx, m.tasi].map(Math.abs)), 1e-9);
  // ink (or red, for a loss) in four steps; sqrt keeps a +2% gold month visible next to a +40% fund month
  const tint = (v) => (0.03 + 0.07 * Math.ceil(4 * Math.sqrt(Math.min(1, Math.abs(v) / max)))).toFixed(2);
  box.innerHTML = `<table class="hm" style="--m:${M.length}">
    <colgroup><col class="lab">${M.map(() => "<col>").join("")}</colgroup>
    <thead><tr><td></td>${M.map(m => `<th scope="col">${month(m.m)}</th>`).join("")}</tr></thead>
    <tbody>${SERIES.map(([k, name], r) => `<tr class="${k}"><th scope="row">${name}</th>${M.map((m, c) =>
      `<td class="${m[k] < 0 ? "neg" : ""}" style="--a:${tint(m[k])};--i:${r + c}">${pct1(m[k])}</td>`).join("")}</tr>`).join("")}</tbody>
  </table>`;
  if (!box._end) { box._end = true; box.scrollLeft = box.scrollWidth; }   // phones: open on the latest month; later repaints keep the viewer's place
  playOnce(box.closest("[data-reveal]"));
}

/* ---------- year by year, and the CAGR ---------- */
// Under a year of history a CAGR is only a pace: the row and the note say so.
function years() {
  const box = $("yrBox"), noteEl = $("yrNote");
  if (status !== "ok") { box.innerHTML = note(stateMsg()); noteEl.textContent = ""; return; }
  const Y = yearly(race), last = Y.length - 1;
  if (!Y.length) { box.innerHTML = note("The first year is still running."); noteEl.textContent = ""; return; }
  const when = (r, i) => (i === 0 && r.partial && i === last ? `${day(race.first)} to ${day(r.to)}`
    : i === 0 ? `from ${day(race.first)}` : i === last && r.partial ? `to ${day(r.to)}` : "full year");
  box.innerHTML = `<table class="nb-table yr-table">
    <thead><tr><td></td>${Y.map((r, i) => `<th scope="col">${r.y}<small>${when(r, i)}</small></th>`).join("")}</tr></thead>
    <tbody>${SERIES.map(([k, name], j) => `<tr class="${k === "fund" ? "yr-fund" : ""}" style="--i:${j}"><th scope="row">${name}</th>${Y.map(r =>
      `<td>${pc(r[k])}</td>`).join("")}</tr>`).join("")}
      <tr class="yr-fund yr-cagr" style="--i:${SERIES.length}"><th scope="row">Our fund's CAGR<small>from the start</small></th>${Y.map(r =>
        `<td>${r.cagr ? `${pc(r.cagr.pct)}<small>${r.cagr.full ? "per year" : "pace"}, ${howLong(r.cagr.years)}</small>` : "…"}</td>`).join("")}</tr></tbody>
  </table>`;
  if (!box._end) { box._end = true; box.scrollLeft = box.scrollWidth; }   // many years: open on the latest one
  const c = Y[last].cagr, so = (race.fund[race.days.length - 1] / race.fund[0] - 1) * 100;
  say("yrTitle", yearsClaim(so, c, c ? howLong(c.years) : "", Y[last].y));
  const what = "CAGR (compound annual growth rate) is the one steady yearly rate that turns the starting pot into today's value";
  const paced = Y.some(r => r.cagr && !r.cagr.full);   // the first year's column stays a pace after the anniversary
  noteEl.textContent = !c ? "" : c.full ? `${what}: ${pct1(c.pct)} a year over ${howLong(c.years)}.` +
      (paced ? " A cell marked “pace” covers less than a year from the start, so it is not a yearly result: it is what a full year at that speed would make." : "")
    : `${what}. With ${howLong(c.years)} of history (${pct1(so)} so far) there is no yearly result yet: ${pct1(c.pct)} is the pace, what a full year at the same speed would make. The first full year ends on ${dayYear(yearsOn(race.days[0], 1))}.`;
  playOnce(box.closest("[data-reveal]"), ".v");
}

/* ---------- where our lead came from ---------- */
function bars() {
  const el = $("leadBars");
  const rows = state.trades
    .filter(t => t.wt > 0 && (t.status === "closed" || t.status === "active"))
    // an open call's share is of today's pot, a closed call's of the pot it was sized on
    .map(t => { const p = statPct(t, state.quotes), w = share(t, state.trades), pts = contribPts(t, state.trades, state.quotes); return p == null || pts == null ? null : { t, p, w, pts }; })
    .filter(Boolean)
    .sort((a, b) => b.p - a.p);   // the return leads; what it added to the pot comes second
  if (!rows.length) { el.innerHTML = `<li class="state-note">${EMPTY}</li>`; return; }
  say("lbTitle", attributionClaim(rows.map(r => ({ ticker: r.t.ticker, pts: r.pts, open: r.t.status === "active" }))));
  const pos = Math.max(0, ...rows.map(r => r.p)), neg = Math.max(0, ...rows.map(r => -r.p));
  const span = pos + neg || 1;
  el.style.setProperty("--z", (neg / span * 100).toFixed(2) + "%");   // the zero line
  el.innerHTML = rows.map((r, i) => `
    <li class="lb-row${r.p < 0 ? " loss" : r.t.status === "active" && r.p >= 0.05 ? " gain" : ""}" style="--i:${Math.min(i, 12)}">
      <div class="lb-name">${logoHtml(r.t)}<span><b>${esc(r.t.ticker)}</b>
        <small>${+r.w.toFixed(1)}% of ${r.t.status === "active" ? "today's pot ·&nbsp;open" : "pot"}</small></span></div>
      <div class="lb-track" aria-hidden="true"><i class="lb-bar" style="width:${(Math.abs(r.p) / span * 100).toFixed(2)}%;--d:${Math.min(i, 12) * 70}ms"></i></div>
      <div class="lb-val"><b>${pct1(r.p)}</b><small>${onPot(r.pts)} on the fund</small></div>
    </li>`).join("");
  playOnce(el, ".lb-val b");
}

// First reveal with real content only: rows/tiles enter and numbers roll.
// Live re-renders after that (price ticks) swap in quietly, never replay.
function playOnce(el, rollSel) {
  if (!el || el._played) return;
  onReveal(el, () => {
    if (el._played) return;
    el._played = true;
    el.classList.add("play");
    if (rollSel) el.querySelectorAll(rollSel).forEach(x => roll(x, x.textContent));
    setTimeout(() => el.classList.remove("play"), 2600);
  });
}

live(onLive).catch(e => {   // last: demo mode calls back synchronously, so every helper above must exist first
  console.error("Race feed failed:", e);
  if (state.ready) return;   // a saved snapshot is already on screen: keep it
  status = "failed";
  chart.fail(FAIL);
  paint();
  $("leadBars").innerHTML = `<li class="state-note">${FAIL}</li>`;
});
// a cold visit that never connects ends on a message, not an endless "Loading"
setTimeout(() => {
  if (state.ready || status !== "loading") return;
  status = "failed";
  chart.fail("Still connecting to the fund. Check your connection, then refresh.");
  paint();
  $("leadBars").innerHTML = `<li class="state-note">${FAIL}</li>`;   // bars() only runs once the feed is ready
}, 15000);
