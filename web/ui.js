// ================= UI CLEAN-UP: persona-based navigation, one menu, less text, more space =================
// Rules (RESEARCH.md round 7): show each persona only what they need, put rare actions behind a clearly named
// control, keep daily actions visible, fewer choices on screen.

// ---------- 1. Navigation per persona (max 4 items) ----------
Object.assign(MODE_NAV, {
  all: ["home", "explore", "why"],                       // visitor who hasn't picked a role yet
  attendee: ["explore", "attend", "verify"],
  organizer: ["create", "dash", "gate", "explore"],
  volunteer: ["gate"],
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
      <button data-mgo="why">Why Ticket-a-Lot</button><button data-mgo="wallet">Wallet setup</button><button data-mgo="chain">Live on Fuji</button><button data-mgo="verify">Check fairness</button>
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
    document.querySelectorAll(".topnav [data-go]").forEach((b) => b.classList.remove("hidden-by-mode")); renderFlow(curTab);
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

// ---------- 4. Home: picture, three choices, three steps ----------
const hero = document.querySelector("#t-home .hero");
if (hero) {
  const p = hero.querySelector("p"); if (p) { p.dataset.en = "Fair draws instead of ticket races. No bots, no fakes, money back if you don't win."; p.textContent = p.dataset.en; }
  hero.insertAdjacentHTML("afterbegin", `<div class="heroart" aria-hidden="true">
    <svg viewBox="0 0 520 220"><defs><linearGradient id="hg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5a5f"/><stop offset="1" stop-color="#7c3aed"/></linearGradient><linearGradient id="hg2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2563eb"/><stop offset="1" stop-color="#0d9488"/></linearGradient></defs>
      <g transform="rotate(-10 140 120)"><rect x="40" y="60" width="200" height="110" rx="16" fill="url(#hg2)" opacity=".85"/><circle cx="40" cy="115" r="14" fill="#0b0b10"/><circle cx="240" cy="115" r="14" fill="#0b0b10"/></g>
      <g transform="rotate(9 380 110)"><rect x="280" y="50" width="200" height="110" rx="16" fill="#d97706" opacity=".85"/><circle cx="280" cy="105" r="14" fill="#0b0b10"/><circle cx="480" cy="105" r="14" fill="#0b0b10"/></g>
      <g><rect x="150" y="70" width="220" height="120" rx="18" fill="url(#hg1)"/><circle cx="150" cy="130" r="15" fill="#0b0b10"/><circle cx="370" cy="130" r="15" fill="#0b0b10"/>
        <line x1="320" y1="80" x2="320" y2="180" stroke="#fff" stroke-opacity=".5" stroke-width="3" stroke-dasharray="6 6"/>
        <ellipse cx="220" cy="120" rx="9" ry="11" fill="#fff"/><ellipse cx="258" cy="120" rx="9" ry="11" fill="#fff"/><circle cx="222" cy="122" r="4.5" fill="#1b1b24"/><circle cx="260" cy="122" r="4.5" fill="#1b1b24"/>
        <path d="M218 148q21 18 42 0" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/>
        <text x="345" y="135" font-size="15" font-weight="800" fill="#fff" text-anchor="middle" font-family="Inter,sans-serif" transform="rotate(90 345 130)">ADMIT 1</text></g>
      <g fill="#fcd34d"><circle cx="110" cy="40" r="5"/><circle cx="420" cy="30" r="4"/><circle cx="470" cy="190" r="5"/><circle cx="70" cy="190" r="4"/></g></svg></div>`);
}
document.querySelectorAll("#t-home .pcard").forEach((c) => { if (!["attend", "create", "gate"].includes(c.dataset.go)) c.remove(); });
const PC = { attend: ["Get tickets", "Browse events and enter in seconds"], create: ["Organize an event", "Set it up in one sentence"], gate: ["Work the gate", "Scan tickets: green or red"] };
document.querySelectorAll("#t-home .pcard").forEach((c) => { const [t, s] = PC[c.dataset.go]; const b = c.querySelector("b"), sm = c.querySelector("small"); b.textContent = t; sm.textContent = s; b.removeAttribute("data-ur"); sm.removeAttribute("data-ur"); });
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
shorten("#t-explore .lead", "Pick an event. Everyone who enters gets the same chance.");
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
