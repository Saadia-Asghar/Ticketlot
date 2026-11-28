// ================= HOME: Tiki holds the live draw numbers =================
// Loaded last. Replaces the old hero art with a big Tiki whose body is the bento grid.

const ICON_GO = `<svg class="t-go" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M8 7h9v9"/></svg>`;
const ICON_PLUS = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`;
const MINI_TICKET = `<svg class="t-mini" viewBox="0 0 60 40" aria-hidden="true"><path d="M8 4h44a5 5 0 0 1 5 5v6a5 5 0 0 0 0 10v6a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5v-6a5 5 0 0 0 0-10V9a5 5 0 0 1 5-5z" fill="#fff"/><circle cx="23" cy="18" r="4" fill="#1f1a33"/><circle cx="35" cy="18" r="4" fill="#1f1a33"/><path d="M24 27q5 5 10 0" stroke="#1f1a33" stroke-width="2.6" fill="none" stroke-linecap="round"/></svg>`;

// Big Tiki, Worly-style: head on top, the tile grid is its body, stick arms either side, legs below.
// Head, body and legs stack in normal flow, so taller tiles (Urdu, big text) push the legs down instead of covering them.
const INK = "#1f1a33";
const HEAD_SVG = `<svg class="tk-head" viewBox="0 0 400 176" aria-hidden="true">
  <path d="M84 8h232a24 24 0 0 1 24 24v38a18 18 0 0 0 0 36v38a24 24 0 0 1-24 24H84a24 24 0 0 1-24-24v-38a18 18 0 0 0 0-36V32a24 24 0 0 1 24-24z" fill="#6a4be0"/>
  <path d="M300 22v132" stroke="#9d86ff" stroke-width="5" stroke-dasharray="9 9" stroke-linecap="round"/>
  <circle cx="122" cy="120" r="13" fill="#f5a9d6"/><circle cx="262" cy="120" r="13" fill="#f5a9d6"/>
  <circle cx="164" cy="82" r="22" fill="#fff" stroke="${INK}" stroke-width="4"/><circle cx="222" cy="82" r="22" fill="#fff" stroke="${INK}" stroke-width="4"/>
  <circle class="pupil" data-x="166" data-y="85" data-t="8" cx="166" cy="85" r="9" fill="${INK}"/><circle class="pupil" data-x="224" data-y="85" data-t="8" cx="224" cy="85" r="9" fill="${INK}"/>
  <path d="M178 124q15 13 30 0" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round"/></svg>`;
const LIMB = `fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"`;
const ARM_L = `<svg class="tk-arm tk-arm-l" viewBox="0 0 80 120" aria-hidden="true"><path ${LIMB} d="M58 112C16 108 0 70 28 42C40 30 54 28 66 30"/><ellipse cx="69" cy="30" rx="8" ry="9" fill="${INK}"/></svg>`;
const ARM_R = `<svg class="tk-arm tk-arm-r" viewBox="0 0 80 120" aria-hidden="true"><path ${LIMB} d="M22 112C64 108 80 70 52 42C40 30 26 28 14 30"/><ellipse cx="11" cy="30" rx="8" ry="9" fill="${INK}"/></svg>`;
const LEGS_SVG = `<svg class="tk-legs" viewBox="0 0 400 96" aria-hidden="true"><ellipse cx="200" cy="86" rx="90" ry="6" fill="#e0d5c2"/><path ${LIMB} d="M160 0v78h-28M240 0v78h28"/></svg>`;

// Tiki holding anything: head on top, arms gripping the body block, legs below. Reused by the sign-in screen.
const tikiFrame = (bodyHTML, label, extra = "") => `<div class="stage ${extra}" role="group" aria-label="${label}">${HEAD_SVG}<div class="stage-body">${ARM_L}${ARM_R}${bodyHTML}</div>${LEGS_SVG}</div>`;

const STAGE_HTML = tikiFrame(`
  <div class="stage-grid">
    <button class="tile mint" data-home="explore"><span class="t-lbl">Open seats</span><span class="t-num" id="hSeats">0</span><span class="t-chips"><span class="t-chip" id="hSeatsA"></span></span>${ICON_GO}</button>
    <button class="tile sky" data-home="explore"><span class="t-lbl">Entries so far</span><span class="t-num" id="hEntries">0</span><span class="t-chips"><span class="t-chip" id="hEntriesA"></span></span>${ICON_GO}</button>
    <button class="tile lime" data-home="why"><span class="t-lbl">Bots flagged</span><span class="t-num" id="hBots">0</span><span class="t-chips"><span class="t-chip" id="hBotsA"></span></span>${ICON_GO}</button>
    <button class="tile pink" data-home="enter">${MINI_TICKET}<span class="t-big">Enter a draw</span></button>
    <button class="stage-cta" data-home="create"><span>Create a draw</span>${ICON_PLUS}</button>
  </div>`, "Tiki with live draw numbers");

const BOT_SHARE_ESTIMATE = 0.07; // demo-only: share of entries the agent flags in the sample events

function homeNumbers() {
  if (S.ev) {
    const flagged = S.entrants.filter((e) => e.flagged).length;
    return { seats: S.ev.capacity, entries: S.entrants.length, bots: flagged, seatsA: "your demo draw",
      entriesA: S.entrants.length ? `${Math.max(1, Math.round(S.entrants.length / S.ev.capacity))} per seat` : "be the first", botsA: "flagged by AI" };
  }
  const open = EVENTS.filter((e) => !e.resultsOut);
  const seats = open.reduce((n, e) => n + (+e.capacity || 0), 0), entries = open.reduce((n, e) => n + (+e.entered || 0), 0);
  return { seats, entries, bots: Math.round(entries * BOT_SHARE_ESTIMATE), seatsA: `${open.length} draws`,
    entriesA: seats ? `about ${Math.round(entries / seats)} per seat` : "be the first", botsA: "demo estimate" };
}

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
function countTo(el, to) {
  const from = +el.dataset.v || 0; el.dataset.v = to;
  if (reduceMotion.matches || from === to) { el.textContent = to.toLocaleString(); return; }
  const t0 = performance.now(), dur = 700;
  const step = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4); el.textContent = Math.round(from + (to - from) * e).toLocaleString(); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

function paintHome() {
  if (!document.getElementById("hSeats")) return;
  const n = homeNumbers();
  countTo(document.getElementById("hSeats"), n.seats);
  countTo(document.getElementById("hEntries"), n.entries);
  countTo(document.getElementById("hBots"), n.bots);
  document.getElementById("hSeatsA").textContent = n.seatsA;
  document.getElementById("hEntriesA").textContent = n.entriesA;
  document.getElementById("hBotsA").textContent = n.botsA;
}

(function buildHome() {
  const hero = document.querySelector("#t-home .hero"); if (!hero) return;
  const h1 = hero.querySelector("h1"), p = hero.querySelector("p");
  if (p) { p.dataset.en = "Fair draws instead of ticket races. No bots, no fakes, and your money back if you don't win."; p.textContent = p.dataset.en; }
  const home = document.createElement("div"); home.className = "home";
  home.innerHTML = `<div class="home-copy"></div><div class="stage-wrap">${STAGE_HTML}</div>`;
  const copy = home.querySelector(".home-copy");
  if (h1) copy.append(h1); if (p) copy.append(p);
  copy.insertAdjacentHTML("beforeend", `<ul class="home-links">
      <li><button data-home="why">How the fair draw works</button></li>
      <li><button data-home="verify">Check a past draw</button></li>
      <li><button data-home="gate">Working the gate? Open the scanner</button></li></ul>
    <p class="demo-note">Numbers on Tiki come from the demo events.</p>`);
  hero.replaceWith(home);


  const go = { explore: () => showTab("explore"), why: () => showTab("why"), verify: () => showTab("verify"),
    enter: () => { setMode("attendee"); showTab("explore"); },
    create: () => { setMode("organizer"); showTab("create"); },
    gate: () => { setMode("volunteer"); showTab("gate"); } };
  home.querySelectorAll("[data-home]").forEach((b) => (b.onclick = () => go[b.dataset.home]()));
  paintHome();
})();

// the wordmark always goes Home
{ const logo = document.querySelector("header .logo"); if (logo) { logo.setAttribute("role", "link"); logo.tabIndex = 0; logo.title = "Home";
  const goHome = () => showTab("home");
  logo.onclick = goHome; logo.onkeydown = (e) => { if (e.key === "Enter") goHome(); }; } }

// keep the numbers live as the demo moves
const _renderHome = render;
render = function () { _renderHome(); paintHome(); };
const _showHome = showTab;
showTab = function (id) { _showHome(id); if (id === "home") paintHome(); };
