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

---

## Round 3: what the best ticketing sites do to win users

| Site | What they do well | Source |
|---|---|---|
| **DICE** | Price shown once, all-in, no surprise fees. Tickets locked to the phone (anti-scalping). Sold-out shows switch to a **waiting list** that notifies fans when a ticket comes back | [TicketNews](https://www.ticketnews.com/2019/09/mobile-ticketing-app-dice-puts-fans-first-with-transparency-waiting-lists/), [DICE blog](https://dice.fm/blog/identify-fan-demand-with-the-waiting-list?lng=en-CA), [Wikipedia](https://en.wikipedia.org/wiki/Dice_(ticketing_company)) |
| **Luma** | "Pretty simple": a clean event page, registration asks only **name + email** by default, and a **calendar invite** arrives right after sign-up | [Ticket Tailor review](https://www.tickettailor.com/blog/luma-reviews-summary-pros-cons), [Medium](https://medium.com/@bezzam/organizing-an-event-ditch-google-forms-use-luma-451bde77f5a9) |
| **Eventbrite & checkout research** | Most buyers abandon at checkout (~69% by vendor estimates). Fixes: no forced account, fewest fields, full price up front, single page, mobile first | [Stager](https://stager.co/en/resources/stager-academy/sell-your-tickets/checkout-friction-cart-abandonment/), [Ticketsauce](https://www.ticketsauce.com/why-single-page-checkout-wins-data-dollars-and-design-for-event-ticketing), [Zoho Backstage](https://www.zoho.com/backstage/event-ticket-page-abandonment.html) |

(Vendor figures are directional, not rigorous.)

## Personas and where they get stuck

| Persona | Goal | Problem point | Better option we added |
|---|---|---|---|
| **Hira, first-time fan** | Get a seat without stress | Has no crypto wallet; "connect wallet" is where most people quit | **Enter with email**: name + email only, a ticket wallet is created for her (demo of an embedded wallet). The wallet route stays for crypto users |
| | | Doesn't know the full cost | **Cost box** before entering: deposit + network fee = total, and what comes back if she loses |
| | | Forgets the event date | **Add to calendar** right after entering and after winning |
| | | Loses, feels cheated | Waitlist position + **"notify me"** + link to the fairness proof |
| **Bilal, organizer** | Fill seats fairly, no drama | Hard to spread the word | **Share link** button on the event |
| | | Unsure what each screen does | **Help panel** on every page + first-visit tour |
| **Usman, gate volunteer** | Fast yes/no | Typing on a phone in a queue | Big input, Enter key submits, input auto-clears |
| **Sana, resale buyer** | Buy a spare ticket safely | Can't tell real from fake | Ticket checker + scam warning list |
| **Everyone** | Understand the app quickly | Too many new concepts at once | **3-step first-visit tour**, "?" Help on every page, FAQ on the home page |

---

## Round 4: local users in Pakistan

Reddit (r/pakistan) threads and Discord servers did not show up in web search, so this round uses Pakistani news, reviews and organizer posts. **To do at BASECAMP:** post the 5 validation questions in r/pakistan, r/islamabad and the GDGoC/Avalanche Discords, and add real quotes here.

| # | Finding | Evidence |
|---|---|---|
| F9 | Pakistani ticket sites leave buyers stranded: events "postponed until further notice" with no refund; buyers of online cricket tickets had to queue at courier centres to collect paper copies | [Trustpilot: Ticketwala](https://es.trustpilot.com/review/ticketwala.pk), [Dunya News](https://dunyanews.tv/amp/english/866721.php), [ProPakistani: PSL online tickets](https://propakistani.pk/2020/02/24/alert-you-might-lose-your-money-by-buying-psl-2020-tickets-online/) |
| F10 | University and community events run on Google Forms + WhatsApp: people register twice, payments are checked by hand from screenshots, there's no real confirmation and check-in queues are long | [Organizer post, LinkedIn](https://pk.linkedin.com/in/adnanzakaa), [CoFee Events](https://cofee.life/blog/best-online-event-management-platform-in-2025-how-cofee-events-transform-bookings-and-check-ins) (vendor) |
| F11 | Mobile wallets are mainstream, crypto is not: JazzCash ~21M and Easypaisa ~18M monthly active users (mid-2025); cash is still ~34% of GDP | [Dawn](https://www.dawn.com/news/1931181), [Profit](https://profit.pakistantoday.com.pk/2025/12/26/pakistans-digital-payments-lag-regional-peers-despite-rapid-growth-pwc/) |

## Who uses Ticket-a-Lot

| User | What they allocate | Why they'd switch |
|---|---|---|
| **University societies & GDGoC chapters** (GIKI, NUST, LUMS, FAST…) | Workshop seats, concert passes, dinner tickets | Replaces Google Forms + WhatsApp screenshots: no duplicates, automatic confirmation, QR check-in (F10) |
| **Hackathon & conference teams** | Limited participant slots, swag | Fair selection that applicants can verify |
| **Concert & festival promoters** | Tickets for high-demand shows | Stops fake tickets and overselling, the cause of Solis and similar chaos (F3) |
| **Brands & small businesses** | Limited merch, sneaker and product drops | Bots can't win; resale capped |
| **Sponsors** | Giveaways, VIP meet-and-greets | Public proof the winner wasn't picked by a friend |
| **Attendees (students, fans)** | — | Equal chance, refund guaranteed, works in Urdu and with an email |

## Roadmap: features worth adding next
| Feature | Why | Finding |
|---|---|---|
| **Pay with JazzCash / Easypaisa** through a crypto on-ramp partner | That's how Pakistanis already pay online | F11 |
| **WhatsApp result notifications** | People live on WhatsApp; email is often ignored | F8, F10 |
| **Student email verification** (.edu.pk) to cap one entry per student | Stops one person entering with many wallets | F2, F10 |
| **Offline gate mode** (scan list cached on the phone, syncs later) | Venue internet is often bad | F3 |
| **Group entry**: enter with up to 3 friends, win or lose together | People go to events in groups | — |
| **Auto-refund if the event is cancelled** (contract returns all deposits) | Ends "postponed, no refund" | F9 |
| **Organizer dashboard**: demand, no-shows, waitlist size | Plan extra dates, like DICE | Round 3 |
| **Chainlink VRF** randomness | Stronger randomness guarantee | — |
| Urdu & rupee display | Local users | F11 (done) |

---

## Round 5: what organizers and attendees complain about on existing platforms

**Access limits (honest note):** Reddit blocks both the research tool and the in-app browser, so no Reddit threads could be read directly. Discord servers and Slack workspaces are private; the Slack connector needs to be authorized before it can search. Evidence below is from review sites (Capterra, G2, TrustRadius, BBB), Discord's public feedback forum, and organizer surveys. **At BASECAMP:** post the 5 questions (top of this file) in the Avalanche Team1 and GDGoC Discords and paste replies here.

| # | Finding | Evidence |
|---|---|---|
| F12 | **Fees feel hidden** until checkout; organizers lose sales to it | [Capterra: Eventbrite reviews](https://www.capterra.com/p/114949/Eventbrite/reviews/), [RunSignup comparison](https://info.runsignup.com/?p=37268) (competitor) |
| F13 | **Payouts held** until after the event; organizers can't fund the event with their own sales | [TrustRadius review](https://www.trustradius.com/reviews/eventbrite-2021-04-22-11-29-52) |
| F14 | **Spam registrations** with no tool to clean them | [Capterra: Eventbrite reviews](https://www.capterra.com/p/114949/Eventbrite/reviews/) |
| F15 | **Refund ping-pong**: platform says "ask the organizer", organizer says "ask the platform" | [BBB complaints](https://prod.bbb.org/us/ca/san-francisco/profile/online-event-registration/eventbrite-inc-1116-76754/complaints?page=1) |
| F16 | **No-shows up to ~50% at free events**; fixes: reconfirm 24–48 h before, caps, small refundable deposits | [Eventbrite tipsheet](https://www.eventbrite.com.au/blog/?p=324316), [TickPick](https://www.tickpick.com/blog/organizer/reduce-no-shows-free-events), [AddEvent](https://www.addevent.com/blog/why-people-register-for-your-events-but-never-show-up) |
| F17 | **Discord communities** want: a firm "attending" status (not just "interested"), attendee caps, role-restricted sign-up, reminders, reusable templates | [Discord feedback: RSVP & reminders](https://support.discord.com/hc/en-us/community/posts/4415254271255-Adding-RSVP-options-and-event-reminders-to-Events), [Broaden responses](https://support.discord.com/hc/it/community/posts/4414843949847-Broaden-Responses-to-Events), [Improved Events](https://support.discord.com/hc/th/community/posts/7628935061655-Improved-Events) |
| F18 | Organizers' top stress after budget: **getting the right attendees in the door** and engagement | [Swoogo 2025 Eventscape](https://swoogo.events/guides/2025-eventscape/), [PCMA](https://www.pcma.org/budget-woes-top-list-event-planners-biggest-challenges/) (vendor/industry surveys) |

### What we built from round 5
| Feature | Fixes |
|---|---|
| **Confirm-your-spot**: winners tap "I'm coming"; organizer releases unconfirmed tickets to the waitlist in one click | F16, F17 (firm attending status) |
| **Who can enter**: everyone, or only emails from chosen domains (e.g. `giki.edu.pk`), the web equivalent of Discord role-gating | F14, F17, F18 |
| **Templates**: save an event setup and reuse it for the next workshop | F17 |
| **Share kit**: ready-made announcement text for WhatsApp, Discord and Slack | F17, F18 |
| **Fee line in the cost box** ("Platform fee: 0 during beta") | F12 |
| Already had: escrowed self-serve refunds (no ping-pong, F15), AI spam flags (F14), contract payouts withdrawable after the draw (F13) | |

---

## Round 6: gaps in existing ticketing, and how Ticket-a-Lot fills them
| Gap organizers report | Evidence | Ticket-a-Lot |
|---|---|---|
| Payouts held until after the event | [SimpleTix](https://simpletix.com/best-eventbrite-alternatives-what-to-look-for), [Sched](https://sched.com/blog/event-ticketing-platforms/) (vendors) | Withdraw from the contract right after the draw |
| Limited access to own attendee data | [SimpleTix](https://simpletix.com/blog/Features), [Ticket Fairy](https://www.ticketfairy.com/blog/2026-guide-what-event-marketers-should-look-for-in-a-ticketing-platforms-marketing-features) | CSV export of every entry, any time |
| Real-time analytics | [TickPick](https://www.tickpick.com/blog/whats-the-easiest-way-to-manage-attendees-for-a-live-event) | Dashboard: entries, flags, sales, check-ins |
| Proof of attendance and fan loyalty | [AMT Lab: NFT ticketing & POAP](https://amt-lab.org/blog/2025/3/ninghong-nft-ticketing-amp-poap-enhancing-audience-engagement-in-art-institutions), [Ticket Fairy: NFT ticketing](https://www.ticketfairy.com/blog/nft-ticketing-for-festivals-hype-or-game-changer-for-admissions) | Ticket becomes an attendance collectible after check-in; loyalty count |
| Nobody can check if a lottery was fair | Rounds 2–3 (F4, F6) | Public, recomputable draw on Avalanche |
New page: **Why us** (benefits + side-by-side comparison). Roadmap from this round: organizer-set resale royalty (contested in the market, so optional), perks for returning fans.

---

## Round 7: UX clean-up rules
| Rule | Source | Applied |
|---|---|---|
| Show the most important options first; reveal specialised ones on request (progressive disclosure) | [Jakob Nielsen](https://jakobnielsenphd.substack.com/p/progressive-disclosure), [IxDF](https://ixdf.org/encyclopedia/progressive_disclosure.html) | Organizer form: basics first; ticket rules, templates and sharing in named sections |
| Depth of UI depends on the user's role | [arc42: progressive disclosure](https://quality.arc42.org/approaches/progressive-disclosure) | Nav shows 1–4 items per persona; organizer step bar only for organizers |
| More choices = slower decisions (Hick's law) | [UX Tigers](https://uxtigers.com/post/progressive-disclosure) | Header cut from ~15 controls to logo + persona nav + one Menu |
| Don't hide daily tasks; label "more" controls specifically | [UXPin](https://www.uxpin.com/studio/wp-json/wp/v2/posts/41489) | Main actions stay visible; expanders say what's inside |
| Fewer words, more visuals | — | Hero illustration, 3 choices, 3-step strip; long explanations moved to Why us |
