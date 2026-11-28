# BASECAMP 2026 (GDGoC GIKI × Avalanche Team1): win plan for Ticket-a-Lot

**Live demo:** https://ticketlot.vercel.app (put a QR code of this on the slides)

## The rules, and how we meet them
| Rule (from the organizers' emails) | Status | Proof to show judges |
|---|---|---|
| **Mandatory:** at least one working smart contract on Avalanche C-Chain Mainnet or **Fuji** | ✅ Deployed: `0x760888773371AdA445Daca58C8DC1b115A30f879` | Contract address + a live `draw` transaction on the Fuji explorer |
| Pick a track | ✅ **NFTs & Digital Ownership** (primary). Also fits AI & Agentic AI, Payments & Fintech, SocialFi | Slide 1 states the track |
| Presentations Sat 28 Nov, 10:00–13:00 | Prepare a 3-minute pitch + live demo | Script below |
| Non-GIKI: CNIC, own transport, hotspot backup | Bring hotspot: demo needs the internet for the Fuji RPC + CDNs | Demo mode also runs offline once loaded |

### Network facts (from build.avax.network/docs)
- Fuji C-Chain: chain ID **43113** (0xA869), RPC `https://api.avax-test.network/ext/bc/C/rpc`, currency AVAX
- Explorer: https://explorer-test.avax.network/c-chain (now redirects to build.avax.network/explorer/fuji/c-chain)
- Faucet: https://build.avax.network/console/primary-network/faucet (needs a connected wallet; open it in a browser)

## Tonight's checklist (in order)
1. [x] Core Wallet installed in Chrome, switched to Fuji, test AVAX from the faucet
2. [x] Open the app in Chrome → **Go live → Deploy contract** → copy the address
3. [x] Paste the address into `CONTRACT_ADDRESS` in `web/app.js`, push
4. [ ] On Fuji: create event → register from 2 wallets → draw → **Read & verify**. Screenshot every tx on the explorer
5. [x] Supabase: create project, run `supabase/schema.sql`, put URL + anon key in `web/auth.js` (see SETUP.md)
6. [x] Vercel: import the repo, deploy, add the URL to Supabase redirect URLs
7. [ ] Make a QR code of the Vercel URL for the slides so judges can try it on their phones
8. [ ] Record a 60-second backup screen video of the demo in case the Wi-Fi fails
9. [ ] Ask 5 people in the hall the research questions (RESEARCH.md) and write down 2 real quotes for the pitch

## What judges usually score, and our answer
| Criterion | Our strongest point |
|---|---|
| **Problem & impact** | Real Pakistani cases: Solis festival abandoned over fake tickets, a university concert oversold ~3,500 for ~2,000 seats, gates that couldn't scan tickets |
| **Use of Avalanche** | Contract does the important parts on-chain: escrowed deposits, commit–reveal draw, capped resale, single-use check-in, refunds. Fast and cheap enough for students |
| **Technical depth** | Commit–reveal randomness anyone can re-run, transfer-locked ERC-721, waitlist auto-promotion, role-based security in Supabase |
| **AI** | Agent sets up an event from one sentence and explains every bot flag; the organizer makes the final call (no black box) |
| **UX** | Email entry (no crypto needed), Urdu, rupee prices, guided 10-step flow, help on every page |
| **Business** | 1–2% fee on primary sales + capped resale fee; first customers are university societies (GDGoC chapters) |
| **Completeness** | Working demo, live contract, research, roadmap |

## 3-minute pitch script
**0:00 Hook (20 s).** "Last year in Islamabad, a festival was shut down because hundreds walked in with fake tickets. At a university concert, 3,500 tickets were sold for 2,000 seats. Getting tickets in Pakistan is a race that bots and scammers win."

**0:20 Solution (20 s).** "Ticket-a-Lot replaces the race with a fair draw on Avalanche. Everyone in the window has the same chance, bots get filtered, and anyone can prove the result wasn't rigged."

**0:40 Live demo (100 s).**
1. Organizer types one sentence → AI sets up 20 seats, price, resale cap, and locks in a secret.
2. Add a crowd → AI flags bots with reasons; organizer unticks one real person.
3. Attendee enters with just an email, sees the full cost in rupees, switches to Urdu.
4. Run the draw → winners get QR NFT tickets, everyone else is on the waitlist.
5. Gate: scan a ticket → green. Scan again → red. Try to resell at 3× → refused.
6. **Verify** → two green checks. Then show the **same flow on Fuji** in the explorer.

**2:20 Why it wins (25 s).** "Fair, scam-proof, refundable and verifiable, and it works for workshop seats, merch drops and sponsor giveaways, not just concerts. First users: university societies like GDGoC."

**2:45 Close (15 s).** "Ticket-a-Lot: get in fairly, every time. The contract is live on Fuji at [address]. Scan the QR to try it."

## Likely judge questions
- *Can the organizer cheat the randomness?* They commit to the seed before entries open; the draw mixes it with `block.prevrandao`. Upgrade path: Chainlink VRF.
- *What stops one person using 100 wallets?* AI flags shared funding, burst sign-ups and email aliases; roadmap adds one entry per student email.
- *Why blockchain?* Tickets can't be copied, resale caps and refunds are enforced by code, and the draw is publicly checkable.
- *Gas cost?* About 0.001 AVAX per action on Fuji; the draw loops over entrants, so batches of a few hundred per event for now.
- *How do non-crypto people pay?* Email entry today (embedded wallet in production); JazzCash/Easypaisa through an on-ramp is next.

## Avoid
- Don't demo only the simulation: judges want the **Fuji contract**.
- Don't claim features that are demo-only as live (email sending, JazzCash). Say "roadmap".
- Don't rely on hall Wi-Fi: hotspot + backup video.
