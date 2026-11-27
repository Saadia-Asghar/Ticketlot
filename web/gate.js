// ================= GATE: the pin's flashcard =================
// Tiki holds a white card (ticket number + result); two half buttons sit underneath.
// The existing input, button and result box are moved in, so every gate handler keeps working.
(function buildGateCard() {
  const id = document.getElementById("gateId"), check = document.getElementById("gateBtn"), out = document.getElementById("gateOut");
  if (!id || !check || !out || typeof tikiFrame !== "function") return;
  const host = id.closest(".row"); if (!host) return;
  const IDLE = out.innerHTML;
  const ICON_BACK = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>`;
  const ICON_FWD = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`;

  const wrap = document.createElement("div");
  wrap.className = "gate-stage";
  wrap.innerHTML = tikiFrame(`<div class="gate-card"><label for="gateId">Ticket #</label><span class="slot-id"></span><span class="slot-out"></span></div>
    <div class="gate-actions"><button class="gate-next" type="button">${ICON_BACK}<span>Next</span></button><span class="slot-check"></span></div>`, "Tiki holding the gate card");
  host.replaceWith(wrap);
  wrap.querySelector(".slot-id").replaceWith(id);
  wrap.querySelector(".slot-out").replaceWith(out);
  check.className = "gate-check"; check.innerHTML = `<span>Check in</span>${ICON_FWD}`;
  wrap.querySelector(".slot-check").replaceWith(check);
  id.placeholder = "Type or scan"; id.setAttribute("inputmode", "numeric");
  wrap.querySelector(".gate-next").onclick = () => { out.className = "gateout"; out.innerHTML = IDLE; id.value = ""; id.focus(); };
})();
