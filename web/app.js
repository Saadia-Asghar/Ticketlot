// ================= CONFIG =================
// After deploying contracts/TicketALot.sol on Fuji via Remix, paste the address here.
let CONTRACT_ADDRESS = (window.TAL_CONFIG || {}).CONTRACT_ADDRESS || "0x760888773371AdA445Daca58C8DC1b115A30f879"; // live on Fuji
try { CONTRACT_ADDRESS = CONTRACT_ADDRESS || localStorage.getItem("ticketalot_contract") || ""; } catch {}
const FUJI = { chainId: "0xa869", chainName: "Avalanche Fuji C-Chain", nativeCurrency: { name: "AVAX", symbol: "AVAX", decimals: 18 },
  rpcUrls: ["https://avalanche-fuji-c-chain-rpc.publicnode.com", "https://api.avax-test.network/ext/bc/C/rpc"], blockExplorerUrls: ["https://testnet.snowtrace.io"] };
// Example rate for showing rupee amounts. Fuji AVAX is free test money; update this to the live mainnet rate before a demo.
const AVAX_PKR = Number((window.TAL_CONFIG || {}).AVAX_PKR) || 5000;
const pkr = (avax) => `<span class="pkr">≈ Rs ${Math.round(avax * AVAX_PKR).toLocaleString("en-PK")}</span>`;
let LANG = "en"; try { LANG = localStorage.getItem("ticketalot_lang") || "en"; } catch {}
const T = (en, ur) => (LANG === "ur" ? `<span class="ur">${ur}</span>` : en);
const ABI = [
  "function createEvent(string name,uint32 capacity,uint96 price,uint16 maxResaleBps,uint64 regDeadline,bytes32 seedCommit) returns (uint256)",
  "function register(uint256 id) payable",
  "function flag(uint256 id,address user,string reason)",
  "function draw(uint256 id,bytes32 seed)",
  "function claimRefund(uint256 id)",
  "function checkIn(uint256 tokenId,uint256 deadline,bytes holderSig)",
  "function listForResale(uint256 tokenId,uint256 price)",
  "function eventCount() view returns (uint256)",
  "function events(uint256) view returns (address organizer,string name,uint32 capacity,uint96 price,uint16 maxResaleBps,uint64 regDeadline,bytes32 seedCommit,bytes32 seed,bytes32 randomness,uint8 phase,uint32 issued,uint32 waitlistCursor,uint256 proceeds)",
  "function getEntrants(uint256 id) view returns (address[])",
  "function getOrder(uint256 id) view returns (address[])",
];

const { ethers } = window;
const $ = (s) => document.querySelector(s);
const short = (a) => a.slice(0, 6) + "…" + a.slice(-4);
const toast = (msg, bad) => { const t = $("#toast"); t.textContent = msg; t.className = "show" + (bad ? " bad" : ""); clearTimeout(t._h); t._h = setTimeout(() => (t.className = ""), 3200); };
const log = (msg) => { const li = document.createElement("li"); li.innerHTML = `<span>${new Date().toLocaleTimeString()}</span> ${msg}`; $("#log").prepend(li); };

// ================= STATE (demo mode) =================
const S = { ev: null, entrants: [], drawn: null, tickets: [], me: null };

// ================= AI AGENT =================
// Rule-based agent (works offline at the venue). Swap parseIntent()/scoreRisk() for an LLM call when you have a key.
function parseIntent(text) {
  const t = text.toLowerCase();
  const num = (re, d) => { const m = t.match(re); return m ? parseFloat(m[1]) : d; };
  const kind = /workshop|class|course/.test(t) ? "Workshop seats" : /merch|drop|sneaker|hoodie/.test(t) ? "Product drop" : /vip|meet/.test(t) ? "VIP experience" : /giveaway|sponsor/.test(t) ? "Sponsor giveaway" : "Event tickets";
  const nameM = text.match(/["“](.+?)["”]/) || text.match(/^([^,.]+)/);
  return {
    name: (nameM ? nameM[1] : "TicketALot Event").trim().slice(0, 60),
    kind,
    capacity: Math.max(1, Math.round(num(/(\d+)\s*(?:seats|tickets|spots|slots|items|units|winners|places)/, 20))),
    price: num(/([\d.]+)\s*avax/, 0.1),
    maxResalePct: Math.max(100, num(/resale[^\d]*(\d+)\s*%/, num(/(\d+)\s*%\s*(?:max|cap)/, 110))),
    minutes: num(/(\d+)\s*(?:min|minute)/, num(/(\d+)\s*h(?:our)?s?/, 0) * 60 || 10),
  };
}

function scoreRisk(list) {
  const norm = (m) => m.replace(/\+.*@/, "@");
  const emailCount = {}, fundCount = {};
  list.forEach((e) => { emailCount[norm(e.email)] = (emailCount[norm(e.email)] || 0) + 1; fundCount[e.fundedFrom] = (fundCount[e.fundedFrom] || 0) + 1; });
  const sorted = [...list].sort((a, b) => a.ts - b.ts);
  list.forEach((e) => {
    if (e.manual) return; // organizer decision wins over agent
    const r = []; let s = 0;
    if (/mailinator|tempmail|10minute|guerrilla/.test(e.email)) { s += 35; r.push("disposable email"); }
    if (emailCount[norm(e.email)] > 1) { s += 30; r.push("email alias reused"); }
    if (e.walletAgeDays < 2) { s += 20; r.push("wallet < 2 days old"); }
    if (fundCount[e.fundedFrom] >= 4) { s += 30; r.push(`funded by shared wallet ${short(e.fundedFrom)}`); }
    const i = sorted.indexOf(e), near = sorted.filter((x, k) => Math.abs(k - i) <= 3 && Math.abs(x.ts - e.ts) < 400).length;
    if (near >= 4) { s += 15; r.push("burst signup (<0.4s apart)"); }
    if (/bot|user\d{3,}/i.test(e.name)) { s += 15; r.push("generated-looking name"); }
    e.risk = Math.min(100, s); e.reasons = r; e.flagged = e.risk >= 50;
  });
}

// ================= SIMULATION =================
const FIRST = ["Ayesha", "Hamza", "Zara", "Ali", "Fatima", "Usman", "Hira", "Bilal", "Sana", "Omar", "Maryam", "Saad", "Noor", "Taha", "Iqra", "Ahmed", "Laiba", "Hassan", "Amna", "Zain"];
const randAddr = () => ethers.getAddress(ethers.hexlify(ethers.randomBytes(20)));
function genEntrants(n) {
  const out = [], botFunder = randAddr(), base = Date.now();
  for (let i = 0; i < n; i++) {
    const bot = Math.random() < 0.18;
    const nm = bot ? `user${1000 + i}` : FIRST[i % FIRST.length] + " " + String.fromCharCode(65 + (i % 26)) + ".";
    out.push({
      addr: randAddr(), name: nm,
      email: bot ? (Math.random() < 0.5 ? `scalp+${i}@gmail.com` : `x${i}@mailinator.com`) : nm.split(" ")[0].toLowerCase() + i + "@giki.edu.pk",
      ts: bot ? base + 5000 + i * 90 : base + Math.random() * 600000,
      walletAgeDays: bot ? Math.random() * 1.5 : 10 + Math.random() * 700,
      fundedFrom: bot ? botFunder : randAddr(),
    });
  }
  return out;
}

// Exactly mirrors TicketALot.draw() on-chain.
function runDraw(seed, prevrandao, entrants, capacity) {
  const randomness = ethers.solidityPackedKeccak256(["bytes32", "uint256"], [seed, prevrandao]);
  const o = entrants.filter((e) => !e.flagged).map((e) => e.addr);
  for (let i = o.length; i > 1; i--) {
    const j = Number(BigInt(ethers.solidityPackedKeccak256(["bytes32", "uint256"], [randomness, i - 1])) % BigInt(i));
    [o[i - 1], o[j]] = [o[j], o[i - 1]];
  }
  return { randomness, order: o, winners: o.slice(0, capacity), waitlist: o.slice(capacity) };
}

// ================= UI: ORGANIZER =================
$("#agentGo").onclick = () => {
  const p = parseIntent($("#agentInput").value);
  const seed = ethers.hexlify(ethers.randomBytes(32));
  S.ev = { ...p, seed, commit: ethers.keccak256(seed) };
  S.entrants = []; S.drawn = null; S.tickets = [];
  $("#agentOut").innerHTML = `
    <div class="card hl"><b>Agent:</b> I set this up as a <b>${p.kind}</b> allocation.
    <table class="kv">
      <tr><td>Name</td><td>${p.name}</td></tr><tr><td>Capacity</td><td>${p.capacity}</td></tr>
      <tr><td>Deposit / face value</td><td>${p.price} AVAX</td></tr><tr><td>Resale cap</td><td>${p.maxResalePct}% (${(p.price * p.maxResalePct / 100).toFixed(3)} AVAX)</td></tr>
      <tr><td>Registration window</td><td>${p.minutes} min</td></tr>
      <tr><td>Seed commitment</td><td class="mono">${S.ev.commit}</td></tr>
    </table>
    <p class="muted">The seed stays secret until the draw. Its hash is published now, so the organizer can't change it later.</p></div>`;
  log(`Event <b>${p.name}</b> created · commit ${short(S.ev.commit)}`);
  render(); toast("Event configured by the agent");
};

$("#simReg").onclick = () => {
  if (!S.ev) return toast("Create an event first", true);
  if (S.drawn) return toast("Draw already done", true);
  const n = +$("#simN").value || 60;
  S.entrants.push(...genEntrants(n));
  scoreRisk(S.entrants);
  log(`${n} wallets registered (deposit ${S.ev.price} AVAX each, one entry per wallet). Agent flagged ${S.entrants.filter((e) => e.flagged).length} total.`);
  render();
};

$("#selfReg").onclick = () => {
  if (!S.ev || S.drawn) return toast("No open event", true);
  if (S.entrants.some((e) => e.me)) return toast("One entry per wallet: you are already registered", true);
  S.me = S.me || randAddr();
  S.entrants.push({ addr: S.me, name: "You", email: "you@giki.edu.pk", ts: Date.now() - 1e6, walletAgeDays: 400, fundedFrom: randAddr(), me: true });
  scoreRisk(S.entrants); render(); log(`You registered as ${short(S.me)}`); toast("You're in the draw");
};

$("#drawBtn").onclick = () => {
  if (!S.ev || !S.entrants.length) return toast("Need an event with registrants", true);
  if (S.drawn) return toast("Already drawn", true);
  const prevrandao = ethers.hexlify(ethers.randomBytes(32));
  const r = runDraw(S.ev.seed, prevrandao, S.entrants, S.ev.capacity);
  S.drawn = { ...r, prevrandao, cursor: r.winners.length, nextId: r.winners.length + 1 };
  S.tickets = r.winners.map((a, i) => ({ id: i + 1, owner: a, used: false, list: 0 }));
  $("#vSeed").value = S.ev.seed; $("#vRandao").value = prevrandao; $("#vCommit").value = S.ev.commit;
  log(`Draw: seed revealed, ${r.winners.length} NFT tickets minted, ${r.waitlist.length} on waitlist, ${S.entrants.filter((e) => e.flagged).length} flagged wallets refunded`);
  render(); toast("Draw complete. See Results.");
  showTab("results");
};

// ================= UI: RENDER =================
const isMe = (a) => (a === S.me ? " <b>(you)</b>" : "");
function render() {
  const ev = S.ev, E = S.entrants, elig = E.filter((e) => !e.flagged).length;
  $("#stats").innerHTML = ev ? [
    ["Capacity", ev.capacity], ["Registered", E.length], ["Flagged", E.length - elig],
    ["Win odds", elig ? Math.min(100, (ev.capacity / elig) * 100).toFixed(0) + "%" : "—"],
    ["In escrow", (E.length * ev.price).toFixed(2) + " AVAX"],
  ].map(([k, v]) => `<div class="stat"><div>${v}</div><small>${k}</small></div>`).join("") : "";

  $("#regTable").innerHTML = E.length ? `<tr><th>Wallet</th><th>Name</th><th>Email</th><th>Risk</th><th>Agent reasoning</th><th>Flag</th></tr>` +
    [...E].sort((a, b) => b.risk - a.risk).map((e) => `<tr class="${e.flagged ? "flag" : ""}">
      <td class="mono">${short(e.addr)}${isMe(e.addr)}</td><td>${e.name}</td><td>${e.email}</td>
      <td><span class="risk" style="--r:${e.risk}">${e.risk}</span></td><td class="muted">${e.reasons.join(", ") || "—"}</td>
      <td><input type="checkbox" data-a="${e.addr}" ${e.flagged ? "checked" : ""} ${S.drawn ? "disabled" : ""}></td></tr>`).join("")
    : `<tr><td class="muted">No entries yet. Click “Add test crowd” or “Enter the draw myself”.</td></tr>`;
  document.querySelectorAll("#regTable input[type=checkbox]").forEach((c) => c.onchange = () => {
    const e = E.find((x) => x.addr === c.dataset.a); e.flagged = c.checked; e.manual = true;
    log(`${c.checked ? "Organizer confirmed flag" : "Organizer cleared flag"} on ${short(e.addr)}${e.reasons.length ? " (" + e.reasons[0] + ")" : ""}`); render();
  });

  const d = S.drawn;
  $("#results").innerHTML = !d ? `<p class="muted">No draw yet. Entries are in, so you can run it now.</p><p><button onclick=\"document.querySelector('#drawBtn').click()\">Run the fair draw now</button></p>` : `
    <div class="grid3">
      <div class="card"><h3>Winners (${d.winners.length})</h3><ol>${d.winners.map((a) => `<li class="mono">${short(a)}${isMe(a)}</li>`).join("")}</ol></div>
      <div class="card"><h3>Waitlist (${d.waitlist.length})</h3><ol>${d.waitlist.map((a, i) => `<li class="mono ${i + d.winners.length < d.cursor ? "promoted" : ""}">${short(a)}${isMe(a)}</li>`).join("")}</ol></div>
      <div class="card"><h3>Refunds</h3><p>${E.length - d.winners.length} wallets can claim <b>${ev.price} AVAX</b> back from escrow.</p>
      <p class="muted">That includes ${E.length - elig} flagged wallets: flagged entrants are refunded, never charged.</p></div>
    </div>`;

  $("#tickets").innerHTML = !S.tickets.length ? `<p class="muted">No tickets yet. They appear here right after the draw.</p>` : S.tickets.map((t) => `
    <div class="ticket ${t.used ? "used" : ""} ${t.owner === S.me ? "mine" : ""}">
      <div class="qr" id="qr${t.id}"></div>
      <div><b>${ev.name}</b><br><span class="mono">NFT #${t.id} · ${short(t.owner)}</span>${isMe(t.owner)}<br>
      <small>${t.used ? "Checked in" : t.list ? `Listed ${t.list} AVAX` : "Valid · non-transferable"}</small>
      <div class="row"><button data-scan="${t.id}">Scan at gate</button><button data-list="${t.id}" class="ghost">Resell</button><button data-ret="${t.id}" class="ghost">Return</button></div></div>
    </div>`).join("");
  S.tickets.forEach((t) => { const el = $("#qr" + t.id); if (el && window.QRCode) new QRCode(el, { text: `ticketalot:demo:${t.id}:${t.owner}`, width: 84, height: 84 }); });
  document.querySelectorAll("[data-scan]").forEach((b) => b.onclick = () => scan(+b.dataset.scan));
  document.querySelectorAll("[data-list]").forEach((b) => b.onclick = () => resell(+b.dataset.list));
  document.querySelectorAll("[data-ret]").forEach((b) => b.onclick = () => returnTicket(+b.dataset.ret));
}

function scan(id) {
  const t = S.tickets.find((x) => x.id === id);
  if (t.used) { log(`Gate: ticket #${id} rejected (already used)`); return toast(`Ticket #${id} already used. Entry denied.`, true); }
  t.used = true; t.list = 0; log(`Gate: ticket #${id} checked in`); toast(`Ticket #${id} is valid. Welcome!`); render();
}
function resell(id) {
  const t = S.tickets.find((x) => x.id === id), cap = S.ev.price * S.ev.maxResalePct / 100;
  if (t.used) return toast("Used tickets can't be resold", true);
  const p = parseFloat(prompt(`List ticket #${id} for how many AVAX? (cap ${cap.toFixed(3)})`, (S.ev.price * 3).toFixed(2)));
  if (!p) return;
  if (p > cap + 1e-9) { log(`Resale of #${id} at ${p} AVAX rejected by contract (cap ${cap.toFixed(3)})`); return toast(`Rejected: above the ${S.ev.maxResalePct}% resale cap`, true); }
  t.list = p; log(`Ticket #${id} listed at ${p} AVAX`); render();
}
function returnTicket(id) {
  const i = S.tickets.findIndex((x) => x.id === id), t = S.tickets[i], d = S.drawn;
  if (t.used) return toast("Already used", true);
  S.tickets.splice(i, 1); log(`Ticket #${id} returned and burned; ${short(t.owner)} refunded ${S.ev.price} AVAX`);
  const next = d.order[d.cursor];
  if (next) { d.cursor++; const nid = d.nextId++; S.tickets.push({ id: nid, owner: next, used: false, list: 0 }); log(`Waitlist: ${short(next)} promoted, NFT #${nid} minted`); toast(`Waitlist #1 promoted`); }
  render();
}

// ================= VERIFY =================
$("#verifyBtn").onclick = () => {
  const seed = $("#vSeed").value.trim(), randao = $("#vRandao").value.trim(), commit = $("#vCommit").value.trim();
  const out = $("#verifyOut");
  if (!/^0x[0-9a-fA-F]{64}$/.test(seed)) { out.innerHTML = "<p>This draw hasn't been run yet, so there is nothing to check. Come back after the organizer runs it.</p>"; return; }
  try {
    const okCommit = ethers.keccak256(seed) === commit.toLowerCase();
    let html = `<p>${okCommit ? "" : ""} The revealed secret ${okCommit ? "matches" : "does NOT match"} the fingerprint published before anyone signed up, so the organizer could not change it.</p>`;
    if (S.drawn) {
      const r = runDraw(seed, randao, S.entrants, S.ev.capacity);
      const same = r.winners.join() === S.drawn.winners.join();
      html += `<p>${same ? "" : ""} Your browser redid the draw on its own and got ${same ? "exactly the same" : "a DIFFERENT"} ${r.winners.length} winners.</p><p class="mono muted">randomness = ${r.randomness}</p>`;
    }
    out.innerHTML = html;
  } catch (e) { out.innerHTML = `<p>${e.message}</p>`; }
};

// ================= CHAIN MODE (Fuji) =================
let contract;
$("#cDeploy").onclick = async () => {
  if (!window.ethereum) return toast("Install Core Wallet (core.app) first", true);
  try {
    if (!contract && $("#connect").textContent.startsWith("Connect")) await $("#connect").onclick();
    const art = await (await fetch("TicketALot.json")).json();
    const signer = await new ethers.BrowserProvider(window.ethereum).getSigner();
    const me = await signer.getAddress(), bal = await signer.provider.getBalance(me);
    if (bal < ethers.parseEther("0.05")) return toast(`This wallet (${me.slice(0, 6)}…${me.slice(-4)}) has no test AVAX. In Core, switch to the account that has AVAX, or get free AVAX from the faucet.`, true);
    toast("Confirm the deployment in your wallet…");
    const c = await new ethers.ContractFactory(art.abi, art.bytecode, signer).deploy();
    $("#chainInfo").innerHTML += `<br>Deploying… tx <a target="_blank" href="https://testnet.snowtrace.io/tx/${c.deploymentTransaction().hash}">${short(c.deploymentTransaction().hash)}</a>`;
    await c.waitForDeployment();
    CONTRACT_ADDRESS = await c.getAddress();
    try { localStorage.setItem("ticketalot_contract", CONTRACT_ADDRESS); } catch {}
    contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, signer);
    $("#chainInfo").innerHTML += `<br>Deployed at <a target="_blank" href="https://testnet.snowtrace.io/address/${CONTRACT_ADDRESS}"><span class="mono">${CONTRACT_ADDRESS}</span></a>`;
    toast("TicketALot deployed on Fuji!");
  } catch (e) { toast(e.shortMessage || e.message, true); }
};
$("#connect").onclick = async () => {
  if (!window.ethereum) return toast("Install Core Wallet (core.app) or MetaMask", true);
  try {
    await window.ethereum.request({ method: "eth_requestAccounts" });
    try { await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: FUJI.chainId }] }); }
    catch { await window.ethereum.request({ method: "wallet_addEthereumChain", params: [FUJI] }); }
    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const addr = await signer.getAddress(), bal = ethers.formatEther(await provider.getBalance(addr));
    $("#connect").textContent = short(addr);
    $("#chainInfo").innerHTML = `Connected <b class="mono">${addr}</b> on Fuji · ${(+bal).toFixed(3)} AVAX`;
    if (CONTRACT_ADDRESS) { contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, signer); $("#chainInfo").innerHTML += `<br>Contract <a target="_blank" href="https://testnet.snowtrace.io/address/${CONTRACT_ADDRESS}">${short(CONTRACT_ADDRESS)}</a> · ${await contract.eventCount()} events`; }
    else $("#chainInfo").innerHTML += `<br><span class="warn">No contract address set yet. Use Deploy below.</span>`;
  } catch (e) { toast(e.shortMessage || e.message, true); }
};
const need = () => { if (!contract) { toast("Connect a wallet and set CONTRACT_ADDRESS first", true); return false; } return true; };
const tx = async (label, fn) => { try { const t = await fn(); toast(label + ": pending…"); const r = await t.wait(); $("#chainLog").innerHTML = `<li>${label} <a target="_blank" href="https://testnet.snowtrace.io/tx/${r.hash}">${short(r.hash)}</a></li>` + $("#chainLog").innerHTML; return r; } catch (e) { toast(e.shortMessage || e.reason || e.message, true); } };

$("#cCreate").onclick = async () => {
  if (!need()) return;
  const p = parseIntent($("#agentInput").value), seed = ethers.hexlify(ethers.randomBytes(32));
  const r = await tx("createEvent", () => contract.createEvent(p.name, p.capacity, ethers.parseEther(String(p.price)), Math.round(p.maxResalePct * 100), Math.floor(Date.now() / 1000) + p.minutes * 60, ethers.keccak256(seed)));
  if (r) { const id = await contract.eventCount(); try { localStorage.setItem(`ticketalot_seed_${CONTRACT_ADDRESS}_${id}`, seed); } catch {} $("#cId").value = id; $("#cSeed").value = seed; toast(`Event #${id} created. Keep the seed safe for the draw.`); }
};
$("#cReg").onclick = async () => { if (!need()) return; const e = await contract.events($("#cId").value); await tx("register", () => contract.register($("#cId").value, { value: e.price })); };
$("#cDraw").onclick = async () => {
  if (!need()) return; const id = $("#cId").value;
  let seed = $("#cSeed").value.trim(); try { seed = seed || localStorage.getItem(`ticketalot_seed_${CONTRACT_ADDRESS}_${id}`); } catch {}
  if (!seed) return toast("Paste the seed for this event", true);
  await tx("draw", () => contract.draw(id, seed));
};
$("#cRefund").onclick = async () => { if (need()) await tx("claimRefund", () => contract.claimRefund($("#cId").value)); };
$("#cView").onclick = async () => {
  if (!need()) return; const id = $("#cId").value, e = await contract.events(id);
  const order = await contract.getOrder(id), ents = await contract.getEntrants(id);
  const drawn = Number(e.phase) === 1, ok = drawn && ethers.keccak256(e.seed) === e.seedCommit;
  $("#chainView").innerHTML = `<b>${esc2(e.name)}</b> · cap ${e.capacity} · ${ethers.formatEther(e.price)} AVAX · ${ents.length} registered · ${drawn ? "Drawn" : "Registration open"}<br>
    commit <span class="mono">${e.seedCommit}</span><br>${drawn ? `${ok ? "" : ""} seed matches commitment · randomness <span class="mono">${e.randomness}</span><br>Winners: ${order.slice(0, Number(e.capacity)).map(short).join(", ") || "—"}` : ""}`;
};

// ================= TABS =================
let curTab = "create";
function showTab(id) { curTab = id; document.querySelectorAll("main > section").forEach((s) => (s.hidden = s.id !== "t-" + id)); guide(); window.scrollTo({ top: 0, behavior: "smooth" }); }
document.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => showTab(b.dataset.go)));
document.querySelectorAll("[data-preset]").forEach((b) => (b.onclick = () => { $("#agentInput").value = b.dataset.preset; $("#agentGo").click(); }));

// ================= GUIDE: always tells the user the next step =================
let verified = false;
function guide() {
  const myTicket = S.tickets.find((t) => t.owner === S.me);
  const g = !S.ev ? { step: 1, t: "<b>Step 1: describe what you're giving away.</b><br><span class='muted'>Pick an example or type your own.</span>", b: "Set it up for me", go: "create", act: () => $("#agentGo").click() }
    : !S.entrants.length ? { step: 2, t: "<b>Step 2: get people to sign up.</b><br><span class='muted'>Add a test crowd and watch the AI catch the bots.</span>", b: "Add test crowd", go: "entries", act: () => { $("#simReg").click(); if (!S.me) $("#selfReg").click(); } }
    : !S.drawn ? { step: 2, t: `<b>Step 3: run the fair draw.</b><br><span class='muted'>${S.entrants.filter((e) => e.flagged).length} flagged. Untick anyone real first.</span>`, b: "Run the fair draw", go: "entries", act: () => $("#drawBtn").click() }
    : curTab !== "tickets" && !verified && curTab !== "verify" ? { step: 3, t: `<b>The draw is done!</b> ${myTicket ? "<span class='warn'>You won a ticket.</span>" : S.me ? "You're on the waitlist this time." : ""}<br><span class='muted'>Next: tickets and the gate.</span>`, b: "See tickets", go: "results", act: () => showTab("tickets") }
    : !verified ? { step: 4, t: "<b>Step 5: prove the draw was fair.</b><br><span class='muted'>Re-run it and get the same winners.</span>", b: "Check fairness", go: "tickets", act: () => { showTab("verify"); $("#verifyBtn").click(); } }
    : { step: 6, t: "<b>All done. The draw was verified as fair.</b><br><span class='muted'>Now try it on Avalanche Fuji.</span>", b: "Go live on Fuji", go: "verify", act: () => showTab("chain") };
  $("#guideTxt").innerHTML = g.t; $("#guideBtn").textContent = g.b; $("#guideBtn").onclick = g.act;
  const map = { create: 1, entries: 2, results: 3, tickets: 4, verify: 5 };
  document.querySelectorAll(".step").forEach((s) => { const n = map[s.dataset.go]; s.classList.toggle("done", n < g.step || (n === 5 && verified)); s.classList.toggle("on", s.dataset.go === curTab); });
}
const _render = render;
render = function () { _render(); guide(); };
$("#verifyBtn").addEventListener("click", () => { verified = !!S.drawn; guide(); });
// ================= PERSONA PAGES (from RESEARCH.md) =================
const ORG = ["create", "entries", "results", "tickets"];
const _showTab = showTab;
showTab = function (id) {
  _showTab(id);
  $("#orgChrome").hidden = !ORG.includes(id);
  document.querySelectorAll(".topnav button").forEach((b) => b.classList.toggle("on", b.dataset.go === id || (b.dataset.go === "create" && ORG.includes(id))));
  if (location.hash !== "#" + id) history.replaceState(null, "", "#" + id);
  if (id === "attend") renderAttend();
  if (id === "gate") renderGate();
  if (id === "wallet") renderWallet();
  renderFlow(id);
};

// ================= GUIDED FLOW: every page has Back / Next =================
const FLOW = [
  ["home", "Welcome", "What Ticket-Lot does"],
  ["why", "Why it's better", "Compared with other ticketing"],
  ["explore", "Browse events", "Find a draw to enter"],
  ["wallet", "Set up wallet", "Get ready to take part"],
  ["create", "Create the event", "Organizer describes the drop"],
  ["entries", "Collect entries", "People enter, AI flags bots"],
  ["attend", "Your entry", "See it as an attendee"],
  ["results", "Draw results", "Winners and waitlist"],
  ["tickets", "Tickets", "QR tickets, resale, returns"],
  ["gate", "Entry gate", "Check people in"],
  ["verify", "Check fairness", "Prove the draw was fair"],
  ["chain", "Go live", "Run it on Avalanche Fuji"],
];
function renderFlow(id) {
  const i = FLOW.findIndex((f) => f[0] === id), p = FLOW[i - 1], n = FLOW[i + 1];
  $("#flowNav").innerHTML = (p ? `<button class="ghost" data-flow="${p[0]}"><small>Back</small>${p[1]}</button>` : "") +
    (n ? `<button class="nx" data-flow="${n[0]}"><small>Next: step ${i + 2} of ${FLOW.length}</small>${n[1]}</button>` : `<button class="nx" data-flow="home"><small>Finished</small>Back to start</button>`);
  document.querySelectorAll("[data-flow]").forEach((b) => (b.onclick = () => showTab(b.dataset.flow)));
  document.querySelectorAll(".flowpos").forEach((e) => e.remove());
  const sec = $("#t-" + id);
  if (sec && i >= 0) sec.insertAdjacentHTML("afterbegin", `<div class="flowpos">Step ${i + 1} of ${FLOW.length} · ${FLOW[i][2]}</div>`);
}

// ================= WALLET WALKTHROUGH (RESEARCH.md F5, F7) =================
const W = { quiz: false, addr: null, chain: null, bal: 0 };
try { W.quiz = localStorage.getItem("ticketalot_quiz") === "1"; } catch {}
async function readWallet() {
  if (!window.ethereum) return;
  try {
    const accs = await window.ethereum.request({ method: "eth_accounts" });
    W.addr = accs[0] || null;
    W.chain = await window.ethereum.request({ method: "eth_chainId" });
    W.bal = W.addr ? Number(ethers.formatEther(await window.ethereum.request({ method: "eth_getBalance", params: [W.addr, "latest"] }))) : 0;
  } catch {}
}
async function renderWallet() {
  await readWallet();
  const has = !!window.ethereum, onFuji = !!W.addr && W.chain === FUJI.chainId, funded = onFuji && W.bal > 0;
  const done = [has, W.quiz, onFuji, funded, funded && W.quiz];
  const cur = done.indexOf(false);
  const steps = [
    ["Install Core Wallet", has ? "Wallet found in this browser." : "Avalanche's official wallet. Add it to Chrome, then reload.",
      has ? "" : `<a href="https://core.app" target="_blank"><button>Get Core Wallet </button></a> <button class="ghost" onclick="location.reload()">I installed it, check again</button>`],
    ["Keep your recovery phrase safe", W.quiz ? "Golden rule: never type it into a website." : "Write the secret words on paper. Quick check:<br><b>A site asks for your phrase to claim a free ticket. You…</b>",
      W.quiz ? "" : `<button class="ghost" id="q1">Type it in</button> <button class="ghost" id="q2">Close the site, it's a scam</button>`],
    ["Connect and switch to Fuji", onFuji ? `Connected as <span class="mono">${short(W.addr)}</span> on Fuji.` : W.addr ? "Wrong network. One tap switches you." : "Shares your address, not your money.",
      onFuji ? "" : `<button id="wConnect">${W.addr ? "Switch to Fuji" : "Connect wallet"}</button>`],
    ["Get free test AVAX", funded ? `You have ${W.bal.toFixed(3)} test AVAX.` : "Free practice money. Paste your address into the faucet.",
      funded ? "" : `<a href="https://build.avax.network/console/primary-network/faucet" target="_blank"><button>Open faucet </button></a> ${W.addr ? `<button class="ghost" id="wCopy">Copy my address</button>` : ""} <button class="ghost" id="wRe">Check again</button>`],
    ["You're ready!", done[4] ? "All set. Check the amount before every Confirm." : "Finish the steps above.",
      done[4] ? `<button data-go3="attend">Enter a draw</button> <button class="ghost" data-go3="chain">Use the live contract</button>` : ""],
  ];
  $("#wSteps").innerHTML = steps.map(([t, p, a], i) => `<div class="wstep ${done[i] ? "done" : i === cur ? "now" : "later"}"><div class="n">${done[i] ? `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>` : i + 1}</div><div><b>${t}</b><p>${p}</p><div class="row">${i === cur || i === 1 || i === 4 ? a : ""}</div></div></div>`).join("");
  const q1 = $("#q1"), q2 = $("#q2");
  if (q1) q1.onclick = () => toast("No! Anyone with your phrase can take everything. Never type it into a site.", true);
  if (q2) q2.onclick = () => { W.quiz = true; try { localStorage.setItem("ticketalot_quiz", "1"); } catch {} toast("Correct. Nobody legitimate ever needs your phrase."); renderWallet(); };
  const c = $("#wConnect"); if (c) c.onclick = async () => { await $("#connect").onclick(); renderWallet(); };
  const cp = $("#wCopy"); if (cp) cp.onclick = () => { navigator.clipboard?.writeText(W.addr); toast("Address copied. Paste it in the faucet."); };
  const re = $("#wRe"); if (re) re.onclick = renderWallet;
  document.querySelectorAll("[data-go3]").forEach((b) => (b.onclick = () => showTab(b.dataset.go3)));
}
if (window.ethereum?.on) { window.ethereum.on("accountsChanged", () => curTab === "wallet" && renderWallet()); window.ethereum.on("chainChanged", () => curTab === "wallet" && renderWallet()); }
const sample = () => { $("#agentInput").value = '"GIKI Avalanche Tech Talk", 20 seats, 0.1 AVAX, resale max 110%, closes in 10 min'; $("#agentGo").click(); $("#simReg").click(); };

function renderAttend() {
  const ev = S.ev, me = S.entrants.find((e) => e.me), d = S.drawn;
  if (!ev) { $("#attendBody").innerHTML = `<div class="card empty"><h2>No open draws right now</h2><p>When an organizer opens one, it shows up here.</p><button id="aSample">Load a sample event to try it</button></div>`; $("#aSample").onclick = () => { sample(); showTab("attend"); }; return; }
  const myT = S.tickets.find((t) => t.owner === S.me), wpos = d && S.me ? d.order.indexOf(S.me) - d.cursor + 1 : 0;
  const stage = !me ? 0 : !d ? 1 : 2;
  const result = !me ? "" : !d ? "" : me.flagged ? "flag" : myT ? "won" : S.myRefunded ? "refunded" : wpos > 0 ? "wait" : "lost";
  const steps = ["Enter", "Wait for the draw", result === "won" ? "You won" : result === "wait" ? `Waitlist #${wpos}` : result === "refunded" ? "Refunded" : "Result"];
  const msg = {
    "": stage === 0 ? `Entering costs a <b>${ev.price} AVAX deposit</b>. If you don't win, you get all of it back. Entering early doesn't help: everyone in the window has the same chance.` : `You're in! The draw happens when entries close. <b>Your odds right now: ${Math.min(100, Math.round(ev.capacity / Math.max(1, S.entrants.filter((e) => !e.flagged).length) * 100))}%</b>. Nothing to do until then.`,
    won: `<b>${T("You got a ticket!", "مبارک ہو، آپ کو ٹکٹ مل گیا!")}</b> Show this QR code at the gate. Can't go? Return it for a full refund and it goes to the next person waiting.`,
    wait: `Not this time, but you're <b>#${wpos} on the waitlist</b>. If a winner returns their ticket, it's yours automatically. Or take your deposit back now.`,
    lost: `Not this time. Your <b>${ev.price} AVAX</b> deposit is waiting for you.`,
    refunded: `Your ${ev.price} AVAX deposit was returned.`,
    flag: `Your entry was flagged as suspicious, so it wasn't in the draw. Your deposit is refundable. If this is a mistake, contact the organizer.`,
  }[result];
  $("#attendBody").innerHTML = `<div class="card">
    ${coverHTML(ev, "banner")}<small class="muted">${esc2(ev.kind)}${ev.date ? " · " + esc2(ev.date) : ""}${ev.venue ? " · " + esc2(ev.venue) : ""}</small><h2>${esc2(ev.name)}</h2>${ev.tagline ? `<p class="muted">${esc2(ev.tagline)}</p>` : ""}
    <span class="badge" title="The organizer's wallet created this event on-chain. Fake events can't show this.">Verified organizer · ${short(S.orgAddr || (S.orgAddr = randAddr()))}</span>
    <p class="muted">${ev.capacity} spots · ${S.entrants.length} people entered · resale capped at ${ev.maxResalePct}% of the price</p>
    <div class="track">${steps.map((s, i) => `<div class="${i < stage || (i === 2 && d && me) ? "done" : i === stage ? "now" : ""}">${i + 1}. ${s}</div>`).join("")}</div>
    <p>${msg}</p>
    ${["wait", "lost", "refunded"].includes(result) ? `<p><a href="#verify">Why didn't I win? See proof that the draw was random</a></p>` : ""}
    ${myT ? `<div class="myticket"><div class="qr" id="myqr"></div><div><b>Ticket #${myT.id}</b><br><span class="muted">${myT.used ? "Already used at the gate" : "Valid. Works once at the gate."}</span></div></div>` : ""}
    ${stage === 0 && !d ? `
    <div class="cost"><div><span>${T("Deposit (refunded if you don't win)", "ڈپازٹ (نہ جیتنے پر واپس)")}</span><b>${ev.price} AVAX${pkr(ev.price)}</b></div><div><span>${T("Network fee", "نیٹ ورک فیس")}</span><b>~0.001 AVAX${pkr(0.001)}</b></div><div><span>${T("Platform fee", "پلیٹ فارم فیس")}</span><b>0 (beta)</b></div><div class="tot"><span>${T("Total today", "آج کل رقم")}</span><b>${(ev.price + 0.001).toFixed(3)} AVAX${pkr(ev.price + 0.001)}</b></div></div>
    <div class="enter">
      <div><label>${T("Your name", "آپ کا نام")}</label><input type="text" id="aName" placeholder="e.g. Hira Khan" autocomplete="name"></div>
      <div><label>${T("Email (for your result and reminders)", "ای میل (نتیجہ اور یاددہانی کے لیے)")}</label><input type="text" id="aEmail" placeholder="you@giki.edu.pk" autocomplete="email" inputmode="email"></div>
    </div>
    <div class="row"><button id="aEnter" class="big">${T("Enter with email", "ای میل سے حصہ لیں")}</button><span class="muted">or</span><button class="ghost" id="aWallet">${T("Use my crypto wallet", "اپنا کرپٹو والیٹ استعمال کریں")}</button></div>
    <p class="muted small">No wallet? No problem. Entering with email creates a ticket wallet for you behind the scenes. You can move tickets to your own wallet any time.</p>` : ""}
    <div class="row">
      ${stage >= 1 ? `<button class="ghost" id="aCal">Add to calendar</button><button class="ghost" id="aShare">Share event</button>` : ""}
      ${result === "wait" ? `<button class="ghost" id="aNotify">${S.notify ? "We'll email you" : "Notify me if a ticket frees up"}</button>` : ""}
      ${stage === 1 ? `<button class="ghost" data-go2="create">See what's happening (organizer view)</button>` : ""}
      ${myT && !myT.used ? `<button class="ghost" id="aReturn">Can't go? Return for refund</button>` : ""}
      ${d && me && !myT && !S.myRefunded ? `<button id="aRefund">${T("Get my deposit back", "اپنی رقم واپس لیں")}</button>` : ""}
    </div></div>`;
  if (myT && window.QRCode) new QRCode($("#myqr"), { text: `ticketalot:demo:${myT.id}:${myT.owner}`, width: 140, height: 140 });
  const en = $("#aEnter"); if (en) en.onclick = () => {
    const name = $("#aName").value.trim(), email = $("#aEmail").value.trim();
    if (!name) { $("#aName").focus(); return toast("Add your name so the gate can greet you", true); }
    if (!/^\S+@\S+\.\S+$/.test(email)) { $("#aEmail").focus(); return toast("Check your email address, e.g. you@giki.edu.pk", true); }
    $("#selfReg").click(); const mine = S.entrants.find((e) => e.me); if (mine) { mine.name = name; mine.email = email; }
    toast(`You're in, ${name.split(" ")[0]}! We'll email your result to ${email}.`); renderAttend();
  };
  const aw = $("#aWallet"); if (aw) aw.onclick = () => { if (!window.ethereum) { toast("No wallet found yet. Let's set one up."); showTab("wallet"); } else { $("#selfReg").click(); renderAttend(); } };
  const cal = $("#aCal"); if (cal) cal.onclick = () => {
    const st = new Date(Date.now() + 86400000), fmt = (x) => x.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
    const ics = `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Ticket-Lot//EN\r\nBEGIN:VEVENT\r\nUID:${Date.now()}@ticketalot\r\nDTSTAMP:${fmt(new Date())}\r\nDTSTART:${fmt(st)}\r\nDTEND:${fmt(new Date(+st + 7200000))}\r\nSUMMARY:${ev.name}\r\nDESCRIPTION:${myT ? "Your ticket #" + myT.id + ". Show the QR code at the gate." : "Draw result arrives by email."}\r\nEND:VEVENT\r\nEND:VCALENDAR`;
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" })); a.download = "ticket-lot.ics"; a.click(); toast("Calendar file downloaded");
  };
  const sh = $("#aShare"); if (sh) sh.onclick = async () => { const url = location.origin + location.pathname + "#attend"; try { if (navigator.share) await navigator.share({ title: ev.name, url }); else { await navigator.clipboard.writeText(url); toast("Link copied. Paste it in your group chat."); } } catch {} };
  const nt = $("#aNotify"); if (nt) nt.onclick = () => { S.notify = true; toast("Done. You'll get an email the moment a ticket frees up."); renderAttend(); };
  const rt = $("#aReturn"); if (rt) rt.onclick = () => { if (confirm("Return your ticket? You get a full refund and it goes to the next person on the waitlist.")) { returnTicket(myT.id); S.myRefunded = true; renderAttend(); } };
  const rf = $("#aRefund"); if (rf) rf.onclick = () => { S.myRefunded = true; log(`${short(S.me)} claimed their ${ev.price} AVAX refund`); toast("Deposit returned to your wallet"); renderAttend(); };
  document.querySelectorAll("[data-go2]").forEach((b) => (b.onclick = () => showTab(b.dataset.go2)));
}

$("#chkBtn").onclick = () => {
  const id = +$("#chkId").value, t = S.tickets.find((x) => x.id === id), out = $("#chkOut");
  if (!S.ev) return (out.innerHTML = `<p class="muted">No events yet.</p>`);
  if (!t) return (out.innerHTML = `<div class="gateout bad" style="font-size:18px;padding:20px">Ticket #${id || "?"} does not exist. Don't pay for it.</div>`);
  const cap = (S.ev.price * S.ev.maxResalePct / 100).toFixed(3);
  out.innerHTML = t.used ? `<div class="gateout bad" style="font-size:18px;padding:20px">Real ticket, but it has <b>already been used</b>. Don't pay for it.</div>`
    : `<div class="gateout ok" style="font-size:18px;padding:20px">Genuine ticket for ${S.ev.name}, not used yet.</div><p class="muted">Owner: <span class="mono">${short(t.owner)}</span>. Only buy it through Ticket-Lot resale. The maximum price is <b>${cap} AVAX</b>. Anyone asking for more is breaking the rules, and the transfer would be refused.</p>`;
};

let gate = { ok: 0, bad: 0 };
function renderGate() {
  const cap = S.ev ? S.ev.capacity : 0, inside = S.tickets.filter((t) => t.used).length;
  $("#gateStats").innerHTML = !S.ev ? `<p class="muted">No event yet. Run a draw first (Organize), then check people in here.</p>` :
    `<p><b>${inside}</b> of ${cap} inside · ${gate.bad} rejected</p><div class="bar"><i style="width:${cap ? (inside / cap) * 100 : 0}%"></i></div>
     <p class="muted" style="margin-top:10px">Demo tip: valid ticket numbers are ${S.tickets.map((t) => t.id).slice(0, 8).join(", ")}${S.tickets.length > 8 ? "…" : ""}</p>`;
}
const gateCheck = () => {
  const id = +$("#gateId").value, t = S.tickets.find((x) => x.id === id), o = $("#gateOut");
  if (!t) { gate.bad++; o.className = "gateout bad"; o.innerHTML = `DENIED<br><small>Ticket #${id || "?"} doesn't exist (fake)</small>`; }
  else if (t.used) { gate.bad++; o.className = "gateout bad"; o.innerHTML = `DENIED<br><small>Ticket #${id} was already used</small>`; log(`Gate: ticket #${id} rejected (already used)`); }
  else { t.used = true; t.list = 0; gate.ok++; o.className = "gateout ok"; o.innerHTML = `WELCOME<br><small>Ticket #${id} · ${short(t.owner)}</small>`; log(`Gate: ticket #${id} checked in`); render(); }
  $("#gateId").value = ""; $("#gateId").focus(); renderGate();
};
$("#gateBtn").onclick = gateCheck;
$("#gateId").addEventListener("keydown", (e) => e.key === "Enter" && gateCheck());

document.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => showTab(b.dataset.go)));
// ================= HELP PANEL + FIRST-VISIT TOUR (RESEARCH.md round 3) =================
const HELP = {
  home: ["Welcome", ["<b>Pick who you are</b> on the cards to jump straight to your part.", "<b>Next</b> at the bottom walks you through everything in order.", "Questions? See <b>Common questions</b> at the bottom of this page."]],
  wallet: ["Wallet setup", ["You <b>don't need a wallet</b> to enter. Email works too.", "Each step turns green by itself when it's done.", "<b>Never</b> type your recovery phrase into any website, including this one."]],
  create: ["Create the event", ["Write what you're giving away in one sentence, or click an example.", "The assistant fills in seats, price, resale cap and the sign-up window.", "A secret is locked in now so the draw can't be changed later."]],
  entries: ["Collect entries", ["<b>Add test crowd</b> adds fake people, including some bots.", "Red rows were flagged by the AI. <b>Untick</b> anyone you know is real.", "When you're happy, click <b>Run the fair draw</b>."]],
  attend: ["Your entry", ["Fill in <b>name and email</b> and press Enter. That's it.", "The cost box shows the full total before you commit.", "After the draw, this page shows your result, your QR ticket or your waitlist place."]],
  results: ["Draw results", ["Winners got a ticket. Everyone else is on the waitlist in random order.", "People who didn't win can take their deposit back."]],
  tickets: ["Tickets", ["<b>Scan at gate</b> lets the holder in once.", "<b>Resell</b> is capped. Try a high price to see it refused.", "<b>Return</b> refunds the holder and promotes the next person on the waitlist."]],
  gate: ["Entry gate", ["Type or scan the ticket number and press <b>Enter</b>.", "Green means let them in. Red means stop. The reason is shown underneath.", "The bar shows how full the venue is."]],
  verify: ["Check fairness", ["Press <b>Check it now</b>. Two green checks mean the draw was fair.", "The raw numbers are under Advanced if you want to check them yourself."]],
  chain: ["Go live", ["Needs Core Wallet with free test AVAX (see Wallet setup).", "Deploy once, then create, enter and draw on the real blockchain."]],
};
const openHelp = () => { const [t, tips] = HELP[curTab] || HELP.home; $("#helpTitle").textContent = "Help: " + t; $("#helpBody").innerHTML = "<ul>" + tips.map((x) => "<li>" + x + "</li>").join("") + "</ul>"; $("#help").hidden = false; };
$("#helpBtn").onclick = () => ($("#help").hidden ? openHelp() : ($("#help").hidden = true));
$("#helpClose").onclick = () => ($("#help").hidden = true);
document.addEventListener("keydown", (e) => { if (e.key === "Escape") { $("#help").hidden = true; $("#tour").hidden = true; } });

const TOUR = [
  ["A fair draw, not a race", "Everyone who enters gets the same chance. Bots are filtered out."],
  ["Enter with just your email", "No crypto needed. Don't win? Your deposit comes back."],
  ["Follow the Next button", "Back and Next sit at the bottom of every page."],
];
let tourI = 0;
const drawTour = () => { const [t, x] = TOUR[tourI]; $("#tourStep").textContent = "Quick tour · " + (tourI + 1) + " of " + TOUR.length; $("#tourTitle").textContent = t; $("#tourText").textContent = x; $("#tourNext").textContent = tourI === TOUR.length - 1 ? "Get started" : "Next"; };
const showTour = () => { tourI = 0; drawTour(); $("#tour").hidden = false; };
const endTour = () => { $("#tour").hidden = true; try { localStorage.setItem("ticketalot_toured", "1"); } catch {} };
$("#tourNext").onclick = () => { if (++tourI >= TOUR.length) endTour(); else drawTour(); };
$("#tourSkip").onclick = endTour;
$("#tourAgain").onclick = () => { $("#help").hidden = true; showTour(); };
let toured = false; try { toured = localStorage.getItem("ticketalot_toured") === "1"; } catch {}
// first visit is handled by the onboarding in extras.js
const _sT = showTab; showTab = function (id) { _sT(id); if (!$("#help").hidden) openHelp(); };

// ================= LANGUAGE: English / Urdu (RESEARCH.md round 4) =================
function applyLang() {
  document.documentElement.lang = LANG;
  document.querySelectorAll("[data-ur]").forEach((el) => { if (el.dataset.en == null) el.dataset.en = el.textContent; el.textContent = LANG === "ur" ? el.dataset.ur : el.dataset.en; });
  document.querySelectorAll("[data-urhtml]").forEach((el) => { if (el.dataset.enhtml == null) el.dataset.enhtml = el.innerHTML; el.innerHTML = LANG === "ur" ? el.dataset.urhtml : el.dataset.enhtml; });
  $("#langBtn").textContent = LANG === "ur" ? "English" : "اردو";
  if (curTab === "attend") renderAttend();
}
$("#langBtn").onclick = () => { LANG = LANG === "ur" ? "en" : "ur"; try { localStorage.setItem("ticketalot_lang", LANG); } catch {} applyLang(); };
applyLang();

// ================= EVENTS GALLERY + CARD CUSTOMIZER =================
// readable text colour for a flat fill: ink on light tiles, white on dark ones
function inkOn(hex) { const h = String(hex || "").replace("#", ""); if (h.length !== 6) return "#1f1a33"; const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.25 ? "#1f1a33" : "#ffffff"; }
function esc2(s) { return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
const COLORS = ["#6a4be0", "#8fe3b0", "#a7d8f2", "#cdeb6e", "#f5a9d6", "#ffd166", "#ffb999", "#1f1a33"];
// Sample events so the page isn't empty. Covers are drawn with CSS unless an image is uploaded.
const EVENTS = [
  { img: "https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&q=70&auto=format&fit=crop", name: "GIKI Avalanche Tech Talk", kind: "Event tickets", capacity: 20, price: 0.1, maxResalePct: 110, minutes: 10, date: "Sat 28 Nov, 6:00 PM", venue: "GIKI Auditorium", tagline: "How Avalanche powers real apps", color: "#a7d8f2", entered: 143 },
  { img: "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=800&q=70&auto=format&fit=crop", name: "Solidity Workshop", kind: "Workshop seats", capacity: 15, price: 0.05, maxResalePct: 100, minutes: 30, date: "Sun 29 Nov, 11:00 AM", venue: "FCSE Lab 3", tagline: "Write and deploy your first contract on Fuji", color: "#8fe3b0", entered: 61 },
  { img: "https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=800&q=70&auto=format&fit=crop", name: "BASECAMP Hoodie Drop", kind: "Product drop", capacity: 30, price: 0.5, maxResalePct: 120, minutes: 15, date: "Online · closes Fri", venue: "Pickup at GIKI", tagline: "Limited-run hoodies, one per person", color: "#f5a9d6", entered: 212 },
  { img: "https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?w=800&q=70&auto=format&fit=crop", name: "Campus Music Night", kind: "Event tickets", capacity: 300, price: 0.3, maxResalePct: 110, minutes: 60, date: "Fri 4 Dec, 8:00 PM", venue: "GIKI Sports Complex", tagline: "Open-air concert with student bands", color: "#ffd166", entered: 1290 },
  { img: "https://images.unsplash.com/photo-1511578314322-379afb476865?w=800&q=70&auto=format&fit=crop", name: "Meet the Speakers", kind: "VIP experience", capacity: 5, price: 0.2, maxResalePct: 100, minutes: 60, date: "Sat 28 Nov, 1:00 PM", venue: "Faculty Club", tagline: "Lunch with the BASECAMP mentors", color: "#cdeb6e", entered: 88 },
  { img: "https://images.unsplash.com/photo-1531058020387-3be344556be6?w=800&q=70&auto=format&fit=crop", name: "Sponsor Giveaway: Hardware Wallets", kind: "Sponsor giveaway", capacity: 10, price: 0, maxResalePct: 100, minutes: 120, date: "Draw on Sat 28 Nov", venue: "Online", tagline: "Free entry, 10 winners", color: "#ffb999", entered: 534 },
];
let catFilter = "All";
function coverHTML(ev, extra = "") {
  const c = ev.color || "#6a4be0";
  const bg = ev.img ? `url(${ev.img})` : c;
  return `<div class="cover ${extra}" style="--bgc:${bg};--c:${c}"><span class="tag">${esc2(ev.kind)}</span>${extra || ev.img ? "" : `<div class="cnum" style="color:${inkOn(c)}"><b>${ev.capacity}</b><span>spots</span></div>`}</div>`;
}
function cardHTML(ev, i) {
  const odds = ev.entered ? Math.min(100, Math.round((ev.capacity / ev.entered) * 100)) : 100;
  const price = ev.price ? ev.price + " AVAX" + pkr(ev.price) : "Free";
  return `<div class="flip" data-flip style="--c:${ev.color || "#6a4be0"}"><div class="flip-in">
    <div class="face front evcard">${coverHTML(ev)}
      <div class="evbody"><b>${esc2(ev.name)}</b><span class="m">${esc2(ev.date || "Date to be announced")} · ${esc2(ev.venue || "Venue TBA")}</span>
      <div class="ft"><span class="fchip">${price}</span><span class="fchip">${odds}% odds</span></div></div></div>
    <div class="face back evcard"><div class="evbody">
      <b>${esc2(ev.name)}</b>
      <ul class="facts">
        <li><span>Spots</span><b>${ev.capacity}</b></li>
        <li><span>Entered so far</span><b>${ev.entered || 0}</b></li>
        <li><span>Your chance</span><b>${odds}%</b></li>
        <li><span>Price</span><b>${price}</b></li>
      </ul>
      <p class="m">Same chance for everyone. Money back if you don't win.</p>
      <button class="go" data-ev="${i}">Enter the draw</button>
    </div></div>
  </div></div>`;
}

function renderExplore() {
  const cats = ["All", ...new Set(EVENTS.map((e) => e.kind))];
  $("#catChips").innerHTML = `<span class="flabel">Type</span>` + cats.map((c) => `<button data-cat="${esc2(c)}" class="chip ${c === catFilter ? "on" : ""}">${esc2(c)}</button>`).join("");
  document.querySelectorAll("[data-cat]").forEach((b) => (b.onclick = () => { catFilter = b.dataset.cat; renderExplore(); }));
  $("#evGrid").innerHTML = EVENTS.map((e, i) => (catFilter === "All" || e.kind === catFilter ? cardHTML(e, i) : "")).join("");
  document.querySelectorAll("#evGrid [data-ev]").forEach((b) => (b.onclick = () => openEvent(EVENTS[+b.dataset.ev])));
}
function openEvent(e) {
  if (S.ev && S.ev.name === e.name) return showTab("attend");
  const seed = ethers.hexlify(ethers.randomBytes(32));
  S.ev = { ...e, seed, commit: ethers.keccak256(seed) }; S.entrants = []; S.drawn = null; S.tickets = []; S.myRefunded = false; S.notify = false;
  S.entrants.push(...genEntrants(Math.min(60, Math.max(10, Math.round((e.entered || 40) / 10))))); scoreRisk(S.entrants);
  render(); showTab("attend");
}

// Organizer customizer
const paintPreview = () => { $("#ePreview").innerHTML = `<div class="evgrid" style="grid-template-columns:1fr;margin-top:4px">${cardHTML({ ...S.ev, entered: S.entrants.length }, -1)}</div>`; };
function renderEditor() {
  const ev = S.ev; if (!ev) return;
  $("#cardEditor").hidden = false;
  ev.color = ev.color || COLORS[0];
  $("#eColors").innerHTML = COLORS.map((c) => `<button style="background:${c}" data-col="${c}" class="${c === ev.color ? "on" : ""}" title="${c}"></button>`).join("");
  document.querySelectorAll("[data-col]").forEach((b) => (b.onclick = () => { ev.color = b.dataset.col; renderEditor(); }));
  $("#eTag").value = ev.tagline || ""; $("#eDate").value = ev.date || ""; $("#eVenue").value = ev.venue || ""; $("#eCat").value = ev.kind;
  paintPreview();
}
[["eTag", "tagline"], ["eDate", "date"], ["eVenue", "venue"]].forEach(([id, k]) => $("#" + id).addEventListener("input", () => { S.ev[k] = $("#" + id).value.slice(0, 80); paintPreview(); }));
$("#eCat").onchange = () => { S.ev.kind = $("#eCat").value; renderEditor(); };
$("#eImg").onchange = () => {
  const f = $("#eImg").files[0]; if (!f) return;
  if (!f.type.startsWith("image/")) return toast("Pick an image file (JPG or PNG)", true);
  const img = new Image(), url = URL.createObjectURL(f);
  img.onload = () => { // shrink to 900px wide so the page stays fast
    const w = Math.min(900, img.width), c = document.createElement("canvas"); c.width = w; c.height = Math.round(img.height * (w / img.width));
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); S.ev.img = c.toDataURL("image/jpeg", 0.82); URL.revokeObjectURL(url); renderEditor(); toast("Cover image added");
  };
  img.onerror = () => toast("That image couldn't be read", true); img.src = url;
};
$("#eImgClear").onclick = () => { delete S.ev.img; $("#eImg").value = ""; renderEditor(); };
$("#ePublish").onclick = () => {
  const i = EVENTS.findIndex((e) => e.name === S.ev.name);
  const card = { name: S.ev.name, kind: S.ev.kind, capacity: S.ev.capacity, price: S.ev.price, maxResalePct: S.ev.maxResalePct, minutes: S.ev.minutes, date: S.ev.date, venue: S.ev.venue, tagline: S.ev.tagline, color: S.ev.color, img: S.ev.img, entered: S.entrants.length };
  if (i >= 0) EVENTS[i] = card; else EVENTS.unshift(card);
  toast("Published. It's now on the Events page."); log(`Event card for <b>${esc2(S.ev.name)}</b> published`);
};
$("#agentGo").addEventListener("click", () => setTimeout(renderEditor, 0));
const _exShow = showTab;
showTab = function (id) { _exShow(id); if (id === "explore") renderExplore(); if (id === "create" && S.ev) renderEditor(); };

// ================= ROUND 5: confirm-your-spot, who can enter, templates, share kit =================
const rules = () => ({ who: S.ev?.who || "all", domains: S.ev?.domains || [] });
function syncRuleInputs() {
  if (!S.ev) return;
  $("#eWho").value = S.ev.who || "all"; $("#eDomains").hidden = $("#eWho").value !== "domain";
  $("#eDomains").value = (S.ev.domains || []).join(", "); $("#eConfirm").checked = S.ev.needConfirm !== false;
}
$("#eWho").onchange = () => { S.ev.who = $("#eWho").value; $("#eDomains").hidden = S.ev.who !== "domain"; renderShare(); };
$("#eDomains").addEventListener("input", () => { S.ev.domains = $("#eDomains").value.split(/[\s,]+/).map((d) => d.replace(/^@/, "").toLowerCase()).filter(Boolean); renderShare(); });
$("#eConfirm").onchange = () => { S.ev.needConfirm = $("#eConfirm").checked; render(); };
// Block entries that don't match the rule (capture phase: runs before the normal Enter handler)
$("#attendBody").addEventListener("click", (e) => {
  if (e.target.id !== "aEnter") return;
  const r = rules(); if (r.who !== "domain" || !r.domains.length) return;
  const email = ($("#aEmail")?.value || "").trim().toLowerCase(), dom = email.split("@")[1] || "";
  if (!r.domains.some((d) => dom === d || dom.endsWith("." + d))) {
    e.stopImmediatePropagation(); e.preventDefault();
    toast(`This draw is only for ${r.domains.map((d) => "@" + d).join(", ")} emails`, true);
  }
}, true);

// Confirm-your-spot
$("#drawBtn").addEventListener("click", () => {
  if (!S.drawn) return;
  S.tickets.forEach((t) => { if (t.confirmed === undefined) t.confirmed = t.owner === S.me ? false : Math.random() < 0.7; }); // demo: most others confirm
  render();
});
function renderConfirmBar() {
  const bar = $("#confirmBar"); if (!bar) return;
  if (!S.drawn || S.ev?.needConfirm === false) { bar.innerHTML = ""; return; }
  const live = S.tickets.filter((t) => !t.used), un = live.filter((t) => !t.confirmed);
  bar.innerHTML = `<div style="flex:1"><b>${live.length - un.length} of ${live.length}</b> winners confirmed they're coming. <span class="muted">${un.length} haven't yet.</span></div>
    ${un.length ? `<button id="releaseBtn">Release ${un.length} unconfirmed to the waitlist</button>` : ""}`;
  const rb = $("#releaseBtn"); if (rb) rb.onclick = () => {
    if (!confirm(`Give ${un.length} unconfirmed tickets to the next people on the waitlist? Their holders get a full refund.`)) return;
    un.forEach((t) => returnTicket(t.id));
    S.tickets.forEach((t) => { if (t.confirmed === undefined) t.confirmed = false; });
    log(`${un.length} unconfirmed tickets released to the waitlist`); toast("Released. The new winners have been asked to confirm."); render();
  };
}
const _rA = renderAttend;
renderAttend = function () {
  _rA();
  const myT = S.tickets.find((t) => t.owner === S.me);
  if (!myT || myT.used || S.ev?.needConfirm === false) return;
  const box = document.createElement("div");
  box.className = "confirmbox" + (myT.confirmed ? "" : " wait");
  box.innerHTML = myT.confirmed
    ? `<b>You're confirmed.</b> <span class="muted">See you there. If plans change, return the ticket so someone else can go.</span>`
    : `<b>Please confirm you're coming.</b> <span class="muted">Unconfirmed tickets can be passed to the waitlist before the event.</span><div class="row"><button id="aConfirm">I'm coming</button></div>`;
  const anchor = $("#attendBody .myticket");
  if (anchor) anchor.after(box); else $("#attendBody .card")?.appendChild(box);
  const b = $("#aConfirm"); if (b) b.onclick = () => { myT.confirmed = true; log(`${short(S.me)} confirmed attendance for ticket #${myT.id}`); toast("Confirmed. Your seat is locked in."); render(); renderAttend(); };
};
const _render5 = render;
render = function () {
  _render5();
  if (S.ev?.needConfirm !== false) document.querySelectorAll(".ticket").forEach((el) => {
    const t = S.tickets.find((x) => x.id === +(el.querySelector("[data-scan]")?.dataset.scan));
    if (t && t.confirmed !== undefined && !t.used && !el.querySelector(".tconf")) el.querySelector("small")?.insertAdjacentHTML("beforeend", t.confirmed ? '<span class="tconf y">confirmed</span>' : '<span class="tconf n">not confirmed</span>');
  });
  renderConfirmBar();
};

// Templates (saved in this browser)
const TPL_KEY = "ticketalot_templates";
const loadTpls = () => { try { return JSON.parse(localStorage.getItem(TPL_KEY) || "[]"); } catch { return []; } };
function paintTpls() { $("#eTpl").innerHTML = `<option value="">Load a template…</option>` + loadTpls().map((t, i) => `<option value="${i}">${esc2(t.name)}</option>`).join(""); }
$("#eSaveTpl").onclick = () => {
  const keep = ["name", "kind", "capacity", "price", "maxResalePct", "minutes", "venue", "tagline", "color", "who", "domains", "needConfirm"];
  const t = Object.fromEntries(keep.map((k) => [k, S.ev[k]]));
  const all = loadTpls().filter((x) => x.name !== t.name); all.unshift(t);
  try { localStorage.setItem(TPL_KEY, JSON.stringify(all.slice(0, 10))); } catch {}
  paintTpls(); toast("Template saved. Load it next time from the list.");
};
$("#eTpl").onchange = () => {
  const t = loadTpls()[+$("#eTpl").value]; if (!t) return;
  const seed = ethers.hexlify(ethers.randomBytes(32));
  S.ev = { ...t, seed, commit: ethers.keccak256(seed) }; S.entrants = []; S.drawn = null; S.tickets = [];
  render(); renderEditor(); toast(`Loaded "${t.name}". A fresh secret was locked in for this draw.`);
};

// Share kit
function renderShare() {
  if (!S.ev || !$("#eShare")) return;
  const e = S.ev, url = location.origin + location.pathname + "#explore", r = rules();
  $("#eShare").value = [
    `*${e.name}*${e.tagline ? " · " + e.tagline : ""}`,
    `${e.date || "Date: TBA"}${e.venue ? " · " + e.venue : ""}`,
    `${e.capacity} spots, picked by a fair draw (no first-come rush, bots filtered).`,
    e.price ? `Deposit ${e.price} AVAX, fully refunded if you don't win.` : "Free entry.",
    r.who === "domain" && r.domains.length ? `Open to ${r.domains.map((d) => "@" + d).join(", ")} emails only.` : "",
    `Enter here: ${url}`,
  ].filter(Boolean).join("\n");
}
$("#eCopy").onclick = async () => { try { await navigator.clipboard.writeText($("#eShare").value); toast("Copied. Paste it in your group or channel."); } catch { $("#eShare").select(); toast("Press Ctrl+C to copy", true); } };
["eTag", "eDate", "eVenue"].forEach((id) => $("#" + id).addEventListener("input", renderShare));
const _rE = renderEditor;
renderEditor = function () { _rE(); syncRuleInputs(); paintTpls(); renderShare(); };

// ================= FLIP CARDS + 3D TILT =================
document.addEventListener("click", (e) => {
  const f = e.target.closest("[data-flip]"); if (!f || e.target.closest("button")) return;
  f.classList.toggle("flipped");
});
const tilt = (sel) => document.addEventListener("pointermove", (e) => {
  document.querySelectorAll(sel).forEach((el) => {
    const r = el.getBoundingClientRect(), inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!inside) { el.style.transform = ""; return; }
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(700px) rotateY(${x * 14}deg) rotateX(${-y * 14}deg) translateZ(6px)`;
  });
});
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) tilt(".pcard, .who > div");

// ================= ROLE MODES: each type of user sees only their own short path =================
const MODE_FLOW = {
  attendee:  ["home", "explore", "attend", "verify"],
  organizer: ["home", "create", "entries", "results", "tickets", "dash", "chain"],
  volunteer: ["gate"],
};
const MODE_NAV = {
  attendee:  ["home", "why", "explore", "attend", "wallet", "verify"],
  organizer: ["home", "why", "dash", "create", "gate", "verify", "chain"],
  volunteer: ["gate"],
};
const MODE_INTRO = {
  attendee: "<b>Attending:</b> pick an event, enter with your email, then check your result. That's it.",
  organizer: "<b>Organizing:</b> describe the event, collect entries, run the draw, check people in.",
  volunteer: "<b>At the gate:</b> type or scan the ticket number and press Enter. Green = let in, red = stop.",
};
const FLOW_LABEL = Object.fromEntries(FLOW.map((f) => [f[0], f])); FLOW_LABEL.dash = ["dash", "Dashboard", "Numbers, team and money"];
let MODE = "all"; try { MODE = localStorage.getItem("ticketalot_mode") || "all"; } catch {}
function setMode(m) {
  MODE = m; try { localStorage.setItem("ticketalot_mode", m); } catch {}
  document.querySelectorAll(".modes .mode").forEach((b) => b.classList.toggle("on", b.dataset.mode === m));
  const allow = MODE_NAV[m];
  document.querySelectorAll(".topnav [data-go]").forEach((b) => b.classList.toggle("hidden-by-mode", !!allow && !allow.includes(b.dataset.go)));
  renderFlow(curTab);
}
document.querySelectorAll(".modes .mode").forEach((b) => (b.onclick = () => { setMode(b.dataset.mode); const f = MODE_FLOW[b.dataset.mode]; if (f && !f.includes(curTab)) showTab(f.length > 1 ? f[1] : f[0]); }));
document.querySelectorAll("[data-setmode]").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.setmode)));
const _flowAll = renderFlow;
renderFlow = function (id) {
  const list = MODE_FLOW[MODE];
  if (!list || !list.includes(id)) { _flowAll(id); }
  else {
    const i = list.indexOf(id), p = list[i - 1], n = list[i + 1], L = (k) => (FLOW_LABEL[k] || [k, k, ""]);
    $("#flowNav").innerHTML = (p ? `<button class="ghost" data-flow="${p}"><small>Back</small>${L(p)[1]}</button>` : "") +
      (n ? `<button class="nx" data-flow="${n}"><small>Next: step ${i + 2} of ${list.length}</small>${L(n)[1]}</button>` : `<button class="nx" data-flow="${list[0]}"><small>Finished</small>Back to start</button>`);
    document.querySelectorAll("[data-flow]").forEach((b) => (b.onclick = () => showTab(b.dataset.flow)));
    document.querySelectorAll(".flowpos").forEach((e) => e.remove());
    $("#t-" + id)?.insertAdjacentHTML("afterbegin", `<div class="flowpos">Step ${i + 1} of ${list.length} · ${L(id)[2]}</div>`);
  }
  document.querySelectorAll(".modebanner").forEach((e) => e.remove());
  if (MODE_INTRO[MODE] && id !== "home") $("#t-" + id)?.insertAdjacentHTML("afterbegin", `<div class="modebanner">${MODE_INTRO[MODE]}</div>`);
};

// ================= EVENT-TYPE PRESETS: sensible defaults per kind of drop =================
const TYPE_PRESETS = {
  "Event tickets":   { tip: "<b>Event tickets:</b> resale capped at 110%, winners confirm they're coming, QR check-in at the gate.", set: { maxResalePct: 110, needConfirm: true } },
  "Workshop seats":  { tip: "<b>Workshop seats:</b> small groups, no resale, confirm attendance so empty seats go to the waitlist. Tip: limit entry to your university's email domain.", set: { maxResalePct: 100, needConfirm: true, who: "domain" } },
  "Product drop":    { tip: "<b>Product drop:</b> winners buy the item, no attendance to confirm. Resale capped at 120%. Use the Gate page as the pickup counter.", set: { maxResalePct: 120, needConfirm: false } },
  "VIP experience":  { tip: "<b>VIP experience:</b> very few spots, no resale, winners must confirm.", set: { maxResalePct: 100, needConfirm: true } },
  "Sponsor giveaway":{ tip: "<b>Sponsor giveaway:</b> free entry, no resale, winners confirm to claim. Share the proof link so everyone sees the pick was fair.", set: { price: 0, maxResalePct: 100, needConfirm: true } },
};
function showTypeTip() { const p = TYPE_PRESETS[S.ev?.kind]; $("#eTypeTip").innerHTML = p ? p.tip : ""; }
$("#eCat").addEventListener("change", () => {
  const p = TYPE_PRESETS[S.ev.kind]; if (!p) return;
  Object.assign(S.ev, p.set);
  if (p.set.who === "domain" && !(S.ev.domains || []).length) S.ev.domains = ["giki.edu.pk"];
  renderEditor(); render(); toast(`Defaults for ${S.ev.kind} applied. You can still change them.`);
});
const _rE2 = renderEditor;
renderEditor = function () { _rE2(); showTypeTip(); };
setMode(MODE);

// ================= ATTENDANCE COLLECTIBLE + LOYALTY =================
const LOYAL_KEY = "ticketalot_attended";
const attendedList = () => { try { return JSON.parse(localStorage.getItem(LOYAL_KEY) || "[]"); } catch { return []; } };
function rememberAttendance(evName) { const l = attendedList(); if (!l.includes(evName)) { l.push(evName); try { localStorage.setItem(LOYAL_KEY, JSON.stringify(l)); } catch {} } }
const _rA3 = renderAttend;
renderAttend = function () {
  _rA3();
  const myT = S.tickets.find((t) => t.owner === S.me);
  if (myT?.used) rememberAttendance(S.ev.name);
  const n = attendedList().length;
  if (!myT?.used && !n) return;
  const box = document.createElement("div"); box.className = "collect";
  box.innerHTML = (myT?.used ? `<b>Attendance collectible unlocked.</b> Ticket #${myT.id} now stays in your wallet as proof you were at <b>${esc2(S.ev.name)}</b>. It can't be used again, but it's yours to keep.<br>` : "")
    + (n ? `<span class="muted">Loyalty: you've attended <b>${n}</b> Ticket-Lot event${n > 1 ? "s" : ""}. Organizers can offer perks to returning fans.</span>` : "");
  $("#attendBody .card")?.appendChild(box);
};
const markCollectible = (fn) => () => { const id = +$("#gateId").value; const t = S.tickets.find((x) => x.id === id); const was = t?.used; fn(); if (t && !was && t.used) { if (t.owner === S.me) rememberAttendance(S.ev.name); $("#gateOut").insertAdjacentHTML("beforeend", "<br><small>Ticket is now an attendance collectible</small>"); } };
$("#gateBtn").onclick = markCollectible(gateCheck);

// ================= SHARE-CARD STUDIO =================
const SIZES = { post: [1080, 1080], story: [1080, 1920], wide: [1200, 628] };
const ST = { size: "post", tpl: "bold", color: "#6a4be0", head: "", sub: "", qr: true, mode: "event", ticket: null, img: null };
const eventUrl = () => location.origin + location.pathname + "#explore";
function openStudio(mode) {
  if (!S.ev) return toast("Create or pick an event first", true);
  const myT = S.tickets.find((t) => t.owner === S.me);
  Object.assign(ST, { mode, color: S.ev.color || "#6a4be0", ticket: mode === "going" ? myT : null });
  ST.head = mode === "going" ? "I'm going!" : S.ev.name;
  ST.sub = mode === "going" ? `Won a fair-draw ticket to ${S.ev.name}` : (S.ev.tagline || `${S.ev.capacity} spots · fair draw on Avalanche`);
  $("#stTitle").textContent = mode === "going" ? "Your 'I'm going' card" : "Event share card";
  $("#stHead").value = ST.head; $("#stSub").value = ST.sub;
  $("#stColors").innerHTML = COLORS.map((c) => `<button style="background:${c}" data-stc="${c}" class="${c === ST.color ? "on" : ""}"></button>`).join("");
  document.querySelectorAll("[data-stc]").forEach((b) => (b.onclick = () => { ST.color = b.dataset.stc; document.querySelectorAll("[data-stc]").forEach((x) => x.classList.toggle("on", x === b)); drawCard(); }));
  ST.img = null;
  if (S.ev.img) { const im = new Image(); im.crossOrigin = "anonymous"; im.onload = () => { ST.img = im; drawCard(); }; im.src = S.ev.img; }
  $("#studio").hidden = false; drawCard();
}
const seg = (id, key) => document.querySelectorAll(`#${id} button`).forEach((b) => (b.onclick = () => { ST[key] = b.dataset[key]; document.querySelectorAll(`#${id} button`).forEach((x) => x.classList.toggle("on", x === b)); drawCard(); }));
seg("stSize", "size"); seg("stTpl", "tpl");
$("#stHead").addEventListener("input", () => { ST.head = $("#stHead").value; drawCard(); });
$("#stSub").addEventListener("input", () => { ST.sub = $("#stSub").value; drawCard(); });
$("#stQR").onchange = () => { ST.qr = $("#stQR").checked; drawCard(); };
$("#stClose").onclick = () => ($("#studio").hidden = true);
$("#eStudio").onclick = () => openStudio("event");

function wrapText(ctx, text, x, y, maxW, lh, maxLines = 3) {
  const words = String(text).split(" "); let line = "", n = 0;
  for (const w of words) { const t = line ? line + " " + w : w; if (ctx.measureText(t).width > maxW && line) { ctx.fillText(line, x, y); y += lh; line = w; if (++n >= maxLines - 1) { line = words.slice(words.indexOf(w)).join(" "); break; } } else line = t; }
  ctx.fillText(line, x, y); return y + lh;
}
let qrCache = { url: "", img: null };
function qrImage(url, cb) {
  if (qrCache.url === url && qrCache.img) return cb(qrCache.img);
  const d = document.createElement("div"); new QRCode(d, { text: url, width: 240, height: 240, correctLevel: QRCode.CorrectLevel.M });
  setTimeout(() => { const c = d.querySelector("canvas"); if (!c) return; const im = new Image(); im.onload = () => { qrCache = { url, img: im }; cb(im); }; im.src = c.toDataURL(); }, 30);
}
function drawCard() {
  const [W, Hh] = SIZES[ST.size], c = $("#stCanvas"), ctx = c.getContext("2d"); c.width = W; c.height = Hh;
  const ev = S.ev, col = ST.color, s = Math.min(W, Hh) / 1080, pad = 70 * s;
  ctx.textBaseline = "top"; ctx.textAlign = "left";
  // background
  if (ST.tpl === "minimal") { ctx.fillStyle = "#f4eee2"; ctx.fillRect(0, 0, W, Hh); }
  else {
    ctx.fillStyle = col; ctx.fillRect(0, 0, W, Hh);
    if (ST.img) { ctx.globalAlpha = 0.35; const r = Math.max(W / ST.img.width, Hh / ST.img.height); ctx.drawImage(ST.img, (W - ST.img.width * r) / 2, (Hh - ST.img.height * r) / 2, ST.img.width * r, ST.img.height * r); ctx.globalAlpha = 1; const fade = ctx.createLinearGradient(0, Hh * 0.35, 0, Hh); fade.addColorStop(0, "rgba(13,13,20,0)"); fade.addColorStop(1, "rgba(13,13,20,.92)"); ctx.fillStyle = fade; ctx.fillRect(0, 0, W, Hh); }
  }
  const ink = ST.tpl === "minimal" ? "#1f1a33" : inkOn(col), soft = ST.tpl === "minimal" ? "#5b5470" : ink === "#ffffff" ? "rgba(255,255,255,.8)" : "rgba(31,26,51,.72)";
  // ticket stub frame
  if (ST.tpl === "ticket") {
    ctx.fillStyle = "rgba(255,255,255,.08)"; ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 4 * s; ctx.setLineDash([18 * s, 12 * s]);
    const fx = pad * 0.6, fy = pad * 0.6, fw = W - pad * 1.2, fh = Hh - pad * 1.2; ctx.fillRect(fx, fy, fw, fh); ctx.strokeRect(fx, fy, fw, fh); ctx.setLineDash([]);
    ctx.fillStyle = "#f4eee2"; [fy + fh * 0.62].forEach((cy) => { ctx.beginPath(); ctx.arc(fx, cy, 30 * s, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(fx + fw, cy, 30 * s, 0, 7); ctx.fill(); });
  }
  if (ST.tpl === "minimal") { ctx.fillStyle = col; ctx.fillRect(0, 0, 22 * s, Hh); }
  // brand + kind
  ctx.fillStyle = ink; ctx.font = `800 ${40 * s}px Nunito, sans-serif`; ctx.fillText("Ticket-", pad, pad); const bw = ctx.measureText("Ticket-").width;
  ctx.fillStyle = ST.tpl === "minimal" ? "#6a4be0" : ink; ctx.fillText("Lot", pad + bw, pad);
  ctx.font = `600 ${26 * s}px Nunito, sans-serif`; ctx.fillStyle = soft; ctx.fillText((ev.kind || "").toUpperCase(), pad, pad + 60 * s);
  // headline
  const isStory = ST.size === "story", headSize = (ST.size === "wide" ? 76 : isStory ? 120 : 104) * s;
  let y = ST.size === "wide" ? Hh * 0.30 : isStory ? Hh * 0.40 : Hh * 0.34;
  ctx.fillStyle = ink; ctx.font = `800 ${headSize}px Nunito, sans-serif`;
  const qrSpace = ST.qr && ST.size === "wide" ? 290 * s : 0;
  y = wrapText(ctx, ST.head || ev.name, pad, y, W - pad * 2 - qrSpace, headSize * 1.05, 3);
  ctx.font = `500 ${(ST.size === "wide" ? 32 : 40) * s}px Nunito, sans-serif`; ctx.fillStyle = soft;
  y = wrapText(ctx, ST.sub, pad, y + 14 * s, W - pad * 2 - qrSpace, 52 * s, 2);
  // facts row
  const facts = ST.mode === "going" && ST.ticket ? [`Ticket #${ST.ticket.id}`, ev.date || "", ev.venue || ""] : [ev.date || "Date TBA", ev.venue || "", ev.price ? `${ev.price} AVAX, refunded if you don't win` : "Free entry"];
  ctx.font = `600 ${28 * s}px Nunito, sans-serif`; ctx.fillStyle = ink; let fy2 = y + 26 * s;
  facts.filter(Boolean).forEach((f) => { ctx.fillText("• " + f, pad, fy2); fy2 += 42 * s; });
  // footer
  ctx.font = `600 ${26 * s}px Nunito, sans-serif`; ctx.fillStyle = soft;
  ctx.fillText(ST.mode === "going" ? "Picked by a fair, verifiable draw on Avalanche" : "Fair draw · no bots · no scalpers · on Avalanche", pad, Hh - pad - 30 * s);
  // QR
  if (ST.qr && window.QRCode) qrImage(eventUrl(), (im) => {
    const q = 220 * s, qx = W - pad - q, qy = ST.size === "wide" ? Hh * 0.30 : Hh - pad - q - 70 * s;
    ctx.fillStyle = "#fff"; ctx.fillRect(qx - 12 * s, qy - 12 * s, q + 24 * s, q + 24 * s); ctx.drawImage(im, qx, qy, q, q);
    ctx.font = `600 ${22 * s}px Nunito, sans-serif`; ctx.fillStyle = soft; ctx.textAlign = "center"; ctx.fillText("Scan to enter", qx + q / 2, qy + q + 22 * s); ctx.textAlign = "left";
  });
}
const caption = () => ST.mode === "going"
  ? `I'm going to ${S.ev.name}! I got my ticket through a fair, verifiable draw on Ticket-Lot: no bots, no scalpers. ${eventUrl()}`
  : `${S.ev.name}${S.ev.date ? " · " + S.ev.date : ""}. ${S.ev.capacity} spots, picked by a fair draw (no first-come rush, bots filtered, refunds guaranteed). Enter here: ${eventUrl()}`;
const cardBlob = () => new Promise((r) => $("#stCanvas").toBlob(r, "image/png"));
async function downloadCard() { const b = await cardBlob(); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `ticket-lot-${ST.size}.png`; a.click(); }
$("#stDownload").onclick = downloadCard;
$("#stNative").onclick = async () => {
  try {
    const file = new File([await cardBlob()], "ticket-lot.png", { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: caption(), title: S.ev.name });
    else { await downloadCard(); toast("Image downloaded. Your browser can't share files directly.", true); }
  } catch {}
};
const openShare = (u) => window.open(u, "_blank", "noopener,width=620,height=640");
const copyCaption = async () => { try { await navigator.clipboard.writeText(caption()); } catch {} };
$("#shIG").onclick = async () => { await copyCaption(); await downloadCard(); toast("Image downloaded and caption copied. Open Instagram and post it."); };
$("#shLI").onclick = async () => { await copyCaption(); await downloadCard(); openShare("https://www.linkedin.com/sharing/share-offsite/?url=" + encodeURIComponent(eventUrl())); toast("Caption copied and image downloaded. Attach the image in LinkedIn."); };
$("#shX").onclick = () => openShare("https://twitter.com/intent/tweet?text=" + encodeURIComponent(caption()));
$("#shWA").onclick = () => openShare("https://wa.me/?text=" + encodeURIComponent(caption()));
$("#shFB").onclick = () => openShare("https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(eventUrl()));
// attendee "I'm going" card button on the entry page
const _rA4 = renderAttend;
renderAttend = function () {
  _rA4();
  if (!S.ev) return;
  const myT = S.tickets.find((t) => t.owner === S.me), row = [...document.querySelectorAll("#attendBody .card .row")].pop();
  if (!row) return;
  const b = document.createElement("button"); b.className = myT ? "" : "ghost";
  b.textContent = myT ? "Make my 'I'm going' card" : "Share this event"; b.onclick = () => openStudio(myT ? "going" : "event");
  row.appendChild(b);
};
document.addEventListener("keydown", (e) => { if (e.key === "Escape") $("#studio").hidden = true; });

window.addEventListener("hashchange", () => showTab(location.hash.slice(1) || "home"));
showTab(location.hash.slice(1) || "home"); render();
