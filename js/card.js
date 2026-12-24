// ============================================================
// Share card: one call as a 1080x1350 picture for WhatsApp.
// Drawn on a canvas in the site's own look (paper, ink, thin
// lines; red for a loss, green for an open call that is up, as on the site), then offered through the phone's
// share sheet or as a download. Three kinds:
//   NEW CALL     opened today or yesterday: its share of the pot leads
//   OPEN CALL    still running: the return so far leads
//   CALL CLOSED  the final return leads
//   ADDED MORE / AVERAGED DOWN  the latest buy on an open call: what it
//                did to the average price leads (the manager picks it)
// Every card carries the price in and the price out (now, while it is open).
// Percent first; the stock's own prices are the only dollar figures.
// ============================================================

import { state } from "./live.js?v=55";
import { afterClose, atPeak, blendedPct, cashUsed, contribPts, derive, exitPx, share, simulate, today } from "./roi.js?v=55";
import { history } from "./history.js?v=55";
import { pct1, usd2, day, dayYear, daysBetween, onPot, openClass } from "./shell.js?v=55";

const W = 1080, H = 1350;
const GAIN = "#0E7C47", INK = "#0B0B0C", PAPER = "#FFFFFF", CANVAS = "#DEDDD6", MUTED = "#585861", LOSS = "#D92D20", HAIR = "rgba(11,11,12,.16)";
const SANS = '"Geist",system-ui,sans-serif', MONO = '"Geist Mono",ui-monospace,monospace';
const SITE = "azezalbassam.github.io/albassam-fund";

const isOpen = (t) => t.status !== "closed";
const p2 = (v) => +(+v).toFixed(2) + "%";
// "Used 50% of the remaining cash (19% of the pot)" for a sized buy; the cash
// share has one decimal like the desk's form (a 50% tap on 14.25 stores 7.13)
const usedLine = (u, pot = true) => (u ? `Used ${+(+u.of).toFixed(1)}% of the remaining cash` + (pot ? ` (${p2(u.pot)} of the pot)` : "") : "");

// The latest buy on an open call that already had one: the average before
// and after it, and how much bigger it made the position. null = no add.
// ponytail: the average is derive()'s (every buy ever), same as the site shows
export function addFacts(t) {
  const tx = t.txns || [], i = tx.findLastIndex(x => x.t === "buy");
  if (!isOpen(t) || i < 1 || !tx.slice(0, i).some(x => x.t === "buy")) return null;
  const was = derive({ ...t, txns: tx.slice(0, i) }), now = derive({ ...t, txns: tx.slice(0, i + 1) }), b = tx[i];
  return {
    date: b.d, px: +b.px, was: was.avgCost, now: now.avgCost, used: cashUsed(state.trades, t, b),
    move: ((now.avgCost - was.avgCost) / was.avgCost) * 100,
    grew: was.heldSh > 0 ? (b.sh / was.heldSh) * 100 : null,
  };
}

// The prices behind the result, as Portfolio prints them: the average paid, then
// the average sold at, or today's price while the call is open. A part sale
// counts in the return too, so it gets its own line.
export function cardPrices(t, quotes = state.quotes) {
  const d = derive(t), sold = exitPx(t), now = quotes[t.ticker]?.c, many = (k) => (t.txns || []).filter(x => x.t === k).length > 1;
  const row = (k, v) => [k, v > 0 ? usd2(v) : "…"];
  return [row(many("buy") ? "AVG BUY" : "BUY", d.avgCost),
    ...(isOpen(t) ? [...(sold != null ? [row("SOLD PART", sold)] : []), row("NOW", now)] : [row(many("sell") ? "AVG SELL" : "SELL", sold)])];
}

// What the card says, separate from how it is drawn (and easy to check).
export function cardFacts(t, quotes = state.quotes, on = today(), add = false) {
  const open = isOpen(t), end = open ? on : t.closed || t.opened;
  const pct = open ? blendedPct(t, quotes[t.ticker]?.c ?? null) : t.finalPct ?? null;
  const held = daysBetween(t.opened, end);
  const a = add ? addFacts(t) : null;
  if (a) {
    const m = +a.move.toFixed(1);
    return {
      kind: "add", pct, held, end, loss: false, note: usedLine(a.used),
      chip: m < 0 ? "AVERAGED DOWN" : "ADDED MORE",
      label: m < 0 ? "AVERAGE PRICE LOWERED BY" : m > 0 ? "AVERAGE PRICE RAISED BY" : "AVERAGE PRICE UNCHANGED",
      hero: Math.abs(m).toFixed(1) + "%",
      when: `Added ${day(a.date)}  ·  opened ${day(t.opened)}`,
      prices: [["THIS BUY", usd2(a.px)], ["NOW", quotes[t.ticker]?.c > 0 ? usd2(quotes[t.ticker].c) : "…"]],
      stats: [["AVERAGE WAS", usd2(a.was)], ["AVERAGE NOW", usd2(a.now)],
        ["ADDED TO POSITION", a.grew == null ? "…" : "+" + +a.grew.toFixed(a.grew < 10 ? 1 : 0) + "%"]],
    };
  }
  const kind = !open ? "closed" : held <= 1 ? "new" : "open";
  const added = contribPts(t, state.trades, quotes);   // the same "on the fund" figure as Portfolio
  const w = share(t, state.trades), size = w > 0 ? +w.toFixed(1) + "%" : null;   // open: its share of today's pot
  return {
    kind, pct, held, end, prices: cardPrices(t, quotes),
    chip: { new: "NEW CALL", open: "OPEN CALL", closed: "CALL CLOSED" }[kind],
    label: { new: "SHARE OF THE POT", open: "RETURN SO FAR", closed: "RETURN ON THIS CALL" }[kind],
    hero: kind === "new" ? size ?? "NEW" : pct == null ? "…" : pct1(pct),
    loss: kind !== "new" && pct != null && pct < 0,
    gain: kind === "open" && openClass(pct) === "gain",   // the site's own rule for a green open call
    // a closed loss had nothing to purify (store.js purified), so it gets no note
    note: [kind === "new" && usedLine(cashUsed(state.trades, t, t.txns?.[0]), false),
      t.pur > 0 && (open ? `${+t.pur}% purification at close` : (t.grossPct ?? t.finalPct) > 0 && `after ${+t.pur}% purification`)].filter(Boolean).join("  ·  "),
    stats: [
      kind === "new" ? ["OPENED", day(t.opened)] : [atPeak(t) ? "PEAK SHARE OF POT" : "SHARE OF POT", size ?? "Unsized"],
      kind === "new" ? ["RETURN SO FAR", pct == null ? "…" : pct1(pct)] : ["ON THE FUND", added != null ? onPot(added) : t.wt > 0 ? "…" : "Unsized"],
    ],
  };
}

async function fonts() {
  try {
    await Promise.race([
      Promise.all(['700 200px "Geist"', '600 40px "Geist"', '400 40px "Geist"', '500 24px "Geist Mono"'].map(f => document.fonts.load(f))),
      new Promise(r => setTimeout(r, 4000)),   // a slow font never blocks the card
    ]);
  } catch (e) { /* system fonts are fine */ }
}

// Daily closes across the hold, with the live price as today's point.
async function holdLine(t, f) {
  let h = { dates: [], closes: [] };
  try {
    h = await Promise.race([history(t.ticker, t.opened), new Promise(r => setTimeout(() => r(h), 7000))]);
  } catch (e) { /* drawn as "day one" */ }
  const pts = [], ds = [];
  h.dates.forEach((d, i) => { if (d >= t.opened && d <= f.end && h.closes[i] != null) { pts.push(h.closes[i]); ds.push(d); } });
  const live = isOpen(t) && state.quotes[t.ticker]?.c;
  if (live && h.dates.at(-1) !== f.end) { pts.push(live); ds.push(f.end); }
  // closed today: that day has no close yet, so the line ends at the price it was sold at
  if (!isOpen(t) && t.closePx > 0 && ds.length && ds.at(-1) < f.end) { pts.push(t.closePx / afterClose(t)); ds.push(f.end); }
  return { pts, ds };
}

// Green marks on the line: each later buy that lowered the average, and
// each sell. [date, label] pairs.
function marks(t) {
  const out = [], tx = t.txns || [];
  tx.forEach((x, i) => {
    if (i && x.t === "buy" && +x.px < derive({ ...t, txns: tx.slice(0, i) }).avgCost) out.push([x.d, "AVG DOWN"]);
    if (x.t === "sell") out.push([x.d, "SOLD"]);
  });
  return out;
}

export async function drawCard(t, add = false) {
  const f = cardFacts(t, undefined, undefined, add);
  const tone = f.loss ? LOSS : f.gain ? GAIN : INK;
  const [{ pts, ds }] = await Promise.all([holdLine(t, f), fonts()]);
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const c = cv.getContext("2d");
  const text = (s, x, y, font, fill = INK, align = "left", sp = "0px") => {
    c.font = font; c.fillStyle = fill; c.textAlign = align; c.letterSpacing = sp; c.fillText(s, x, y);
  };
  const line = (x1, y1, x2, y2, w = 2, col = HAIR, dash = []) => {
    c.beginPath(); c.setLineDash(dash); c.lineWidth = w; c.strokeStyle = col; c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.setLineDash([]);
  };

  // the desk: warm grey with a drafting grid
  c.fillStyle = CANVAS; c.fillRect(0, 0, W, H);
  for (let x = 0; x <= W; x += 54) line(x, 0, x, H, 1, "rgba(11,11,12,.05)");
  for (let y = 0; y <= H; y += 54) line(0, y, W, y, 1, "rgba(11,11,12,.05)");

  // the sheet of paper, with its shadow and drafting corner marks
  const X = 60, Y = 60, CW = W - 120, CH = H - 120, L = X + 56, R = X + CW - 56;
  c.save(); c.shadowColor = "rgba(20,20,22,.3)"; c.shadowBlur = 50; c.shadowOffsetY = 24;
  c.fillStyle = PAPER; c.beginPath(); c.roundRect(X, Y, CW, CH, 22); c.fill(); c.restore();
  c.lineWidth = 2; c.strokeStyle = INK; c.beginPath(); c.roundRect(X, Y, CW, CH, 22); c.stroke();
  for (const [cx, cy, sx, sy] of [[X, Y, -1, -1], [X + CW, Y, 1, -1], [X, Y + CH, -1, 1], [X + CW, Y + CH, 1, 1]]) {
    c.beginPath(); c.lineWidth = 3; c.strokeStyle = INK;
    c.moveTo(cx + sx * 22, cy - sy * 20); c.lineTo(cx + sx * 22, cy + sy * 22); c.lineTo(cx - sx * 20, cy + sy * 22); c.stroke();
  }

  // header: the mark, the name, what kind of card this is
  const my = Y + 50;
  c.fillStyle = INK; c.beginPath(); c.roundRect(L, my, 60, 60, 13); c.fill();
  c.save(); c.translate(L, my); c.scale(60 / 32, 60 / 32); c.strokeStyle = PAPER; c.lineCap = c.lineJoin = "round";
  c.lineWidth = 2.6; c.stroke(new Path2D("M8.5 24 16 8l7.5 16")); c.lineWidth = 2; c.stroke(new Path2D("M11.6 18.6l3-2.6 2.2 1.8 3.4-3.4")); c.restore();
  text("Albassam Fund", L + 80, my + 42, `600 36px ${SANS}`);
  c.font = `500 24px ${MONO}`; c.letterSpacing = "4px";
  const chipW = c.measureText(f.chip).width + 52;
  c.beginPath(); c.roundRect(R - chipW, my + 4, chipW, 52, 26);
  if (f.kind === "open") { c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); } else { c.fillStyle = INK; c.fill(); }
  text(f.chip, R - chipW / 2 + 2, my + 39, `500 24px ${MONO}`, f.kind === "open" ? INK : PAPER, "center", "4px");
  line(L, my + 96, R, my + 96, 2, INK);

  // the call: ticker, company, dates
  // on the right the price in and out, one line each; the ticker and the name keep clear of them
  const pf = `600 46px ${SANS}`, kf = `500 20px ${MONO}`;
  c.font = pf; c.letterSpacing = "-1px"; const pv = Math.max(...f.prices.map(([, v]) => c.measureText(v).width));
  c.font = kf; c.letterSpacing = "2px"; const pk = Math.max(...f.prices.map(([k]) => c.measureText(k).width));
  const px0 = R - pv - 22 - pk, step = f.prices.length > 2 ? 58 : 70, py = f.prices.length > 2 ? 268 : 290;
  f.prices.forEach(([k, v], i) => {
    text(k, px0, py + i * step - 4, kf, MUTED, "left", "2px");
    text(v, R, py + i * step, pf, INK, "right", "-1px");
  });
  line(px0 - 28, py - 38, px0 - 28, py + (f.prices.length - 1) * step + 6, 2, HAIR);
  const room = px0 - 56 - L;
  let ts = 150;
  do { c.font = `700 ${ts}px ${SANS}`; c.letterSpacing = "-5px"; } while (c.measureText(t.ticker).width > room && (ts -= 5) > 60);
  text(t.ticker, L - 4, 372, c.font, INK, "left", "-5px");
  c.font = `400 34px ${SANS}`; c.letterSpacing = "0px";
  let name = t.name || "";
  while (name && c.measureText(name).width > CW - 112) name = name.slice(0, -2).trimEnd() + "…";
  text(name, L, 428, `400 34px ${SANS}`, MUTED);
  const when = f.when || (f.kind === "new" ? `Opened ${dayYear(t.opened)}` : `${day(t.opened)} → ${isOpen(t) ? "today" : day(f.end)}  ·  ${f.held === 0 ? "same day" : `held ${f.held} day${f.held === 1 ? "" : "s"}`}`);
  text(when.toUpperCase(), L, 488, `500 24px ${MONO}`, INK, "left", "3px");

  // the number
  text(f.label, L, 588, `500 24px ${MONO}`, MUTED, "left", "4px");
  let size = 250;
  do { c.font = `700 ${size}px ${SANS}`; c.letterSpacing = "-8px"; size -= 10; } while (c.measureText(f.hero).width > CW - 112 && size > 90);
  text(f.hero, L - 8, 596 + size * 0.86, c.font, tone, "left", "-8px");
  let ns = 30;   // a long note shrinks to fit the card
  do { c.font = `500 ${ns}px ${SANS}`; c.letterSpacing = "0px"; } while (c.measureText(f.note).width > CW - 112 && --ns > 18);
  if (f.note) text(f.note, L, 596 + size * 0.86 + 56, c.font, INK);

  // the hold, drawn: a dashed line at the average price paid, then every close (so a loss ends under it)
  const gx0 = L, gx1 = R, gy0 = 916, gy1 = 1044;
  if (pts.length >= 2) {
    const avg = derive(t).avgCost / afterClose(t) || pts[0];
    const lo = Math.min(avg, ...pts), k = Math.max(avg, ...pts) - lo || 1, yOf = (v) => gy1 - ((v - lo) / k) * (gy1 - gy0);
    const xy = pts.map((v, i) => [gx0 + (i * (gx1 - gx0)) / (pts.length - 1), yOf(v)]);
    line(gx0, yOf(avg), gx1, yOf(avg), 2, MUTED, [4, 10]);
    c.beginPath(); c.lineWidth = 7; c.lineJoin = c.lineCap = "round"; c.strokeStyle = tone;
    xy.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
    const [ex, ey] = xy.at(-1);
    c.fillStyle = PAPER; c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.arc(xy[0][0], xy[0][1], 11, 0, 7); c.fill(); c.stroke();
    c.fillStyle = f.loss ? "rgba(217,45,32,.18)" : f.gain ? "rgba(14,124,71,.18)" : "rgba(11,11,12,.12)"; c.beginPath(); c.arc(ex, ey, 30, 0, 7); c.fill();
    c.fillStyle = tone; c.beginPath(); c.arc(ex, ey, 13, 0, 7); c.fill();
    // marks go on top: a buy or sell on the first or latest day sits on the start or end dot
    // Every mark gets its dot. Its label takes the side the line crosses least,
    // and is left out where it would sit on another one or on the line; the newest go first.
    const boxes = [], at = marks(t).map(([d, label]) => {
      let i = ds.findIndex(v => v >= d); if (i < 0) i = ds.length - 1;
      return [...xy[i], label];
    });
    for (const [x, y] of at) { c.fillStyle = GAIN; c.strokeStyle = PAPER; c.lineWidth = 5; c.beginPath(); c.arc(x, y, 14, 0, 7); c.fill(); c.stroke(); }
    c.font = `600 19px ${MONO}`; c.letterSpacing = "2px";
    for (const [x, y, label] of at.reverse()) {
      const w = c.measureText(label).width / 2 + 6, cx = Math.min(Math.max(x, gx0 + w), gx1 - w);
      const spot = [y - 28, Math.min(y + 46, 1084)].map(ty => {
        const [x0, x1, y0, y1] = [cx - w, cx + w, ty - 18, ty + 5];
        let hits = 0;
        for (let i = 1; i < xy.length; i++) for (let q = 0; q <= 1; q += 0.1) {
          const lx = xy[i - 1][0] + (xy[i][0] - xy[i - 1][0]) * q, ly = xy[i - 1][1] + (xy[i][1] - xy[i - 1][1]) * q;
          if (lx > x0 && lx < x1 && ly > y0 - 4 && ly < y1 + 4) hits++;
        }
        const taken = boxes.some(o => x0 < o[1] && x1 > o[0] && y0 < o[3] && y1 > o[2])
          || at.some(([px, py]) => px + 16 > x0 && px - 16 < x1 && py + 16 > y0 && py - 16 < y1);
        return { ty, hits, taken, box: [x0, x1, y0, y1] };
      }).filter(o => !o.taken).sort((m, n) => m.hits - n.hits)[0];
      if (!spot || (boxes.length && spot.hits > 4)) continue;   // the newest label always shows
      boxes.push(spot.box);
      c.textAlign = "center"; c.lineWidth = 9; c.lineJoin = "round"; c.strokeStyle = PAPER; c.strokeText(label, cx, spot.ty);   // paper behind it: the dashed line never runs through the word
      text(label, cx, spot.ty, `600 19px ${MONO}`, GAIN, "center", "2px");
    }
  } else {
    line(gx0, gy1 - 40, gx1, gy1 - 40, 2, MUTED, [4, 10]);
    c.fillStyle = PAPER; c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.arc(gx0 + 12, gy1 - 40, 11, 0, 7); c.fill(); c.stroke();
    const cap = f.kind === "new" || (isOpen(t) && f.held === 0) ? "DAY ONE. THE LINE STARTS HERE." : f.held === 0 ? "OPENED AND CLOSED THE SAME DAY." : "";
    if (cap) text(cap, gx0 + 44, gy1 - 62, `500 22px ${MONO}`, MUTED, "left", "3px");
  }

  // three facts under a rule
  const fund = simulate(state.trades, state.quotes, state.pot).totalPct;
  const stats = f.stats.length > 2 ? f.stats : [...f.stats, ["THE FUND OVERALL", pct1(fund)]];
  line(L, 1096, R, 1096, 2, INK);
  stats.forEach(([k, v], i) => {
    const x = L + (i * (R - L)) / 3 + (i ? 28 : 0);
    if (i) line(x - 28, 1116, x - 28, 1206, 2, HAIR);
    text(k, x, 1140, `500 19px ${MONO}`, MUTED, "left", "2px");
    text(v, x, 1200, `600 50px ${SANS}`, v.startsWith("-") ? LOSS : INK, "left", "-1.5px");
  });

  // the small print
  text("Not investment advice. Our own record.", L, Y + CH - 34, `400 21px ${SANS}`, MUTED);
  text(SITE, R, Y + CH - 34, `500 18px ${MONO}`, INK, "right");
  return cv;
}

// The sheet: the card, then Share (the phone's own share sheet) or Save.
// An open call with a later buy also offers the "add" card; it opens on
// that one when the buy is from today or yesterday.
export async function shareCall(t) {
  let d = document.querySelector(".share-sheet");
  if (!d) {
    d = document.createElement("dialog");
    d.className = "share-sheet";
    d.setAttribute("aria-label", "Share card");
    d.innerHTML = `<div class="seg ss-kind" role="group" aria-label="Which card" hidden><button type="button" data-k="">The call</button><button type="button" data-k="add">The add</button></div>
      <div class="ss-pic"></div>
      <div class="ss-acts"><button class="btn ss-share" type="button" hidden>Share</button><a class="btn ghost ss-save" hidden>Save image</a>
      <button class="ss-x" type="button" aria-label="Close">×</button></div>`;
    d.querySelector(".ss-x").addEventListener("click", () => d.close());
    d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
    document.body.appendChild(d);
  }
  const pic = d.querySelector(".ss-pic"), shareBtn = d.querySelector(".ss-share"), save = d.querySelector(".ss-save"), kinds = d.querySelector(".ss-kind");
  const a = addFacts(t);
  const show = async (add) => {
    const turn = (d.turn = (d.turn || 0) + 1);   // a second tap while drawing wins
    for (const b of kinds.children) b.setAttribute("aria-pressed", !!b.dataset.k === add);
    pic.innerHTML = `<p class="ss-note">Drawing the card…</p>`;
    shareBtn.hidden = save.hidden = true;
    try {
      const cv = await drawCard(t, add);
      const blob = await new Promise(r => cv.toBlob(r, "image/png"));
      if (turn !== d.turn) return;
      const file = new File([blob], `albassam-fund-${t.ticker}${add ? "-add" : ""}.png`, { type: "image/png" });
      URL.revokeObjectURL(d.url);
      const url = (d.url = URL.createObjectURL(blob));
      pic.innerHTML = `<img alt="Share card for ${t.ticker.replace(/[^\w.^-]/g, "")}" src="${url}">`;
      save.href = url; save.download = file.name; save.hidden = false;
      if (navigator.canShare?.({ files: [file] })) {
        shareBtn.hidden = false;
        shareBtn.onclick = () => navigator.share({ files: [file] }).catch(() => {});   // closing the share sheet is not an error
      }
    } catch (err) {
      console.error(err);
      if (turn === d.turn) pic.innerHTML = `<p class="ss-note">The card could not be drawn. Try again.</p>`;
    }
  };
  kinds.hidden = !a;
  kinds.onclick = (e) => { const b = e.target.closest("button"); if (b) show(!!b.dataset.k); };
  d.showModal();
  await show(!!a && daysBetween(a.date, today()) <= 1);
}
