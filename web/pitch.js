// ================= POSITIONING: an NFT ticketing platform on Avalanche; the fair draw is one feature =================
// Also: URL safety for images supplied by organizers, and Home in every persona's menu. Loaded last.

// ---------- security: only allow safe image URLs (organizers supply covers and logos) ----------
function safeImg(u) {
  if (typeof u !== "string") return "";
  if (/^https:\/\/[^\s"'()<>\\]+$/.test(u)) return u;
  if (/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(u)) return u;
  return "";
}
const _cover = coverHTML;
coverHTML = function (ev, extra) { return _cover({ ...ev, img: safeImg(ev.img) || undefined }, extra); };
const safeColor = (c) => (/^#[0-9a-fA-F]{3,8}$/.test(c || "") ? c : "#e84142");
const cleanEvents = () => EVENTS.forEach((e) => { e.color = safeColor(e.color); if (e.img) e.img = safeImg(e.img) || undefined; if (e.org?.logo) e.org.logo = safeImg(e.org.logo) || initialsLogo(e.org.name || "?", "#e84142"); });
const _rxP = renderExplore; renderExplore = function () { cleanEvents(); _rxP(); };

// ---------- tickets first: most events sell NFT tickets directly; hot events use the fair draw ----------
EVENTS.forEach((e) => { if (!e.saleMode) e.saleMode = (e.entered || 0) > e.capacity * 3 ? "draw" : "direct"; });
document.getElementById("agentGo").addEventListener("click", () => setTimeout(() => {
  if (!S.ev) return; const txt = document.getElementById("agentInput").value.toLowerCase();
  S.ev.saleMode = /draw|lottery|raffle|giveaway|high demand/.test(txt) ? "draw" : "direct"; renderEditor(); render();
}, 0));
const _rAP = renderAttend;
renderAttend = function () {
  _rAP();
  if (!S.ev || (S.ev.saleMode || "draw") === "draw") return;
  const b = document.getElementById("aEnter"); if (b) b.textContent = "Get my NFT ticket";
  document.querySelectorAll("#attendBody .cost span").forEach((s) => { if (/Deposit/.test(s.textContent)) s.textContent = "Ticket price"; });
  document.querySelectorAll("#attendBody .track div").forEach((d, i) => { d.textContent = ["1. Get ticket", "2. Ticket in your wallet", "3. Scan at the gate"][i] || d.textContent; });
  const p = document.querySelector("#attendBody .card > p"); if (p && /draw happens|Entering costs/.test(p.innerHTML)) p.innerHTML = `Your ticket is an <b>NFT on Avalanche</b>: it lives in your wallet, can't be copied, and works once at the gate.`;
};
const _rxP2 = renderExplore;
renderExplore = function () {
  _rxP2();
  document.querySelectorAll("#evGrid .flip").forEach((f) => {
    const ev = EVENTS[+f.querySelector("[data-ev]")?.dataset.ev]; const tag = f.querySelector(".front .tag"); if (!ev || !tag || tag.dataset.m) return;
    tag.dataset.m = 1; tag.textContent = ev.saleMode === "draw" ? "Fair draw" : "NFT ticket";
  });
};

// ---------- Home in every persona's menu ----------
Object.keys(MODE_NAV).forEach((k) => { if (!MODE_NAV[k].includes("home")) MODE_NAV[k].unshift("home"); });
setMode(MODE);

// ---------- Homepage: crypto-first pitch, what's unique, hackathon rules met ----------
const CONTRACT_LINK = `https://testnet.snowtrace.io/address/${CONTRACT_ADDRESS}`;
const home = document.getElementById("t-home"), heroEl = home?.querySelector(".hero");
if (heroEl) {
  const h1 = heroEl.querySelector("h1"); h1.innerHTML = `Tickets you truly <span>own</span>.`; h1.removeAttribute("data-urhtml"); delete h1.dataset.enhtml;
  const sub = [...heroEl.children].find((x) => x.tagName === "P");
  if (sub) { sub.textContent = "Ticket-a-Lot is an NFT ticketing platform on Avalanche. Sell tickets that can't be faked or scalped, check people in once, get paid by smart contract, and switch on a fair draw when demand is too high."; sub.dataset.en = sub.textContent; sub.removeAttribute("data-ur"); }
  h1.insertAdjacentHTML("beforebegin", `<div class="chainpills"><span><span class="live-dot"></span>Live on Avalanche Fuji</span><span>NFT tickets (ERC-721)</span><span>Smart-contract payments</span></div>`);
}
const pitch = `
<section class="pitch">
  <div class="card chaincard">
    <h2>Why on Avalanche, and not a normal ticket site?</h2>
    <p class="lead">A normal site keeps tickets in its own database: they can be screenshotted, resold at any price, and refunds depend on someone answering emails. Here the rules live in a smart contract that nobody can quietly change.</p>
    <div class="why3">
      <div><b>Your ticket is an NFT</b><span>It sits in your wallet, not in our database. One owner, can't be copied or photoshopped.</span></div>
      <div><b>Scalping blocked by code</b><span>Tickets only move through the contract, at or below the organizer's resale cap.</span></div>
      <div><b>One scan, one entry</b><span>Check-in is written on-chain, so the same ticket can't get in twice.</span></div>
      <div><b>Money held by the contract</b><span>Refunds, cancellations and payouts follow fixed rules. If an organizer disappears, buyers can still take their money back.</span></div>
      <div><b>Fair draw when it's sold out</b><span>For hot events, a provably fair draw replaces the queue race. Anyone can re-check the result.</span></div>
      <div><b>Fast and cheap</b><span>Avalanche confirms in about 2 seconds for a fraction of a cent, so it works for a Rs 500 workshop seat.</span></div>
    </div>
  </div>
  <div class="grid2">
    <div class="card"><h3>Two ways to give out tickets</h3>
      <div class="modecards"><div><b>NFT tickets</b><span>Buy instantly until sold out, one per wallet. For most events.</span></div>
      <div><b>Fair draw</b><span>Everyone enters, a verifiable random draw picks winners, the rest are refunded. For sold-out events, drops and giveaways.</span></div></div>
      <p class="muted small">Both include capped resale, gifting, refund policies, waitlists and QR check-in.</p></div>
    <div class="card"><h3>What makes it different</h3>
      <ul class="ticks"><li>Real ownership: tickets are NFTs in the attendee's wallet</li><li>Rules enforced by a smart contract, not by trust</li><li>Fair draw with public proof, a feature most platforms lack</li><li>AI sets up events in one sentence and flags bots</li><li>Works without crypto knowledge: email sign-up, Urdu, rupee prices</li></ul>
      <button class="ghost" data-go="why">Full comparison with other ticketing</button></div>
  </div>
  <div class="card hackcard">
    <h3>BASECAMP 2026 requirements</h3>
    <div class="reqs">
      <div class="ok"><b>Working smart contract on Avalanche Fuji</b><span>Live at <a target="_blank" href="${CONTRACT_LINK}" class="mono">${CONTRACT_ADDRESS.slice(0, 10)}…${CONTRACT_ADDRESS.slice(-6)}</a></span></div>
      <div class="ok"><b>Track: NFTs & Digital Ownership</b><span>Every ticket is an ERC-721 NFT the attendee owns.</span></div>
      <div class="ok"><b>Also: AI & Agentic AI, Payments & Fintech</b><span>AI event setup and bot detection; payments, refunds and payouts by contract.</span></div>
      <div class="ok"><b>Open source and live</b><span><a target="_blank" href="https://github.com/Saadia-Asghar/Ticketlot">GitHub</a> · <a href="#chain">Live on Fuji page</a></span></div>
    </div>
  </div>
</section>`;
const howCard = home?.querySelector(".how");
if (howCard) howCard.insertAdjacentHTML("beforebegin", pitch); else heroEl?.insertAdjacentHTML("afterend", pitch);
home?.querySelectorAll(".pitch [data-go]").forEach((b) => (b.onclick = () => showTab(b.dataset.go)));
const pcAtt = home?.querySelector('.pcard[data-go="attend"] small'); if (pcAtt) pcAtt.textContent = "NFT tickets in your wallet, or enter a fair draw";
const pcOrg = home?.querySelector('.pcard[data-go="create"] small'); if (pcOrg) pcOrg.textContent = "Sell NFT tickets or run a fair draw";
if (typeof FLOWS !== "undefined") {
  FLOWS.attendee.steps[2] = ["Ticket or draw", "Most events: instant NFT ticket. Sold out: a fair draw.", FLOWS.attendee.steps[2][2]];
  FLOWS.organizer.steps[1] = ["Tickets or draw", "Sell NFT tickets, or switch on a fair draw for hot events.", FLOWS.organizer.steps[1][2]];
  renderFlows({ organizer: "organizer", volunteer: "volunteer" }[MODE] || "attendee");
}
document.title = "Ticket-a-Lot · NFT tickets on Avalanche";
