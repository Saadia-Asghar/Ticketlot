# Ticket-a-Lot — Fair allocation for scarce things, on Avalanche

**Tracks:** NFTs & Digital Ownership (primary) · AI & Agentic AI · Payments & Fintech
**Mandatory requirement:** `contracts/TicketALot.sol` deployed on Avalanche **Fuji C-Chain**.

## 1. Problem
Hot tickets, workshop seats, sneaker drops: first-come-first-served rewards bots and fast fingers.
Scalpers buy in bulk and resell at 5–10×, fake/duplicate QR tickets get into venues, and nobody
can prove the sale was fair.

## 2. What we improved over the original idea
| Original | Improved |
|---|---|
| "Verifiable randomness" (vague) | **Commit–reveal seed**: organizer commits `keccak256(seed)` at creation, before anyone registers. At draw time the seed is revealed and mixed with `block.prevrandao`. Organizer can't pick winners; anyone can recompute the result. (Upgrade path: Chainlink VRF v2.5 on Fuji.) |
| AI "flags suspicious entries" | AI agent **only recommends**; the organizer confirms flags on-chain (`flag()`), each flag is a public event with a reason. No silent black-box exclusion. |
| Refunds | Deposits are escrowed in the contract; losers pull refunds themselves (`claimRefund`). Organizer can never touch losers' money. |
| Waitlist | Ordered waitlist comes from the *same* random shuffle. A returned ticket passes to the next waitlisted person who still has a deposit. |
| Controlled resale | Tickets are **non-transferable** except through the built-in market, capped at `maxResaleBps` of face value (e.g. 110%). |
| Single-use entry | `checkIn(tokenId)` by organizer; QR encodes `ticketalot:eventId:tokenId:owner`; second scan fails. |
| — | **One wallet = one entry** per event. Future: Proof-of-Personhood / loyalty weights. |

## 3. Architecture
```
Browser (web/index.html + app.js, ethers v6, qrcode.js)
 ├─ Demo mode   → in-browser simulation of the same draw algorithm (no wallet needed, for judges)
 └─ Chain mode  → Core Wallet → Fuji C-Chain → TicketALot.sol (ERC-721)
AI agent (web/app.js)
 ├─ Natural-language event config → structured params
 └─ Registration risk scoring (burst timing, disposable/duplicate emails, fresh wallets, sequential names)
Verify tab → check keccak(seed) == commitment, re-run shuffle → identical winner list
```

## 4. Contract surface
`createEvent` · `register` (payable deposit) · `flag` · `draw(seed)` · `claimRefund` · `returnTicket`
· `listForResale` / `buyResale` · `checkIn` · `getEntrants` / `getOrder` · events for every action.

## 5. Hackathon timeline (≈16 h)
| When | Task |
|---|---|
| Fri 18:00–20:00 | Workshop, Fuji AVAX from faucet, install Core Wallet |
| 20:00–23:00 | Deploy `TicketALot.sol` in Remix to Fuji, paste address into `web/app.js` |
| 23:00–03:00 | Wallet flow end-to-end, QR + check-in polish |
| 03:00–06:00 | Optional: wire a real LLM into the agent, test with fake registrants |
| 06:00–09:00 | Demo video, slides, README, sleep |
| Sat 10:00 | Present |

## 6. Deploy to Fuji (Remix)
1. Open https://remix.ethereum.org, create `TicketALot.sol`, paste `contracts/TicketALot.sol`.
2. Compiler 0.8.24, optimizer on (200 runs). Compile.
3. Core Wallet → switch to **Fuji**, get test AVAX from the faucet.
4. Deploy & Run → Environment *Injected Provider* → Deploy.
5. Copy the address into `web/app.js` → `CONTRACT_ADDRESS`. Check it on https://testnet.snowtrace.io.

## 7. Demo script (3 min)
1. Ask the agent: *"Tech talk, 20 seats, 0.1 AVAX, resale max 110%"*.
2. Simulate 60 registrants (some bots) → agent flags them with reasons → organizer confirms.
3. Draw → winners get NFT tickets with QR, waitlist ordered, losers refunded.
4. Verify tab → recompute → ✅ matches.
5. Try resale at 300% → rejected. Scan a QR twice → second scan rejected.

## 8. Beyond tickets
Workshop seats, merch drops, sponsor giveaways, VIP experiences, scholarship lotteries.

## 9. Business model
1–2% platform fee on primary sales + small fee on capped resales; white-label for universities and organizers.
