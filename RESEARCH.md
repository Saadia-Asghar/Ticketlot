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

---

## Round 2: community research (Reddit, fan forums, scam advisories)

Note: Discord servers are private and not searchable, so they couldn't be researched online. Ask in the Avalanche and GDGoC Discords at BASECAMP instead (questions above). Web search also surfaced few raw Reddit threads, so most evidence here is from articles that quote fans' Reddit and Twitter posts.

| # | Finding | Evidence |
|---|---|---|
| F6 | "Verified Fan" lotteries feel unfair when they're opaque: missing access codes, "you're no longer verified" account errors, no explanation of who got in | [NBC](https://www.nbcnews.com/pop-culture/ticketmaster-says-verified-fan-registration-doesnt-measure-fandom-fans-rcna81187), [PiunikaWeb](https://piunikaweb.com/2023/02/07/ticketmaster-verified-fan-program-not-working-despite-getting-email/), [404 Media](https://www.404media.co/why-scalpers-can-get-olivia-rodrigo-tickets-and-fans-cannot/), fans' Reddit post quoted by [TicketNews](https://www.ticketnews.com/2019/10/taylor-swift-fans-presale-tickets-lover-fests/) |
| F7 | First-time wallet users struggle with the recovery phrase, phishing sites asking for it, gas fees and being on the wrong network. Most losses come from phishing and rushed approvals, not hacks | [MetaMask support](https://support.metamask.io/privacy-and-security/basic-safety-and-security-tips-for-metamask), [Consensys](https://consensys.io/blog/metamask-secret-seed-phrase-and-password-management), [CoinGecko](https://www.coingecko.com/buzz/complete-beginners-guide-to-metamask) |
| F8 | Ticket scams follow one pattern: a listing on social media, then the chat moves to WhatsApp/Telegram, a "proof" screenshot or ID is sent, payment is made in advance. Fake events have no verifiable organizer | [Singapore Police](https://www.police.gov.sg/media-hub/news/2024/20240202_police_advisory_on_scams_involving_the_sale_of_concert_tickets), [The Quint](https://www.thequint.com/news/webqoof/in-person-scam-where-scammers-make-you-book-concert-and-event-tickets-and-disappear), [Daily Pakistan: IBA fake tickets, Bahawalpur fake concert](https://en.dailypakistan.com.pk/?p=196853) |

### New features from round 2
| Feature | Finding |
|---|---|
| **Wallet walkthrough** page: 5 steps with live checks (wallet detected → recovery-phrase safety check → on Fuji → has test AVAX → ready), a plain-words glossary, and a "practice without a wallet" exit | F5, F7 |
| Recovery-phrase **safety quiz** before continuing ("Would you ever type your phrase into a website?") | F7 |
| Gas explained in rupees: a draw entry on Fuji costs a fraction of a rupee in test AVAX, which is free | F7 |
| **Verified organizer** badge with the organizer's wallet, on every event | F8 |
| **Scam warning signs** box next to the ticket checker: "a screenshot is not a ticket" | F8 |
| "Why didn't I win?" links straight to the fairness check, so a loss is explained | F6 |
