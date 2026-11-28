// ================= ACCOUNT: Worly-style sign-in + Dashboard wallet tiles =================
// Loaded after home.js. Wraps auth.js renderers and re-homes their existing inputs/buttons,
// so every handler (Supabase sign-in, demo roles, withdraw) keeps working untouched.

const DOOR_IN = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l4-4-4-4M14 12H4"/></svg>`;
const ICON_ARROW = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`;
const shortAddr = (a) => (a ? a.slice(0, 6) + "…" + a.slice(-4) : "");

// ---------- header: a Sign in door, top right, like the pin ----------
(function addSignInDoor() {
  const menu = document.querySelector("header .menuwrap"); if (!menu) return;
  menu.insertAdjacentHTML("beforebegin", `<button class="door" id="doorBtn" aria-label="Connect wallet">${DOOR_IN}<span>Connect wallet</span></button>`);
  document.getElementById("doorBtn").onclick = () => showTab("login");
})();
const paintDoor = () => { const d = document.getElementById("doorBtn"); if (d) d.hidden = !!A.user; };
const _paintUserA = paintUser;
paintUser = function () { _paintUserA(); paintDoor(); };
paintDoor();

// ---------- sign-in page: "Welcome back!" (the pin's sign-in screen) ----------
// The purple top half IS Tiki: a big notched ticket carrying the wordmark, eyes and waving arms; legs step onto the cream form.
const WELCOME_TIKI = `<svg class="welcome-art" viewBox="0 0 400 330" aria-hidden="true">
  <path d="M34 0h332a24 24 0 0 1 24 24v126a22 22 0 0 0 0 44v52a24 24 0 0 1-24 24H34a24 24 0 0 1-24-24v-52a22 22 0 0 0 0-44V24A24 24 0 0 1 34 0z" fill="#6a4be0"/>
  <g fill="none" stroke="#1f1a33" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M118 214c-30 0-48-18-52-46m0 0-10-10m10 10-2-14m2 14 12-8"/>
    <path d="M282 214c30 0 48-18 52-46m0 0 10-10m-10 10 2-14m-2 14-12-8"/>
    <path d="M178 270v46h-20M222 270v46h20"/>
  </g>
  <circle cx="178" cy="196" r="17" fill="#fff" stroke="#1f1a33" stroke-width="3.5"/><circle cx="222" cy="196" r="17" fill="#fff" stroke="#1f1a33" stroke-width="3.5"/>
  <circle class="pupil" data-x="180" data-y="199" data-t="6" cx="180" cy="199" r="7" fill="#1f1a33"/><circle class="pupil" data-x="224" data-y="199" data-t="6" cx="224" cy="199" r="7" fill="#1f1a33"/>
  <circle cx="150" cy="226" r="9" fill="#f5a9d6"/><circle cx="250" cy="226" r="9" fill="#f5a9d6"/>
  <path d="M188 232q12 11 24 0" stroke="#1f1a33" stroke-width="4" fill="none" stroke-linecap="round"/>
</svg>`;

const _renderLoginA = renderLogin;
renderLogin = function () {
  _renderLoginA();
  const box = $("#loginBody"); if (A.user || !$("#lEmail")) { box.classList.remove("signin"); return; }
  const take = (id) => document.getElementById(id);
  const name = take("lName"), email = take("lEmail"), pass = take("lPass"), send = take("lSend"), signup = take("lSignup");
  const demos = [...box.querySelectorAll("[data-demo]")];
  email.type = "email"; email.placeholder = "you@example.com"; pass.placeholder = "At least 6 characters";

  box.classList.add("signin");
  box.innerHTML = `<div class="welcome">
      <div class="welcome-top">${WELCOME_TIKI}<div class="welcome-mark"><b>Ticket-Lot</b><span>Fair tickets, every time</span></div></div>
      <div class="welcome-form">
        <h2 class="signin-h">Welcome back!</h2>
        <label class="signin-name" for="lName" hidden>Your name</label><span class="slot-name"></span>
        <label for="lEmail">E-mail</label><span class="slot-email"></span>
        <label for="lPass">Password</label><span class="slot-pass"></span>
        <span class="slot-send"></span>
        <p class="signin-alt">New here? <span class="slot-signup"></span></p>
        <div class="signin-demo"><span class="or-line">or try it without an account</span><span class="slot-demo"></span></div>
      </div>
    </div>`;

  const put = (sel, el) => box.querySelector(sel).replaceWith(el);
  const nameWrap = document.createElement("div"); nameWrap.hidden = true; nameWrap.append(name);
  put(".slot-name", nameWrap); put(".slot-email", email); put(".slot-pass", pass);
  send.className = "stage-cta welcome-cta"; send.innerHTML = `<span>Sign in</span>${DOOR_IN}`; put(".slot-send", send);
  signup.className = "linkish"; signup.textContent = "Create an account"; put(".slot-signup", signup);
  const demoRow = document.createElement("div"); demoRow.className = "demo-roles";
  demos.forEach((b, i) => { b.className = "chip demo-" + i; demoRow.append(b); });
  put(".slot-demo", demoRow);

  // First tap on "Create an account" switches the form; the next tap on its button runs auth.js's sign-up.
  const realSignup = signup.onclick, alt = box.querySelector(".signin-alt");
  signup.onclick = (e) => {
    if (nameWrap.hidden) {
      nameWrap.hidden = false; box.querySelector(".signin-name").hidden = false;
      box.querySelector(".signin-h").textContent = "Nice to meet you!";
      send.hidden = true; alt.hidden = true; box.querySelector(".signin-demo").hidden = true;
      signup.className = "stage-cta welcome-cta"; signup.innerHTML = `<span>Create account</span>${ICON_PLUS}`;
      send.after(signup); name.focus(); return;
    }
    realSignup.call(signup, e);
  };
};

// ---------- Dashboard: wallet as Worly tiles ----------
const _renderDashA = renderDash;
renderDash = async function () {
  await _renderDashA();
  const box = $("#dWallet"); if (!box) return;
  await readWallet();
  const linked = A.profile?.wallet || null, onFuji = !!W.addr && W.chain === FUJI.chainId;
  const sales = S.drawn && S.ev ? S.drawn.winners.length * Number(S.ev.price || 0) : 0;
  const withdraw = $("#dWithdraw"), chainId = $("#dChainId");
  box.innerHTML = `<div class="wtiles">
      <div class="wtile sky"><span class="t-lbl">Payout wallet</span><b class="w-num">${linked ? esc(shortAddr(linked)) : "Not linked"}</b><span class="t-chip">${linked ? "receives sales" : "link to get paid"}</span></div>
      <div class="wtile mint"><span class="t-lbl">Network</span><b class="w-num">${onFuji ? "Fuji" : W.addr ? "Wrong network" : "Not connected"}</b><span class="t-chip">${onFuji ? "test network" : "needs Core Wallet"}</span></div>
      <div class="wtile lime"><span class="t-lbl">Balance</span><b class="w-num">${onFuji ? W.bal.toFixed(2) : "0.00"}<small> AVAX</small></b><span class="t-chip">${onFuji ? "in this wallet" : "connect to see it"}</span></div>
      <div class="wtile pink"><span class="t-lbl">Ticket sales</span><b class="w-num">${sales.toFixed(2)}<small> AVAX</small></b><span class="t-chip">${S.drawn ? "unlocks at the event" : "after the draw"}</span></div>
    </div>
    <div class="wactions"></div>
    <p class="demo-note wnote">Sales unlock when the event starts. Deposits from people who don't win only go back to them.</p>
    <div class="wlinks">${linked ? `<button class="linkish" data-go5="login">Change wallet</button>` : ""}<button class="linkish" data-go5="wallet">Wallet setup guide</button></div>`;
  const actions = box.querySelector(".wactions");
  if (linked) {
    chainId.placeholder = "Event #"; chainId.setAttribute("aria-label", "On-chain event number");
    withdraw.className = "stage-cta"; withdraw.innerHTML = `<span>Withdraw ticket sales</span>${ICON_ARROW}`;
    actions.append(chainId, withdraw);
  } else {
    actions.innerHTML = `<button class="stage-cta" data-go5="login"><span>Link my wallet</span>${ICON_PLUS}</button>`;
  }
  box.querySelectorAll("[data-go5]").forEach((b) => (b.onclick = () => showTab(b.dataset.go5)));
  // money first: the wallet card sits right under the dashboard header
  const card = box.closest(".card"), head = document.querySelector("#t-dash > .card");
  if (card && head && card !== head && head.nextElementSibling !== card) head.after(card);
};
if (curTab === "login") renderLogin();
if (curTab === "dash") renderDash();

// ---------- Wallet, made for Pakistan: a short band on Home + a compact comparison on Wallet setup ----------
const FAUCET_URL = "https://build.avax.network/console/primary-network/faucet";
(function pakistanWallet() {
  const how = document.querySelector("#t-home .how") || document.querySelector("#t-home .home");
  if (how && !document.getElementById("pkBand")) how.insertAdjacentHTML(how.classList.contains("how") ? "beforebegin" : "afterend", `
    <section class="pk" id="pkBand" aria-labelledby="pkTitle">
      <h2 class="sec-title" id="pkTitle">Crypto made easy</h2>
      <div class="pk-tiles">
        <div class="wtile mint"><span class="t-lbl">Your ticket is an</span><b class="w-num">NFT</b><span class="t-chip">in your own wallet</span></div>
        <div class="wtile sky"><span class="t-lbl">Pay in</span><b class="w-num">AVAX</b><span class="t-chip">Rs price shown too</span></div>
        <div class="wtile lime"><span class="t-lbl">Your language</span><b class="w-num ur-num">اردو</b><span class="t-chip">one tap</span></div>
        <div class="wtile pink"><span class="t-lbl">Core Wallet</span><b class="w-num">3 min</b><span class="t-chip">guided, step by step</span></div>
      </div>
      <button class="stage-cta pk-cta" id="pkGo"><span>Set up my wallet</span>${ICON_ARROW}</button>
      <p class="demo-note pk-note">Free test AVAX from the <a href="${FAUCET_URL}" target="_blank" rel="noopener">Fuji faucet</a>. JazzCash and Easypaisa are coming next.</p>
    </section>`);
  const go = document.getElementById("pkGo"); if (go) go.onclick = () => showTab("wallet");

  const steps = document.getElementById("wSteps"), card = steps?.closest(".card");
  if (card && !document.getElementById("pkCompare")) card.insertAdjacentHTML("afterend", `
    <div class="card" id="pkCompare">
      <h3>Why it's easier here</h3>
      <table class="cmp pk-cmp">
        <tr><th></th><th class="us">Ticket-Lot</th><th>Big ticket sites</th><th>WhatsApp + Forms</th></tr>
        <tr><td>Rupees and Urdu</td><td class="y">Yes</td><td class="n">No</td><td class="p">Whatever you type</td></tr>
        <tr><td>Refund if you lose</td><td class="y">Automatic</td><td class="n">No</td><td class="n">No</td></tr>
        <tr><td>Fake tickets</td><td class="y">Can't be copied</td><td class="p">Varies by site</td><td class="n">Screenshots</td></tr>
        <tr><td>Fair draw, not a race</td><td class="y">Yes</td><td class="p">Rarely</td><td class="n">No</td></tr>
      </table>
      <p class="muted small">Big ticket sites: Ticketmaster, Eventbrite. Sources in RESEARCH.md.</p>
    </div>`);
})();
