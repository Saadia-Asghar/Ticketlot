// ================= ORGANIZER CONSOLE: one place to run events =================
// Tabs: Overview · Events · Entries · Gate team · Live monitor · Money. Loaded last.
const CT = [["overview", "Overview"], ["wallet", "Wallet"], ["events", "Events"], ["entries", "Entries"], ["team", "Gate team"], ["live", "Live monitor"], ["money", "Money"]];
const dash = document.getElementById("t-dash");
S.scans = S.scans || [];

// ---------- layout: tabs + panels, existing cards moved in ----------
dash.innerHTML = `<div class="ctop"><div><h2 style="margin:0">Organizer console</h2><p class="muted" style="margin:2px 0 0" id="cEventLine">No event selected</p></div>
  <div class="row" style="margin:0"><select id="cEvent"></select><button id="cNew">New event</button></div></div>
  <nav class="ctabs">${CT.map(([k, l]) => `<button data-ct="${k}">${l}<span class="cbadge" id="cb-${k}"></span></button>`).join("")}</nav>
  <div class="card cwallet"><h3>Wallet & payouts</h3><div id="dWallet"></div></div>
  ${CT.map(([k]) => `<div class="cpanel" id="cp-${k}" hidden></div>`).join("")}`;
const P = (k) => document.getElementById("cp-" + k);
P("events").innerHTML = `<div class="card"><h3>Your events</h3><div id="dEvents"></div></div><div class="card" id="cStatus"></div><div class="card" id="orgCard"></div>`;
P("money").innerHTML = `<div class="card" id="cMoney"></div>`;
P("wallet").innerHTML = `<div class="card"><h3>Get set up on Avalanche</h3>
  <ol class="wsetup">
    <li class="wtile sky"><span class="t-lbl">1 · Install</span><b>Core Wallet</b><a class="t-chip" href="https://core.app" target="_blank" rel="noopener">core.app</a></li>
    <li class="wtile mint"><span class="t-lbl">2 · Switch to</span><b>Fuji</b><span class="t-chip">free practice network</span></li>
    <li class="wtile lime"><span class="t-lbl">3 · Get</span><b>Test AVAX</b><a class="t-chip" href="https://build.avax.network/console/primary-network/faucet" target="_blank" rel="noopener">Fuji faucet</a></li>
  </ol>
  <button class="stage-cta wsetup-cta" id="cWalletGuide"><span>Open the step-by-step guide</span></button></div>`;
document.getElementById("cWalletGuide").onclick = () => showTab("wallet");
P("overview").innerHTML = `<div class="kpis" id="cKpis"></div><div class="grid2"><div class="card"><h3>Needs your attention</h3><div id="cTodo"></div></div><div class="card"><h3>Setup checklist</h3><div id="dCheck"></div></div></div>`;
P("entries").innerHTML = `<div class="card" id="cEntries"></div>`;
P("team").innerHTML = `<div class="card" id="cTeamHost"><p class="muted">Loading…</p></div>`;
P("live").innerHTML = `<div class="card" id="cLive"></div>`;
let cTab = "overview";
function openCT(k) { cTab = k; dash.querySelectorAll("[data-ct]").forEach((b) => b.classList.toggle("on", b.dataset.ct === k)); CT.forEach(([x]) => (P(x).hidden = x !== k)); renderConsole(); }
dash.querySelectorAll("[data-ct]").forEach((b) => (b.onclick = () => openCT(b.dataset.ct)));
document.getElementById("cNew").onclick = () => showTab("create");

// ---------- event picker ----------
function myEvents() { const l = EVENTS.filter((e) => e.mine); if (S.ev && !l.some((e) => e.name === S.ev.name)) l.unshift(S.ev); return l; }
function paintPicker() {
  const sel = document.getElementById("cEvent"), list = myEvents();
  sel.innerHTML = list.length ? list.map((e) => `<option ${S.ev && e.name === S.ev.name ? "selected" : ""}>${esc2(e.name)}</option>`).join("") : `<option>No events yet</option>`;
  sel.onchange = () => { const e = EVENTS.find((x) => x.name === sel.value); if (e && e.name !== S.ev?.name) { openEvent(e); showTab("dash"); } };
  const st = S.ev ? (S.ev.cancelled ? "Cancelled" : { open: "Entries open", paused: "Paused", closed: "Entries closed" }[S.ev.status || "open"]) : "";
  document.getElementById("cEventLine").textContent = S.ev ? `${S.ev.name} · ${st}${S.drawn ? " · draw done" : ""}` : "Create an event to get started";
}

// ---------- numbers ----------
function stats() {
  const E = S.entrants || [], T = S.tickets || [], cap = S.ev?.capacity || 0;
  const pending = E.filter((e) => S.ev?.requireApproval && !e.approved && !e.rejected && !e.flagged).length;
  const inside = T.filter((t) => t.used).length, sold = T.length;
  const sales = sold * (S.ev?.price || 0), refunds = (S.refundLog || []).length;
  const unconf = T.filter((t) => !t.used && t.confirmed === false).length;
  return { E, T, cap, entered: E.length, flagged: E.filter((e) => e.flagged).length, pending, inside, sold, sales, refunds, unconf };
}
function renderKpis() {
  const s = stats(), k = (v, l, sub) => `<div class="kpi"><b>${v}</b><span>${l}</span>${sub ? `<small>${sub}</small>` : ""}</div>`;
  document.getElementById("cKpis").innerHTML = S.ev ? [
    k(s.entered, "Entries", `${s.flagged} flagged as bots`),
    k(`${s.sold}/${s.cap}`, "Tickets issued", S.drawn ? "draw done" : "before draw"),
    k(s.inside, "Checked in", s.sold ? Math.round((s.inside / s.sold) * 100) + "% of tickets" : ""),
    k(`${s.sales.toFixed(2)}`, "Sales (AVAX)", "≈ Rs " + Math.round(s.sales * AVAX_PKR).toLocaleString("en-PK")),
  ].join("") : `<div class="card empty"><h3>No event yet</h3><p>Create your first event and it shows up here.</p><button onclick="showTab('create')">Create an event</button></div>`;
  const todo = [];
  if (S.ev) {
    if (s.pending) todo.push([`${s.pending} entries waiting for your approval`, "entries"]);
    if (s.flagged) todo.push([`${s.flagged} entries flagged as possible bots: review them`, "entries"]);
    if (!S.drawn && s.entered) todo.push([S.ev.saleMode && S.ev.saleMode !== "draw" ? "Issue tickets to sign-ups" : "Run the fair draw", "events"]);
    if (s.unconf) todo.push([`${s.unconf} winners haven't confirmed: release their tickets?`, "events"]);
    if (!A.team?.length) todo.push(["No gate team yet: approve volunteers", "team"]);
    if (S.drawn && !S.ev.resultsOut) todo.push(["Publish results so people can check", "events"]);
  }
  document.getElementById("cTodo").innerHTML = todo.length ? todo.map(([t, go]) => `<button class="todo" data-gotab="${go}">${t}<span>Open</span></button>`).join("") : `<p class="muted">All clear. Nothing needs you right now.</p>`;
  document.querySelectorAll("[data-gotab]").forEach((b) => (b.onclick = () => openCT(b.dataset.gotab)));
  const badge = (id, n) => { const el = document.getElementById("cb-" + id); if (el) el.textContent = n ? n : ""; };
  badge("entries", s.pending + s.flagged); badge("overview", todo.length);
}

// ---------- Events tab: status controls ----------
function renderStatus() {
  const box = document.getElementById("cStatus"); if (!box) return;
  if (!S.ev) { box.innerHTML = `<p class="muted">No event selected.</p>`; return; }
  const st = S.ev.cancelled ? "cancelled" : S.ev.status || "open";
  box.innerHTML = `<h3>Event controls</h3>
    <div class="segctl">${[["open", "Entries open"], ["paused", "Paused"], ["closed", "Entries closed"]].map(([k, l]) => `<button data-st="${k}" class="${st === k ? "on" : ""}" ${S.ev.cancelled ? "disabled" : ""}>${l}</button>`).join("")}</div>
    <p class="muted small">Paused hides the Enter button for now. Closed stops new entries so you can run the draw.</p>
    <div class="row">
      <button id="csDraw" ${S.ev.cancelled || S.drawn ? "disabled" : ""}>${S.ev.saleMode && S.ev.saleMode !== "draw" ? "Issue tickets" : "Run the draw"}</button>
      <button class="ghost" id="csPub" ${!S.drawn ? "disabled" : ""}>${S.ev.resultsOut ? "Results published" : "Publish results"}</button>
      <button class="ghost" id="csCard">Edit event card</button>
      <button class="ghost danger" id="csCancel" ${S.ev.cancelled ? "disabled" : ""}>Cancel and refund everyone</button>
    </div>`;
  box.querySelectorAll("[data-st]").forEach((b) => (b.onclick = async () => {
    S.ev.status = b.dataset.st; log(`Event status set to <b>${b.textContent}</b>`);
    if (sb && A.user?.id && A.eventId) await sb.from("events").update({ status: b.dataset.st === "closed" ? "open" : "open", published: b.dataset.st !== "paused" }).eq("id", A.eventId);
    toast(`${S.ev.name}: ${b.textContent}`); renderConsole();
  }));
  document.getElementById("csDraw").onclick = () => { if ((S.ev.status || "open") === "open") S.ev.status = "closed"; document.getElementById("drawBtn").click(); showTab("dash"); openCT("events"); };
  document.getElementById("csPub").onclick = () => { document.getElementById("pubBtn")?.click(); renderConsole(); };
  document.getElementById("csCard").onclick = () => showTab("create");
  document.getElementById("csCancel").onclick = () => { document.getElementById("cancelAll")?.click(); renderConsole(); };
}
// paused/closed events can't take new entries
document.getElementById("attendBody").addEventListener("click", (e) => {
  if (e.target.id !== "aEnter") return;
  const st = S.ev?.status || "open";
  if (S.ev?.cancelled || st !== "open") { e.stopImmediatePropagation(); toast(S.ev?.cancelled ? "This event was cancelled" : st === "paused" ? "Entries are paused right now. Check back soon." : "Entries are closed for this event", true); }
}, true);

// ---------- Entries tab: accept / reject ----------
let entFilter = "all";
function renderEntries() {
  const box = document.getElementById("cEntries"); if (!box) return;
  if (!S.ev) { box.innerHTML = `<p class="muted">No event selected.</p>`; return; }
  const E = S.entrants || [];
  const stateOf = (e) => (e.rejected ? "rejected" : e.flagged ? "flagged" : S.ev.requireApproval && !e.approved ? "pending" : "accepted");
  const counts = E.reduce((a, e) => ((a[stateOf(e)] = (a[stateOf(e)] || 0) + 1), a), {});
  const shown = E.filter((e) => entFilter === "all" || stateOf(e) === entFilter).sort((a, b) => (b.risk || 0) - (a.risk || 0));
  box.innerHTML = `<div class="row" style="justify-content:space-between;margin-top:0"><h3 style="margin:0">Entries (${E.length})</h3>
      <label class="inline" style="margin:0"><input type="checkbox" id="reqAppr" ${S.ev.requireApproval ? "checked" : ""}> Approve every entry by hand</label></div>
    <div class="chips">${[["all", "All"], ["pending", "Waiting"], ["flagged", "Flagged"], ["accepted", "Accepted"], ["rejected", "Rejected"]].map(([k, l]) => `<button class="chip ${entFilter === k ? "on" : ""}" data-ef="${k}">${l} ${k === "all" ? E.length : counts[k] || 0}</button>`).join("")}</div>
    ${shown.length ? `<div class="row" style="margin:6px 0"><button class="ghost" id="bulkOk">Accept all shown</button><button class="ghost" id="bulkNo">Reject all shown</button><button class="ghost" id="entCsv">Export CSV</button></div>
    <div class="elist">${shown.slice(0, 80).map((e) => { const s = stateOf(e); return `<div class="erow2"><div><b>${esc2(e.name)}</b> <span class="pill ${s === "accepted" ? "approved" : s === "waiting" ? "pending" : s}">${s}</span><br><small class="muted">${esc2(e.email)}${e.reasons?.length ? " · " + esc2(e.reasons.join(", ")) : ""}</small></div>
      <div class="row" style="margin:0">${s !== "accepted" ? `<button data-acc="${e.addr}">Accept</button>` : ""}${s !== "rejected" ? `<button class="ghost" data-rej="${e.addr}">Reject</button>` : ""}</div></div>`; }).join("")}</div>
      ${shown.length > 80 ? `<p class="muted small">Showing 80 of ${shown.length}. Export CSV for the full list.</p>` : ""}` : `<p class="muted">No entries here.</p>`}
    ${S.drawn ? `<p class="muted small">The draw is done, so changes here only affect future draws and the waitlist.</p>` : ""}`;
  const set = (addr, ok) => { const e = E.find((x) => x.addr === addr); if (!e) return; e.manual = true; e.approved = ok; e.rejected = !ok; e.flagged = !ok; };
  box.querySelectorAll("[data-ef]").forEach((b) => (b.onclick = () => { entFilter = b.dataset.ef; renderEntries(); }));
  box.querySelectorAll("[data-acc]").forEach((b) => (b.onclick = () => { set(b.dataset.acc, true); render(); renderConsole(); }));
  box.querySelectorAll("[data-rej]").forEach((b) => (b.onclick = () => { set(b.dataset.rej, false); render(); renderConsole(); }));
  const bulk = (ok) => { shown.forEach((e) => set(e.addr, ok)); log(`${ok ? "Accepted" : "Rejected"} ${shown.length} entries`); toast(`${ok ? "Accepted" : "Rejected"} ${shown.length} entries`); render(); renderConsole(); };
  const bo = document.getElementById("bulkOk"); if (bo) { bo.onclick = () => bulk(true); document.getElementById("bulkNo").onclick = () => { if (confirm(`Reject ${shown.length} entries? They get a full refund.`)) bulk(false); }; document.getElementById("entCsv").onclick = () => exportCsv(A.eventId || 0); }
  document.getElementById("reqAppr").onchange = (e) => { S.ev.requireApproval = e.target.checked; toast(e.target.checked ? "New entries now wait for your approval" : "Entries are accepted automatically (bots still flagged)"); renderConsole(); };
}
// with manual approval on, only accepted entries go into the draw
document.getElementById("drawBtn").addEventListener("click", () => { if (S.ev?.requireApproval) S.entrants.forEach((e) => { if (!e.approved) e.flagged = true; }); }, true);

// ---------- Gate team tab ----------
function renderTeamTab() {
  const host = document.getElementById("cTeamHost"), team = document.getElementById("teamBox");
  if (team && team.parentElement !== host) { host.innerHTML = ""; host.appendChild(team); }
  renderTeam();
}

// ---------- Live monitor ----------
function recordScan() {
  const o = document.getElementById("gateOut"), txt = o?.innerText || "", id = (txt.match(/#(\d+)/) || [])[1];
  if (!id) return;
  S.scans.unshift({ t: Date.now(), id: +id, ok: /WELCOME/.test(txt), reason: (txt.split("\n")[1] || "").trim(), by: A.profile?.name || getMe().name || "Gate" });
  if (S.scans.length > 300) S.scans.length = 300;
}
document.getElementById("gateBtn").addEventListener("click", () => setTimeout(recordScan, 0));
document.getElementById("gateId").addEventListener("keydown", (e) => { if (e.key === "Enter") setTimeout(recordScan, 0); });
let rushTimer = null;
function renderLive() {
  const box = document.getElementById("cLive"); if (!box) return;
  if (!S.ev || !S.tickets?.length) { box.innerHTML = `<h3>Live monitor</h3><p class="muted">Once tickets are issued, check-ins show up here live.</p>`; return; }
  const s = stats(), now = Date.now(), last10 = S.scans.filter((x) => now - x.t < 600000), denied = S.scans.filter((x) => !x.ok).length;
  const byVol = Object.entries(S.scans.reduce((a, x) => ((a[x.by] = (a[x.by] || 0) + (x.ok ? 1 : 0)), a), {})).sort((a, b) => b[1] - a[1]);
  const pct = s.sold ? Math.round((s.inside / s.sold) * 100) : 0;
  box.innerHTML = `<div class="row" style="justify-content:space-between;margin-top:0"><h3 style="margin:0"><span class="live-dot"></span>Live monitor</h3>
      <button class="ghost" id="rushBtn">${rushTimer ? "Stop demo rush" : "Simulate a gate rush (demo)"}</button></div>
    <div class="kpis small">
      <div class="kpi"><b>${s.inside}</b><span>Inside</span><small>of ${s.sold} tickets</small></div>
      <div class="kpi"><b>${last10.filter((x) => x.ok).length}</b><span>Entries, last 10 min</span></div>
      <div class="kpi"><b>${denied}</b><span>Denied at gate</span><small>used or fake tickets</small></div>
      <div class="kpi"><b>${s.sold - s.inside}</b><span>Still to arrive</span></div></div>
    <div class="bar big"><i style="width:${pct}%"></i></div><p class="muted small">${pct}% of ticket holders are inside.</p>
    <div class="grid2"><div><h4>Latest scans</h4><div class="feed">${S.scans.slice(0, 12).map((x) => `<div class="${x.ok ? "ok" : "bad"}"><span>${new Date(x.t).toLocaleTimeString()}</span><b>#${x.id}</b><span>${x.ok ? "In" : "Denied: " + esc2(x.reason)}</span><small>${esc2(x.by)}</small></div>`).join("") || `<p class="muted small">No scans yet.</p>`}</div></div>
      <div><h4>By gate worker</h4>${byVol.map(([n, c]) => `<div class="vrow"><span>${esc2(n)}</span><b>${c}</b></div>`).join("") || `<p class="muted small">No check-ins yet.</p>`}</div></div>`;
  document.getElementById("rushBtn").onclick = () => {
    if (rushTimer) { clearInterval(rushTimer); rushTimer = null; return renderLive(); }
    const vols = ["Usman (Gate A)", "Ayesha (Gate B)", "Hamza (Gate C)"];
    rushTimer = setInterval(() => {
      const left = S.tickets.filter((t) => !t.used); if (!left.length) { clearInterval(rushTimer); rushTimer = null; return renderLive(); }
      const dup = Math.random() < 0.12 && S.tickets.some((t) => t.used), t = dup ? S.tickets.find((x) => x.used) : left[Math.floor(Math.random() * left.length)];
      if (!dup) t.used = true;
      S.scans.unshift({ t: Date.now(), id: t.id, ok: !dup, reason: dup ? "already used" : "", by: vols[Math.floor(Math.random() * vols.length)] });
      if (cTab === "live" && curTab === "dash") renderLive(); renderKpis();
    }, 700);
    renderLive();
  };
}
setInterval(() => { if (curTab === "dash" && cTab === "live") renderLive(); }, 3000);

// ---------- Money tab ----------
function renderMoney() {
  const box = document.getElementById("cMoney"); if (!box) return;
  if (!S.ev) { box.innerHTML = `<h3>Money</h3><p class="muted">No event selected.</p>`; return; }
  const s = stats(), p = S.ev.price || 0, deposits = s.entered * p, losers = Math.max(0, s.entered - s.sold) * p;
  const row = (l, v, sub) => `<div class="mrow2"><span>${l}${sub ? `<small>${sub}</small>` : ""}</span><b>${v.toFixed(3)} AVAX <small>≈ Rs ${Math.round(v * AVAX_PKR).toLocaleString("en-PK")}</small></b></div>`;
  box.innerHTML = `<h3>Money for ${esc2(S.ev.name)}</h3>
    ${row("Deposits held by the contract", deposits, `${s.entered} entries × ${p} AVAX`)}
    ${row("Ticket sales (yours when the event starts)", s.sales, `${s.sold} tickets`)}
    ${row("Refundable to people who didn't win", S.drawn ? losers : 0, S.drawn ? "they claim it themselves" : "after the draw")}
    <p class="muted small">Refund policy: ${REFUND_POLICIES[S.ev.refund || "full"]}. Platform fee: 0 during beta.</p>`;
}

// ---------- render + hooks ----------
function renderConsole() {
  if (curTab !== "dash") return;
  paintPicker(); renderKpis(); renderDash();   // renderDash paints the wallet block shown above every tab
  if (cTab === "events") { renderStatus(); renderOrgCard?.(); }
  if (cTab === "entries") renderEntries();
  if (cTab === "team") renderTeamTab();
  if (cTab === "live") renderLive();
  if (cTab === "money") renderMoney();
}
const _showC = showTab;
showTab = function (id) {
  // the gate-team card lives in the console now; put it back on the create page when that page is open
  const team = document.getElementById("teamBox"), createSec = document.getElementById("t-create");
  if (id === "create" && team && !createSec.contains(team)) createSec.appendChild(team);
  _showC(id); if (curTab === "dash") openCT(cTab);
};
// the top-bar entry is "Wallet": it opens the console on its Wallet tab; the other console tabs sit in its tab row
NAV_LABEL.dash = "Wallet";
document.querySelectorAll('.topnav [data-go="dash"]').forEach((b) => { b.textContent = "Wallet"; b.onclick = () => { cTab = "wallet"; showTab("dash"); }; });
TIKI_TIPS.dash = ["This is your console: everything for your event in one place.", "Red numbers on tabs mean something needs you.", "Try Live monitor → Simulate a gate rush to see check-ins arrive."];
document.getElementById("dashTeamGo")?.closest(".card")?.remove();
