// Local end-to-end test of TicketALot v2 on an in-memory chain. Run: node test-contract.js
const ganache = require("ganache");
const { ethers } = require("ethers");
const art = require("../web/TicketALot.json");

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log("  ok  ", m); } else { fail++; console.log("  FAIL", m); } };
const reverts = async (p, why, m) => { try { await (await p).wait(); ok(false, m + " (should revert)"); } catch (e) { const msg = (e.shortMessage || "") + (e.message || "") + JSON.stringify(e.info || {}); ok(!why || msg.includes(why), `${m} -> reverts "${why}"`); } };

(async () => {
  const chain = ganache.provider({ logging: { quiet: true }, wallet: { totalAccounts: 6, defaultBalance: 100 } });
  const provider = new ethers.BrowserProvider(chain);
  // ganache has no personal_sign, so gate codes are signed with the accounts' local keys
  const keys = Object.entries(chain.getInitialAccounts()).map(([, v]) => new ethers.Wallet(v.secretKey));
  const keyFor = async (s) => { const a = (await s.getAddress()).toLowerCase(); return keys.find((k) => k.address.toLowerCase() === a); };
  const G = { gasLimit: 3_000_000 }; // ganache estimates gas without the fast-forwarded clock, so time-based sends skip estimation
  // after a time jump, expected reverts are checked by simulation (staticCall reads the fast-forwarded clock correctly)
  const revertsSim = async (fn, why, m) => { try { await fn(); ok(false, m + " (should revert)"); } catch (x) { const msg = (x.shortMessage || "") + (x.reason || "") + (x.message || ""); ok(msg.includes(why), `${m} -> reverts "${why}"`); } };
  const [org, a, b, c, d, e] = await Promise.all([0, 1, 2, 3, 4, 5].map((i) => provider.getSigner(i)));
  const C = await new ethers.ContractFactory(art.abi, art.bytecode, org).deploy(); await C.waitForDeployment();
  const P = ethers.parseEther("0.1"), now = async () => (await provider.getBlock("latest")).timestamp;
  const seed = ethers.hexlify(ethers.randomBytes(32)), commit = ethers.keccak256(seed);
  // what the contract actually paid out, read from its Refunded event (wallet balances flake on ganache's slow fallback)
  const refundedIn = (rc) => rc.logs.map((l) => { try { return C.interface.parseLog(l); } catch { return null; } }).find((x) => x?.name === "Refunded")?.args.amount ?? 0n;
  const DAY = 86400, travel = async (secs) => { await provider.send("evm_increaseTime", [secs]); await provider.send("evm_mine", []); };
  // the ticket holder's wallet signs a short-lived gate code (what the QR carries)
  const gateCode = async (holder, tokenId, ttl = 120) => { const deadline = (await now()) + ttl; return { deadline, sig: await (await keyFor(holder)).signMessage(ethers.getBytes(await C.checkInDigest(tokenId, deadline))) }; };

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
  const rc = await (await C.connect(b).returnTicket(tB)).wait();
  const got = refundedIn(rc);
  ok(got === (P * 9000n) / 10000n, `returned ticket refunded 90% (${ethers.formatEther(got)} AVAX)`);
  ok((await C.events(2)).proceeds === P + P / 10n, "organizer keeps 10% of the returned ticket");

  console.log("5. no-refund policy, gifts off");
  await (await C.createEventV2("Drop", 5, P, 12000, (await now()) + 3600, ethers.ZeroHash, 1, 0, false)).wait();
  await (await C.connect(c).buyTicket(3, { value: P })).wait();
  const t3 = (await C.nextTokenId()) - 1n;
  await reverts(C.connect(c).returnTicket(t3), "no refunds", "return on no-refund event");
  await reverts(C.connect(c).giftTicket(t3, await d.getAddress()), "gifts not allowed", "gift when gifts are off");

  console.log("6. cancel after withdrawing: organizer must pay back, everyone refunded");
  await travel(3600 + 7 * DAY + 60);   // v2 events unlock sales 7 days after entries close
  await (await C.withdrawProceeds(3, G)).wait();
  await reverts(C.cancelEvent(3), "return withdrawn sales first", "cancel without paying back");
  await (await C.cancelEvent(3, { value: P })).wait();
  const r6 = await (await C.connect(c).claimRefund(3)).wait();
  ok(refundedIn(r6) === P, "ticket holder refunded in full after cancel");
  { const g = await gateCode(c, t3); await reverts(C.checkIn(t3, g.deadline, g.sig), "event cancelled", "cancelled ticket can't be checked in"); }
  await reverts(C.connect(c).claimRefund(3), "no refund", "no double refund");

  console.log("7. draw event cancelled before the draw");
  const s2 = ethers.hexlify(ethers.randomBytes(32));
  await (await C.createEventV2("Concert", 1, P, 11000, (await now()) + 3600, ethers.keccak256(s2), 0, 10000, true)).wait();
  await (await C.connect(e).register(4, { value: P })).wait();
  await (await C.cancelEvent(4)).wait();
  await reverts(C.draw(4, s2), "not a draw event", "no draw after cancel");
  await (await C.connect(e).claimRefund(4)).wait(); ok(await C.refunded(4, await e.getAddress()), "entrant refunded after cancel");

  console.log("8. gap fix: organizer never draws, entrants get deposits back");
  const s8 = ethers.hexlify(ethers.randomBytes(32));
  await (await C.createEventV3("Ghost", 1, P, 11000, (await now()) + 3600, ethers.keccak256(s8), 0, 10000, false, (await now()) + 3600 + DAY)).wait();
  const id8 = await C.eventCount();
  await (await C.connect(a).register(id8, { value: P })).wait();
  await reverts(C.connect(a).claimRefund(id8), "no refund", "no refund while the draw window is open");
  await travel(3600 + 3 * DAY + 60);
  const r8 = await (await C.connect(a).claimRefund(id8, G)).wait();
  ok(refundedIn(r8) === P, "deposit back in full after the draw window closes");
  await revertsSim(() => C.draw.staticCall(id8, s8), "draw window passed", "late draw is blocked (no double spend)");

  console.log("9. gap fix: sales stay locked until the event starts");
  const s9 = ethers.hexlify(ethers.randomBytes(32)), start9 = (await now()) + 3600 + DAY;
  await (await C.createEventV3("Gig", 1, P, 11000, (await now()) + 3600, ethers.keccak256(s9), 0, 10000, false, start9)).wait();
  const id9 = await C.eventCount();
  await (await C.connect(b).register(id9, { value: P })).wait();
  await (await C.draw(id9, s9)).wait();
  await reverts(C.withdrawProceeds(id9), "sales locked until the event starts", "no payout before the event");
  await reverts(C.createEventV3("Bad", 1, P, 11000, (await now()) + 3600, ethers.ZeroHash, 0, 10000, false, (await now()) + 60), "bad start", "start time before entries close is refused");
  await travel(3600 + DAY + 60);
  await (await C.withdrawProceeds(id9, G)).wait(); ok((await C.events(id9)).proceeds === 0n, "payout works once the event starts");

  console.log("10. gap fix: a copied QR (screenshot) can't get in");
  const s10 = ethers.hexlify(ethers.randomBytes(32));
  await (await C.createEventV3("Show", 1, P, 11000, (await now()) + 3600, ethers.keccak256(s10), 0, 10000, false, (await now()) + 3600 + DAY)).wait();
  const id10 = await C.eventCount();
  await (await C.connect(c).register(id10, { value: P })).wait();
  await (await C.draw(id10, s10)).wait();
  const t10 = (await C.nextTokenId()) - 1n;
  const fake = await gateCode(d, t10);
  await reverts(C.checkIn(t10, fake.deadline, fake.sig), "not signed by the ticket holder", "code signed by someone else");
  const stale = await gateCode(c, t10, 60); await travel(120);
  await revertsSim(() => C.checkIn.staticCall(t10, stale.deadline, stale.sig), "gate code expired", "expired code (old screenshot)");
  const fresh = await gateCode(c, t10, 590); // ganache is slow on reverts, so give the test code the contract's max life (10 min)
  await reverts(C.connect(e).checkIn(t10, fresh.deadline, fresh.sig), "not gate staff", "a wallet that isn't organizer or gate staff can't check in");
  await (await C.checkIn(t10, fresh.deadline, fresh.sig, G)).wait(); ok((await C.tickets(t10)).used, "fresh code from the holder gets in");
  await revertsSim(() => C.checkIn.staticCall(t10, fresh.deadline, fresh.sig), "already used", "same code twice");

  console.log("11. gate staff, abandoned v2 draws, no resale after cancel");
  await (await C.createEventV2("Gate test", 3, P, 11000, (await now()) + 3600, ethers.ZeroHash, 1, 10000, true)).wait();
  const id11 = await C.eventCount();
  await (await C.connect(a).buyTicket(id11, { value: P })).wait();
  const t11 = (await C.nextTokenId()) - 1n, code11 = await gateCode(a, t11, 590);
  await revertsSim(() => C.connect(b).checkIn.staticCall(t11, code11.deadline, code11.sig), "not gate staff", "random wallet can't check in");
  await reverts(C.connect(b).setGateStaff(id11, await b.getAddress(), true), "not organizer", "non-organizer can't add gate staff");
  await (await C.setGateStaff(id11, await b.getAddress(), true)).wait();
  await (await C.connect(b).checkIn(t11, code11.deadline, code11.sig, G)).wait(); ok((await C.tickets(t11)).used, "approved gate staff checked a ticket in");
  await revertsSim(() => C.connect(b).checkIn.staticCall(t11, code11.deadline, code11.sig), "already used", "same ticket twice");
  await (await C.setGateStaff(id11, await b.getAddress(), false)).wait();
  await (await C.connect(c).buyTicket(id11, { value: P })).wait();
  const t11c = (await C.nextTokenId()) - 1n, code11c = await gateCode(c, t11c, 590);
  await revertsSim(() => C.connect(b).checkIn.staticCall(t11c, code11c.deadline, code11c.sig), "not gate staff", "removed staff can't check in");
  await (await C.connect(c).listForResale(t11c, P)).wait();
  await (await C.cancelEvent(id11)).wait();
  await reverts(C.connect(d).buyResale(t11c, { value: P }), "event cancelled", "no resale purchase after cancel");
  await reverts(C.connect(c).listForResale(t11c, P), "event cancelled", "no new listing after cancel");

  const s11 = ethers.hexlify(ethers.randomBytes(32));
  await (await C.createEventV2("Abandoned", 1, P, 11000, (await now()) + 600, ethers.keccak256(s11), 0, 10000, true)).wait();
  const id11b = await C.eventCount();
  await (await C.connect(d).register(id11b, { value: P })).wait();
  await reverts(C.connect(d).claimRefund(id11b), "no refund", "no early refund while the draw is still possible");
  await travel(600 + 3 * DAY + 10);
  await revertsSim(() => C.draw.staticCall(id11b, s11), "draw window passed", "organizer can't draw after the grace period");
  await (await C.connect(d).claimRefund(id11b, G)).wait(); ok(await C.refunded(id11b, await d.getAddress()), "entrant got deposit back from an abandoned v2 draw");

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((err) => { console.error(err); process.exit(1); });
