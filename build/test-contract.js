// Local end-to-end test of TicketALot v2 on an in-memory chain. Run: node test-contract.js
const ganache = require("ganache");
const { ethers } = require("ethers");
const art = require("../web/TicketALot.json");

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log("  ok  ", m); } else { fail++; console.log("  FAIL", m); } };
const reverts = async (p, why, m) => { try { await (await p).wait(); ok(false, m + " (should revert)"); } catch (e) { const msg = (e.shortMessage || "") + (e.message || "") + JSON.stringify(e.info || {}); ok(!why || msg.includes(why), `${m} -> reverts "${why}"`); } };

(async () => {
  const provider = new ethers.BrowserProvider(ganache.provider({ logging: { quiet: true }, wallet: { totalAccounts: 6, defaultBalance: 100 } }));
  const [org, a, b, c, d, e] = await Promise.all([0, 1, 2, 3, 4, 5].map((i) => provider.getSigner(i)));
  const C = await new ethers.ContractFactory(art.abi, art.bytecode, org).deploy(); await C.waitForDeployment();
  const P = ethers.parseEther("0.1"), now = async () => (await provider.getBlock("latest")).timestamp;
  const seed = ethers.hexlify(ethers.randomBytes(32)), commit = ethers.keccak256(seed);
  const bal = async (s) => provider.getBalance(await s.getAddress());

  console.log("1. v1 fair draw still works");
  await (await C.createEvent("Talk", 2, P, 11000, (await now()) + 3600, commit)).wait();
  for (const s of [a, b, c]) await (await C.connect(s).register(1, { value: P })).wait();
  await (await C.draw(1, seed)).wait();
  ok((await C.events(1)).issued === 2n, "2 tickets issued from 3 entrants");
  let loser; for (const s of [a, b, c]) if (!(await C.won(1, await s.getAddress()))) loser = s;
  await (await C.connect(loser).claimRefund(1)).wait(); ok(await C.refunded(1, await loser.getAddress()), "loser refunded");
  await reverts(C.connect(loser).claimRefund(1), "no refund", "loser can't claim twice");

  console.log("2. v2 entrance tickets (first come)");
  await (await C.createEventV2("Workshop", 2, P, 10000, (await now()) + 3600, ethers.ZeroHash, 1, 9000, true)).wait();
  await (await C.connect(a).buyTicket(2, { value: P })).wait();
  await reverts(C.connect(a).buyTicket(2, { value: P }), "one ticket per wallet", "second purchase by same wallet");
  await (await C.connect(b).buyTicket(2, { value: P })).wait();
  await reverts(C.connect(c).buyTicket(2, { value: P }), "sold out", "third buyer");
  await reverts(C.connect(c).register(2, { value: P }), "not a draw event", "register on entrance-ticket event");
  await reverts(C.draw(2, ethers.ZeroHash), "not a draw event", "draw on entrance-ticket event");
  const tA = (await C.nextTokenId()) - 2n, tB = tA + 1n;
  ok((await C.ownerOf(tA)) === (await a.getAddress()), "buyer A owns ticket");

  console.log("3. gift transfer");
  await (await C.connect(a).giftTicket(tA, await d.getAddress())).wait();
  ok((await C.ownerOf(tA)) === (await d.getAddress()), "gift moved ticket to friend");
  await reverts(C.connect(d).transferFrom(await d.getAddress(), await e.getAddress(), tA), "capped market", "normal transfer still blocked");

  console.log("4. partial refund policy (90%) on return");
  const before = await bal(b);
  const rc = await (await C.connect(b).returnTicket(tB)).wait();
  const got = (await bal(b)) - before + rc.gasUsed * rc.gasPrice;
  ok(got === (P * 9000n) / 10000n, `returned ticket refunded 90% (${ethers.formatEther(got)} AVAX)`);
  ok((await C.events(2)).proceeds === P + P / 10n, "organizer keeps 10% of the returned ticket");

  console.log("5. no-refund policy, gifts off");
  await (await C.createEventV2("Drop", 5, P, 12000, (await now()) + 3600, ethers.ZeroHash, 1, 0, false)).wait();
  await (await C.connect(c).buyTicket(3, { value: P })).wait();
  const t3 = (await C.nextTokenId()) - 1n;
  await reverts(C.connect(c).returnTicket(t3), "no refunds", "return on no-refund event");
  await reverts(C.connect(c).giftTicket(t3, await d.getAddress()), "gifts not allowed", "gift when gifts are off");

  console.log("6. cancel after withdrawing: organizer must pay back, everyone refunded");
  await (await C.withdrawProceeds(3)).wait();
  await reverts(C.cancelEvent(3), "return withdrawn sales first", "cancel without paying back");
  await (await C.cancelEvent(3, { value: P })).wait();
  const cb = await bal(c); const r6 = await (await C.connect(c).claimRefund(3)).wait();
  ok((await bal(c)) - cb + r6.gasUsed * r6.gasPrice === P, "ticket holder refunded in full after cancel");
  await reverts(C.checkIn(t3), "event cancelled", "cancelled ticket can't be checked in");
  await reverts(C.connect(c).claimRefund(3), "no refund", "no double refund");

  console.log("7. draw event cancelled before the draw");
  const s2 = ethers.hexlify(ethers.randomBytes(32));
  await (await C.createEventV2("Concert", 1, P, 11000, (await now()) + 3600, ethers.keccak256(s2), 0, 10000, true)).wait();
  await (await C.connect(e).register(4, { value: P })).wait();
  await (await C.cancelEvent(4)).wait();
  await reverts(C.draw(4, s2), "not a draw event", "no draw after cancel");
  await (await C.connect(e).claimRefund(4)).wait(); ok(await C.refunded(4, await e.getAddress()), "entrant refunded after cancel");

  console.log("8. security: gate staff, abandoned draws, resale after cancel");
  await (await C.createEventV2("Gate test", 3, P, 11000, (await now()) + 3600, ethers.ZeroHash, 1, 10000, true)).wait();
  await (await C.connect(a).buyTicket(5, { value: P })).wait();
  const t5 = (await C.nextTokenId()) - 1n;
  await reverts(C.connect(b).checkIn(t5), "not gate staff", "random wallet can't check in");
  await reverts(C.connect(b).setGateStaff(5, await b.getAddress(), true), "not organizer", "non-organizer can't add gate staff");
  await (await C.setGateStaff(5, await b.getAddress(), true)).wait();
  await (await C.connect(b).checkIn(t5)).wait(); ok((await C.tickets(t5)).used, "approved gate staff checked a ticket in");
  await reverts(C.connect(b).checkIn(t5), "already used", "same ticket twice");
  await (await C.setGateStaff(5, await b.getAddress(), false)).wait();
  await (await C.connect(c).buyTicket(5, { value: P })).wait();
  await reverts(C.connect(b).checkIn((await C.nextTokenId()) - 1n), "not gate staff", "removed staff can't check in");
  const t5c = (await C.nextTokenId()) - 1n;
  await (await C.connect(c).listForResale(t5c, P)).wait();
  await (await C.cancelEvent(5)).wait();
  await reverts(C.connect(d).buyResale(t5c, { value: P }), "event cancelled", "no resale purchase after cancel");
  await reverts(C.connect(c).listForResale(t5c, P), "event cancelled", "no new listing after cancel");

  const s6 = ethers.hexlify(ethers.randomBytes(32));
  await (await C.createEventV2("Abandoned", 1, P, 11000, (await now()) + 600, ethers.keccak256(s6), 0, 10000, true)).wait();
  await (await C.connect(d).register(6, { value: P })).wait();
  await reverts(C.connect(d).claimRefund(6), "no refund", "no early refund while the draw is still possible");
  await provider.send("evm_increaseTime", [600 + 3 * 86400 + 10]); await provider.send("evm_mine", []);
  await reverts(C.draw(6, s6), "draw window passed", "organizer can't draw after the grace period");
  { const e6 = await C.events(6); console.log("    debug: now", await now(), "grace end", Number(e6.regDeadline) + 3 * 86400, "phase", e6.phase, "registered", await C.registered(6, await d.getAddress()), "refunded", await C.refunded(6, await d.getAddress()), "count", await C.eventCount(), "name", e6.name); }
  await (await C.connect(d).claimRefund(6)).wait(); ok(await C.refunded(6, await d.getAddress()), "entrant got deposit back from an abandoned draw");

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((err) => { console.error(err); process.exit(1); });
