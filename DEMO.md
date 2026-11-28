# Ticket-Lot demo (about 3 minutes)

**One line:** Ticket-Lot lets anyone sell NFT tickets on Avalanche, and run a fair draw when they want one. Use one, the other, or both.

## Before you record
- MetaMask or Core on **Avalanche Fuji**, two accounts, each with test AVAX from the faucet.
- Open https://ticketlot.vercel.app and press Ctrl+Shift+R.
- Have Snowtrace open in a second tab: https://testnet.snowtrace.io/address/0x760888773371AdA445Daca58C8DC1b115A30f879

## 1. The problem (20 s), on the Home page
"Fake tickets, scalpers, and bots that buy everything in seconds. Ticket-Lot puts the rules in a smart contract on Avalanche."
Point at: *Tickets you truly own*, the Avalanche/AVAX pills, and the Why on Avalanche cards.

## 2. Sell tickets (60 s), Menu → Live on Fuji, left card
1. Event name "GIKI Tech Talk", price 0.01, 50 tickets → **1. Create ticket sale** → confirm. Say: "This created the sale on Avalanche."
2. **2. Buy a ticket** → confirm. Say: "The ticket is now an NFT in my wallet."
3. Click **See the NFT on Snowtrace**. Say: "Resale is capped at 110% by the code."
4. **The gate (the key moment):** open **My tickets → Gate QR** on your laptop. On your phone, open the site → **Verify ticket → Scan with camera** and point it at the QR. It shows **VALID**. Press **Admit and mark used** (phone wallet must be the organizer's). Scan the same QR again: **DENIED, already used**. Say: "A screenshot or a copied QR can't get in twice. This is what stops fake tickets."

## 3. Run a draw (60 s), right card
1. "2 free hoodies", 2 winners, deposit 0 → **1. Create draw** → confirm. Say: "A sealed secret is locked on-chain now, so nobody can change the winners later."
2. **2. Enter** → confirm. Switch to the second wallet, **Enter** again.
3. Switch back to the organizer wallet → **3. Pick winners** → confirm.
4. **4. Show winners and check**: point at *Fair: the secret matches*.
Say: "Draws are for giveaways and sold-out events. If there's a deposit, people who don't win get it back from the contract."

## 4. Both together (20 s)
"An organizer can sell 50 tickets and also give away 2 VIP passes by draw, for the same event. Or only one of the two."

## 5. Close (20 s), on the Home page, BASECAMP requirements card
- Working contract on Avalanche Fuji (show Snowtrace: the transactions you just made).
- Track: NFTs and digital ownership, plus payments (refunds and payouts by contract) and AI (event setup, bot flags).
- Open source on GitHub, live on Vercel.

## If something goes wrong
- "Not enough test AVAX": use the faucet, or switch to the account that has AVAX.
- "You cancelled it in your wallet": press the button again and confirm.
- Pick winners only works from the browser that created the draw (it holds the sealed secret).
