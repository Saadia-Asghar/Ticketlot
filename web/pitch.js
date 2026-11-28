// ================= PITCH: an NFT ticketing platform on Avalanche; the fair draw is one feature =================
// Loaded last (after home.js). Adds the crypto-first homepage, ticket-first defaults, and safety checks on
// organizer-supplied images and colours. Works with the light "Tiki" theme in styles.css.

// ---------- security: only allow safe image URLs and colours (organizers supply covers, logos, colours) ----------
function safeImg(u) {
  if (typeof u !== "string") return "";
  if (/^https:\/\/[^\s"'()<>\\]+$/.test(u)) return u;
  if (/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(u)) return u;
  return "";
}
const safeColor = (c) => (/^#[0-9a-fA-F]{3,8}$/.test(c || "") ? c : "#6a4be0");
const _coverP = coverHTML;
coverHTML = function (ev, extra) { return _coverP({ ...ev, img: safeImg(ev.img) || undefined, color: safeColor(ev.color) }, extra); };
const cleanEvents = () => EVENTS.forEach((e) => {
  e.color = safeColor(e.color);
  if (e.img) e.img = safeImg(e.img) || undefined;
  if (e.org?.logo) e.org.logo = safeImg(e.org.logo) || initialsLogo(e.org.name || "?", "#6a4be0");
});
const _rxP = renderExplore; renderExplore = function () { cleanEvents(); _rxP(); };

// ---------- tickets first: most events sell NFT tickets straight away; hot events use the fair draw ----------
// Sample events (not yet on Supabase or the chain): the draw is only for giveaways and events at 5x+ demand.
EVENTS.forEach((e) => { if (e.dbId || e.chainId) return; e.saleMode = /giveaway/i.test(e.kind || "") || (e.entered || 0) >= e.capacity * 5 ? "draw" : "direct"; });
document.getElementById("agentGo")?.addEventListener("click", () => setTimeout(() => {
  if (!S.ev) return;
  const txt = (document.getElementById("agentInput")?.value || "").toLowerCase();
  S.ev.saleMode = /draw|lottery|raffle|giveaway|high demand/.test(txt) ? "draw" : "direct";
  renderEditor(); render();
}, 0));
const _rAP = renderAttend;
renderAttend = function () {
  _rAP();
  if (!S.ev || (S.ev.saleMode || "draw") === "draw") return;
  const b = document.getElementById("aEnter"); if (b) b.textContent = "Get my NFT ticket";
  document.querySelectorAll("#attendBody .cost span").forEach((s) => { if (/Deposit/.test(s.textContent)) s.textContent = "Ticket price"; });
};
const _rxP2 = renderExplore;
renderExplore = function () {
  _rxP2();
  document.querySelectorAll("#evGrid .flip").forEach((f) => {
    const ev = EVENTS[+f.querySelector("[data-ev]")?.dataset.ev], tag = f.querySelector(".front .tag");
    if (ev && tag && !tag.dataset.m) { tag.dataset.m = 1; tag.textContent = ev.saleMode === "draw" ? "Fair draw" : "NFT ticket"; }
  });
};

// ---------- Homepage ----------
(function buildPitch() {
  const copy = document.querySelector("#t-home .home-copy");
  const h1 = copy?.querySelector("h1"), p = copy?.querySelector("p");
  if (h1) { h1.innerHTML = `Tickets you truly <span>own</span>.`; h1.removeAttribute("data-urhtml"); delete h1.dataset.enhtml; }
  if (p) { p.textContent = "An NFT ticketing platform on Avalanche. Sell tickets that can't be faked or scalped, check people in once, get paid by smart contract, and switch on a fair draw when demand is too high."; p.dataset.en = p.textContent; p.removeAttribute("data-ur"); }
  h1?.insertAdjacentHTML("beforebegin", `<div class="chainpills"><span><i class="dot"></i>Live on Avalanche Fuji</span><span>NFT tickets (ERC-721)</span><span>Smart-contract payments</span></div>`);
  // Tiki's tiles: tickets first, the draw is one option
  document.querySelectorAll("#t-home .stage-wrap *").forEach((el) => {
    if (el.children.length) return;
    if (/^\s*Enter a draw\s*$/i.test(el.textContent)) el.textContent = "Get tickets";
    else if (/^\s*Create a draw\s*$/i.test(el.textContent)) el.textContent = "Create an event";
  });
  const firstLink = copy?.querySelector(".home-links li button");
  if (firstLink && /fair draw works/i.test(firstLink.textContent)) firstLink.textContent = "Why NFT tickets beat normal tickets";

  const link = `https://testnet.snowtrace.io/address/${CONTRACT_ADDRESS}`;
  const pitch = `
  <section class="pitch">
    <div class="card pitch-main">
      <h2>Why on Avalanche, and not a normal ticket site?</h2>
      <p class="lead">A normal site keeps tickets in its own database: they can be screenshotted, resold at any price, and refunds depend on someone answering emails. Here the rules live in a smart contract nobody can quietly change.</p>
      <div class="why3">
        <div><b>Your ticket is an NFT</b><span>It sits in your wallet, not in our database. One owner, can't be copied or photoshopped.</span></div>
        <div><b>Scalping blocked by code</b><span>Tickets only move through the contract, at or below the organizer's resale cap.</span></div>
        <div><b>One scan, one entry</b><span>Check-in is written on-chain with a one-time code, so a screenshot or a second scan can't get in.</span></div>
        <div><b>Money held by the contract</b><span>Refunds, cancellations and payouts follow fixed rules. If an organizer disappears, buyers still get their money back.</span></div>
        <div><b>Fair draw when it's sold out</b><span>For hot events, a provably fair draw replaces the queue race. Anyone can re-check the result.</span></div>
        <div><b>Fast and cheap</b><span>Avalanche confirms in about 2 seconds for a fraction of a cent, so it works even for a Rs 500 workshop seat.</span></div>
      </div>
    </div>
    <div class="pitch-two">
      <div class="card"><h3>Two ways to give out tickets</h3>
        <div class="modecards"><div><b>NFT tickets</b><span>Buy instantly until sold out, one per wallet. For most events.</span></div>
        <div><b>Fair draw</b><span>Everyone enters, a verifiable random draw picks winners, the rest are refunded. For sold-out events, drops and giveaways.</span></div></div>
        <p class="muted small">Both include capped resale, gifting, refund policies, waitlists and QR check-in.</p></div>
      <div class="card"><h3>What makes it different</h3>
        <ul class="ticks"><li>Real ownership: tickets are NFTs in the attendee's wallet</li><li>Rules enforced by a smart contract, not by trust</li><li>A fair draw with public proof, which most platforms don't have</li><li>AI sets up events in one sentence and flags bots</li><li>No crypto knowledge needed: email sign-up, Urdu, rupee prices</li></ul>
        <button class="ghost" data-pgo="why">Full comparison with other ticketing</button></div>
    </div>
    <div class="card pitch-hack">
      <h3>BASECAMP 2026 requirements</h3>
      <div class="reqs">
        <div><b>Working smart contract on Avalanche Fuji</b><span>Live at <a target="_blank" rel="noopener" href="${link}" class="mono">${CONTRACT_ADDRESS.slice(0, 10)}…${CONTRACT_ADDRESS.slice(-6)}</a></span></div>
        <div><b>Track: NFTs & Digital Ownership</b><span>Every ticket is an ERC-721 NFT the attendee owns.</span></div>
        <div><b>Also: AI & Agentic AI, Payments & Fintech</b><span>AI event setup and bot detection; payments, refunds and payouts by contract.</span></div>
        <div><b>Open source and live</b><span><a target="_blank" rel="noopener" href="https://github.com/Saadia-Asghar/Ticketlot">GitHub</a> · <a href="#chain">Live on Fuji page</a></span></div>
      </div>
    </div>
  </section>`;
  const home = document.querySelector("#t-home .home");
  (home || document.querySelector("#t-home"))?.insertAdjacentHTML(home ? "afterend" : "beforeend", pitch);
  document.querySelectorAll("[data-pgo]").forEach((b) => (b.onclick = () => showTab(b.dataset.pgo)));
})();
document.title = "Ticket-a-Lot · NFT tickets on Avalanche";
