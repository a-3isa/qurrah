# Council verdict: the whole project (2026-12-18)

Five independent advisors (Contrarian, First Principles, Expansionist, Outsider, Executor) looked at the product, the system flow, the development workflow and the overall process. Five anonymous peer reviews followed, then a chairman's synthesis. Two of the reviewers' claims were checked against the code and corrected (marked **checked in code**).

## Where the council agrees

- The software is in good shape. Engineering risk is low, hardware risk is high, and market risk is total and untested.
- Building has replaced selling. Agents make code cheap, so 66 PRs say nothing about demand.
- Manual mode is the product to sell now. Smart bands are the later upsell.
- A school director cannot buy yet: there is no name, no price, and no one-page answer to "where is the data, who sees it, what does it cost".
- Freeze features. Change code only for bugs and pilot blockers.

## Where the council clashes

- **Narrow or broad pitch.** Lead with the narrow promise, "parents are told reliably when their child is absent", and show the rest in the demo.
- **Expansion.** The Gulf, school chains and selling bands to parents are premature. Two points are kept: build speed helps close a sale ("tell me what's missing, see it next Thursday"), and the owner console makes school groups a real target later.
- **Deadline.** Schools choose in spring for September. A free pilot has to run in the February term to make September 2027.

## Blind spots

- **Checked in code:** the 08:15 notice fires only for a child marked Absent (`apps/api/src/attendance/attendance.service.ts`, `sendAbsenceNotices`). A forgotten register sends nothing, so the absence is missed silently. Nobody is reminded when a register isn't taken; the dashboard only shows "Not marked" to someone who opens the page.
- **Checked in code:** daily notices go by push. WhatsApp sends only the one sign-up code per parent.
- Push has never been checked on a real phone.
- Teacher habit decides whether manual mode works: are there classroom PCs, and will teachers mark every period?
- The first pilot is live production: a real server, backups, an alert if the 08:15 job fails, someone to answer a worried parent at 08:20, and the ability to debug without agents.
- Runway and kill criteria are not written down.
- Does Ahmed want to sell? A school insider as partner may matter more than any feature.
- Outside gatekeepers: Ministry of Education rules on wearables, a data-processing agreement, hosting under Law 151/2020.

## Recommendation

1. Freeze features: no PR unless a named school asked for it or it blocks the pilot. Clear the Dependabot and stale PRs in one sitting.
2. Lock the name, buy the domain, redeploy the site, test the contact form.
3. Set three numbers: Essentials price per student, setup fee, pilot terms (February term free, then a stated price).
4. Get pilot-ready on production: real host (Law 151 "pending legal review"), Firebase key restricted, one real push on a real phone, backups, an alert if the 08:15 job fails, and a "register not taken" reminder.
5. Sell: 20 schools listed, 5 meetings in two weeks, 10 visits before February, each demo watched silently with a director, a teacher and a parent.
6. Hardware becomes a separate proof project at the pilot school once it signs.
7. Write down kill criteria (for example: no signed pilot by 31 March 2027 means changing the offer or bringing in a sales partner).

**First thing:** lock the name and the three prices in one sitting, then book five school meetings before opening another PR.
