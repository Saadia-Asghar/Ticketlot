# Ticket-a-Lot: user research → page design

Desk research done on 27 Nov 2026 (news, surveys, industry write-ups). Not interviews; validate at BASECAMP by asking 5–10 attendees the questions at the bottom.

## Findings

| # | Finding | Evidence |
|---|---|---|
| F1 | Fans fear fake tickets and scams more than price | Aventus survey: ~⅔ of US buyers worried about counterfeits; 80% would rather avoid secondary markets ([Westword](https://www.westword.com/music/aventus-survey-shows-people-hate-ticket-scams-and-scalpers-10775869/)). ~6 in 10 Londoners hit by ticket fraud or know someone who was ([Yahoo](https://ca.news.yahoo.com/six-10-londoners-fallen-victim-173712266.html)) |
| F2 | Release-time panic: people feel they must buy *instantly*, and bots win that race | 77% feel pressure to buy at release ([PR Newswire](https://prnewswire.com/news-releases/new-study-us-consumers-fear-scams-when-purchasing-concert-tickets-300712340.html)); bots buy in bulk instantly ([Cultural Economics](https://culturaleconomics.org/how-to-get-rid-of-ticket-bots/)) |
| F3 | In Pakistan the pain is fake tickets, overselling and gate chaos | Solis Festival Islamabad abandoned after crowds with fake tickets ([SecuringIndustry](https://securingindustry.com/security-documents-and-it/fake-tickets-lead-to-chaos-at-pakistan-music-festival/s110/a11339)); a university concert sold ~3,500 tickets for ~2,000–2,500 seats; ~1,000 fans' tickets wouldn't scan at an Atif Aslam concert ([Daily Times](https://dailytimes.com.pk/568969/atif-aslams-concert-marred-by-mismanagement/)); hoax events sold on Facebook |
| F4 | Lotteries help, but people still feel frustrated if they can't see *why* they lost; returned tickets should go to unlucky fans | ([Yahoo/Guardian](https://ca.news.yahoo.com/taylor-swift-fred-again-gig-083049748.html), [Courty, KCL](https://culturecase.kdl.kcl.ac.uk/research/2025/07/use-centralised-exchange-beat-ticket-scalpers)) |
| F5 | Crypto wallets are the #1 barrier for normal users; successful NFT ticketing hides the blockchain | ([Tixy/Medium](https://medium.com/tixynft/lowering-the-entry-barriers-to-nft-ticketing-9f58ef3821fa), [Forkast](https://forkast.news/poor-user-experience-holding-back-web3-adoption/)) |

## Personas
1. **Hira, student fan.** Wants a fair shot, scared of fake WhatsApp/Facebook resale tickets, has never used crypto.
2. **Bilal, society organizer.** Needs to stop bots and overselling, and wants proof he didn't favour friends.
3. **Usman, gate volunteer.** Has a phone and a queue of 500 people. Needs a clear yes/no in one tap.
4. **The skeptic.** Anyone who suspects the draw was rigged.

## Design decisions (finding → page)
| Decision | Why | Page |
|---|---|---|
| Separate **Attend** page with zero crypto words: "Enter", "You won", "Get my money back" | F5 | Attend |
| **Status tracker** (Entered → Draw → Won / Waitlist #n / Refund) so losing isn't a mystery | F4 | Attend |
| No countdown race: entries are open for a window, timing doesn't matter | F2 | Attend, Home |
| **"Is this ticket real?" checker** before buying a resale ticket off social media | F1, F3 | Attend |
| Hard capacity = number of NFTs ever minted (can't oversell) | F3 | Organize |
| **Gate page**: giant green ✅ / red ⛔, admitted counter vs capacity | F3 | Gate |
| Waitlist auto-promotion when a ticket is returned | F4 | Organize, Attend |
| One-click **Verify** in plain words, raw values hidden under Advanced | F4, persona 4 | Verify |

## Questions to ask at BASECAMP (validation)
1. Last time you tried to get a ticket for something popular, what went wrong?
2. Have you or a friend bought a fake ticket? Where from?
3. Would you trust a lottery more than first-come-first-served? Why or why not?
4. Would you install a wallet app to get a ticket? What would stop you?
5. Organizers: how do you check tickets at the gate today?
