# Ticket-a-Lot: security audit and persona flow tests

Date: 28 Nov 2026. Scope: smart contract (`contracts/TicketALot.sol` v2), Supabase database rules (`supabase/schema.sql`), the website (`web/`), hosting config (`vercel.json`), and every user journey.

## 1. Smart contract

| # | Severity | Finding | Status |
|---|---|---|---|
| C1 | High | If an organizer never ran the draw (lost secret, disappeared), entrants' deposits were stuck forever | **Fixed:** `claimRefund` works 3 days (`DRAW_GRACE`) after entries close; the organizer can no longer draw after that |
| C2 | Medium | Only the organizer could check tickets in, so gate staff could not use the contract | **Fixed:** `setGateStaff(event, wallet, allowed)`; organizer or approved staff can `checkIn` |
| C3 | Low | Tickets could still be listed / bought after an event was cancelled | **Fixed:** `listForResale` and `buyResale` revert on cancelled events |
| C4 | Info | Randomness = organizer's committed secret + `block.prevrandao`. The organizer can't change the secret, but a validator has slight influence over prevrandao | Accepted for a hackathon; upgrade path is Chainlink VRF |
| C5 | Info | The draw loops over all entrants in one transaction | Fine for hundreds of entrants; batching needed for thousands |
| C6 | Info | Cancelled events refund the original payer, not a gift recipient | By design: whoever paid gets the money back |

Already in place: OpenZeppelin ERC-721, `nonReentrant` on every payout, checks-effects-interactions, one entry/ticket per wallet, transfers only through the capped market or gifts, withdrawn sales must be paid back before cancelling.

**Tests:** `build/test-contract.js` (latest GitHub version, which also adds signed gate codes against screenshot QRs and sales locked until the event starts) runs 41 checks on a local chain. **41 passed, 0 failed** (28 Nov 2026).

## 2. Database (Supabase)

| # | Severity | Finding | Status |
|---|---|---|---|
| D1 | Medium | An event update could change `created_by` (the owner) | **Fixed:** trigger `lock_event_owner` blocks it |
| D2 | Low | Profile and organizer updates had no `with check` | **Fixed:** updates must keep the row owned by the same user |
| D3 | Info | A linked wallet is checked by signature in the browser only | Known; move the check to a Supabase Edge Function for production |
| D4 | Info | Email confirmation is off (as requested), so someone could sign up with an address they don't own | Accepted trade-off; passwords still protect accounts |

Row-level security is on for every table: profiles (own row only), events (public read of published events, admin edit), event_members, entries (own entry or event team), check-ins (team only, one per ticket), organizers (public read, own write), team_requests (own request or event admin; decisions only through `review_team_request`, admin-only). Storage uploads are limited to the user's own folder.

## 3. Website and hosting

| # | Severity | Finding | Status |
|---|---|---|---|
| W1 | High | Organizer-supplied image URLs (covers, logos) and colours were placed into HTML/CSS unchecked, which allows script injection | **Fixed:** only `https://` or `data:image/...` URLs and `#hex` colours are used; anything else is dropped |
| W2 | Medium | Missing hardening headers | **Fixed:** `X-Frame-Options: DENY`, `Strict-Transport-Security`, `Permissions-Policy`, plus existing `nosniff` and `Referrer-Policy` |
| W3 | Medium | Supabase auth callback deadlock froze sign-in | **Fixed** earlier: no Supabase calls inside `onAuthStateChange` |
| W4 | Info | No Content-Security-Policy yet (inline handlers and CDNs) | Recommended next step |
| W5 | Info | The draw secret is kept in the organizer's browser | Losing it is now safe (C1 refunds) |

**Secrets scan:** no private keys or service-role keys in the repo; the only JWT is the public `anon` key (meant to be public). The test deployer wallet's key is stored outside the project and never committed.

**Injection test:** a fake event with `<img onerror>` in its name, a `javascript:` image, a colour containing `" onmouseover=` and a malicious logo was rendered on the Events page. **No script ran**; the name showed as plain text and no injected attributes reached the page.

## 4. Persona flows, step by step (tested 28 Nov 2026)

| Persona | Steps | Result |
|---|---|---|
| **Visitor** | Welcome walkthrough opens → close with × → menu shows Home, Why us, Events → homepage explains NFT tickets on Avalanche, 6 reasons, hackathon requirements | Pass |
| **Attendee (NFT ticket)** | Menu → Get tickets → Home, Events, My tickets, Results → open an NFT-ticket event → "Get my NFT ticket" with name + Gmail → ticket issued instantly → confirm attendance → transfer to a friend | Pass |
| **Attendee (fair draw)** | Open a fair-draw event → enter with email → result checked on Results page ("You won! Ticket #23") → fairness proof matches | Pass |
| **Organizer** | Menu → Organize → Home, Events, Console, Create event, Gate → describe event (defaults to NFT tickets; "fair draw" in the text switches to a draw) → ticket rules, templates, sharing in named sections → entries arrive, 14 bots flagged → run draw (30 tickets) → publish results → console tabs: Overview, Events, Entries, Gate team, Live monitor, Money | Pass |
| **Gate worker** | Menu → Work the gate → Home, Gate → scanner locked → request access for the event → organizer approves in Console → scanner unlocks → first scan WELCOME, second scan DENIED, ticket #9999 DENIED (fake) | Pass |

Found and fixed during these tests: a gate worker couldn't request access to an event that hadn't been published yet.

Note: the frontend was then replaced with the latest version from GitHub (commit bcfa04d), as requested. The persona flows above were run on the previous frontend and should be re-run on the new one.

Not tested: the same flows with two real Supabase accounts on two devices, and on-chain actions with contract v2 (waiting for test AVAX to deploy it).

## Deployment (28 Nov 2026)
The new contract (GitHub version, 41/41 tests) is live on Fuji at [0x760888773371AdA445Daca58C8DC1b115A30f879](https://testnet.snowtrace.io/address/0x760888773371AdA445Daca58C8DC1b115A30f879). Every function in the ABI is in the deployed code. The first version (0x2603…03E0) stays on-chain but the site no longer uses it.

## Audit, 28 Nov 2026 (evening)
- Contract: 41/41 tests pass. The deployed contract at 0x7608…f879 contains every function in the ABI.
- Fixed: event names read from the blockchain were put into the page unescaped on the Live on Fuji page, so anyone could create an event whose name injects HTML. They are now escaped (fuji.js and app.js chainView).
- Checked: My tickets reads ownership straight from the contract (ownerOf, tickets), so it cannot show a ticket the wallet does not own.
- Event photos load from images.unsplash.com over https and pass the existing safeImg check.
