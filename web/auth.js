// ================= ACCOUNTS, ROLES, TEAM, WALLET LINK =================
// Paste these from Supabase → Project Settings → API. The anon key is public by design;
// row-level security in supabase/schema.sql is what protects the data.
const SUPABASE_URL = (window.TAL_CONFIG || {}).SUPABASE_URL || "https://mxnejanxzmjbunodlwmz.supabase.co";
const SUPABASE_ANON_KEY = (window.TAL_CONFIG || {}).SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im14bmVqYW54em1qYnVub2Rsd216Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU3OTgxMzMsImV4cCI6MjExMTM3NDEzM30.PK4Q8qp_8jP9JbEATDKmtKD8ImllWY-WIMcRj9dBzDI";

// Roles: admin (created the event, or promoted), volunteer (gate team), attendee (everyone else).
const ROLE_NAME = { admin: "Event admin", volunteer: "Gate volunteer", attendee: "Attendee" };
const PAGE_ROLE = { dash: ["admin"], entries: ["admin"], results: ["admin"], tickets: ["admin"], gate: ["admin", "volunteer"] };

const A = { mode: SUPABASE_URL && SUPABASE_ANON_KEY && window.supabase ? "supabase" : "demo", user: null, profile: null, role: null, eventId: null, team: [] };
const sb = A.mode === "supabase" ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const saveDemo = () => { try { localStorage.setItem("ticketalot_demo_user", JSON.stringify(A.profile)); } catch {} };

// ---------- session ----------
async function loadSession() {
  if (A.mode === "demo") {
    try { const d = JSON.parse(localStorage.getItem("ticketalot_demo_user") || "null"); if (d) { A.user = d; A.profile = d; A.role = d.role; } } catch {}
    try { A.team = JSON.parse(localStorage.getItem("ticketalot_demo_team") || "[]"); } catch {}
    return paintUser();
  }
  const { data } = await sb.auth.getSession();
  A.user = data.session?.user || null;
  if (A.user) {
    const { data: p } = await sb.from("profiles").select("*").eq("id", A.user.id).maybeSingle();
    A.profile = p || { email: A.user.email, name: A.user.email };
    const { data: ev } = await sb.from("events").select("id,title").order("created_at", { ascending: false }).limit(1).maybeSingle();
    A.eventId = ev?.id || null;
    if (A.eventId) { const { data: m } = await sb.from("event_members").select("role").eq("event_id", A.eventId).eq("user_id", A.user.id).maybeSingle(); A.role = m?.role || null; }
  } else { A.profile = null; A.role = null; }
  paintUser();
}

function paintUser() {
  const chip = $("#userChip");
  if (!A.user) chip.innerHTML = `<button class="ghost" id="loginBtn">Sign in</button>`;
  else chip.innerHTML = `<button class="ghost" id="meBtn" title="Your account">${esc(A.profile?.name || A.profile?.email)}${A.role ? ` · <span class="rolechip">${ROLE_NAME[A.role]}</span>` : ""}</button>`;
  ($("#loginBtn") || $("#meBtn")).onclick = () => showTab("login");
  document.querySelectorAll(".topnav [data-go]").forEach((b) => { const need = PAGE_ROLE[b.dataset.go]; b.classList.toggle("locked", !!need && !need.includes(A.role)); });
  if (curTab === "login") renderLogin();
  if (curTab === "create") renderTeam();
}

// ---------- login page ----------
function renderLogin() {
  const box = $("#loginBody");
  if (A.user) {
    const w = A.profile?.wallet;
    box.innerHTML = `<h2>Your account</h2>
      <p class="lead">Signed in as <b>${esc(A.profile?.email || A.user.email)}</b>${A.role ? ` · <span class="rolechip">${ROLE_NAME[A.role]}</span>` : " · no event role yet"}</p>
      <div class="roles">
        <div class="${A.role === "admin" ? "on" : ""}"><b>Event admin</b><span>Creates events, runs the draw, manages the team. You become admin automatically when you create an event.</span></div>
        <div class="${A.role === "volunteer" ? "on" : ""}"><b>Gate volunteer</b><span>Checks tickets at the entrance. An admin adds you by email.</span></div>
        <div class="${A.role === "attendee" || !A.role ? "on" : ""}"><b>Attendee</b><span>Enters draws and holds tickets. Everyone starts here.</span></div>
      </div>
      <h3 style="margin-top:18px">Wallet</h3>
      <p class="muted">${w ? `Linked: <span class="mono">${esc(w)}</span>` : "Link your Core Wallet so tickets you win land in it. You sign a short message; it costs nothing."}</p>
      <div class="row"><button id="linkWallet" ${w ? 'class="ghost"' : ""}>${w ? "Link a different wallet" : "Link my wallet"}</button>
      ${A.role === "admin" ? `<button class="ghost" data-go4="create">Manage event & team</button>` : ""}
      ${A.role === "volunteer" ? `<button data-go4="gate">Go to the gate</button>` : ""}
      <button class="ghost" id="logout">Sign out</button></div>`;
    $("#linkWallet").onclick = linkWallet;
    $("#logout").onclick = async () => { if (sb) await sb.auth.signOut(); else try { localStorage.removeItem("ticketalot_demo_user"); } catch {} A.user = A.profile = A.role = null; paintUser(); renderLogin(); toast("Signed out"); };
    document.querySelectorAll("[data-go4]").forEach((b) => (b.onclick = () => showTab(b.dataset.go4)));
    return;
  }
  box.innerHTML = `<h2>Sign in or create an account</h2>
    <p class="lead">Any email works, including Gmail. No links to click: just your email and a password.</p>
    <div class="enter"><div><label>Name (only for new accounts)</label><input type="text" id="lName" autocomplete="name" placeholder="Hira Khan"></div>
    <div><label>Email</label><input type="text" id="lEmail" autocomplete="email" inputmode="email" placeholder="you@gmail.com"></div>
    <div><label>Password (at least 6 characters)</label><input type="password" id="lPass" autocomplete="current-password"></div></div>
    <div class="row"><button id="lSend" class="big">Sign in</button><button id="lSignup" class="ghost">Create account</button></div>
    <div class="demobox"><b>Just looking?</b> Try the app as one of these people without an account (nothing is saved online):
      <div class="row"><button class="ghost" data-demo="admin">Event admin</button><button class="ghost" data-demo="volunteer">Gate volunteer</button><button class="ghost" data-demo="attendee">Attendee</button></div></div>`;
  const creds = () => {
    const name = $("#lName").value.trim(), email = $("#lEmail").value.trim(), password = $("#lPass").value;
    if (!/^\S+@\S+\.\S+$/.test(email)) { toast("Enter a valid email", true); return null; }
    if (password.length < 6) { toast("Password must be at least 6 characters", true); return null; }
    if (A.mode === "demo") { toast("Accounts aren't connected yet. Use a demo role below.", true); return null; }
    return { name, email, password };
  };
  $("#lSend").onclick = async () => {
    const c = creds(); if (!c) return;
    const { error } = await sb.auth.signInWithPassword({ email: c.email, password: c.password });
    if (error) return toast(/invalid/i.test(error.message) ? "Wrong email or password. New here? Click Create account." : error.message, true);
    toast("Signed in"); await loadSession(); renderLogin();
  };
  $("#lSignup").onclick = async () => {
    const c = creds(); if (!c) return;
    if (!c.name) return toast("Add your name to create an account", true);
    const { data, error } = await sb.auth.signUp({ email: c.email, password: c.password, options: { data: { name: c.name } } });
    if (error) return toast(/registered/i.test(error.message) ? "That email already has an account. Click Sign in." : error.message, true);
    if (!data.session) return toast("Account created, but email confirmation is still on in Supabase. Turn it off under Authentication > Sign In.", true);
    toast("Account created and signed in"); await loadSession(); renderLogin();
  };
  $("#lPass").addEventListener("keydown", (e) => { if (e.key === "Enter") $("#lSend").click(); });
  document.querySelectorAll("[data-demo]").forEach((b) => (b.onclick = () => {
    const role = b.dataset.demo, names = { admin: "Bilal", volunteer: "Usman", attendee: "Hira" };
    A.user = A.profile = { name: names[role], email: role + "@demo.ticketalot", role, wallet: null }; A.role = role; saveDemo();
    paintUser(); toast(`Signed in as ${ROLE_NAME[role]} (demo)`); showTab(role === "admin" ? "create" : role === "volunteer" ? "gate" : "attend");
  }));
}

// ---------- wallet link: prove ownership by signing a message ----------
async function linkWallet() {
  if (!window.ethereum) { toast("No wallet found. Let's set one up first."); return showTab("wallet"); }
  try {
    const [addr] = await window.ethereum.request({ method: "eth_requestAccounts" });
    const msg = `Link this wallet to my Ticket-a-Lot account\nAccount: ${A.profile?.email}\nTime: ${new Date().toISOString()}`;
    const sig = await window.ethereum.request({ method: "personal_sign", params: [ethers.hexlify(ethers.toUtf8Bytes(msg)), addr] });
    if (ethers.verifyMessage(msg, sig).toLowerCase() !== addr.toLowerCase()) return toast("Signature didn't match the wallet", true);
    const wallet = addr.toLowerCase();
    if (sb) { const { error } = await sb.from("profiles").update({ wallet }).eq("id", A.user.id); if (error) return toast(error.message, true); }
    A.profile.wallet = wallet; if (!sb) saveDemo();
    toast("Wallet linked"); renderLogin();
  } catch (e) { toast(e.message || "Wallet request cancelled", true); }
}

// ---------- team management (admins) ----------
async function renderTeam() {
  const box = $("#teamBox"); if (!box) return;
  if (A.role !== "admin") { box.innerHTML = `<h3>Team</h3><p class="muted">${A.user ? "Create an event above to become its admin, then add your gate volunteers here." : "Sign in, then create an event. You'll be its admin and can add volunteers."}</p>`; return; }
  let team = A.team;
  if (sb && A.eventId) { const { data } = await sb.rpc("event_team", { e: A.eventId }); team = data || []; }
  box.innerHTML = `<h3>Team</h3><p class="muted">Add volunteers by email. They get the Gate page only. In the live version they must sign in once before you add them.</p>
    <div class="row"><input type="text" id="tEmail" placeholder="volunteer@giki.edu.pk" style="max-width:280px"><select id="tRole"><option value="volunteer">Gate volunteer</option><option value="admin">Co-admin</option></select><button id="tAdd">Add to team</button></div>
    <table style="margin-top:10px">${team.length ? `<tr><th>Name</th><th>Email</th><th>Role</th></tr>` + team.map((m) => `<tr><td>${esc(m.name)}</td><td>${esc(m.email)}</td><td>${ROLE_NAME[m.role]}</td></tr>`).join("") : `<tr><td class="muted">Just you so far.</td></tr>`}</table>`;
  $("#tAdd").onclick = async () => {
    const email = $("#tEmail").value.trim(), role = $("#tRole").value;
    if (!/^\S+@\S+\.\S+$/.test(email)) return toast("Enter the volunteer's email", true);
    if (sb && A.user.id) {
      const { data, error } = await sb.rpc("add_team_member", { e: A.eventId, member_email: email, member_role: role });
      if (error) return toast(error.message, true);
      if (data === "not_found") return toast("They haven't signed in yet. Ask them to sign in once, then add them.", true);
    } else { A.team.push({ name: email.split("@")[0], email, role }); try { localStorage.setItem("ticketalot_demo_team", JSON.stringify(A.team)); } catch {} }
    toast(`${email} added as ${ROLE_NAME[role]}`); renderTeam();
  };
}

// ---------- hooks into the app ----------
// Creating an event makes you its admin.
$("#agentGo").addEventListener("click", async () => {
  if (!A.user) {
    toast("Not signed in, so this event stays on this device. Sign in to save it online.");
    A.user = A.profile = { name: "Organizer", email: "admin@demo.ticketalot", role: "admin", wallet: null }; // demo: creator becomes admin
  }
  if (sb && A.user.id) {
    const { data, error } = await sb.from("events").insert({ title: S.ev.name, details: { capacity: S.ev.capacity, price: S.ev.price, maxResalePct: S.ev.maxResalePct, commit: S.ev.commit } }).select("id").single();
    if (error) return toast(error.message, true);
    A.eventId = data.id;
  }
  A.role = "admin"; if (!A.user.id) { A.profile.role = "admin"; saveDemo(); }
  paintUser(); renderTeam();
});

// Gate check-ins are also stored in the database, so two volunteers can't admit the same ticket.
$("#gateBtn").addEventListener("click", async () => {
  if (!sb || !A.eventId) return;
  const m = ($("#log li")?.textContent || "").match(/ticket #(\d+) checked in/); if (!m) return;
  const { error } = await sb.from("checkins").insert({ event_id: A.eventId, token_id: +m[1] });
  if (error?.code === "23505") { const o = $("#gateOut"); o.className = "gateout bad"; o.innerHTML = `DENIED<br><small>Ticket #${m[1]} was already checked in by another volunteer</small>`; }
});

// Page access by role.
const _authShow = showTab;
showTab = function (id) {
  const need = PAGE_ROLE[id];
  if (need && !need.includes(A.role)) {
    _authShow("login"); renderLogin();
    const who = need.includes("volunteer") ? "event admins and gate volunteers" : "the event admin";
    $("#loginBody").insertAdjacentHTML("afterbegin", `<div class="gatenote">That page is for ${who}. ${A.user ? "Create an event to become an admin, or ask the admin to add you to the team." : "Sign in first."}</div>`);
    return;
  }
  _authShow(id);
  if (id === "login") renderLogin();
  if (id === "create") renderTeam();
};

// ================= ONE-STOP ORGANIZER: dashboard, saved events, covers, entries =================
const CHAIN_ABI_EXTRA = ["function withdrawProceeds(uint256 id)", "function events(uint256) view returns (address organizer,string name,uint32 capacity,uint96 price,uint16 maxResaleBps,uint64 regDeadline,bytes32 seedCommit,bytes32 seed,bytes32 randomness,uint8 phase,uint32 issued,uint32 waitlistCursor,uint256 proceeds)"];
const dataUrlToBlob = async (u) => (await fetch(u)).blob();

// Events page: add published events from the database to the sample ones.
async function loadPublicEvents() {
  if (!sb) return;
  const { data, error } = await sb.from("events").select("id,title,kind,tagline,starts_at,venue,color,cover_url,capacity,price_avax,resale_pct,status").eq("published", true).neq("status", "cancelled").order("created_at", { ascending: false }).limit(30);
  if (error || !data) return;
  for (const e of data) {
    const { data: st } = await sb.rpc("event_stats", { e: e.id });
    const card = { dbId: e.id, name: e.title, kind: e.kind, tagline: e.tagline, date: e.starts_at, venue: e.venue, color: e.color, img: e.cover_url, capacity: e.capacity, price: Number(e.price_avax), maxResalePct: e.resale_pct, minutes: 60, entered: st?.[0]?.entered ?? 0 };
    const i = EVENTS.findIndex((x) => x.dbId === e.id || x.name === e.title);
    if (i >= 0) EVENTS[i] = card; else EVENTS.unshift(card);
  }
  if (curTab === "explore") renderExplore();
}

// Publishing a card saves it (and its cover image) to Supabase.
$("#ePublish").addEventListener("click", async () => {
  if (!sb || !A.user || !A.user.id) return;
  try {
    let cover = S.ev.img && S.ev.img.startsWith("http") ? S.ev.img : null;
    if (S.ev.img && S.ev.img.startsWith("data:")) {
      const file = `${A.user.id}/${Date.now()}.jpg`;
      const up = await sb.storage.from("event-covers").upload(file, await dataUrlToBlob(S.ev.img), { contentType: "image/jpeg", upsert: true });
      if (up.error) throw up.error;
      cover = sb.storage.from("event-covers").getPublicUrl(file).data.publicUrl;
    }
    const row = { title: S.ev.name, kind: S.ev.kind, tagline: S.ev.tagline || null, starts_at: S.ev.date || null, venue: S.ev.venue || null, color: S.ev.color, cover_url: cover, capacity: S.ev.capacity, price_avax: S.ev.price, resale_pct: S.ev.maxResalePct, details: { commit: S.ev.commit } };
    const q = A.eventId ? sb.from("events").update(row).eq("id", A.eventId) : sb.from("events").insert(row);
    const { error } = await q; if (error) throw error;
    toast("Saved online. Anyone can now see it on the Events page.");
    loadPublicEvents(); renderDash();
  } catch (e) { toast("Couldn't save online: " + (e.message || e), true); }
});

// Attendees who are signed in get a real entry row (one per email per event).
$("#attendBody").addEventListener("click", async (ev) => {
  if (ev.target.id !== "aEnter" || !sb || !A.user || !A.user.id || !S.ev?.dbId) return;
  setTimeout(async () => {
    const me = S.entrants.find((x) => x.me); if (!me) return;
    const { error } = await sb.from("entries").insert({ event_id: S.ev.dbId, user_id: A.user.id, name: me.name, email: me.email, wallet: A.profile?.wallet || null, risk: me.risk || 0, reasons: me.reasons || [] });
    if (error?.code === "23505") toast("You've already entered this draw with that email", true);
    else if (error) toast("Entry saved only on this device: " + error.message, true);
  }, 0);
});

async function renderDash() {
  if (!$("#dEvents")) return;
  let mine = [];
  if (sb && A.user && A.user.id) {
    const { data } = await sb.from("event_members").select("role, events(id,title,kind,status,capacity,price_avax,color,cover_url,starts_at)").eq("user_id", A.user.id).eq("role", "admin");
    mine = (data || []).map((r) => r.events).filter(Boolean);
    for (const e of mine) { const { data: st } = await sb.rpc("event_stats", { e: e.id }); e.st = st?.[0] || {}; }
  }
  if (!mine.length && S.ev) {
    mine = [{ id: 0, title: S.ev.name, kind: S.ev.kind, status: S.drawn ? "drawn" : "open", capacity: S.ev.capacity, price_avax: S.ev.price, color: S.ev.color, cover_url: S.ev.img, starts_at: S.ev.date,
      st: { entered: S.entrants.length, flagged: S.entrants.filter((x) => x.flagged).length, won: S.drawn ? S.drawn.winners.length : 0, checked_in: S.tickets.filter((t) => t.used).length } }];
  }
  $("#dEvents").innerHTML = mine.length ? mine.map((e) => {
    const safeCover = /^https:\/\/[^\s"'()<>\\]+$/.test(e.cover_url || "") ? e.cover_url : "";
    const bg = safeCover ? `url(${safeCover}) center/cover` : `linear-gradient(135deg,${/^#[0-9a-fA-F]{3,8}$/.test(e.color || "") ? e.color : "#e84142"},#111118)`;
    const sales = (e.st.won ?? 0) * Number(e.price_avax);
    return `<div class="erow"><div class="thumb" style="background:${bg}"></div>
      <div><b>${esc(e.title)}</b> <span class="pill ${e.status}">${e.status}</span><div class="muted" style="font-size:12px">${esc(e.kind)}${e.starts_at ? " · " + esc(e.starts_at) : ""}</div>
      <div class="nums"><span><b>${e.st.entered ?? 0}</b> entered</span><span><b>${e.st.flagged ?? 0}</b> flagged</span><span><b>${e.st.won ?? 0}</b>/${e.capacity} tickets</span><span><b>${e.st.checked_in ?? 0}</b> checked in</span><span><b>${sales.toFixed(2)}</b> AVAX sales${pkr(sales)}</span></div></div>
      <div class="row" style="margin:0;flex-direction:column;align-items:stretch"><button class="ghost" data-dopen="${e.id}">Manage</button><button class="ghost" data-dcsv="${e.id}">Export CSV</button>${e.status === "open" && sb && e.id ? `<button class="ghost" data-dcancel="${e.id}">Cancel event</button>` : ""}</div></div>`;
  }).join("") : `<p class="muted">No events yet. <a href="#create">Create your first one</a> and you'll be its admin.</p>`;
  document.querySelectorAll("[data-dopen]").forEach((b) => (b.onclick = () => { if (sb && +b.dataset.dopen) A.eventId = +b.dataset.dopen; showTab("entries"); }));
  document.querySelectorAll("[data-dcsv]").forEach((b) => (b.onclick = () => exportCsv(+b.dataset.dcsv)));
  document.querySelectorAll("[data-dcancel]").forEach((b) => (b.onclick = async () => {
    if (!confirm("Cancel this event? It disappears from the Events page. Refund every deposit through the contract afterwards.")) return;
    const { error } = await sb.from("events").update({ status: "cancelled" }).eq("id", +b.dataset.dcancel);
    if (error) return toast(error.message, true); toast("Event cancelled"); renderDash(); loadPublicEvents();
  }));

  const w = A.profile?.wallet;
  $("#dWallet").innerHTML = `<p class="muted" style="margin-top:0">${w ? `Payout wallet: <span class="mono">${esc(w)}</span>` : "No wallet linked yet. Ticket sales are paid to the wallet that created the event on-chain."}</p>
    <div class="row"><button class="ghost" data-go5="login">${w ? "Change wallet" : "Link wallet"}</button><button class="ghost" data-go5="wallet">Wallet setup guide</button></div>
    <p class="muted">Winners' payments stay locked in the contract until the draw, then become yours. Losers' deposits are only ever refunded to them.</p>
    <div class="row"><input type="number" id="dChainId" placeholder="On-chain event #" style="max-width:150px"><button id="dWithdraw">Withdraw ticket sales</button></div>`;
  document.querySelectorAll("[data-go5]").forEach((b) => (b.onclick = () => showTab(b.dataset.go5)));
  $("#dWithdraw").onclick = async () => {
    if (!window.ethereum) return toast("Open this in Chrome with Core Wallet to withdraw", true);
    if (!CONTRACT_ADDRESS) return toast("Deploy the contract first (Go live page)", true);
    try {
      const signer = await new ethers.BrowserProvider(window.ethereum).getSigner();
      const c = new ethers.Contract(CONTRACT_ADDRESS, CHAIN_ABI_EXTRA, signer);
      const id = $("#dChainId").value; const e = await c.events(id);
      if (e.proceeds === 0n) return toast("Nothing to withdraw for that event yet", true);
      const tx = await c.withdrawProceeds(id); toast("Confirm in your wallet…"); await tx.wait();
      toast(`Withdrew ${ethers.formatEther(e.proceeds)} AVAX`);
    } catch (err) { toast(err.shortMessage || err.message, true); }
  };

  const items = [
    [!!A.user, "Signed in", "so your events and team are saved"],
    [!!w, "Wallet linked", "to receive ticket sales"],
    [mine.length > 0, "Event created", "describe it in one sentence"],
    [mine.some((e) => e.cover_url), "Cover image added", "events with images get more entries"],
    [A.team.length > 0, "Gate team added", "add volunteers on the Organize page"],
    [!!CONTRACT_ADDRESS, "Contract live on Fuji", "required for real tickets and payouts"],
    [mine.some((e) => e.status === "drawn") || !!S.drawn, "Draw run", "winners get QR tickets automatically"],
  ];
  $("#dCheck").innerHTML = `<ul class="check" style="list-style:none;padding:0;margin:0">${items.map(([ok, t, d]) => `<li class="${ok ? "done" : ""}">${ok ? "Done" : "To do"} · <b>${t}</b>: ${d}</li>`).join("")}</ul>`;
}

async function exportCsv(id) {
  let rows = [];
  if (sb && id) { const { data, error } = await sb.from("entries").select("name,email,wallet,risk,flagged,result,ticket_id,created_at").eq("event_id", id).order("created_at"); if (error) return toast(error.message, true); rows = data || []; }
  else rows = S.entrants.map((e) => ({ name: e.name, email: e.email, wallet: e.addr, risk: e.risk, flagged: e.flagged, result: S.drawn ? (S.drawn.winners.includes(e.addr) ? "won" : e.flagged ? "flagged" : "waitlist") : "pending", ticket_id: S.tickets.find((t) => t.owner === e.addr)?.id ?? "", created_at: new Date(e.ts).toISOString() }));
  if (!rows.length) return toast("No entries yet", true);
  const cols = Object.keys(rows[0]), q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => q(r[c])).join(","))].join("\n");
  const link = document.createElement("a"); link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); link.download = "entries.csv"; link.click();
  toast(`Downloaded ${rows.length} entries`);
}

const _dashShow = showTab;
showTab = function (id) { _dashShow(id); if (id === "dash" && curTab === "dash") renderDash(); };
loadPublicEvents();

if (sb) sb.auth.onAuthStateChange(() => { setTimeout(loadSession, 0); }); // never await Supabase inside this callback (deadlock)
loadSession().then(() => { const h = location.hash.slice(1); if (h === "login" || PAGE_ROLE[h]) showTab(h); });
