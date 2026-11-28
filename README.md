# Ticket-a-Lot 🔺

**Recording the demo?** See [DEMO.md](DEMO.md) for the 3-minute script.

**Live site:** https://ticketlot.vercel.app

**Smart contract (Avalanche Fuji):** `0x760888773371AdA445Daca58C8DC1b115A30f879`, see [Snowtrace](https://testnet.snowtrace.io/address/0x760888773371AdA445Daca58C8DC1b115A30f879)

AI-assisted, verifiably fair ticketing and allocation on Avalanche. Built for BASECAMP 2026 (GDGoC GIKI).

- `contracts/TicketALot.sol`: ERC-721 tickets, commit-reveal random draw, escrowed refunds, waitlist, capped resale, single-use check-in
- `web/`: demo mode (no wallet needed) + live mode on Fuji via Core Wallet
- `PLAN.md`: full plan, architecture, deployment steps, demo script
- `RESEARCH.md`: user research, personas, and how they shaped each page
- `SETUP.md`: Supabase login and roles, Vercel hosting, Fuji contract
- `HACKATHON.md`: rules checklist, judging answers and the 3-minute pitch
- `AUDIT.md`: security audit (contract, database, website) and step-by-step tests for every persona
- `supabase/schema.sql`: database tables, roles and security rules

## Run locally
```
npx http-server web -p 5173
```
Open http://localhost:5173

## Deploy to Fuji
See PLAN.md §6, then set `CONTRACT_ADDRESS` in `web/app.js`.
