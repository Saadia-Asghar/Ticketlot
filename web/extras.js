// ================= ONBOARDING · ORGANIZER PAGES · TIKI THE TALKING TICKET =================
// Loaded after app.js and auth.js.

// ---------- Tiki: the talking ticket ----------
const TIKI_SVG = `<svg viewBox="0 0 120 90" aria-hidden="true"><defs><linearGradient id="tg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5a5f"/><stop offset="1" stop-color="#c81e3a"/></linearGradient></defs>
  <path d="M10 8h100a6 6 0 0 1 6 6v18a12 12 0 0 0 0 26v18a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6V58a12 12 0 0 0 0-26V14a6 6 0 0 1 6-6z" fill="url(#tg)"/>
  <line x1="84" y1="12" x2="84" y2="78" stroke="#fff" stroke-opacity=".45" stroke-width="2" stroke-dasharray="4 4"/>
  <g class="eyes"><ellipse cx="38" cy="38" rx="6" ry="7.5" fill="#fff"/><ellipse cx="60" cy="38" rx="6" ry="7.5" fill="#fff"/><circle class="pupil" cx="39" cy="39" r="3.2" fill="#1b1b24"/><circle class="pupil" cx="61" cy="39" r="3.2" fill="#1b1b24"/></g>
  <path class="mouth" d="M38 54q11 10 22 0" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round"/>
  <circle cx="30" cy="52" r="4" fill="#ff9aa8" opacity=".7"/><circle cx="68" cy="52" r="4" fill="#ff9aa8" opacity=".7"/>
  <text x="100" y="50" font-size="11" font-weight="800" fill="#fff" text-anchor="middle" font-family="Inter,sans-serif" transform="rotate(90 100 46)">ADMIT 1</text></svg>`;
const TIKI_TIPS = {
  home: ["Hi, I'm Tiki! I make sure tickets go to real fans, not bots.", "Pick who you are above and I'll show you only what you need.", "Every draw here can be checked by anyone. No secret winners."],
  why: ["Short version: fair draw, no fakes, capped resale, automatic refunds.", "That green dot means the contract is live on Avalanche right now."],
  explore: ["Flip a card to see your chance of winning.", "Tap an organizer's logo to see all their events.", "Entering early doesn't help. Relax, it's a draw, not a race!"],
  attend: ["Just your name and email. That's all I need.", "If you don't win, your deposit comes straight back.", "Won? Confirm you're coming so your seat stays yours."],
  wallet: ["A wallet is just your ticket pocket. I'll walk you through it.", "Never type your recovery phrase into any website. Not even me!"],
  create: ["Describe your event in one sentence and I'll set it up.", "Pick a category and I'll fill in smart defaults.", "Add a logo on your Dashboard so fans recognise you."],
  entries: ["Red rows look like bots. Untick anyone you know is real.", "When you're happy, run the fair draw."],
  results: ["Winners got a ticket; everyone else is on the waitlist in random order."],
  tickets: ["Release unconfirmed tickets and I'll pass them to the waitlist."],
  gate: ["Type the ticket number and press Enter. Green = in, red = stop.", "Each ticket works once. Screenshots won't fool me!"],
  verify: ["Press 'Check it now'. Two green ticks = the draw was fair."],
  dash: ["Your organizer page, numbers, team and money are all here.", "Upload a logo so your events stand out."],
  chain: ["This is the real Avalanche Fuji contract. Every action is public."],
  login: ["Sign in with email, then link your wallet. One account, both linked."],
};
let tikiI = 0;
function tikiSay(text, mood) {
  const b = document.getElementById("tikiBubble"); if (!b) return;
  b.textContent = text; b.hidden = false; const t = document.getElementById("tiki");
  t.classList.remove("talk"); void t.offsetWidth; t.classList.add("talk"); t.dataset.mood = mood || "";
}
function tikiForPage(id) { const tips = TIKI_TIPS[id] || TIKI_TIPS.home; tikiI = 0; tikiSay(tips[0]); }
document.body.insertAdjacentHTML("beforeend", `<div id="tiki" class="tiki" title="Tiki: click for another tip"><div class="tiki-bubble" id="tikiBubble" hidden></div><div class="tiki-body">${TIKI_SVG}</div><button class="tiki-x" id="tikiX" title="Hide Tiki">×</button></div>
<button id="tikiBack" class="tiki-back" hidden title="Bring Tiki back">${TIKI_SVG}</button>`);
document.querySelector("#tiki .tiki-body").onclick = () => { const tips = TIKI_TIPS[curTab] || TIKI_TIPS.home; tikiI = (tikiI + 1) % tips.length; tikiSay(tips[tikiI]); };
const tikiOff = (off) => { document.getElementById("tiki").hidden = off; document.getElementById("tikiBack").hidden = !off; try { localStorage.setItem("ticketalot_tiki_off", off ? "1" : ""); } catch {} };
document.getElementById("tikiX").onclick = () => tikiOff(true);
document.getElementById("tikiBack").onclick = () => { tikiOff(false); tikiForPage(curTab); };
try { if (localStorage.getItem("ticketalot_tiki_off") === "1") tikiOff(true); } catch {}
// eyes follow the pointer
document.addEventListener("pointermove", (e) => {
  document.querySelectorAll("#tiki .pupil").forEach((p, i) => {
    const r = p.ownerSVGElement.getBoundingClientRect(), cx = r.left + r.width * (i ? 0.51 : 0.32), cy = r.top + r.height * 0.43;
    const a = Math.atan2(e.clientY - cy, e.clientX - cx); p.setAttribute("cx", (i ? 60 : 38) + Math.cos(a) * 2.2); p.setAttribute("cy", 38 + Math.sin(a) * 2.6);
  });
});
// Tiki reacts to app events
new MutationObserver(() => {
  const t = document.getElementById("toast"), msg = t.textContent, bad = t.classList.contains("bad");
  if (!t.classList.contains("show") || !msg) return;
  if (bad) tikiSay("Oops: " + msg, "sad");
  else if (/Draw complete|You're in|Confirmed|Deployed|WELCOME|Published|Saved online|refund|transferred/i.test(msg)) tikiSay("Yay! " + msg, "happy");
}).observe(document.getElementById("toast"), { attributes: true, childList: true });

// ---------- Onboarding: role → wallet → email, all linked ----------
const ME_KEY = "ticketalot_me";
const getMe = () => { try { return JSON.parse(localStorage.getItem(ME_KEY) || "{}"); } catch { return {}; } };
const saveMe = (m) => { try { localStorage.setItem(ME_KEY, JSON.stringify(m)); } catch {} };
document.body.insertAdjacentHTML("beforeend", `<div id="onb" hidden><div class="obox">
  <div class="otiki">${TIKI_SVG}</div>
  <div class="osteps" id="obSteps"></div>
  <div id="obBody"></div>
</div></div>`);
let OB = { step: 0, role: null, wallet: null, sig: null };
const OB_STEPS = ["Who are you?", "Your wallet", "Your email", "All set"];
function obRender() {
  document.getElementById("obSteps").innerHTML = OB_STEPS.map((s, i) => `<span class="${i < OB.step ? "done" : i === OB.step ? "on" : ""}">${i + 1}. ${s}</span>`).join("");
  const body = document.getElementById("obBody");
  if (OB.step === 0) {
    body.innerHTML = `<h2>Hi, I'm Tiki! What brings you here?</h2><p class="muted">I'll set the app up for you. You can change this any time.</p>
      <div class="orole">
        <button data-r="attendee"><b>I want tickets</b><span>Enter fair draws for events, workshops and drops</span></button>
        <button data-r="organizer"><b>I organize events</b><span>Create draws, stop bots, run the gate, get paid</span></button>
        <button data-r="volunteer"><b>I help at the gate</b><span>Check tickets in with a clear yes or no</span></button>
      </div><div class="row"><button class="ghost" id="obSkip">Just look around</button></div>`;
    body.querySelectorAll("[data-r]").forEach((b) => (b.onclick = () => { OB.role = b.dataset.r; OB.step = 1; obRender(); }));
    document.getElementById("obSkip").onclick = obFinish;
  } else if (OB.step === 1) {
    const say = OB.role === "organizer" ? "Ticket sales are paid to this wallet." : OB.role === "volunteer" ? "Optional for volunteers: you can skip this." : "Tickets you win land in this wallet.";
    body.innerHTML = `<h2>Connect your wallet</h2><p class="muted">${say} You'll sign a free message to prove it's yours. No fee, no transaction.</p>
      ${OB.wallet ? `<div class="okbox">Connected and verified: <span class="mono">${OB.wallet}</span></div>` : ""}
      <div class="row">${OB.wallet ? `<button id="obNext">Next</button>` : `<button id="obConnect">${window.ethereum ? "Connect Core Wallet" : "I don't have a wallet yet"}</button>`}
      <button class="ghost" id="obNoWallet">Skip, use email only</button></div>
      <p class="muted small">No crypto? No problem: with email only, a ticket wallet is kept for you and you can link your own later.</p>`;
    const c = document.getElementById("obConnect"); if (c) c.onclick = obConnect;
    const n = document.getElementById("obNext"); if (n) n.onclick = () => { OB.step = 2; obRender(); };
    document.getElementById("obNoWallet").onclick = () => { OB.step = 2; obRender(); };
  } else if (OB.step === 2) {
    const me = getMe();
    body.innerHTML = `<h2>Your account</h2><p class="muted">Any email works, including Gmail. We link it to ${OB.wallet ? "your wallet" : "your account"}. New here? We create the account for you.</p>
      <div class="enter"><div><label>Name</label><input type="text" id="obName" value="${(me.name || "").replace(/"/g, "&quot;")}" placeholder="Hira Khan"></div>
      <div><label>Email</label><input type="text" id="obEmail" inputmode="email" value="${(me.email || "").replace(/"/g, "&quot;")}" placeholder="you@gmail.com"></div>
      <div><label>Password (6+ characters)</label><input type="password" id="obPass" autocomplete="new-password"></div></div>
      <div class="row"><button id="obSend">${sb ? "Continue" : "Continue"}</button><button class="ghost" id="obLocal">Skip, use this device only</button></div>
      <p class="muted small">An account keeps your events and tickets safe if you switch phones. Skipping keeps everything on this device.</p>`;
    const go = async (signIn) => {
      const name = document.getElementById("obName").value.trim(), email = document.getElementById("obEmail").value.trim(), password = document.getElementById("obPass").value;
      if (!name) return toast("Add your name", true);
      if (!/^\S+@\S+\.\S+$/.test(email)) return toast("Check your email address", true);
      if (signIn && sb) {
        if (password.length < 6) return toast("Password must be at least 6 characters", true);
        // existing account? sign in. Otherwise create one. No emails are sent.
        let { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) {
          const up = await sb.auth.signUp({ email, password, options: { data: { name } } });
          if (up.error) return toast(/registered/i.test(up.error.message) ? "That email has an account with a different password." : up.error.message, true);
          OB.created = true;
        }
        OB.signedIn = email; await loadSession();
      }
      saveMe({ role: OB.role, name, email, wallet: OB.wallet });
      OB.step = 3; obRender();
    };
    document.getElementById("obSend").onclick = () => go(true);
    document.getElementById("obLocal").onclick = () => go(false);
  } else {
    const me = getMe(), dest = { attendee: "Browse upcoming draws", organizer: "Create your first event", volunteer: "Open the gate" }[OB.role] || "Start exploring";
    body.innerHTML = `<h2>You're all set, ${me.name ? me.name.split(" ")[0] : "friend"}!</h2>
      <ul class="osum"><li><span>Role</span><b>${{ attendee: "Attendee", organizer: "Organizer", volunteer: "Gate volunteer" }[OB.role] || "Just looking"}</b></li>
      <li><span>Wallet</span><b>${OB.wallet ? OB.wallet.slice(0, 6) + "…" + OB.wallet.slice(-4) + " (verified)" : "Email only for now"}</b></li>
      <li><span>Email</span><b>${me.email || "-"}</b></li></ul>
      ${OB.signedIn ? `<div class="okbox">${OB.created ? "Account created" : "Signed in"} as <b>${OB.signedIn}</b>${OB.wallet ? ", wallet linked" : ""}. Your events and tickets are saved to your account.</div>` : ""}
      ${OB.role === "volunteer" ? `<p class="muted">Ask your event admin to add <b>${me.email || "your email"}</b> to their gate team. Until then you can practise on the gate page.</p>` : ""}
      <div class="row"><button id="obDone">${dest}</button></div>`;
    document.getElementById("obDone").onclick = obFinish;
  }
}
async function obConnect() {
  if (!window.ethereum) { obFinish(); showTab("wallet"); return toast("Let's set up a wallet first. Tiki will guide you."); }
  try {
    const [addr] = await window.ethereum.request({ method: "eth_requestAccounts" });
    const msg = `Link this wallet to my Ticket-a-Lot account\nWallet: ${addr}\nTime: ${new Date().toISOString()}`;
    const sig = await window.ethereum.request({ method: "personal_sign", params: [ethers.hexlify(ethers.toUtf8Bytes(msg)), addr] });
    if (ethers.verifyMessage(msg, sig).toLowerCase() !== addr.toLowerCase()) return toast("Signature didn't match the wallet", true);
    OB.wallet = addr.toLowerCase(); OB.sig = sig; toast("Wallet verified"); obRender();
  } catch (e) { toast(e.message || "Wallet request cancelled", true); }
}
function obFinish() {
  document.getElementById("onb").hidden = true;
  try { localStorage.setItem("ticketalot_onboarded", "1"); localStorage.setItem("ticketalot_toured", "1"); } catch {}
  const me = getMe();
  if (OB.role) setMode(OB.role);
  if (me.wallet && A.profile) A.profile.wallet = A.profile.wallet || me.wallet;
  showTab({ attendee: "explore", organizer: "create", volunteer: "gate" }[OB.role] || "home");
  tikiForPage(curTab);
}
function openOnboarding() { OB = { step: 0, role: null, wallet: getMe().wallet || null }; document.getElementById("onb").hidden = false; document.getElementById("tour").hidden = true; obRender(); }
// prefill the entry form and link the wallet once signed in
const _rA5 = renderAttend;
renderAttend = function () { _rA5(); const me = getMe(); const n = document.getElementById("aName"), e = document.getElementById("aEmail"); if (n && !n.value && me.name) n.value = me.name; if (e && !e.value && me.email) e.value = me.email; };
if (sb) sb.auth.onAuthStateChange((_ev, session) => setTimeout(async () => {
  const me = getMe(); if (!session?.user || !me.wallet) return;
  const { data } = await sb.from("profiles").select("wallet").eq("id", session.user.id).maybeSingle();
  if (!data?.wallet) { await sb.from("profiles").update({ wallet: me.wallet }).eq("id", session.user.id); if (A.profile) A.profile.wallet = me.wallet; }
}, 0));
// "Get started" button in the header
document.querySelector("header .modes")?.insertAdjacentHTML("beforebegin", `<button id="getStarted" class="ghost">Get started</button>`);
document.getElementById("getStarted").onclick = openOnboarding;

// ---------- Organizer pages: logo, bio, their events, next to upcoming events ----------
const ORG_KEY = "ticketalot_org";
const getOrg = () => { try { return JSON.parse(localStorage.getItem(ORG_KEY) || "null"); } catch { return null; } };
const initialsLogo = (name, color) => { const c = document.createElement("canvas"); c.width = c.height = 160; const x = c.getContext("2d"); x.fillStyle = color; x.beginPath(); x.arc(80, 80, 80, 0, 7); x.fill(); x.fillStyle = "#fff"; x.font = "800 64px Inter,sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase(), 80, 84); return c.toDataURL(); };
const SAMPLE_ORGS = {
  "GIKI Avalanche Tech Talk": { name: "GDGoC GIKI", bio: "Google Developer Group on Campus at GIK Institute.", color: "#e84142" },
  "Solidity Workshop": { name: "GDGoC GIKI", bio: "Google Developer Group on Campus at GIK Institute.", color: "#e84142" },
  "BASECAMP Hoodie Drop": { name: "BASECAMP Merch", bio: "Official merch for BASECAMP 2026.", color: "#7c3aed" },
  "Campus Music Night": { name: "GIKI Music Society", bio: "Live music on campus, every month.", color: "#d97706" },
  "Meet the Speakers": { name: "Avalanche Team1", bio: "Avalanche's builder community in Pakistan.", color: "#0d9488" },
  "Sponsor Giveaway: Hardware Wallets": { name: "Avalanche Team1", bio: "Avalanche's builder community in Pakistan.", color: "#0d9488" },
};
EVENTS.forEach((e) => { if (!e.org && SAMPLE_ORGS[e.name]) { const o = SAMPLE_ORGS[e.name]; e.org = { name: o.name, bio: o.bio, logo: initialsLogo(o.name, o.color) }; } });
let orgFilter = null;
const _rx = renderExplore;
renderExplore = function () {
  const saved = EVENTS.slice();
  if (orgFilter) { const keep = EVENTS.filter((e) => e.org?.name === orgFilter); EVENTS.length = 0; EVENTS.push(...keep); }
  _rx();
  if (orgFilter) { EVENTS.length = 0; EVENTS.push(...saved); document.querySelectorAll("#evGrid [data-ev]").forEach((b) => { const ev = saved.filter((e) => e.org?.name === orgFilter)[+b.dataset.ev]; b.onclick = () => openEvent(ev); }); }
  // organizers strip + organizer header
  const orgs = [...new Map(EVENTS.filter((e) => e.org).map((e) => [e.org.name, e.org])).values()];
  const strip = `<div class="orgstrip"><span class="muted">Organizers</span>${orgs.map((o) => `<button class="orgchip ${orgFilter === o.name ? "on" : ""}" data-org="${esc2(o.name)}"><img src="${o.logo}" alt=""> ${esc2(o.name)}</button>`).join("")}${orgFilter ? `<button class="chip" data-org="">All organizers</button>` : ""}</div>`;
  const o = orgs.find((x) => x.name === orgFilter);
  const head = o ? `<div class="orghead"><img src="${o.logo}" alt=""><div><h3>${esc2(o.name)}</h3><p class="muted">${esc2(o.bio || "")}</p><span class="badge">Verified organizer · ${EVENTS.filter((e) => e.org?.name === o.name).length} events</span></div></div>` : "";
  document.getElementById("catChips").insertAdjacentHTML("beforebegin", strip + head);
  document.querySelectorAll("[data-org]").forEach((b) => (b.onclick = () => { orgFilter = b.dataset.org || null; document.querySelectorAll(".orgstrip,.orghead").forEach((x) => x.remove()); renderExplore(); }));
};
// strip duplicates on re-render
const _rx2 = renderExplore;
renderExplore = function () { document.querySelectorAll(".orgstrip,.orghead").forEach((x) => x.remove()); _rx2(); };

// Organizer page editor on the dashboard
document.querySelector("#t-dash .dashgrid")?.insertAdjacentHTML("beforebegin", `<div class="card" id="orgCard"></div>`);
function renderOrgCard() {
  const box = document.getElementById("orgCard"); if (!box) return;
  const o = getOrg() || { name: "", bio: "", logo: "" };
  box.innerHTML = `<h3>Your organizer page</h3><p class="muted" style="margin-top:0">Shown on every event you publish and in the Organizers row on the Events page.</p>
    <div class="orged"><div class="orglogo" id="ogLogoPrev" style="background-image:url(${o.logo || ""})">${o.logo ? "" : "Logo"}</div>
    <div class="eform" style="flex:1"><label>Organizer name</label><input type="text" id="ogName" maxlength="50" value="${esc2(o.name)}" placeholder="e.g. GDGoC GIKI">
    <label>One-line bio</label><input type="text" id="ogBio" maxlength="100" value="${esc2(o.bio)}" placeholder="What you run and for whom">
    <div class="row"><label class="upload"><input type="file" id="ogLogo" accept="image/*" hidden>Upload logo</label><button id="ogSave">Save organizer page</button><button class="ghost" id="ogView">View on Events page</button></div></div></div>`;
  document.getElementById("ogLogo").onchange = () => {
    const f = document.getElementById("ogLogo").files[0]; if (!f || !f.type.startsWith("image/")) return toast("Pick an image file", true);
    const im = new Image(), u = URL.createObjectURL(f);
    im.onload = () => { const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d"); const s = Math.min(im.width, im.height); x.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 256, 256); const logo = c.toDataURL("image/png"); const cur = getOrg() || {}; cur.logo = logo; localStorage.setItem(ORG_KEY, JSON.stringify(cur)); renderOrgCard(); toast("Logo added"); URL.revokeObjectURL(u); };
    im.src = u;
  };
  document.getElementById("ogSave").onclick = () => {
    const name = document.getElementById("ogName").value.trim(); if (!name) return toast("Add your organizer name", true);
    const cur = getOrg() || {}; const org = { name, bio: document.getElementById("ogBio").value.trim(), logo: cur.logo || initialsLogo(name, "#e84142") };
    try { localStorage.setItem(ORG_KEY, JSON.stringify(org)); } catch { return toast("Logo too large to save", true); }
    EVENTS.forEach((e) => { if (e.mine) e.org = org; }); renderOrgCard(); toast("Organizer page saved");
  };
  document.getElementById("ogView").onclick = () => { const org = getOrg(); orgFilter = org?.name || null; showTab("explore"); };
}
// events you publish carry your organizer page
document.getElementById("ePublish").addEventListener("click", () => setTimeout(() => {
  const org = getOrg(); const e = EVENTS.find((x) => x.name === S.ev?.name); if (e) { e.mine = true; if (org) e.org = org; }
}, 0));

// ---------- hook pages ----------
const _xShow = showTab;
showTab = function (id) { _xShow(id); if (curTab === id) { tikiForPage(id); if (id === "dash") renderOrgCard(); } };

// First visit: onboarding instead of the old tour
let onboarded = false; try { onboarded = localStorage.getItem("ticketalot_onboarded") === "1"; } catch {}
document.getElementById("tour").hidden = true;
if (!onboarded) setTimeout(openOnboarding, 500); else tikiForPage(curTab);

// ================= HOW TICKETS ARE GIVEN OUT · REFUNDS · TRANSFERS =================
const SALE_MODES = {
  draw:   { label: "Fair draw", tip: "Everyone enters during the window, then a verifiable random draw picks winners. Best when demand is higher than seats." },
  direct: { label: "Entrance tickets (first come, bot-checked)", tip: "People get a ticket straight away until it sells out. Bots are still flagged and blocked. Best for normal events." },
  rsvp:   { label: "Free RSVP (first come)", tip: "Free sign-up with a hard cap and a waitlist. Winners confirm, no-shows go to the waitlist." },
};
const REFUND_POLICIES = { full: "Full refund when a ticket is returned", partial: "90% refund (10% kept by organizer)", none: "No refunds, resale only (up to the cap)" };
const saleMode = () => S.ev?.saleMode || "draw";
const refundPct = () => ({ full: 1, partial: 0.9, none: 0 }[S.ev?.refund || "full"]);

document.getElementById("eWho")?.previousElementSibling?.insertAdjacentHTML("beforebegin", `
  <label>How tickets are given out</label><select id="eSale">${Object.entries(SALE_MODES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("")}</select>
  <div class="typetip" id="eSaleTip"></div>
  <label>Refund policy</label><select id="eRefund">${Object.entries(REFUND_POLICIES).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>`);
const syncSale = () => {
  if (!S.ev) return;
  $("#eSale").value = saleMode(); $("#eRefund").value = S.ev.refund || "full";
  $("#eSaleTip").innerHTML = `<b>${SALE_MODES[saleMode()].label}:</b> ${SALE_MODES[saleMode()].tip}`;
  $("#drawBtn").textContent = saleMode() === "draw" ? "Run the fair draw" : "Issue tickets in sign-up order";
};
$("#eSale").onchange = () => { S.ev.saleMode = $("#eSale").value; if (S.ev.saleMode === "rsvp") { S.ev.price = 0; S.ev.needConfirm = true; } renderEditor(); render(); toast(`Switched to ${SALE_MODES[S.ev.saleMode].label}`); };
$("#eRefund").onchange = () => { S.ev.refund = $("#eRefund").value; toast("Refund policy saved"); };
const _rE3 = renderEditor; renderEditor = function () { _rE3(); syncSale(); };

function issueInOrder() {
  const order = S.entrants.filter((e) => !e.flagged).sort((a, b) => a.ts - b.ts).map((e) => e.addr);
  if (!S.drawn) S.drawn = { randomness: null, prevrandao: null, order: [], winners: [], waitlist: [], cursor: 0, nextId: 1, firstCome: true };
  const d = S.drawn, have = new Set(S.tickets.map((t) => t.owner));
  for (const a of order) {
    if (have.has(a) || d.order.includes(a)) continue;
    d.order.push(a);
    if (S.tickets.length < S.ev.capacity) {
      S.tickets.push({ id: d.nextId++, owner: a, used: false, list: 0, confirmed: S.ev.needConfirm === false ? true : a === S.me ? false : Math.random() < 0.7 });
      d.winners.push(a); d.cursor = d.order.length;
    } else d.waitlist.push(a);
  }
}
$("#drawBtn").addEventListener("click", (e) => {
  if (saleMode() === "draw") return;
  e.stopImmediatePropagation();
  if (!S.ev || !S.entrants.length) return toast("No sign-ups yet", true);
  issueInOrder(); log(`Tickets issued first-come: ${S.drawn.winners.length} tickets, ${S.drawn.waitlist.length} on the waitlist`);
  render(); showTab("results"); toast(`Issued ${S.drawn.winners.length} tickets in sign-up order`);
}, true);
$("#attendBody").addEventListener("click", (e) => {
  if (e.target.id !== "aEnter" || saleMode() === "draw") return;
  setTimeout(() => {
    if (!S.entrants.some((x) => x.me)) return;
    issueInOrder(); render(); renderAttend();
    const mine = S.tickets.find((t) => t.owner === S.me);
    toast(mine ? `Ticket #${mine.id} is yours` : "Sold out: you're on the waitlist", !mine);
  }, 0);
});
$("#verifyBtn").addEventListener("click", (e) => {
  if (!S.drawn?.firstCome) return; e.stopImmediatePropagation();
  $("#verifyOut").innerHTML = `<p>This event used <b>${SALE_MODES[saleMode()].label}</b>, so there was no random draw. Tickets went to real sign-ups in order; flagged bots were skipped. Each ticket is still a one-of-a-kind NFT and works once.</p>`;
}, true);

const _rA6 = renderAttend;
renderAttend = function () {
  _rA6();
  if (!S.ev) return;
  const card = $("#attendBody .card"); if (!card) return;
  const myT = S.tickets.find((t) => t.owner === S.me);
  let html = `<div class="policy"><b>Refund policy:</b> ${REFUND_POLICIES[S.ev.refund || "full"]}. Deposits from people who don't win are always refunded in full.</div>`;
  if (S.refundLog?.length) html += `<div class="rtrack"><b>Refund status</b>${S.refundLog.map((r) => `<div class="rstep"><span class="ok">Done</span> ${r}</div>`).join("")}</div>`;
  if (myT && !myT.used) html += `<div class="row"><button class="ghost" id="aTransfer">Transfer to a friend</button></div>`;
  card.insertAdjacentHTML("beforeend", html);
  const tb = $("#aTransfer"); if (tb) tb.onclick = () => openTransfer(myT);
  const rf = $("#aRefund"); if (rf) rf.addEventListener("click", () => setTimeout(() => recordRefund(1), 0));
  const rt = $("#aReturn"); if (rt) rt.addEventListener("click", () => setTimeout(() => { if (!S.tickets.some((t) => t.owner === S.me)) recordRefund(refundPct()); }, 0));
};
function recordRefund(pct) {
  if (!S.ev) return; S.refundLog = S.refundLog || [];
  const amt = (S.ev.price * pct).toFixed(3);
  S.refundLog.push(pct === 0 ? "No refund under this event's policy. You can resell up to the cap instead." : `${amt} AVAX sent back to your wallet${pct < 1 ? ` (${pct * 100}% under the refund policy)` : ""}. Paid by the contract, so no waiting and nobody to chase.`);
  toast(pct === 0 ? "This event doesn't allow refunds" : `Refund of ${amt} AVAX processed`, pct === 0); renderAttend();
}
document.body.insertAdjacentHTML("beforeend", `<div id="xfer" hidden><div class="obox" style="max-width:480px"><h2>Transfer your ticket</h2>
  <p class="muted">Send it to a friend. It goes through Ticket-a-Lot, so the price can't go over the resale cap and the old QR code stops working.</p>
  <label>Friend's email or wallet address</label><input type="text" id="xTo" placeholder="friend@giki.edu.pk or 0x…">
  <label>Price</label><select id="xPrice"><option value="0">Gift (free)</option><option value="face">Face value</option><option value="cap">Maximum allowed (resale cap)</option></select>
  <div class="okbox" id="xNote"></div>
  <div class="row"><button id="xGo">Transfer ticket</button><button class="ghost" id="xCancel">Cancel</button></div></div></div>`);
let xferT = null;
function openTransfer(t) {
  xferT = t; $("#xTo").value = ""; $("#xPrice").value = "0";
  const cap = (S.ev.price * (S.ev.maxResalePct || 110) / 100).toFixed(3);
  $("#xNote").innerHTML = `Ticket #${t.id} · face value ${S.ev.price} AVAX · resale cap ${cap} AVAX. Your friend gets a new QR code; yours stops working.`;
  $("#xfer").hidden = false;
}
$("#xCancel").onclick = () => ($("#xfer").hidden = true);
$("#xGo").onclick = () => {
  const to = $("#xTo").value.trim();
  if (!/^\S+@\S+\.\S+$/.test(to) && !/^0x[0-9a-fA-F]{40}$/.test(to)) return toast("Enter your friend's email or a 0x wallet address", true);
  if (S.ev.who === "domain" && to.includes("@") && !(S.ev.domains || []).some((d) => to.toLowerCase().endsWith("@" + d) || to.toLowerCase().endsWith("." + d))) return toast(`This event is only for ${(S.ev.domains || []).map((d) => "@" + d).join(", ")} emails`, true);
  const p = $("#xPrice").value, price = p === "0" ? 0 : p === "face" ? S.ev.price : S.ev.price * (S.ev.maxResalePct || 110) / 100;
  const newOwner = /^0x/.test(to) ? ethers.getAddress(to) : randAddr();
  xferT.owner = newOwner; xferT.confirmed = false; xferT.list = 0;
  log(`Ticket #${xferT.id} transferred to ${to.includes("@") ? to : short(newOwner)} for ${price ? price.toFixed(3) + " AVAX" : "free"}`);
  $("#xfer").hidden = true; render(); renderAttend(); toast(`Ticket #${xferT.id} transferred. Your friend gets their new QR code by email.`);
};
const _render6 = render;
render = function () {
  _render6();
  document.querySelectorAll(".ticket .row").forEach((row) => {
    if (row.querySelector("[data-xfer]")) return;
    const t = S.tickets.find((x) => x.id === +row.querySelector("[data-scan]")?.dataset.scan); if (!t || t.used) return;
    row.insertAdjacentHTML("beforeend", `<button class="ghost" data-xfer="${t.id}">Transfer</button>`);
    row.querySelector("[data-xfer]").onclick = () => openTransfer(t);
  });
};
document.getElementById("confirmBar")?.insertAdjacentHTML("afterend", `<div class="row"><button class="ghost" id="cancelAll">Cancel event and refund everyone</button></div>`);
$("#cancelAll").onclick = () => {
  if (!S.ev) return;
  if (!confirm(`Cancel "${S.ev.name}"? Every ticket is burned and all ${S.entrants.length} deposits go back in full, whatever the refund policy.`)) return;
  const n = S.tickets.length; S.tickets = []; S.ev.cancelled = true;
  S.refundLog = [`Event cancelled by the organizer: your full ${S.ev.price} AVAX deposit was returned automatically.`];
  log(`Event cancelled: ${n} tickets burned, ${S.entrants.length} deposits refunded in full`); render(); toast(`Event cancelled and ${S.entrants.length} people refunded`);
};
TIKI_TIPS.create.push("Choose fair draw for hot events, or entrance tickets for normal ones.");
TIKI_TIPS.attend.push("Can't go? Transfer the ticket to a friend or return it for a refund.");
