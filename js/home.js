// ============================================================
// Home v3 ("Line maze"): the maze hero, a moving ticker of every
// call, the bento scoreboard with rolling numbers, the 3D line orbit
// of the calls, what-if bars, the forecast towers, the record, the
// book and the wire.
// ============================================================

import { initShell, observeReveals, onReveal, roll, countTo, reducedMotion, usd0, pct1, pctBig, shortUsd,
         day, dayYear, esc, pctClass, openClass, onPot, logoHtml, daysBetween, sessionWord } from "./shell.js?v=54";
import { live, state } from "./live.js?v=54";
import { loadRace, raceSummary, cagr } from "./series.js?v=54";
import { raceChart, bindRaceControls, viewValues, chartClaim } from "./chart.js?v=54";
import { scoreClaim, topClaim, orbitClaim, whatIfClaim, forecastClaim, recordClaim, bookClaim } from "./claims.js?v=54";
import { simulate, statPct, derive, blendedPct, cashPct, share, potK, contribPts } from "./roi.js?v=54";
import { watchNews } from "./news.js?v=54";

const $ = (s, r = document) => r.querySelector(s);
// a chart's title is its claim: one sentence from the data, rewritten on every refresh (claims.js)
const say = (sel, text) => { const el = $(sel); if (el.textContent !== text) el.textContent = text; };
initShell();

/* =================== HERO: the maze, our fund's line climbing out =================== */
const media = $("#heroMedia");
let maze = null;
const phone = innerWidth < 720;
import("./maze.js?v=54")
  .then(m => m.startMaze($("#maze"), { labelsEl: $("#mzLabels"), cols: phone ? 9 : 16, rows: 11,
    box: m.freeBox($("#maze"), $(".live-chip"), document.querySelectorAll(".live-chip, .hero-title .hl"), { bottom: 80 }) }))   // 80: the ticker
  .then(mz => { maze = mz; feedMaze(); onHeroScroll(); })
  .catch(err => { console.warn("3D maze unavailable:", err); media.classList.add("fallback"); });
function feedMaze() {
  if (!maze || !race) return;
  const n = race.fund.length - 1;
  maze.setPath(race.fund, `<b>${pct1((race.fund[n] / race.fund[0] - 1) * 100)}</b>our fund`);
}
const hero = $(".hero");
function onHeroScroll() { maze?.setScroll(Math.min(1, Math.max(0, scrollY / (hero.offsetHeight || 1)))); }
addEventListener("scroll", onHeroScroll, { passive: true });

// the title builds itself letter by letter
let ci = 0;
document.querySelectorAll(".hero-title .hl").forEach(w => {
  w.innerHTML = [...w.textContent].map(ch => `<span class="ch" style="--i:${ci++}">${esc(ch)}</span>`).join("");
});

/* =================== DATA =================== */
let race = null, raceKey = "", raceFailed = false, retryT = 0, recordKey = "", tickerKey = "", orbit = null, orbitKey = "";
const RACE_FAIL = "The chart could not load right now. Try again in a minute.";
const chart = raceChart($("#raceChart"));
chart.view({ bench: "both" });
bindRaceControls($("#raceControls"), chart);
$("#raceControls").addEventListener("click", () => setTimeout(legend, 0));

async function refreshRace() {
  const openSized = state.trades.filter(t => t.status === "active" && t.wt > 0);
  const key = JSON.stringify([state.pot, state.trades.map(t => [t.id, t.ticker, t.status, t.wt, t.finalPct, t.opened, t.closed, t.txns]),
    openSized.map(t => state.quotes[t.ticker]?.c), state.quotes.GLD?.c, state.quotes[".SPX"]?.c]);   // live gold and S&P (series.js) move the leads too
  if (key === raceKey) return;
  raceKey = key;
  const r = await loadRace(state.trades, state.pot, state.quotes);
  if (key !== raceKey) return;
  race = r;
  raceFailed = !race && state.trades.some(t => t.wt > 0);
  chart.set(race);
  feedMaze();
  clearTimeout(retryT);
  // a failed load tries again in a minute: off-hours no price tick would ever retry it
  if (raceFailed) { chart.fail(RACE_FAIL); retryT = setTimeout(() => { raceKey = ""; refreshRace(); }, 60000); }
  legend(); renderScore(); renderBars(); renderForecast();
}

const pctOf = (t) => statPct(t, state.quotes);
const sinceDate = () => {
  const d = race?.first || state.trades.reduce((m, t) => (t.opened && t.opened < m ? t.opened : m), "9999");
  return d.startsWith("9999") ? null : d;
};

function renderScore() {
  const pot = state.pot, sim = simulate(state.trades, state.quotes, pot);
  const s = race ? raceSummary(race) : null;
  document.querySelectorAll("[data-pot]").forEach(el => (el.textContent = shortUsd(pot)));
  if (!state.ready) return;
  countTo($("#heroPct"), sim.totalPct, pct1, 2200);   // gradient text: a plain count-up (rolling digits break background-clip)
  roll($("#sbValue"), pct1(sim.totalPct));
  roll($("#ldBank"), pct1(sim.realizedPct));
  $("#sbRet").textContent = usd0(sim.value);   // the money, only as an example
  if (s) {
    // each one's own return in %: different things are not compared in points
    for (const [v, id] of [[sim.totalPct, "ldFund"], [s.gold, "ldGold"], [s.spx, "ldSpx"], [s.tasi, "ldTasi"]]) {
      const el = $("#" + id);
      el.textContent = pct1(v); el.className = "num " + pctClass(v);
    }
    const line = $("[data-liveline]");
    line.querySelector('[data-l="gold"]').textContent = pct1(s.gold);
    line.querySelector('[data-l="spx"]').textContent = pct1(s.spx);
    line.querySelector('[data-l="tasi"]').textContent = pct1(s.tasi);
  }
  const d = sinceDate();
  if (d) $("[data-liveline]").firstChild.textContent = "since " + new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" }) + " ";
  // win rate ring
  const closed = state.trades.filter(t => t.status === "closed" && t.finalPct != null);
  const wins = closed.filter(t => t.finalPct > 0).length, rate = closed.length ? Math.round(wins / closed.length * 100) : 0;
  $("#winPct").textContent = rate + "%";
  $("#winFoot").textContent = closed.length ? `${wins} of ${closed.length} closed calls won` : "No closed calls yet";
  const open = state.trades.filter(t => t.status === "active").length;
  say("#scoreH", scoreClaim(sim.totalPct, sim.realizedPct, open));
  say("#orbitH", orbitClaim(state.trades.filter(t => t.status === "closed").length, open));
  onReveal($(".b-win").closest("[data-stagger]"), () => $("#winRing").setAttribute("stroke-dasharray", `${rate} 100`));
  renderTop();
}

function legend() {
  const box = $("#raceLegend");
  if (!race) { box.innerHTML = ""; return; }
  // no legend: the lines are named at their ends. Under the chart: what is measured, and as of when
  box.textContent = `Each line is the return on the same starting pot, in %, through ${dayYear(viewValues(race, chart.opts).asOf)}. Hover or touch the chart for any day.`;
  say("#chartH", chartClaim(race, chart.opts));
}

/* ---------- top calls (by the return each row prints, the same order as Analytics) ---------- */
function renderTop() {
  const rows = state.trades.filter(t => t.wt > 0).map(t => ({ t, p: pctOf(t) })).filter(r => r.p != null)
    .sort((a, b) => b.p - a.p).slice(0, 5);
  say("#topH", topClaim(rows[0] && { ticker: rows[0].t.ticker, p: rows[0].p, open: rows[0].t.status === "active" }));
  const max = Math.max(...rows.map(r => Math.abs(r.p)), 1e-9);
  const list = $("#topList");
  list.innerHTML = rows.map(r => `<li>${logoHtml(r.t)}<div class="t-name"><b>${esc(r.t.ticker)}</b><small>${esc(r.t.name || "")}</small>
      <div class="t-bar"><i style="--w:${(Math.abs(r.p) / max).toFixed(3)}"></i></div></div>
      <span class="t-pct ${r.t.status === "active" ? openClass(r.p) : pctClass(r.p)}">${pct1(r.p)}</span></li>`).join("") || `<li class="muted">No sized calls yet.</li>`;
  onReveal($(".b-top").closest("[data-stagger]"), () => requestAnimationFrame(() => list.classList.add("in")));
}

/* ---------- the ticker tape ---------- */
function renderTicker() {
  const items = [...state.trades].sort((a, b) => (b.closed || b.opened || "").localeCompare(a.closed || a.opened || ""));
  const key = items.map(t => t.id + t.finalPct + t.status + (state.quotes[t.ticker]?.c ?? "")).join();
  if (key === tickerKey || !items.length) return;
  tickerKey = key;
  const one = items.map(t => {
    const p = pctOf(t);
    return `<span class="tk-item">${logoHtml(t)}${esc(t.ticker)} <b class="${t.status === "active" ? openClass(p) : pctClass(p)}">${pct1(p)}</b><small>${t.status === "active" ? "open" : "closed " + day(t.closed)}</small></span>`;
  }).join("");
  let reps = 2;
  while (items.length * reps < 16) reps += 2;   // the track must be wider than any screen
  const track = $("#tickerTrack");
  track.innerHTML = Array(reps).fill(one).join("");
  track.style.setProperty("--tape-s", Math.max(30, items.length * reps * 2.4) + "s");
}

/* ---------- what if: three bars race to their values ---------- */
let amt = 100000;
function renderBars() {
  const box = $("#bars");
  if (!race) return;
  const s = raceSummary(race);
  const fin = Object.fromEntries(["fund", "gold", "spx", "tasi"].map(k => [k, amt * (1 + s[k] / 100)]));
  const max = Math.max(1, ...["fund", "gold", "spx", "tasi"].map(k => s[k]));   // bar heights follow the % (a loss stays a sliver)
  say("#wifH", whatIfClaim(amt, fin.fund, fin.spx, day(race.first)));
  const order = ["fund", "gold", "spx", "tasi"].sort((a, b) => s[b] - s[a]);   // bars sorted by value, tallest first
  onReveal(box, () => {
    for (const col of box.querySelectorAll(".bar-col")) {
      const k = col.dataset.k;
      col.style.order = order.indexOf(k);
      col.querySelector(".bar-track i").style.height = Math.max(1.5, s[k] / max * 100).toFixed(2) + "%";   // height, not scale: the hatching keeps its angle
      col.querySelector("[data-v]").classList.toggle("neg", s[k] < 0);
      countTo(col.querySelector("[data-v]"), s[k], pct1, 1800);
      col.querySelector("[data-r]").textContent = `${shortUsd(amt)} → ${innerWidth < 560 && fin[k] >= 1e6 ? shortUsd(fin[k]) : usd0(fin[k])}`;
    }
  });
}
$(".amounts").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-amt]"); if (!b) return;
  amt = +b.dataset.amt;
  document.querySelectorAll(".amounts button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
  renderBars();
});

/* ---------- the record: latest closed calls ---------- */
function renderRecord() {
  const row = $("#recordRow");
  say("#recordH", recordClaim(state.trades.filter(t => t.status === "closed" && t.finalPct != null).map(t => ({ ticker: t.ticker, p: t.finalPct }))));
  const closed = state.trades.filter(t => t.status === "closed" && t.finalPct != null)
    .sort((a, b) => (b.closed || "").localeCompare(a.closed || "") || (b.opened || "").localeCompare(a.opened || "")).slice(0, 10);
  const key = state.pot + closed.map(t => t.id + t.finalPct + t.wt).join();
  if (key === recordKey) return;
  recordKey = key;
  row.removeAttribute("data-stagger"); row.classList.remove("in", "done");
  row.innerHTML = closed.map(t => {
    return `<li class="call-card tilt">
      <div class="cc-top">${logoHtml(t)}<div><b>${esc(t.ticker)}</b><small>${esc(t.name || "")}</small></div></div>
      <p class="cc-pct ${pctClass(t.finalPct)}">${pct1(t.finalPct)}</p>
      <p class="cc-meta">${day(t.opened)} → ${day(t.closed)}${t.wt > 0 ? " · " + +share(t, state.trades).toFixed(1) + "% of pot" : ""}</p>
      <p class="cc-gain ${pctClass(contribPts(t, state.trades))}">${t.wt > 0 ? onPot(contribPts(t, state.trades)) + " on the fund" : "Unsized"}</p></li>`;
  }).join("") || `<li class="muted">Closed calls land here with their result locked in.</li>`;
  row.setAttribute("data-stagger", "");
  observeReveals(row.parentElement);
}

/* ---------- on the book ---------- */
// What is not invested: the pot as one bar, a slice per open call, the rest
// cash, named in a key under it (a small call's slice is too thin for its name).
function cashCard(active) {
  const cash = cashPct(state.trades), sized = active.filter(t => t.wt > 0).map(t => [t, share(t, state.trades)]);
  return `<article class="glass pos-card cash-card" data-reveal>
    <div class="top"><span class="logo ph" aria-hidden="true">$</span><div><div class="tk">Remaining cash</div><div class="nm">Not in any call</div></div>
      <div class="roi"><b>${+cash.toFixed(1)}%</b><small>of the pot</small></div></div>
    <div class="cash-bar" aria-hidden="true">${sized.map(([, w]) => `<i style="flex:${w}"></i>`).join("")}${cash >= 0.05 ? `<i class="free" style="flex:${cash}"></i>` : ""}</div>
    <div class="cash-key">${sized.map(([t, w]) => `<span><i></i>${esc(t.ticker)} <b>${+w.toFixed(1)}%</b></span>`).join("")}<span><i class="free"></i>Cash <b>${+cash.toFixed(1)}%</b></span></div>
    <p class="s-foot cash-pot">Of the ${usd0(state.pot * potK(state.trades))} pot</p>
  </article>`;
}
function renderBook(liveOnly) {
  const box = $("#bookList");
  if (!state.ready) return;
  const active = state.trades.filter(t => t.status === "active");
  say("#bookH", bookClaim(active.map(t => ({ ticker: t.ticker, p: blendedPct(t, state.quotes[t.ticker]?.c) ?? 0, w: share(t, state.trades) }))));
  if (liveOnly) {
    for (const t of active) {
      const el = box.querySelector(`[data-id="${CSS.escape(t.id)}"]`); if (!el) continue;
      const q = state.quotes[t.ticker], p = blendedPct(t, q?.c);
      el.querySelector("[data-f=pct]").textContent = pct1(p);
      el.querySelector("[data-f=pct]").className = openClass(p);
      el.querySelector("[data-f=px]").textContent = q ? "$" + q.c.toFixed(2) : "…";
      el.querySelector("[data-f=today]").textContent = q?.dp != null ? pct1(q.dp) + " " + sessionWord(q) : "";
    }
    return;
  }
  box.innerHTML = active.length ? active.map(t => {
    const d = derive(t), q = state.quotes[t.ticker], p = blendedPct(t, q?.c);
    // a part sale is in the % too (as on Portfolio): without it avg cost and now do not give the % shown
    const sold = d.soldSh > 0 ? `<p class="s-foot sold">Sold ${Math.round(d.soldSh / d.boughtSh * 100)}% of the shares at <b>$${(d.proceeds / d.soldSh).toFixed(2)}</b></p>` : "";
    return `<article class="glass glow pos-card tilt" data-id="${esc(t.id)}" data-reveal>
      <div class="top">${logoHtml(t)}<div><div class="tk">${esc(t.ticker)}</div><div class="nm">${esc(t.name)}</div></div>
        <div class="roi"><b data-f="pct" class="${openClass(p)}">${pct1(p)}</b><small data-f="today">${q?.dp != null ? pct1(q.dp) + " " + sessionWord(q) : ""}</small></div></div>
      <dl><div><dt>Avg cost</dt><dd>$${d.avgCost.toFixed(2)}</dd></div><div><dt>Now</dt><dd data-f="px">${q ? "$" + q.c.toFixed(2) : "…"}</dd></div>
        <div><dt>Of today's pot</dt><dd>${t.wt > 0 ? +share(t, state.trades).toFixed(2) + "%" : "Unsized"}</dd></div><div><dt>Opened</dt><dd>${day(t.opened)}</dd></div></dl>${sold}
    </article>`;
  }).join("") + cashCard(active) : `<div class="glass glow book-empty" data-reveal>
      <div><h3>All cash.</h3><p>Every gain is banked. The next call shows up here the minute it opens.</p></div></div>`;
  observeReveals(box);
}

/* ---------- the 3D orbit, started when its section comes near ---------- */
const stage = $("#orbitStage");
function renderOrbitCard(t) {
  const p = pctOf(t), w = share(t, state.trades), card = $("#orbitCard"), on = contribPts(t, state.trades, state.quotes);
  card.innerHTML = `<div class="oc-top">${logoHtml(t)}<div><b>${esc(t.ticker)}</b><small>${esc(t.name || "")}</small></div>
      <span class="oc-pct ${t.status === "active" ? openClass(p) : pctClass(p)}">${pct1(p)}</span></div>
    <dl><div><dt>Dates</dt><dd>${day(t.opened)} → ${t.status === "active" ? "now" : day(t.closed)}</dd></div>
      <div><dt>${t.status === "active" ? "Of today's pot" : "Share of pot"}</dt><dd>${w > 0 ? +w.toFixed(2) + "%" : "Unsized"}</dd></div>
      <div><dt>On the fund</dt><dd class="${t.status === "active" ? openClass(on) : pctClass(on)}">${on != null ? onPot(on) : "…"}</dd></div></dl>`;
}
function feedOrbit() {
  if (!orbit || !state.ready) return;
  const key = state.trades.map(t => t.id + t.status + t.wt + (pctOf(t) ?? "")).join();
  if (key === orbitKey) return;
  orbitKey = key;
  orbit.set(state.trades, pctOf);
}
new IntersectionObserver(async ([e], obs) => {
  if (!e.isIntersecting) return;
  obs.disconnect();
  try {
    const { startOrbit } = await import("./orbit.js?v=54");
    orbit = await startOrbit($("#orbit"), $("#orbitLabels"), renderOrbitCard);
    feedOrbit();
  } catch (err) {
    console.warn("3D orbit unavailable:", err);
    stage.classList.add("fallback");
  }
}, { rootMargin: "600px 0px" }).observe(stage);

/* ---------- the forecast: what the pot could become ---------- */
// "Our result" = under a year of history, our return so far repeated once a
// year (the literal pace, annualized, runs into the billions and is shown in
// the note only); from a full year on, our real CAGR, the same as Analytics.
// The two reference paths: the average of banks' long-term yearly return estimates, read Nov 29, 2026
// (10 banks for US large caps, 5 for gold; the list is in the owner's handoff notes). Estimates, not results.
const FC_REF = [["spx", "S&amp;P 500", 0.0695, 0xc8102e], ["gold", "Gold", 0.0404, 0xb07c0a]];
const fc = { share: 1, years: 5, towers: null };
function renderForecast() {
  if (!race) return;
  const n = race.days.length - 1, c = cagr(race.fund[0], race.fund[n], race.days[0], race.days[n]), full = !!c?.full;
  const tot = raceSummary(race).fund / 100, r0 = full ? c.pct / 100 : tot, r = r0 * fc.share, pot = state.pot, N = fc.years;
  const val = (rate, y) => pot * Math.pow(1 + rate, y);
  const grow = (rate, y) => (Math.pow(1 + rate, y) - 1) * 100;   // total growth in %: what each person applies to their own money
  const rows = [["fund", "Our fund", r, 0x0b0b0c], ...FC_REF];
  // the numbers
  say("#fcH", forecastClaim(r * 100, N, pot, val(r, N)));
  $("#fcN").textContent = N + (N === 1 ? " year" : " years");
  countTo($("#fcValue"), grow(r, N), pctBig, 1600);
  $("#fcRate").textContent = `at ${pct1(r * 100)} a year${fc.share < 1 ? "" : full ? ": our CAGR so far" : ": our result so far, repeated once a year"} · ${shortUsd(pot)} would become ${val(r, N) >= 1e6 ? shortUsd(val(r, N)) : usd0(val(r, N))}`;
  $("#fcRows").innerHTML = rows.map(([k, name, rate]) =>
    `<tr class="${k}"><th scope="row"><i class="sw ${k}"></i>${name}</th>` +
    [5, 10].map(y => `<td>${pctBig(grow(rate, y))}<small>${shortUsd(pot)} → ${shortUsd(val(rate, y))}</small></td>`).join("") + `</tr>`).join("");
  // the same CAGR as Analytics: from the last close before the first call to the latest one
  const days = Math.max(1, daysBetween(race.days[0], race.days[n])), ann = (c?.pct ?? 0) / 100;
  const toBillion = Math.log(1e9 / pot) / Math.log(1 + ann);
  $("#fcNote").textContent = full
    ? `Our fund made ${pct1(tot * 100)} in ${days} days: ${pct1(ann * 100)} a year, compounded (CAGR). These towers repeat that yearly rate. Past results do not promise future ones.`
    : `Our fund made ${pct1(tot * 100)} in ${days} days. At that exact pace, the math says about ${pct1(ann * 100)} a year` +
      (ann > 0.5 && toBillion < 20 ? ` and ${Math.round(1e9 / pot).toLocaleString("en-US")} times the money in about ${Math.ceil(toBillion)} years, which nobody keeps up.` : ".") +
      ` So these towers repeat our result once a year instead. Past results do not promise future ones.`;
  // the towers: one per year, our fund in front, the S&P 500 and gold behind
  if (!fc.towers) return;
  const max = val(Math.max(r, 0.1), N), H = 4.4, gap = N > 5 ? 0.82 : N > 3 ? 1.05 : 1.3;
  const specs = [];
  rows.forEach(([k, name, rate, color], ri) => {
    for (let i = 0; i < N; i++) specs.push({
      id: k + i, x: (i - (N - 1) / 2) * gap, z: 1.1 - ri * 1.1, h: val(rate, i + 1) / max * H, color,
      ghost: k !== "fund", w: k === "fund" ? 0.56 : 0.4,
      label: i === N - 1 && (k === "fund" || N > 1) ? `${name} <b>${pctBig(grow(rate, N))}</b>` : null, labelClass: k,
    });
  });
  fc.towers.set(specs);
}
$("#fcPace").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-rate]"); if (!b) return;
  fc.share = +b.dataset.rate;
  $("#fcPace").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
  renderForecast();
});
$("#fcYears").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-years]"); if (!b) return;
  fc.years = +b.dataset.years;
  $("#fcYears").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
  renderForecast();
});
new IntersectionObserver(async ([e], obs) => {
  if (!e.isIntersecting) return;
  obs.disconnect();
  try {
    const { startTowers } = await import("./bars3d.js?v=54");
    fc.towers = await startTowers($("#fcCanvas"), $("#fcLabels"));
    renderForecast();
  } catch (err) { console.warn("3D forecast unavailable:", err); $("#fcStage").classList.add("fallback"); }
}, { rootMargin: "600px 0px" }).observe($("#fcStage"));

/* =================== LIVE FEED (last: the device cache calls back at once) =================== */
live((what) => {
  if (!state.ready) return;   // settings can land before the first trades: nothing to draw yet
  if (what === "quotes") {
    renderBook(true); renderScore(); renderTicker(); feedOrbit();
    refreshRace();   // its key skips a tick that moves nothing (open calls, gold, S&P)
    return;
  }
  renderScore(); renderBook(); renderRecord(); renderTicker(); feedOrbit();
  if (what === "trades") watchNews(state.trades.filter(t => t.status === "active"));
  refreshRace();
}).catch(err => {
  console.error(err);
  if (state.ready) return;
  raceFailed = true;
  chart.fail(RACE_FAIL);
  $("#newsList").innerHTML = `<div class="empty">The wire could not load right now.</div>`;
});
setTimeout(() => {
  if (state.ready) return;
  const msg = "Still connecting to the fund. Check your connection, then refresh.";
  chart.fail(msg);
  const live = $("[data-liveline]");   // the first screen too: its first text node only, so a late snapshot still fills the spans
  if (live?.firstChild?.nodeType === 3) live.firstChild.textContent = "Still connecting to the fund. ";
  $("#bookList .muted").textContent = msg;   // in place: a new data-reveal card would stay hidden
  $("#newsList").innerHTML = `<div class="empty">${msg}</div>`;
}, 15000);
