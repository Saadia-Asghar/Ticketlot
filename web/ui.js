// ================= UI CLEAN-UP: persona-based navigation, one menu, less text, more space =================
// Rules (RESEARCH.md round 7): show each persona only what they need, put rare actions behind a clearly named
// control, keep daily actions visible, fewer choices on screen.

// ---------- 1. Navigation per persona (max 4 items) ----------
Object.assign(MODE_NAV, {
  all: ["home", "explore", "why"],                       // visitor who hasn't picked a role yet
  attendee: ["home", "explore", "attend", "verify"],
  organizer: ["home", "create", "dash", "explore"],
  volunteer: ["home", "gate"],
});
Object.keys(MODE_INTRO).forEach((k) => delete MODE_INTRO[k]);   // no extra banners
const NAV_LABEL = { home: "Home", explore: "Events", why: "Why us", attend: "My tickets", verify: "Results", dash: "Dashboard", create: "Create event", gate: "Gate", chain: "Live on Fuji", wallet: "Wallet" };
document.querySelectorAll(".topnav [data-go]").forEach((b) => { if (NAV_LABEL[b.dataset.go]) { b.textContent = NAV_LABEL[b.dataset.go]; b.removeAttribute("data-ur"); } });

// ---------- 2. One tidy header: logo · persona nav · Menu ----------
const header = document.querySelector("header");
header.classList.add("clean");
header.querySelector(".tag")?.remove();
header.insertAdjacentHTML("beforeend", `<div class="menuwrap"><button id="menuBtn" class="menubtn" aria-haspopup="true" aria-expanded="false"><span class="avatar" id="menuAvatar">?</span><span id="menuLabel">Menu</span></button>
  <div class="menu" id="menu" hidden>
    <div class="msec"><small>I'm here to</small><div class="mroles">
      <button data-role="attendee">Get tickets</button><button data-role="organizer">Organize</button><button data-role="volunteer">Work the gate</button></div></div>
    <div class="msec" id="mAccount"></div>
    <div class="msec mlinks">
      <button data-mgo="dash">Organizer console</button><button data-mgo="gate">Gate scanner</button><button data-mgo="why">Why Ticket-Lot</button><button data-mgo="wallet">Wallet setup</button><button data-mgo="chain">Live on Fuji</button><button data-mgo="verify">Check fairness</button>
    </div>
    <div class="msec mrow" id="mRow"></div>
    <button class="mtiny" data-role="everything">Show every page (demo mode)</button>
  </div></div>`);
const mAcc = document.getElementById("mAccount"), mRow = document.getElementById("mRow");
["userChip", "connect"].forEach((id) => { const el = document.getElementById(id); if (el) mAcc.appendChild(el); });
["langBtn", "helpBtn", "getStarted"].forEach((id) => { const el = document.getElementById(id); if (el) mRow.appendChild(el); });
header.querySelector(".modes")?.remove();
const menu = document.getElementById("menu"), menuBtn = document.getElementById("menuBtn");
const closeMenu = () => { menu.hidden = true; menuBtn.setAttribute("aria-expanded", "false"); };
menuBtn.onclick = (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; menuBtn.setAttribute("aria-expanded", String(!menu.hidden)); };
document.addEventListener("click", (e) => { if (!menu.hidden && !e.target.closest(".menuwrap")) closeMenu(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });
menu.querySelectorAll("[data-mgo]").forEach((b) => (b.onclick = () => { closeMenu(); showTab(b.dataset.mgo); }));
menu.querySelectorAll("[data-role]").forEach((b) => (b.onclick = () => {
  closeMenu(); const r = b.dataset.role; setMode(r);
  showTab({ attendee: "explore", organizer: A.role === "admin" ? "dash" : "create", volunteer: "gate", everything: "home" }[r]);
}));
menu.querySelector("#getStarted")?.addEventListener("click", closeMenu);
function paintMenu() {
  const me = getMe(), name = A.profile?.name || me.name || "";
  document.getElementById("menuAvatar").textContent = name ? name.trim()[0].toUpperCase() : "?";
  document.getElementById("menuLabel").textContent = { attendee: "Attendee", organizer: "Organizer", volunteer: "Gate team", everything: "Demo" }[MODE] || "Menu";
  menu.querySelectorAll("[data-role]").forEach((b) => b.classList.toggle("on", b.dataset.role === MODE));
}

// ---------- 3. Persona-based page chrome ----------
const _setMode2 = setMode;
setMode = function (m) {
  if (m === "everything") {
    MODE = "everything"; try { localStorage.setItem("ticketalot_mode", "everything"); } catch {}
    const CORE = ["home", "explore", "attend", "create"]; // everything else is one tap away in the Menu
    document.querySelectorAll(".topnav [data-go]").forEach((b) => b.classList.toggle("hidden-by-mode", !CORE.includes(b.dataset.go))); renderFlow(curTab);
  } else _setMode2(m);
  document.body.dataset.mode = MODE; paintMenu();
};
const isOrgish = () => MODE === "organizer" || MODE === "everything";
const _show9 = showTab;
showTab = function (id) {
  _show9(id);
  document.body.dataset.page = curTab;
  document.getElementById("orgChrome").hidden = !(["create", "entries", "results", "tickets"].includes(curTab) && isOrgish());
  document.getElementById("flowNav").hidden = !isOrgish();
  if (!isOrgish()) document.querySelectorAll(".flowpos,.modebanner").forEach((e) => e.remove());
  paintMenu();
};

// ---------- 4. Home: three steps (hero lives in home.js) ----------
// The Home hero itself (Tiki holding the live numbers) is built in home.js.
const g3 = document.querySelector("#t-home > .grid3");
if (g3) g3.outerHTML = `<div class="steps3">
  <div><span class="sico">1</span><b>Enter</b><small>Name and email. Speed doesn't matter.</small></div>
  <div><span class="sico">2</span><b>Fair draw</b><small>Bots filtered. Anyone can check it.</small></div>
  <div><span class="sico">3</span><b>Get in</b><small>QR ticket, or your money back.</small></div></div>`;
document.querySelectorAll("#t-home > .card").forEach((c) => { const h = c.querySelector("h3")?.textContent || ""; if (/Who uses|Coming next/.test(h)) document.getElementById("t-why").appendChild(c); });

// ---------- 5. Organizer form: basics first, the rest behind clearly named controls ----------
function tidyEditor() {
  const form = document.querySelector("#cardEditor .eform"); if (!form || form.dataset.tidy) return;
  const pubRow = document.getElementById("ePublish")?.closest(".row"); if (!pubRow) return;
  const start = [...form.children].find((el) => el.tagName === "LABEL" && /How tickets are given out/.test(el.textContent));
  if (start) {
    const adv = document.createElement("details"); adv.className = "adv";
    adv.innerHTML = `<summary>Ticket rules: sale type, refunds, who can enter</summary><div class="advbody"></div>`;
    const body = adv.querySelector(".advbody");
    let el = start; while (el && el !== pubRow) { const next = el.nextElementSibling; body.appendChild(el); el = next; }
    pubRow.before(adv);
  }
  const share = form.querySelector(".sharekit");
  if (share) { const d = document.createElement("details"); d.className = "adv"; d.innerHTML = `<summary>Share and promote: WhatsApp text, Instagram and LinkedIn cards</summary>`; share.before(d); d.appendChild(share); }
  const tpl = document.getElementById("eTpl"), save = document.getElementById("eSaveTpl");
  if (tpl && save) { const d = document.createElement("details"); d.className = "adv"; d.innerHTML = `<summary>Templates: save or reuse a setup</summary><div class="row"></div>`; d.querySelector(".row").append(save, tpl); pubRow.after(d); }
  form.dataset.tidy = "1";
}
const _rE5 = renderEditor; renderEditor = function () { _rE5(); tidyEditor(); };

// ---------- 6. Shorter copy on busy pages ----------
const shorten = (sel, text) => { const el = document.querySelector(sel); if (el) el.textContent = text; };
shorten("#t-create .lead", "One sentence is enough. Tiki fills in the rest.");
shorten("#t-explore .lead", "Buy a ticket, or enter a draw. Every ticket is an NFT you own.");
shorten("#t-tickets .lead", "Scan once to enter. Resale is capped. Returns go to the waitlist.");
document.querySelectorAll("#t-attend .scam li:nth-child(n+4)").forEach((li) => li.remove());

// ---------- 7. Tiki talks less: one tip per page, then fades ----------
const seenTips = new Set();
const _tfp = tikiForPage;
tikiForPage = function (id) {
  const b = document.getElementById("tikiBubble"); if (!b) return;
  if (seenTips.has(id)) { b.hidden = true; return; }
  seenTips.add(id); _tfp(id); clearTimeout(b._t); b._t = setTimeout(() => (b.hidden = true), 7000);
};

// ---------- start ----------
setMode(MODE); showTab(curTab);

// ---------- 8. Home: "How it works for you" — workflow per persona ----------
const FLOWS = {
  attendee: { label: "I want tickets", color: "#6a4be0", cta: ["Browse events", "explore", "attendee"], steps: [
    ["Pick an event", "Filter by your interests and city.", "M8 6h32v36H8z M14 14h20 M14 22h20 M14 30h12"],
    ["Enter in seconds", "Connect your wallet and pay in AVAX.", "M10 24h28 M28 14l10 10-10 10"],
    ["Fair draw", "Bots filtered. Everyone gets the same chance.", "M24 6a18 18 0 1 0 .1 0 M24 14v10l7 5"],
    ["Get your result", "QR ticket, waitlist spot, or a full refund.", "M8 12h32v24H8z M16 20h4v4h-4z M24 20h8 M24 28h8"],
    ["Walk in", "Scan once at the gate. Keep it as a collectible.", "M12 40V10l20-4v38 M32 24h6"]] },
  organizer: { label: "I organize events", color: "#1f1a33", cta: ["Create an event", "create", "organizer"], steps: [
    ["Describe it", "One sentence. Tiki fills in seats, price and rules.", "M8 10h32 M8 20h32 M8 30h20 M34 30l6 6"],
    ["Pick the rules", "Fair draw or tickets, refund policy, who can enter.", "M10 14h28 M10 24h28 M10 34h28 M18 10v8 M30 20v8 M22 30v8"],
    ["Share it", "Ready-made WhatsApp text and Instagram cards.", "M34 10a5 5 0 1 0 .1 0 M14 24a5 5 0 1 0 .1 0 M34 38a5 5 0 1 0 .1 0 M18 22l12-8 M18 26l12 8"],
    ["Run the draw", "Bots flagged, winners picked, proof published.", "M24 6a18 18 0 1 0 .1 0 M16 24l6 6 10-12"],
    ["Get paid", "Sales unlock when the event starts.", "M8 16h32v20H8z M8 22h32 M30 30h4"]] },
  volunteer: { label: "I work the gate", color: "#15803d", cta: ["Open the gate", "gate", "volunteer"], steps: [
    ["Sign in", "Your admin adds you to the gate team.", "M24 8a8 8 0 1 0 .1 0 M10 40c2-8 26-8 28 0"],
    ["Scan or type", "Enter the ticket number from the QR.", "M8 8h10v10H8z M30 8h10v10H30z M8 30h10v10H8z M30 30h4v4"],
    ["Green or red", "Green: let them in. Red: the reason is shown.", "M24 6a18 18 0 1 0 .1 0 M16 24l6 6 10-12"],
    ["Watch the count", "See how full the venue is, live.", "M8 38V26 M18 38V18 M28 38V22 M38 38V10"]] },
};
function renderFlows(active) {
  const host = document.getElementById("howFlows"); if (!host) return;
  const f = FLOWS[active];
  host.innerHTML = `<div class="ftabs" role="tablist">${Object.entries(FLOWS).map(([k, v]) => `<button role="tab" aria-selected="${k === active}" class="${k === active ? "on" : ""}" data-flowtab="${k}" style="--c:${v.color}">${v.label}</button>`).join("")}</div>
    <ol class="fsteps" style="--c:${f.color}">${f.steps.map(([t, d, icon], i) => `<li style="--i:${i}"><div class="ficon"><svg viewBox="0 0 48 48"><path d="${icon}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg><span>${i + 1}</span></div><b>${t}</b><small>${d}</small></li>`).join("")}</ol>
    <button class="stage-cta flow-cta" id="flowCta" style="background:${f.color}"><span>${f.cta[0]}</span><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>`;
  host.querySelectorAll("[data-flowtab]").forEach((b) => (b.onclick = () => renderFlows(b.dataset.flowtab)));
  document.getElementById("flowCta").onclick = () => { setMode(f.cta[2]); showTab(f.cta[1] === "create" && A.role === "admin" ? "dash" : f.cta[1]); };
}
const strip = document.querySelector("#t-home .steps3");
const howHTML = `<section class="how"><h2 class="sec-title">How it works for you</h2><div id="howFlows"></div></section>`;
if (strip) strip.outerHTML = howHTML; else document.querySelector("#t-home .hero")?.insertAdjacentHTML("afterend", howHTML);
renderFlows({ organizer: "organizer", volunteer: "volunteer" }[MODE] || "attendee");

// ---------- 9. Every pop-up can be closed (×, Esc, or clicking outside) ----------
function addCloser(overlayId, onClose) {
  const ov = document.getElementById(overlayId); if (!ov || ov.dataset.closer) return;
  const box = ov.firstElementChild; if (!box) return;
  box.style.position = "relative";
  box.insertAdjacentHTML("afterbegin", `<button class="xclose" aria-label="Close" title="Close"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>`);
  const close = () => { ov.hidden = true; onClose && onClose(); };
  box.querySelector(".xclose").onclick = close;
  ov.addEventListener("click", (e) => { if (e.target === ov) close(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !ov.hidden) close(); });
  ov.dataset.closer = "1";
}
// closing the welcome walkthrough = "just look around" (doesn't pop up again; Menu → Get started reopens it)
addCloser("onb", () => { try { localStorage.setItem("ticketalot_onboarded", "1"); } catch {} tikiForPage(curTab); });
addCloser("xfer"); addCloser("studio"); addCloser("tour");
