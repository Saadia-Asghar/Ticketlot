// ================= LIVE: real contract actions, saved organizer pages, results, featured + personalised events =================
// Loaded after app.js, auth.js and extras.js.
const FUJI_TX = (h) => `https://testnet.snowtrace.io/tx/${h}`;
let ART = null;
const art = async () => ART || (ART = await (await fetch("TicketALot.json")).json());
async function chainSigner() {
  if (!window.ethereum) throw new Error("Open this in Chrome with Core Wallet to do this on Avalanche");
  await window.ethereum.request({ method: "eth_requestAccounts" });
  try { await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: FUJI.chainId }] }); }
  catch { await window.ethereum.request({ method: "wallet_addEthereumChain", params: [FUJI] }); }
  return new ethers.BrowserProvider(window.ethereum).getSigner();
}
const readProvider = new ethers.JsonRpcProvider(FUJI.rpcUrls[0]);
async function contractFor(runner) { const a = await art(); return new ethers.Contract(CONTRACT_ADDRESS, a.abi, runner || readProvider); }
// v3 = the safe contract: draw deadline refunds, sales locked until the event starts, signed gate codes
async function isV3() { try { await (await contractFor()).payoutTime(0); return true; } catch { return false; } }
const GATE_CODE_TTL = 120; // seconds a holder's gate code (QR) stays valid
const parseGateCode = (txt) => { const m = String(txt || "").trim().match(/^TAL:(\d+):(\d+):(0x[0-9a-fA-F]{130})$/); return m ? { tokenId: m[1], deadline: m[2], sig: m[3] } : null; };
async function sendTx(label, fn) {
  try {
    const tx = await fn(); toast(`${label}: confirm in your wallet, then wait a few seconds…`);
    const r = await tx.wait(); log(`On-chain: ${label} <a target="_blank" href="${FUJI_TX(r.hash)}">${short(r.hash)}</a>`); toast(`${label}: done on Avalanche`); return r;
  } catch (e) { toast(e.shortMessage || e.reason || e.info?.error?.message || e.message, true); return null; }
}
const seedKey = (id) => `ticketalot_seed_${CONTRACT_ADDRESS}_${id}`;

// ---------- 1. Organizer pages saved to Supabase ----------
async function saveOrgOnline() {
  const org = getOrg(); if (!sb || !A.user?.id || !org) return;
  let logo = org.logo;
  if (logo?.startsWith("data:")) {
    const path = `${A.user.id}/logo-${Date.now()}.png`;
    const up = await sb.storage.from("event-covers").upload(path, await (await fetch(logo)).blob(), { contentType: "image/png", upsert: true });
    if (!up.error) { logo = sb.storage.from("event-covers").getPublicUrl(path).data.publicUrl; org.logo = logo; try { localStorage.setItem(ORG_KEY, JSON.stringify(org)); } catch {} }
  }
  const { error } = await sb.from("organizers").upsert({ user_id: A.user.id, name: org.name, bio: org.bio || null, logo_url: logo || null, updated_at: new Date().toISOString() });
  toast(error ? "Organizer page saved on this device only: " + error.message : "Organizer page saved to your account", !!error);
}
document.addEventListener("click", (e) => { if (e.target.id === "ogSave") setTimeout(saveOrgOnline, 50); });
async function attachOrgsFromDb() {
  if (!sb) return;
  const { data: evs } = await sb.from("events").select("id,created_by,chain_event_id,contract,sale_mode,refund_bps,gifts_allowed,status").eq("published", true);
  const { data: orgs } = await sb.from("organizers").select("*");
  const byUser = Object.fromEntries((orgs || []).map((o) => [o.user_id, o]));
  for (const row of evs || []) {
    const card = EVENTS.find((x) => x.dbId === row.id); if (!card) continue;
    const o = byUser[row.created_by]; if (o) card.org = { name: o.name, bio: o.bio, logo: o.logo_url || initialsLogo(o.name, "#6a4be0") };
    if (row.chain_event_id && row.contract?.toLowerCase() === CONTRACT_ADDRESS.toLowerCase()) card.chainId = Number(row.chain_event_id);
    card.saleMode = row.sale_mode; card.refund = { 10000: "full", 9000: "partial", 0: "none" }[row.refund_bps] || "full";
    card.resultsOut = row.status === "drawn";
  }
  if (curTab === "explore") renderExplore();
}
setTimeout(attachOrgsFromDb, 1500);

// ---------- 2. Launch on Avalanche (organizer) ----------
document.getElementById("cardEditor")?.insertAdjacentHTML("beforeend", `<div class="livebox" id="liveCreate"></div>`);
function renderLiveCreate() {
  const box = document.getElementById("liveCreate"); if (!box || !S.ev) return;
  box.innerHTML = S.ev.chainId
    ? `<b><span class="live-dot"></span>Live on Avalanche as event #${S.ev.chainId}.</b> <span class="muted">Entries, tickets and refunds for this event now happen on-chain. Open it from the Events page to manage it.</span>`
    : `<b>Make it real on Avalanche</b><p class="muted" style="margin:4px 0 8px">Creates this event in the smart contract with your settings: ${SALE_MODES[saleMode()].label.toLowerCase()}, ${REFUND_POLICIES[S.ev.refund || "full"].toLowerCase()}, gifts allowed. Needs Core Wallet and a tiny fee in test AVAX.</p>
       <button id="liveLaunch">Launch on Avalanche Fuji</button>`;
  const b = document.getElementById("liveLaunch"); if (b) b.onclick = launchOnChain;
}
async function launchOnChain() {
  if (!(await isV3())) return toast("The live contract is an older version. Deploy the new one on the Go live page first.", true);
  const signer = await chainSigner().catch((e) => toast(e.message, true)); if (!signer) return;
  const c = await contractFor(signer), ev = S.ev;
  const seed = ethers.hexlify(ethers.randomBytes(32));
  const mode = saleMode() === "draw" ? 0 : 1, refundBps = { full: 10000, partial: 9000, none: 0 }[ev.refund || "full"];
  const deadline = Math.floor(Date.now() / 1000) + Math.max(60, ev.minutes || 60) * 60;
  // sales stay locked until the event starts; without a readable date, it starts an hour after entries close
  const parsed = Date.parse(`${ev.date || ""} ${new Date().getFullYear()}`), startTime = Math.max(deadline + 3600, Number.isFinite(parsed) ? Math.floor(parsed / 1000) : 0);
  const r = await sendTx("Create event", () => c.createEventV3(ev.name.slice(0, 60), ev.capacity, ethers.parseEther(String(ev.price || 0)), Math.round((ev.maxResalePct || 110) * 100), deadline, ethers.keccak256(seed), mode, refundBps, true, startTime));
  if (!r) return;
  const created = r.logs.map((l) => { try { return c.interface.parseLog(l); } catch { return null; } }).find((p) => p?.name === "EventCreated");
  const id = Number(created.args.eventId);
  try { localStorage.setItem(seedKey(id), seed); } catch {}
  ev.chainId = id; const card = EVENTS.find((x) => x.name === ev.name); if (card) card.chainId = id;
  if (sb && A.user?.id && A.eventId) await sb.from("events").update({ chain_event_id: id, contract: CONTRACT_ADDRESS, sale_mode: saleMode(), refund_bps: refundBps, gifts_allowed: true }).eq("id", A.eventId);
  toast(`Event #${id} is live on Avalanche. Keep this browser: it holds the draw secret.`); renderLiveCreate();
}
const _rE4 = renderEditor; renderEditor = function () { _rE4(); renderLiveCreate(); };

// ---------- 3. Live panel on the event page (attendee + organizer) ----------
async function renderLiveAttend() {
  if (!S.ev?.chainId) return;
  const card = document.querySelector("#attendBody .card"); if (!card) return;
  const box = document.createElement("div"); box.className = "livebox";
  box.innerHTML = `<b><span class="live-dot"></span>Live on Avalanche · event #${S.ev.chainId}</b><div class="muted">Loading from the blockchain…</div>`;
  card.prepend(box);
  try {
    const c = await contractFor(), id = S.ev.chainId, e = await c.events(id), cfg = await c.config(id);
    const [payAt, expired] = await Promise.all([c.payoutTime(id).catch(() => 0n), c.drawExpired(id).catch(() => false)]);
    const salesOpen = Date.now() / 1000 >= Number(payAt), payDate = new Date(Number(payAt) * 1000).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
    const me = window.ethereum ? (await window.ethereum.request({ method: "eth_accounts" }))[0] : null;
    const isOrg = me && me.toLowerCase() === e.organizer.toLowerCase();
    let mine = [], reg = false, won = false, refunded = false;
    if (me) {
      [reg, won, refunded] = await Promise.all([c.registered(id, me), c.won(id, me), c.refunded(id, me)]);
      const logs = await c.queryFilter(c.filters.TicketIssued(id, null, me), -20000).catch(() => []);
      for (const l of logs) { const t = l.args.tokenId; try { if ((await c.ownerOf(t)).toLowerCase() === me.toLowerCase()) mine.push({ id: t, used: (await c.tickets(t)).used }); } catch {} }
    }
    const price = ethers.formatEther(e.price), drawn = Number(e.phase) === 1, direct = Number(cfg.mode) === 1;
    const status = cfg.cancelled ? "Cancelled: everyone can claim a full refund" : expired ? "No draw in time: everyone can claim a full refund" : direct ? `${e.issued}/${e.capacity} tickets sold` : drawn ? `Draw done: ${e.issued} winners` : "Entries open";
    let html = `<b><span class="live-dot"></span>Live on Avalanche · event #${id}</b><div class="muted">${status} · ${price} AVAX · refund on return ${Number(cfg.refundBps) / 100}%</div><div class="row">`;
    if (!me) html += `<button id="lvConnect">Connect wallet to use it live</button>`;
    else {
      if (!cfg.cancelled && !reg && !direct && !drawn) html += `<button id="lvEnter">Enter the draw on-chain (${price} AVAX)</button>`;
      if (!cfg.cancelled && !reg && direct && e.issued < e.capacity) html += `<button id="lvBuy">Buy ticket on-chain (${price} AVAX)</button>`;
      if (reg && !refunded && (cfg.cancelled || expired || (drawn && !won))) html += `<button id="lvRefund">Claim my refund</button>`;
      if (isOrg && !direct && !drawn && !cfg.cancelled && !expired) html += `<button class="ghost" id="lvDraw">Run the draw on-chain</button>`;
      if (isOrg && !cfg.cancelled) html += `<button class="ghost" id="lvCancel">Cancel and refund everyone</button>${salesOpen ? `<button class="ghost" id="lvWithdraw">Withdraw sales</button>` : `<button class="ghost" disabled title="Sales are held until the event starts">Sales unlock ${payDate}</button>`}`;
    }
    html += `</div>`;
    if (mine.length) html += `<div class="lvtickets">${mine.map((t) => `<div><b>Ticket #${t.id}</b> ${t.used ? "(used: attendance collectible)" : ""} ${t.used || cfg.cancelled ? "" : `<button data-lvcode="${t.id}">Show gate code</button><button class="ghost" data-lvret="${t.id}">Return for refund</button><button class="ghost" data-lvgift="${t.id}">Gift to a friend</button>`}</div>`).join("")}</div>`;
    if (isOrg) html += `<div class="row"><input type="text" id="lvTid" placeholder="Scan or paste the gate code (TAL:…)" style="max-width:340px"><button class="ghost" id="lvCheck">Check in on-chain</button></div>`;
    html += `<div id="lvCodeBox"></div>`;
    box.innerHTML = html;
    const w = async () => contractFor(await chainSigner()), again = () => renderAttend();
    const on = (sel, fn) => { const el = document.getElementById(sel); if (el) el.onclick = fn; };
    on("lvConnect", async () => { await chainSigner().catch((x) => toast(x.message, true)); again(); });
    on("lvEnter", async () => { const c2 = await w(); if (await sendTx("Enter draw", () => c2.register(id, { value: e.price }))) again(); });
    on("lvBuy", async () => { const c2 = await w(); if (await sendTx("Buy ticket", () => c2.buyTicket(id, { value: e.price }))) again(); });
    on("lvRefund", async () => { const c2 = await w(); if (await sendTx("Refund", () => c2.claimRefund(id))) again(); });
    on("lvDraw", async () => { const seed = localStorage.getItem(seedKey(id)); if (!seed) return toast("The draw secret isn't in this browser. Use the browser you launched the event from.", true); const c2 = await w(); if (await sendTx("Draw", () => c2.draw(id, seed))) again(); });
    on("lvCancel", async () => { if (!confirm("Cancel this event? Everyone who paid can claim a full refund. If you withdrew sales, you pay that back now.")) return; const c2 = await w(); if (await sendTx("Cancel event", () => c2.cancelEvent(id, { value: cfg.withdrawn }))) again(); });
    on("lvWithdraw", async () => { const c2 = await w(); if (await sendTx("Withdraw sales", () => c2.withdrawProceeds(id))) again(); });
    on("lvCheck", async () => {
      const code = parseGateCode(document.getElementById("lvTid").value);
      if (!code) return toast("That isn't a gate code. Ask the guest to tap Show gate code and scan the QR.", true);
      const c2 = await w(); if (await sendTx(`Check in #${code.tokenId}`, () => c2.checkIn(code.tokenId, code.deadline, code.sig))) again();
    });
    // the holder's wallet signs a 2-minute gate code; a screenshot expires and works only once
    box.querySelectorAll("[data-lvcode]").forEach((b) => (b.onclick = async () => {
      try {
        const signer = await chainSigner(), tokenId = b.dataset.lvcode, deadline = Math.floor(Date.now() / 1000) + GATE_CODE_TTL;
        const digest = await (await contractFor()).checkInDigest(tokenId, deadline);
        const sig = await signer.signMessage(ethers.getBytes(digest)), code = `TAL:${tokenId}:${deadline}:${sig}`;
        const out = document.getElementById("lvCodeBox");
        out.innerHTML = `<div class="gatecode"><div class="qr" id="lvQR"></div><div><b>Gate code for ticket #${tokenId}</b><p class="muted">Show this at the gate. It expires in 2 minutes and works once, so a screenshot is useless.</p><input type="text" readonly value="${code}" class="mono"></div></div>`;
        new QRCode(document.getElementById("lvQR"), { text: code, width: 168, height: 168 });
      } catch (err) { toast(err.shortMessage || err.message, true); }
    }));
    box.querySelectorAll("[data-lvret]").forEach((b) => (b.onclick = async () => { if (!confirm(`Return ticket #${b.dataset.lvret}? You get ${Number(cfg.refundBps) / 100}% back and it goes to the waitlist.`)) return; const c2 = await w(); if (await sendTx("Return ticket", () => c2.returnTicket(b.dataset.lvret))) again(); }));
    box.querySelectorAll("[data-lvgift]").forEach((b) => (b.onclick = async () => { const to = prompt("Friend's wallet address (0x…)"); if (!to || !/^0x[0-9a-fA-F]{40}$/.test(to.trim())) return toast("Enter a valid 0x wallet address", true); const c2 = await w(); if (await sendTx("Gift ticket", () => c2.giftTicket(b.dataset.lvgift, to.trim()))) again(); }));
  } catch (err) { box.innerHTML = `<b>Live on Avalanche · event #${S.ev.chainId}</b><div class="muted">Couldn't read the blockchain right now (${esc2(err.shortMessage || err.message)}).</div>`; }
}
const _rA7 = renderAttend; renderAttend = function () { _rA7(); renderLiveAttend(); };
const _open = openEvent; openEvent = function (e) { _open(e); if (e.chainId) { S.ev.chainId = e.chainId; renderAttend(); } };

// ---------- 4. Publish winners + check your result ----------
document.getElementById("results")?.insertAdjacentHTML("beforebegin", `<div class="row" id="pubRow"><button id="pubBtn">Publish results</button><span class="muted" id="pubNote">Publishing shows "Results out" on the event card and lets everyone check their result.</span></div>`);
document.getElementById("pubBtn").onclick = async () => {
  if (!S.drawn) return toast("Run the draw first", true);
  S.ev.resultsOut = true; const card = EVENTS.find((x) => x.name === S.ev.name); if (card) card.resultsOut = true;
  if (sb && A.user?.id && A.eventId) await sb.from("events").update({ status: "drawn" }).eq("id", A.eventId);
  document.getElementById("pubNote").textContent = "Published. Share the event link so people can check their result.";
  log(`Results published for <b>${esc2(S.ev.name)}</b>`); toast("Results published");
};
function resultFor(q) {
  q = q.trim().toLowerCase(); if (!q || !S.ev) return null;
  const e = S.entrants.find((x) => x.email?.toLowerCase() === q || x.addr.toLowerCase() === q || x.name?.toLowerCase() === q);
  if (!e) return { cls: "bad", text: "We couldn't find an entry with that email or wallet for this event." };
  if (!S.drawn) return { cls: "", text: "You're entered. Results haven't been published yet." };
  if (e.flagged) return { cls: "bad", text: "This entry was flagged as suspicious and not included. The deposit is refundable." };
  const t = S.tickets.find((x) => x.owner === e.addr); if (t) return { cls: "ok", text: `You won! Ticket #${t.id}.` };
  const pos = S.drawn.order.indexOf(e.addr) - S.drawn.cursor + 1;
  return pos > 0 ? { cls: "", text: `Not this time: you're #${pos} on the waitlist.` } : { cls: "", text: "Not this time. Your deposit can be claimed back in full." };
}
document.getElementById("t-verify")?.querySelector(".card")?.insertAdjacentHTML("beforebegin", `<div class="card"><h2>Check your result</h2><p class="lead">Enter the email or wallet you used to enter.</p>
  <div class="row"><input type="text" id="resQ" placeholder="you@gmail.com or 0x…" style="max-width:320px"><button id="resGo">Check my result</button></div><div id="resOut"></div></div>`);
document.getElementById("resGo").onclick = () => { const r = resultFor(document.getElementById("resQ").value); document.getElementById("resOut").innerHTML = r ? `<div class="gateout ${r.cls}" style="font-size:18px;padding:18px">${r.text}</div>` : ""; };
TIKI_TIPS.verify.unshift("Enter your email to see if you won.");

// ---------- 5. Featured events, interests and city ----------
const INTERESTS = ["Hackathons", "Tech talks", "Workshops", "Music", "Gaming", "Networking", "Merch drops", "Giveaways"];
const CITIES = ["Anywhere", "GIKI / Topi", "Islamabad", "Lahore", "Karachi", "Peshawar", "Online"];
const SAMPLE_META = {
  "GIKI Avalanche Tech Talk": { tags: ["Tech talks"], city: "GIKI / Topi", featured: true },
  "Solidity Workshop": { tags: ["Workshops", "Hackathons"], city: "GIKI / Topi" },
  "BASECAMP Hoodie Drop": { tags: ["Merch drops"], city: "GIKI / Topi" },
  "Campus Music Night": { tags: ["Music"], city: "GIKI / Topi", featured: true },
  "Meet the Speakers": { tags: ["Networking", "Tech talks"], city: "GIKI / Topi" },
  "Sponsor Giveaway: Hardware Wallets": { tags: ["Giveaways"], city: "Online" },
};
[
  { name: "BASECAMP Hackathon Finals: Demo Day Seats", kind: "Event tickets", capacity: 120, price: 0, maxResalePct: 100, minutes: 120, date: "Sat 28 Nov, 10:00 AM", venue: "GIKI Main Hall", tagline: "Watch the finalists pitch live", color: "#6a4be0", entered: 410, tags: ["Hackathons", "Tech talks"], city: "GIKI / Topi", featured: true, org: { name: "GDGoC GIKI", bio: "Google Developer Group on Campus at GIK Institute.", logo: initialsLogo("GDGoC GIKI", "#6a4be0") } },
  { name: "Lahore Web3 Hack Night", kind: "Workshop seats", capacity: 60, price: 0.05, maxResalePct: 100, minutes: 240, date: "Sat 6 Dec, 6:00 PM", venue: "NIC Lahore", tagline: "One night, one team, one smart contract", color: "#a7d8f2", entered: 190, tags: ["Hackathons", "Workshops"], city: "Lahore", org: { name: "Avalanche Team1", bio: "Avalanche's builder community in Pakistan.", logo: initialsLogo("Avalanche Team1", "#0d9488") } },
  { name: "Islamabad Esports Cup", kind: "Event tickets", capacity: 200, price: 0.2, maxResalePct: 110, minutes: 600, date: "Sun 14 Dec, 2:00 PM", venue: "F-9 Park Arena", tagline: "Valorant and Tekken finals", color: "#f5a9d6", entered: 520, tags: ["Gaming"], city: "Islamabad", org: { name: "Capital Gamers", bio: "Islamabad's student esports league.", logo: initialsLogo("Capital Gamers", "#7c3aed") } },
  { name: "Karachi Founders Mixer", kind: "VIP experience", capacity: 40, price: 0.1, maxResalePct: 100, minutes: 480, date: "Thu 11 Dec, 7:00 PM", venue: "The Hive, Karachi", tagline: "Meet founders and investors", color: "#cdeb6e", entered: 160, tags: ["Networking"], city: "Karachi", org: { name: "Startup Karachi", bio: "Founder community events.", logo: initialsLogo("Startup Karachi", "#d97706") } },
].forEach((e) => { if (!EVENTS.some((x) => x.name === e.name)) EVENTS.push(e); });
EVENTS.forEach((e) => { const m = SAMPLE_META[e.name] || {}; e.tags = e.tags || m.tags || []; e.city = e.city || m.city || "Online"; if (e.featured === undefined && m.featured) e.featured = true; });

let cityFilter = getMe().city || "Anywhere";
const myInterests = () => getMe().interests || [];
function setTaste(interests, city) { const m = getMe(); if (interests) m.interests = interests; if (city) m.city = city; saveMe(m); }
const score = (e) => (e.tags || []).filter((t) => myInterests().includes(t)).length * 2 + (cityFilter !== "Anywhere" && e.city === cityFilter ? 1 : 0) + (e.featured ? 0.5 : 0);
const _rx3 = renderExplore;
renderExplore = function () {
  _rx3();
  document.querySelectorAll(".featured,.taste").forEach((x) => { if (x.matches("details.taste")) window._tasteOpen = x.open; x.remove(); });
  const grid = document.getElementById("evGrid"); if (!grid) return;
  grid.querySelectorAll(".flip").forEach((f) => { const ev = EVENTS[+f.querySelector("[data-ev]")?.dataset.ev]; f.hidden = !!ev && cityFilter !== "Anywhere" && ev.city !== cityFilter && ev.city !== "Online"; });
  const feat = EVENTS.filter((e) => e.featured);
  const mine = myInterests().length ? EVENTS.filter((e) => score(e) >= 2).sort((a, b) => score(b) - score(a)).slice(0, 4) : [];
  const mini = (e) => `<button class="fcard" data-fev="${EVENTS.indexOf(e)}" style="--c:${e.color}"><div class="fcover" style="background:${e.img ? `url(${e.img}) center/cover` : e.color}"><span class="tag">${esc2(e.kind)}</span>${e.resultsOut ? '<span class="st">Results out</span>' : e.chainId ? '<span class="st"><span class="live-dot"></span>Live</span>' : ""}</div><div class="fbody"><b>${esc2(e.name)}</b><span>${esc2(e.city)} · ${esc2(e.date || "")}</span></div></button>`;
  grid.insertAdjacentHTML("beforebegin", `
    <details class="taste" ${window._tasteOpen ? "open" : ""}><summary>More filters: organizer, interests, city</summary><div class="row"><span class="flabel">Interests</span>${INTERESTS.map((t) => `<button class="chip ${myInterests().includes(t) ? "on" : ""}" data-int="${t}">${t}</button>`).join("")}</div>
      <div class="row"><span class="flabel">City</span><select id="cityPick">${CITIES.map((c) => `<option ${c === cityFilter ? "selected" : ""}>${c}</option>`).join("")}</select></div></details>
    ${mine.length ? `<div class="featured"><h3>Picked for you</h3><div class="frow">${mine.map(mini).join("")}</div></div>` : myInterests().length ? "" : ""}
    <h3 class="featured evhead">All events${cityFilter !== "Anywhere" ? " in " + esc2(cityFilter) + " and online" : ""}</h3>`);
  { const os = document.querySelector(".orgstrip"), dt = document.querySelector("details.taste"); if (os && dt) { dt.querySelector("summary").after(os); if (orgFilter) dt.open = true; } }
  document.querySelectorAll("[data-int]").forEach((b) => (b.onclick = () => { const s = new Set(myInterests()); s.has(b.dataset.int) ? s.delete(b.dataset.int) : s.add(b.dataset.int); setTaste([...s]); renderExplore(); }));
  document.getElementById("cityPick").onchange = (e) => { cityFilter = e.target.value; setTaste(null, cityFilter); renderExplore(); };
  document.querySelectorAll("[data-fev]").forEach((b) => (b.onclick = () => openEvent(EVENTS[+b.dataset.fev])));
  grid.querySelectorAll(".flip").forEach((f) => { const ev = EVENTS[+f.querySelector("[data-ev]")?.dataset.ev]; const st = f.querySelector(".front .st"); if (ev && st && (ev.resultsOut || ev.chainId)) st.innerHTML = ev.resultsOut ? "Results out" : '<span class="live-dot"></span>Live on-chain'; });
};
TIKI_TIPS.explore.unshift("Tap your interests and city, and I'll pick events for you.");

const _obR = obRender;
obRender = function () {
  _obR();
  if (OB.step !== 3) return;
  const sum = document.querySelector("#obBody .osum"); if (!sum) return;
  sum.insertAdjacentHTML("afterend", `<label>What are you into? (optional)</label><div class="row" style="margin-top:4px">${INTERESTS.map((t) => `<button class="chip ${myInterests().includes(t) ? "on" : ""}" data-obint="${t}">${t}</button>`).join("")}</div>
    <label>Your city</label><select id="obCity">${CITIES.map((c) => `<option ${c === (getMe().city || "Anywhere") ? "selected" : ""}>${c}</option>`).join("")}</select>`);
  document.querySelectorAll("[data-obint]").forEach((b) => (b.onclick = () => { const s = new Set(myInterests()); s.has(b.dataset.obint) ? s.delete(b.dataset.obint) : s.add(b.dataset.obint); setTaste([...s]); b.classList.toggle("on"); }));
  document.getElementById("obCity").onchange = (e) => { cityFilter = e.target.value; setTaste(null, cityFilter); };
};

// ================= GATE TEAM: workers request access per event, organizers approve / reject / remove =================
const TR_KEY = "ticketalot_team_requests";              // local fallback: { eventKey: [{uid,name,email,status,at}] }
const trLocal = () => { try { return JSON.parse(localStorage.getItem(TR_KEY) || "{}"); } catch { return {}; } };
const trSave = (o) => { try { localStorage.setItem(TR_KEY, JSON.stringify(o)); } catch {} };
const evKey = (e) => (e?.dbId ? "db" + e.dbId : "n:" + (e?.name || ""));
const STATUS_LABEL = { pending: "Waiting for approval", approved: "Approved", rejected: "Rejected", removed: "Removed by organizer" };
const myUid = () => A.user?.id || "local:" + ((getMe().email || A.profile?.email || "me").toLowerCase());

// Gate page is open to everyone in gate mode: people without access see the request form instead of the scanner.
delete PAGE_ROLE.gate;
document.getElementById("t-gate")?.insertAdjacentHTML("afterbegin", `<div class="card" id="joinGate"></div>`);
const canScan = () => A.role === "admin" || A.role === "volunteer";
async function myRequests() {
  if (sb && A.user?.id) { const { data } = await sb.from("team_requests").select("event_id,status").eq("user_id", A.user.id); return (data || []).map((r) => ({ key: "db" + r.event_id, status: r.status })); }
  const out = []; for (const [k, list] of Object.entries(trLocal())) { const mine = list.find((x) => x.uid === myUid()); if (mine) out.push({ key: k, status: mine.status }); } return out;
}
async function renderJoinGate() {
  const box = document.getElementById("joinGate"); if (!box) return;
  const scanner = box.nextElementSibling; if (scanner) scanner.hidden = !canScan();
  const reqs = await myRequests();
  const nameOf = (k) => EVENTS.find((e) => evKey(e) === k)?.name || (k.startsWith("db") ? "Event #" + k.slice(2) : k.slice(2));
  const approved = reqs.filter((r) => r.status === "approved");
  box.innerHTML = `<h2>${canScan() ? "Your gate teams" : "Join an event's gate team"}</h2>
    <p class="lead">${canScan() ? "You can check tickets in below." : "Pick the event you're helping at. Its organizer approves you, then the scanner unlocks."}</p>
    <div class="row"><select id="jgEvent">${EVENTS.map((e) => `<option value="${evKey(e)}">${esc2(e.name)}</option>`).join("")}</select><button id="jgAsk">Request access</button></div>
    ${reqs.length ? `<div class="reqlist">${reqs.map((r) => `<div class="req"><b>${esc2(nameOf(r.key))}</b><span class="pill ${r.status}">${STATUS_LABEL[r.status]}</span></div>`).join("")}</div>` : ""}
    ${!A.user ? `<p class="muted small">Sign in first (Menu, then account) so the organizer knows who you are.</p>` : ""}`;
  document.getElementById("jgAsk").onclick = requestAccess;
  if (approved.length && !canScan()) { A.role = "volunteer"; if (!A.user?.id && A.profile) { A.profile.role = "volunteer"; saveDemo(); } paintUser(); renderJoinGate(); }
  else if (!approved.length && A.role === "volunteer" && reqs.some((r) => r.status === "removed")) { A.role = null; if (!A.user?.id && A.profile) { A.profile.role = null; saveDemo(); } paintUser(); renderJoinGate(); toast("You were removed from this event's gate team", true); }
}
async function requestAccess() {
  if (!A.user) { toast("Sign in first so the organizer can see who you are", true); return showTab("login"); }
  const key = document.getElementById("jgEvent").value, ev = EVENTS.find((e) => evKey(e) === key);
  const name = A.profile?.name || getMe().name || "Volunteer", email = A.profile?.email || getMe().email || "";
  if (sb && A.user.id && ev?.dbId) {
    const { error } = await sb.from("team_requests").insert({ event_id: ev.dbId, user_id: A.user.id, name, email });
    if (error?.code === "23505") return toast("You've already asked to join this event's team", true);
    if (error) return toast(error.message, true);
  } else {
    const all = trLocal(); all[key] = all[key] || [];
    if (all[key].some((x) => x.uid === myUid())) return toast("You've already asked to join this event's team", true);
    all[key].push({ uid: myUid(), name, email, status: "pending", at: Date.now() }); trSave(all);
  }
  toast(`Request sent to the organizer of ${ev?.name || "this event"}`); renderJoinGate();
}

// Organizer: review requests per event inside the Team card
async function teamRequestsFor(key, dbId) {
  if (sb && A.user?.id && dbId) { const { data } = await sb.from("team_requests").select("user_id,name,email,status,created_at").eq("event_id", dbId).order("created_at"); return (data || []).map((r) => ({ uid: r.user_id, name: r.name, email: r.email, status: r.status })); }
  return trLocal()[key] || [];
}
async function decide(key, dbId, uid, decision) {
  if (sb && A.user?.id && dbId && !String(uid).startsWith("local:")) {
    const { error } = await sb.rpc("review_team_request", { e: dbId, uid, decision }); if (error) return toast(error.message, true);
  } else { const all = trLocal(); const r = (all[key] || []).find((x) => x.uid === uid); if (r) { r.status = decision; trSave(all); } }
  toast({ approved: "Approved: they can now scan tickets for this event", rejected: "Request rejected", removed: "Removed from the gate team" }[decision]); renderTeamRequests();
}
async function renderTeamRequests() {
  const host = document.getElementById("teamReqs"); if (!host) return;
  const mine = EVENTS.filter((e) => e.mine || (S.ev && e.name === S.ev.name));
  if (S.ev && !mine.some((e) => e.name === S.ev.name)) mine.unshift({ name: S.ev.name, dbId: A.eventId || null });
  if (!mine.length) { host.innerHTML = `<p class="muted">Create an event first. Gate workers then ask to join it here.</p>`; return; }
  const sel = host.dataset.sel || evKey(mine[0]), ev = mine.find((e) => evKey(e) === sel) || mine[0], key = evKey(ev), dbId = ev.dbId || (ev.name === S.ev?.name ? A.eventId : null);
  const list = await teamRequestsFor(key, dbId);
  const pend = list.filter((r) => r.status === "pending"), team = list.filter((r) => r.status === "approved"), past = list.filter((r) => r.status === "rejected" || r.status === "removed");
  const row = (r, btns) => `<div class="req"><div><b>${esc2(r.name || "Volunteer")}</b><br><small class="muted">${esc2(r.email || "")}</small></div><div class="row" style="margin:0">${btns}</div></div>`;
  host.innerHTML = `<div class="row" style="margin-top:0"><label>Event</label><select id="trEvent">${mine.map((e) => `<option value="${evKey(e)}" ${evKey(e) === key ? "selected" : ""}>${esc2(e.name)}</option>`).join("")}</select></div>
    <h4>Waiting for approval (${pend.length})</h4>${pend.length ? pend.map((r) => row(r, `<button data-dec="approved" data-uid="${r.uid}">Approve</button><button class="ghost" data-dec="rejected" data-uid="${r.uid}">Reject</button>`)).join("") : `<p class="muted small">No requests right now.</p>`}
    <h4>Gate team (${team.length})</h4>${team.length ? team.map((r) => row(r, `<button class="ghost" data-dec="removed" data-uid="${r.uid}">Remove</button>`)).join("") : `<p class="muted small">Nobody approved yet.</p>`}
    ${past.length ? `<details class="adv"><summary>Rejected or removed (${past.length})</summary>${past.map((r) => row(r, `<span class="pill ${r.status}">${STATUS_LABEL[r.status]}</span><button class="ghost" data-dec="approved" data-uid="${r.uid}">Approve after all</button>`)).join("")}</details>` : ""}`;
  document.getElementById("trEvent").onchange = (e) => { host.dataset.sel = e.target.value; renderTeamRequests(); };
  host.querySelectorAll("[data-dec]").forEach((b) => (b.onclick = () => { if (b.dataset.dec === "removed" && !confirm("Remove this person from the gate team? They can no longer scan tickets for this event.")) return; decide(key, dbId, b.dataset.uid, b.dataset.dec); }));
}
const _rTeam = renderTeam;
renderTeam = async function () {
  await _rTeam();
  const box = document.getElementById("teamBox"); if (!box || A.role !== "admin") return;
  if (!document.getElementById("teamReqs")) box.insertAdjacentHTML("afterbegin", `<h3>Gate team requests</h3><p class="muted" style="margin-top:0">Gate workers ask to join a specific event. Approve, reject or remove them per event.</p><div id="teamReqs"></div><hr class="sep">`);
  renderTeamRequests();
};
const _showGT = showTab;
showTab = function (id) { _showGT(id); if (curTab === "gate") renderJoinGate(); if (curTab === "dash" || curTab === "create") renderTeam(); };
document.querySelector("#t-dash .dashgrid")?.insertAdjacentHTML("afterend", `<div class="card" id="dashTeam"><h3>Gate team</h3><p class="muted">Approve or remove gate workers for each of your events.</p><button class="ghost" id="dashTeamGo">Manage gate team</button></div>`);
document.getElementById("dashTeamGo")?.addEventListener("click", () => { showTab("create"); setTimeout(() => document.getElementById("teamBox")?.scrollIntoView({ behavior: "smooth" }), 200); });
TIKI_TIPS.gate.unshift("New here? Pick your event and request access. The organizer approves you.");
