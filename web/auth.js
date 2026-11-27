// ================= ACCOUNTS, ROLES, TEAM, WALLET LINK =================
// Paste these from Supabase → Project Settings → API. The anon key is public by design;
// row-level security in supabase/schema.sql is what protects the data.
const SUPABASE_URL = "";
const SUPABASE_ANON_KEY = "";

// Roles: admin (created the event, or promoted), volunteer (gate team), attendee (everyone else).
const ROLE_NAME = { admin: "Event admin", volunteer: "Gate volunteer", attendee: "Attendee" };
const PAGE_ROLE = { entries: ["admin"], results: ["admin"], tickets: ["admin"], gate: ["admin", "volunteer"] };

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
  box.innerHTML = `<h2>Sign in</h2>
    <p class="lead">No password. We email you a sign-in link.</p>
    <div class="enter"><div><label>Name</label><input type="text" id="lName" autocomplete="name" placeholder="Hira Khan"></div>
    <div><label>Email</label><input type="text" id="lEmail" autocomplete="email" inputmode="email" placeholder="you@giki.edu.pk"></div></div>
    <div class="row"><button id="lSend" class="big">Email me a sign-in link</button></div>
    ${A.mode === "demo" ? `<div class="demobox"><b>Demo mode:</b> Supabase isn't connected yet (see SETUP.md). Pick a role to try the app as that person:
      <div class="row"><button class="ghost" data-demo="admin">Event admin</button><button class="ghost" data-demo="volunteer">Gate volunteer</button><button class="ghost" data-demo="attendee">Attendee</button></div></div>` : ""}`;
  $("#lSend").onclick = async () => {
    const name = $("#lName").value.trim(), email = $("#lEmail").value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return toast("Enter a valid email", true);
    if (A.mode === "demo") return toast("Supabase isn't connected yet. Use a demo role below.", true);
    const { error } = await sb.auth.signInWithOtp({ email, options: { data: { name }, emailRedirectTo: location.origin + location.pathname + "#login" } });
    if (error) return toast(error.message, true);
    box.innerHTML = `<h2>Check your inbox</h2><p class="lead">We sent a sign-in link to <b>${esc(email)}</b>. Open it on this device.</p>`;
  };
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
    if (sb) {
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
    if (sb) return toast("Sign in to save this event and become its admin", true);
    A.user = A.profile = { name: "Organizer", email: "admin@demo.ticketalot", role: "admin", wallet: null }; // demo: creator becomes admin
  }
  if (sb) {
    const { data, error } = await sb.from("events").insert({ title: S.ev.name, details: { capacity: S.ev.capacity, price: S.ev.price, maxResalePct: S.ev.maxResalePct, commit: S.ev.commit } }).select("id").single();
    if (error) return toast(error.message, true);
    A.eventId = data.id;
  }
  A.role = "admin"; if (!sb) { A.profile.role = "admin"; saveDemo(); }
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

if (sb) sb.auth.onAuthStateChange(() => loadSession());
loadSession().then(() => { const h = location.hash.slice(1); if (h === "login" || PAGE_ROLE[h]) showTab(h); });
