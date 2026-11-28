// ================= LIVE ON FUJI: two clear tools =================
// 1) Sell tickets: create a ticket sale, buy, the NFT lands in the wallet. No draw.
// 2) Run a draw: create a draw (giveaway or sold-out event), enter, draw, verify.
// An organizer can use either one, or both. Loaded last.

(function buildFuji() {
  const sec = document.getElementById("t-chain"); if (!sec) return;
  const old = sec.querySelector(".card");
  old.hidden = true; // old mixed form stays in the page (deploy still uses it) but is not shown
  const box = document.createElement("div");
  box.innerHTML = `
  <div class="card fj-head">
    <h2>Live on Avalanche Fuji</h2>
    <p class="lead">Real transactions on the blockchain. Pick what you want to do.</p>
    <div class="fj-wallet"><span id="fjWallet">Wallet not connected</span>
      <button id="fjConnect">Connect wallet</button></div>
    <p class="muted small">Contract <a target="_blank" id="fjContract"></a></p>
  </div>
  <div class="fj-two">
    <div class="card fj-card">
      <span class="fj-tag tk">Tickets</span>
      <h3>Sell tickets</h3>
      <p class="muted">Each ticket is an NFT. First come, first served, until sold out.</p>
      <label>Event name</label><input id="tkName" value="GIKI Tech Talk">
      <div class="fj-row"><div><label>Price (AVAX)</label><input id="tkPrice" type="number" step="0.001" value="0.01"></div>
        <div><label>Tickets</label><input id="tkCap" type="number" value="50"></div></div>
      <ol class="fj-steps">
        <li><button id="tkCreate">1. Create ticket sale</button></li>
        <li><button id="tkBuy" class="ghost">2. Buy a ticket</button></li>
        <li><button id="tkShow" class="ghost">3. Show the sale</button></li>
      </ol>
      <div class="fj-row small"><label>Sale #</label><input id="tkId" type="number" min="1" style="width:90px"></div>
      <div class="fj-out" id="tkOut"></div>
    </div>
    <div class="card fj-card">
      <span class="fj-tag dr">Draw</span>
      <h3>Run a draw</h3>
      <p class="muted">For giveaways, gifts or sold-out seats. Winners picked fairly. Others get their deposit back.</p>
      <label>What are you giving away?</label><input id="drName" value="2 free hoodies">
      <div class="fj-row"><div><label>Winners</label><input id="drCap" type="number" value="2"></div>
        <div><label>Entry deposit (AVAX, 0 = free)</label><input id="drPrice" type="number" step="0.001" value="0"></div></div>
      <ol class="fj-steps">
        <li><button id="drCreate">1. Create draw</button></li>
        <li><button id="drEnter" class="ghost">2. Enter</button></li>
        <li><button id="drRun" class="ghost">3. Pick winners</button></li>
        <li><button id="drShow" class="ghost">4. Show winners and check</button></li>
      </ol>
      <div class="fj-row small"><label>Draw #</label><input id="drId" type="number" min="1" style="width:90px">
        <button id="drRefund" class="linkish">Didn't win? Get deposit back</button></div>
      <div class="fj-out" id="drOut"></div>
    </div>
  </div>
  <details class="fj-adv"><summary>Advanced: deploy your own copy of the contract</summary>
    <p class="muted small">Only needed once. The site already uses a deployed contract.</p>
    <button id="fjDeploy" class="ghost">Deploy contract</button></details>
  <ul id="fjLog" class="fj-log"></ul>`;
  sec.appendChild(box);
  document.getElementById("fjDeploy").onclick = () => document.getElementById("cDeploy").click();
})();

const fj = { art: null, c: null, me: null };
const fjEsc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fjShort = (a) => a ? a.slice(0, 6) + "…" + a.slice(-4) : "";
const fjTx = (h) => `<a target="_blank" href="https://testnet.snowtrace.io/tx/${h}">${fjShort(h)}</a>`;
const fjOut = (id, html) => { document.getElementById(id).innerHTML = html; };
function fjErr(e) {
  const m = e?.shortMessage || e?.reason || e?.message || String(e);
  if (/user rejected|4001|ACTION_REJECTED/i.test(m)) return "You cancelled it in your wallet. Nothing was sent.";
  if (/insufficient funds/i.test(m)) return "Not enough test AVAX in this wallet. Get some from the faucet.";
  const r = m.match(/reverted.*?"([^"]+)"/); return fjEsc(r ? r[1] : m);
}
function paintFujiHead() {
  const a = document.getElementById("fjContract"); if (!a) return;
  a.textContent = fjShort(CONTRACT_ADDRESS); a.href = `https://testnet.snowtrace.io/address/${CONTRACT_ADDRESS}`;
  document.getElementById("fjWallet").innerHTML = fj.me ? `Connected <b class="mono">${fjShort(fj.me)}</b> on Fuji` : "Wallet not connected";
  document.getElementById("fjConnect").textContent = fj.me ? "Switch wallet" : "Connect wallet";
}
async function fjContract() {
  if (!window.ethereum) throw new Error("No wallet found. Install Core Wallet or MetaMask.");
  if (!fj.art) fj.art = await (await fetch("TicketALot.json")).json();
  await window.ethereum.request({ method: "eth_requestAccounts" });
  try { await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: FUJI.chainId }] }); }
  catch { await window.ethereum.request({ method: "wallet_addEthereumChain", params: [FUJI] }); }
  const signer = await new ethers.BrowserProvider(window.ethereum).getSigner();
  fj.me = await signer.getAddress(); fj.c = new ethers.Contract(CONTRACT_ADDRESS, fj.art.abi, signer);
  paintFujiHead(); return fj.c;
}
async function fjSend(label, out, fn) {
  try {
    const c = await fjContract();
    fjOut(out, `<p class="muted">Confirm <b>${label}</b> in your wallet…</p>`);
    const t = await fn(c); fjOut(out, `<p class="muted">${label}: waiting for the blockchain… ${fjTx(t.hash)}</p>`);
    const r = await t.wait();
    document.getElementById("fjLog").insertAdjacentHTML("afterbegin", `<li>${label} · ${fjTx(r.hash)}</li>`);
    return { c, r };
  } catch (e) { fjOut(out, `<p class="bad">${fjErr(e)}</p>`); return null; }
}
const fjId = (r, c) => { for (const l of r.logs) { try { const p = c.interface.parseLog(l); if (p?.name === "EventCreated") return Number(p.args[0]); } catch {} } return null; };
const fjToken = (r, c) => { for (const l of r.logs) { try { const p = c.interface.parseLog(l); if (p?.name === "Transfer") return Number(p.args[2]); } catch {} } return null; };

document.getElementById("fjConnect").onclick = async () => {
  try { if (fj.me && typeof switchWallet === "function") await switchWallet(); await fjContract(); }
  catch (e) { toast(fjErr(e), true); }
};

// ---------- Sell tickets ----------
document.getElementById("tkCreate").onclick = async () => {
  const name = document.getElementById("tkName").value.trim() || "My event";
  const price = ethers.parseEther(String(+document.getElementById("tkPrice").value || 0));
  const cap = Math.max(1, +document.getElementById("tkCap").value || 1);
  const close = Math.floor(Date.now() / 1000) + 7 * 86400;
  const res = await fjSend("Create ticket sale", "tkOut", (c) =>
    c.createEventV3(name.slice(0, 60), cap, price, 11000, close, ethers.ZeroHash, 1, 10000, true, close));
  if (!res) return;
  const id = fjId(res.r, res.c); document.getElementById("tkId").value = id;
  fjOut("tkOut", `<p class="ok">Sale #${id} is live: ${cap} tickets at ${ethers.formatEther(price)} AVAX. ${fjTx(res.r.hash)}</p><p class="muted small">Next: press <b>Buy a ticket</b>, from this wallet or any other.</p>`);
};
document.getElementById("tkBuy").onclick = async () => {
  const id = +document.getElementById("tkId").value; if (!id) return fjOut("tkOut", `<p class="bad">Create a sale first, or type its number in Sale #.</p>`);
  let price; try { price = (await (await fjContract()).events(id)).price; } catch (e) { return fjOut("tkOut", `<p class="bad">${fjErr(e)}</p>`); }
  const res = await fjSend("Buy ticket", "tkOut", (c) => c.buyTicket(id, { value: price }));
  if (!res) return;
  const tok = fjToken(res.r, res.c);
  fjOut("tkOut", `<p class="ok">Ticket #${tok} is now an NFT in your wallet. ${fjTx(res.r.hash)}</p>
    <p class="muted small"><a target="_blank" href="https://testnet.snowtrace.io/nft/${CONTRACT_ADDRESS}/${tok}">See the NFT on Snowtrace</a>. It can be resold only up to 110% of the price, and scanned once at the gate.</p>`);
};
document.getElementById("tkShow").onclick = async () => {
  const id = +document.getElementById("tkId").value; if (!id) return fjOut("tkOut", `<p class="bad">Type a sale number in Sale #.</p>`);
  try { const c = await fjContract(), e = await c.events(id);
    fjOut("tkOut", `<p><b>${fjEsc(e.name)}</b> · ${ethers.formatEther(e.price)} AVAX · <b>${e.issued} of ${e.capacity}</b> sold</p><p class="muted small">Organizer ${fjShort(e.organizer)}. Money is held by the contract until the event starts.</p>`);
  } catch (e) { fjOut("tkOut", `<p class="bad">${fjErr(e)}</p>`); }
};

// ---------- Run a draw ----------
const fjSeedKey = (id) => `ticketalot_seed_${CONTRACT_ADDRESS}_${id}`;
document.getElementById("drCreate").onclick = async () => {
  const name = document.getElementById("drName").value.trim() || "Giveaway";
  const price = ethers.parseEther(String(+document.getElementById("drPrice").value || 0));
  const cap = Math.max(1, +document.getElementById("drCap").value || 1);
  const seed = ethers.hexlify(ethers.randomBytes(32)), close = Math.floor(Date.now() / 1000) + 7 * 86400;
  const res = await fjSend("Create draw", "drOut", (c) =>
    c.createEventV3(name.slice(0, 60), cap, price, 11000, close, ethers.keccak256(seed), 0, 10000, true, close));
  if (!res) return;
  const id = fjId(res.r, res.c); document.getElementById("drId").value = id;
  try { localStorage.setItem(fjSeedKey(id), seed); } catch {}
  fjOut("drOut", `<p class="ok">Draw #${id} is open: ${cap} winner${cap > 1 ? "s" : ""}. ${fjTx(res.r.hash)}</p><p class="muted small">A sealed secret was saved on the blockchain now, so the result can't be changed later. Next: <b>Enter</b> from one or more wallets.</p>`);
};
document.getElementById("drEnter").onclick = async () => {
  const id = +document.getElementById("drId").value; if (!id) return fjOut("drOut", `<p class="bad">Create a draw first, or type its number in Draw #.</p>`);
  let price; try { price = (await (await fjContract()).events(id)).price; } catch (e) { return fjOut("drOut", `<p class="bad">${fjErr(e)}</p>`); }
  const res = await fjSend("Enter draw", "drOut", (c) => c.register(id, { value: price }));
  if (res) { const n = (await res.c.getEntrants(id)).length; fjOut("drOut", `<p class="ok">You're in. ${n} entr${n === 1 ? "y" : "ies"} so far. ${fjTx(res.r.hash)}</p><p class="muted small">Switch wallet to add more entries, then press <b>Pick winners</b>.</p>`); }
};
document.getElementById("drRun").onclick = async () => {
  const id = +document.getElementById("drId").value; if (!id) return fjOut("drOut", `<p class="bad">Type a draw number in Draw #.</p>`);
  let seed = null; try { seed = localStorage.getItem(fjSeedKey(id)); } catch {}
  if (!seed) return fjOut("drOut", `<p class="bad">Only the organizer can pick winners, from the browser that created draw #${id}.</p>`);
  const res = await fjSend("Pick winners", "drOut", (c) => c.draw(id, seed));
  if (res) document.getElementById("drShow").click();
};
document.getElementById("drShow").onclick = async () => {
  const id = +document.getElementById("drId").value; if (!id) return fjOut("drOut", `<p class="bad">Type a draw number in Draw #.</p>`);
  try {
    const c = await fjContract(), e = await c.events(id), ents = await c.getEntrants(id);
    if (Number(e.phase) !== 1) return fjOut("drOut", `<p><b>${fjEsc(e.name)}</b> · ${ents.length} entr${ents.length === 1 ? "y" : "ies"} · winners not picked yet.</p>`);
    const order = await c.getOrder(id), winners = order.slice(0, Number(e.capacity));
    const sealed = ethers.keccak256(e.seed) === e.seedCommit;
    fjOut("drOut", `<p><b>${fjEsc(e.name)}</b> · ${ents.length} entr${ents.length === 1 ? "y" : "ies"}</p>
      <p class="ok">Winners: ${winners.map((w) => `<b class="mono">${fjShort(w)}</b>${fj.me && w.toLowerCase() === fj.me.toLowerCase() ? " (you!)" : ""}`).join(", ") || "none"}</p>
      <p class="${sealed ? "ok" : "bad"}">${sealed ? "Fair: the secret revealed now matches the one sealed before anyone entered." : "Warning: the secret does not match."}</p>
      <p class="muted small">Each winner got an NFT ticket. Everyone else can press <b>Get deposit back</b>.</p>`);
  } catch (e) { fjOut("drOut", `<p class="bad">${fjErr(e)}</p>`); }
};
document.getElementById("drRefund").onclick = async () => {
  const id = +document.getElementById("drId").value; if (!id) return fjOut("drOut", `<p class="bad">Type a draw number in Draw #.</p>`);
  const res = await fjSend("Get deposit back", "drOut", (c) => c.claimRefund(id));
  if (res) fjOut("drOut", `<p class="ok">Deposit returned to your wallet. ${fjTx(res.r.hash)}</p>`);
};

paintFujiHead();
if (window.ethereum) window.ethereum.request({ method: "eth_accounts" }).then((a) => { if (a?.[0]) { fj.me = a[0]; paintFujiHead(); } }).catch(() => {});

// ================= MY TICKETS: what I own, what I'm reselling, what I've used =================
const DEMO_MINE = [
  { demo: true, id: 101, ev: 0, state: "own" },
  { demo: true, id: 214, ev: 2, state: "resale", listPrice: 0.55 },
  { demo: true, id: 87, ev: 1, state: "used" },
];
async function myChainTickets(addr) {
  const c = await contractFor(), n = Number(await c.nextTokenId()), out = [];
  const ids = []; for (let i = 1; i < n && i <= 300; i++) ids.push(i);
  const rows = await Promise.all(ids.map(async (id) => { try { const o = await c.ownerOf(id); if (o.toLowerCase() !== addr.toLowerCase()) return null; return { id, t: await c.tickets(id) }; } catch { return null; } }));
  const names = {};
  for (const r of rows.filter(Boolean)) {
    const eid = Number(r.t.eventId); if (!(eid in names)) { const e = await c.events(eid); names[eid] = { name: e.name, price: e.price, cap: e.maxResaleBps }; }
    out.push({ id: r.id, eventId: eid, name: names[eid].name, price: names[eid].price, capBps: names[eid].cap,
      state: r.t.used ? "used" : r.t.listPrice > 0n ? "resale" : "own", listPrice: r.t.listPrice });
  }
  return out;
}
function myTicketCard(t) {
  const ev = t.demo ? EVENTS[t.ev] : { name: t.name, kind: "NFT ticket", color: "#8fe3b0" };
  const label = { own: "Valid · works once at the gate", resale: `Listed for resale · ${t.demo ? t.listPrice : ethers.formatEther(t.listPrice)} AVAX`, used: "Used at the gate" }[t.state];
  const actions = t.demo ? "" : t.state === "own"
    ? `<button class="ghost" data-mt="sell" data-id="${t.id}">Resell</button><button class="ghost" data-mt="gift" data-id="${t.id}">Gift</button><a class="btnlink" target="_blank" href="https://testnet.snowtrace.io/nft/${CONTRACT_ADDRESS}/${t.id}">View NFT</a>`
    : `<a class="btnlink" target="_blank" href="https://testnet.snowtrace.io/nft/${CONTRACT_ADDRESS}/${t.id}">View NFT</a>`;
  return `<div class="mt-card ${t.state}">${coverHTML(ev, "banner")}<div class="mt-body">
    <b>${fjEsc(ev.name)}</b><span class="muted small">Ticket #${t.id}${t.demo ? " · demo" : " · on Avalanche"}</span>
    <span class="mt-state">${label}</span><div class="row">${actions}</div></div></div>`;
}
async function renderMyTickets() {
  const body = document.getElementById("attendBody"); if (!body) return;
  let box = document.getElementById("myWallet");
  if (!box) { box = document.createElement("div"); box.id = "myWallet"; box.className = "card"; body.before(box); }
  const addr = fj.me || getMe().wallet;
  const groups = (list) => ["own", "resale", "used"].map((s) => {
    const items = list.filter((t) => t.state === s); if (!items.length) return "";
    return `<h3>${{ own: "Tickets I own", resale: "On resale", used: "Used" }[s]} <span class="muted">${items.length}</span></h3><div class="mt-grid">${items.map(myTicketCard).join("")}</div>`;
  }).join("");
  box.innerHTML = `<h2>My tickets</h2><p class="muted">${addr ? `Wallet ${fjShort(addr)} · loading your tickets from Avalanche…` : "Connect a wallet to see your real tickets. Below is demo data."}</p><div id="mtChain"></div>
    <details ${addr ? "" : "open"}><summary>Demo tickets</summary>${groups(DEMO_MINE)}</details>`;
  if (!addr) return;
  try {
    const mine = await myChainTickets(addr);
    box.querySelector("p.muted").textContent = `Wallet ${fjShort(addr)} · ${mine.length} ticket${mine.length === 1 ? "" : "s"} on Avalanche`;
    box.querySelector("#mtChain").innerHTML = mine.length ? groups(mine) : `<p class="muted">No tickets in this wallet yet. Buy one on Events or on Live on Fuji.</p>`;
    box.querySelectorAll("[data-mt]").forEach((b) => (b.onclick = () => myTicketAction(b.dataset.mt, +b.dataset.id, mine.find((t) => t.id === +b.dataset.id))));
  } catch (e) { box.querySelector("#mtChain").innerHTML = `<p class="bad">Couldn't load tickets: ${fjErr(e)}</p>`; }
}
async function myTicketAction(kind, id, t) {
  try {
    const c = await fjContract();
    if (kind === "sell") {
      const cap = Number(ethers.formatEther(t.price * BigInt(t.capBps) / 10000n));
      const p = prompt(`Resale price in AVAX (max ${cap}, set by the organizer):`, String(cap)); if (!p) return;
      toast("Confirm in your wallet…"); await (await c.listForResale(id, ethers.parseEther(p))).wait(); toast("Listed for resale");
    } else {
      const to = prompt("Friend's wallet address (0x…):"); if (!to) return;
      if (!ethers.isAddress(to)) return toast("That isn't a wallet address", true);
      toast("Confirm in your wallet…"); await (await c.giftTicket(id, to)).wait(); toast("Ticket gifted");
    }
    renderMyTickets();
  } catch (e) { toast(fjErr(e), true); }
}
const _raMT = renderAttend; renderAttend = function () { _raMT(); renderMyTickets(); };
