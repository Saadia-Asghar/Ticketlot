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

// ---------- AVAX coin: shown next to every crypto price ----------
const AVAX_COIN = `<svg class="avax" viewBox="0 0 32 32" aria-label="AVAX" role="img"><circle cx="16" cy="16" r="16" fill="#e84142"/><path d="M20.6 21.6h3.1c.6 0 .9-.6.6-1.1L19.8 13c-.3-.5-1-.5-1.3 0l-1.5 2.6c-.2.4-.2.8 0 1.2l2.4 4.2c.3.4.7.6 1.2.6zM12.2 21.6h4.3c.5 0 .9-.3 1.1-.7l.3-.6c.2-.4.2-.8 0-1.2L13.3 11c-.3-.5-1-.5-1.3 0L7.7 18.6l-.2.4c-.3.5.1 1.1.6 1.1h.1l3.9 1.5z" fill="#fff"/></svg>`;
function coinify(root) {
  root?.querySelectorAll(".evbody .ft > span:first-child, .cost b, .fbody span, .kpi b").forEach((el) => {
    if (el.dataset.coin || !/AVAX/.test(el.textContent)) return;
    el.dataset.coin = 1; el.insertAdjacentHTML("afterbegin", AVAX_COIN);
  });
}
const _rxC = renderExplore; renderExplore = function () { _rxC(); coinify(document.getElementById("t-explore")); };
const _rAC = renderAttend; renderAttend = function () { _rAC(); coinify(document.getElementById("attendBody")); };

// ---------- Wallet: never ask twice while a request is still open in Core ----------
if (window.ethereum?.request && !window.ethereum.__dedupe) {
  const raw = window.ethereum.request.bind(window.ethereum);
  let pendingAccounts = null;
  window.ethereum.request = (args) => {
    if (args?.method !== "eth_requestAccounts") return raw(args);
    if (pendingAccounts) return pendingAccounts;              // reuse the open request instead of failing
    pendingAccounts = raw(args).finally(() => { pendingAccounts = null; });
    return pendingAccounts;
  };
  window.ethereum.__dedupe = true;
}
// friendlier message for the "already pending" wallet error, wherever it comes from
new MutationObserver(() => {
  const t = document.getElementById("toast");
  if (t && /already pending/i.test(t.textContent)) t.textContent = "Core Wallet is waiting for you: click the Core icon in your browser and approve the request.";
}).observe(document.getElementById("toast"), { childList: true, characterData: true, subtree: true });

// ---------- Sign-in: wallet first, email as a quiet option ----------
function walletFirstLogin() {
  const form = document.querySelector("#t-login .welcome-form"); if (!form || form.dataset.wf) return;
  const pass = form.querySelector("#lPass"); if (!pass) return;   // signed in: account view, nothing to change
  form.dataset.wf = 1;
  // everything from the name label up to the "create account" line becomes the email option
  const parts = [...form.children].filter((el) => !el.matches("h2, .signin-demo"));
  const wallet = document.createElement("div"); wallet.className = "wallet-first";
  wallet.innerHTML = `<button class="stage-cta welcome-cta" id="wfConnect">${AVAX_COIN}<span>Connect Core Wallet</span></button>
    <p class="muted small">Your tickets live in your wallet. No password. <button class="linkish" data-pgo="wallet">New to wallets?</button></p>
    <p class="muted small" id="wfStatus"></p>`;
  const det = document.createElement("details"); det.className = "email-opt"; det.innerHTML = `<summary>Use email instead</summary>`;
  const h2 = form.querySelector("h2"); if (h2) h2.textContent = "Sign in";
  (h2 || form.firstChild).after(wallet); wallet.after(det); parts.forEach((p) => det.appendChild(p));
  wallet.querySelector("[data-pgo]").onclick = () => showTab("wallet");
  wallet.querySelector("#wfConnect").onclick = async () => {
    const st = document.getElementById("wfStatus");
    if (!window.ethereum) { st.textContent = "No wallet found in this browser. Install Core Wallet, or use email below."; return; }
    try {
      const [addr] = await window.ethereum.request({ method: "eth_requestAccounts" });
      setNoAuto(false); await toFuji();
      const me = getMe(); me.wallet = addr.toLowerCase(); saveMe(me);
      if (!A.user) { A.user = A.profile = { name: me.name || addr.slice(0, 6) + "…" + addr.slice(-4), email: me.email || "", wallet: me.wallet, role: A.role || null }; if (typeof saveDemo === "function") saveDemo(); }
      else if (A.profile) A.profile.wallet = me.wallet;
      paintUser(); st.textContent = `Connected: ${addr.slice(0, 6)}…${addr.slice(-4)}`; showTab("explore");
      toast("Wallet connected");
    } catch (e) { st.textContent = e.message || "Wallet request cancelled"; }
  };
}
const _showWF = showTab; showTab = function (id) { _showWF(id); if (curTab === "login") setTimeout(walletFirstLogin, 0); };
const _renderLoginWF = renderLogin; renderLogin = function () { _renderLoginWF(); setTimeout(walletFirstLogin, 0); };

// ---------- Homepage ----------
(function buildPitch() {
  const copy = document.querySelector("#t-home .home-copy");
  const h1 = copy?.querySelector("h1"), p = copy?.querySelector("p");
  if (h1) { h1.innerHTML = `Tickets you truly <span>own</span>.`; h1.removeAttribute("data-urhtml"); delete h1.dataset.enhtml; }
  if (p) { p.textContent = "Sell event tickets as NFTs on Avalanche, or run a fair draw. No fakes, no scalpers."; p.dataset.en = p.textContent; p.removeAttribute("data-ur"); }
  h1?.insertAdjacentHTML("beforebegin", `<div class="chainpills"><span><i class="dot"></i>Live on Avalanche Fuji</span><span>NFT tickets</span><span>${AVAX_COIN}Pay in AVAX</span></div>`);
  // Tiki's tiles: both ways in (tickets and draw), and "create an event"
  document.querySelectorAll("#t-home .stage-wrap *").forEach((el) => {
    if (el.children.length) return;
    if (/^\s*(Enter a draw|Get tickets)\s*$/i.test(el.textContent)) el.innerHTML = `Get tickets<small class="tile-sub">or enter a draw</small>`;
    else if (/^\s*Create a draw\s*$/i.test(el.textContent)) el.textContent = "Create an event";
  });
  const firstLink = copy?.querySelector(".home-links li button");
  if (firstLink && /fair draw works/i.test(firstLink.textContent)) firstLink.textContent = "Why NFT tickets beat normal tickets";

  const link = `https://testnet.snowtrace.io/address/${CONTRACT_ADDRESS}`;
  const pitch = `
  <section class="pitch">
    <div class="card start-here">
      <div class="sh-grid">
        <div><small>The problem</small><b>Fake tickets and copied QR codes</b><span>A screenshot of a QR code gets sold to five people. Only one gets in.</span></div>
        <div><small>What Ticket-Lot does</small><b>NFT tickets with a live gate QR</b><span>The QR is signed by the owner's wallet and expires in 2 minutes. The gate scans it once.</span></div>
        <div><small>Plus</small><b>Run fair draws</b><span>For giveaways and sold-out events. Anyone can check the winners.</span></div>
      </div>
      <div class="sh-cta">
        <button data-pgo="explore">I want a ticket</button>
        <button data-pgo="chain" class="ghost">I'm an organizer: sell tickets or run a draw</button>
      </div>
    </div>
    <div class="card pitch-main">
      <h2>Why on Avalanche?</h2>
      <p class="lead">The rules live in a smart contract, not a company database.</p>
      <div class="why3">
        <div><b>You own the ticket</b><span>An NFT in your wallet. Can't be copied.</span></div>
        <div><b>No scalping</b><span>Resale is capped by code.</span></div>
        <div><b>One scan, one entry</b><span>Screenshots don't work.</span></div>
        <div><b>Safe money</b><span>Refunds paid by the contract.</span></div>
        <div><b>Fair draw</b><span>For sold-out events. Anyone can check it.</span></div>
        <div>${AVAX_COIN}<b>Paid in AVAX</b><span>About 2 seconds, under a cent in fees.</span></div>
      </div>
    </div>
    <div class="pitch-two">
      <div class="card"><h3>Two ways in</h3>
        <div class="modecards"><div><b>Get a ticket</b><span>Buy instantly until sold out.</span></div>
        <div><b>Enter a draw</b><span>Win fairly, or get refunded.</span></div></div></div>
      <div class="card"><h3>What makes it different</h3>
        <ul class="ticks"><li>Tickets you actually own</li><li>Rules enforced on-chain</li><li>Provably fair draws</li><li>AI sets up events and flags bots</li></ul>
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
document.title = "Ticket-Lot · NFT tickets on Avalanche";

// ---------- One-click wallet: switch to Fuji, and reconnect silently on return ----------
function noAuto() { try { return localStorage.getItem("tal_wallet_off") === "1"; } catch { return false; } }
function setNoAuto(v) { try { v ? localStorage.setItem("tal_wallet_off", "1") : localStorage.removeItem("tal_wallet_off"); } catch {} }
// Pick a different Core account: Core shows its account picker again.
async function switchWallet() {
  if (!window.ethereum) return toast("No wallet found in this browser", true);
  try {
    setNoAuto(false);
    await window.ethereum.request({ method: "wallet_requestPermissions", params: [{ eth_accounts: {} }] });
    const [addr] = await window.ethereum.request({ method: "eth_accounts" });
    if (addr) { useWallet(addr); toast("Wallet switched to " + addr.slice(0, 6) + "…" + addr.slice(-4)); }
    if (curTab === "chain") $("#connect").onclick();
  } catch (e) { toast("Open Core, click your account name at the top and pick another account. The site will follow it.", false); }
}
// Forget the wallet on this site.
async function disconnectWallet() {
  setNoAuto(true);
  try { await window.ethereum?.request({ method: "wallet_revokePermissions", params: [{ eth_accounts: {} }] }); } catch {}
  const me = getMe(); delete me.wallet; saveMe(me);
  if (A.profile) { A.profile.wallet = null; if (!A.profile.email) { A.user = A.profile = null; } if (typeof saveDemo === "function") saveDemo(); }
  try { contract = undefined; } catch {}
  const ci = document.getElementById("chainInfo"); if (ci) ci.textContent = "Not connected.";
  const c = document.getElementById("connect"); if (c) c.textContent = "Connect Core Wallet";
  paintUser(); toast("Wallet disconnected. Connect again to pick any account.");
  if (curTab === "login") renderLogin();
}
function walletBar(where) {
  if (!where || where.querySelector(".wallet-bar")) return;
  where.insertAdjacentHTML("beforeend", `<div class="wallet-bar row"><button class="secondary" data-w="switch">Switch wallet</button><button class="secondary" data-w="off">Disconnect</button></div>`);
  where.querySelector('[data-w="switch"]').onclick = switchWallet;
  where.querySelector('[data-w="off"]').onclick = disconnectWallet;
}
const _stWB = showTab; showTab = function (id) { _stWB(id);
  if (id === "chain") walletBar(document.getElementById("chainInfo")?.parentElement);
  if (id === "login") setTimeout(() => { if (getMe().wallet || A.profile?.wallet) walletBar(document.querySelector("#t-login .welcome-form") || document.getElementById("t-login")); }, 0);
};
async function toFuji() {
  try { await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: FUJI.chainId }] }); }
  catch (e) { if (e.code === 4902) await window.ethereum.request({ method: "wallet_addEthereumChain", params: [FUJI] }).catch(() => {}); }
}
function useWallet(addr) {
  const me = getMe(); me.wallet = addr.toLowerCase(); saveMe(me);
  if (!A.user) { A.user = A.profile = { name: me.name || addr.slice(0, 6) + "…" + addr.slice(-4), email: me.email || "", wallet: me.wallet, role: A.role || null }; if (typeof saveDemo === "function") saveDemo(); }
  else if (A.profile && !A.profile.wallet) A.profile.wallet = me.wallet;
  paintUser();
}
if (window.ethereum) {
  if (!noAuto()) window.ethereum.request({ method: "eth_accounts" }).then((a) => { if (a && a[0]) useWallet(a[0]); }).catch(() => {});
  window.ethereum.on?.("accountsChanged", (a) => { if (a && a[0] && !noAuto()) { useWallet(a[0]); if (curTab === "chain") $("#connect").onclick(); } });
}

// ---------- Menu: always offer Switch wallet, Disconnect wallet and Sign out ----------
async function signOutAll() {
  setNoAuto(true);
  try { await window.ethereum?.request({ method: "wallet_revokePermissions", params: [{ eth_accounts: {} }] }); } catch {}
  try { if (typeof sb !== "undefined" && sb) await sb.auth.signOut(); } catch {}
  try { localStorage.removeItem("ticketalot_demo_user"); } catch {}
  const me = getMe(); delete me.wallet; saveMe(me);
  A.user = A.profile = A.role = null; paintUser(); toast("Signed out"); showTab("home");
}
// Disconnect also clears the wallet saved on the account in the database.
const _discDB = disconnectWallet;
disconnectWallet = async function () {
  try { if (typeof sb !== "undefined" && sb && A.user?.id) await sb.from("profiles").update({ wallet: null }).eq("id", A.user.id); } catch {}
  await _discDB();
};
(function menuAccountButtons() {
  const box = document.getElementById("mAccount"); if (!box || box.querySelector(".macct")) return;
  box.insertAdjacentHTML("beforeend", `<div class="macct"><button data-ma="switch">Switch wallet</button><button data-ma="off">Disconnect wallet</button><button data-ma="out">Sign out</button></div>`);
  const close = () => { const m = document.getElementById("menu"); if (m) m.hidden = true; };
  box.querySelector('[data-ma="switch"]').onclick = () => { close(); switchWallet(); };
  box.querySelector('[data-ma="off"]').onclick = () => { close(); disconnectWallet(); };
  box.querySelector('[data-ma="out"]').onclick = () => { close(); signOutAll(); };
  const paint = () => { const signed = !!(A.user || getMe().wallet);
    box.querySelector(".macct").hidden = !signed; };
  paint(); const _pu = paintUser; paintUser = function () { _pu(); paint(); };
})();
