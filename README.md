# VisionSure at NHRD 2026: booth game app

Self-serve red-lens games with lead capture, for 4–5 December 2026.

| Page | Who uses it | What it does |
| --- | --- | --- |
| `/play` | Visitors' phones (QR code) | Pick a game, register, play against the clock, see the result and prize |
| `/play?game=wall` | QR on the wall panels | Goes straight to *Find Your Blind Spots* (4 keywords) |
| `/play?game=grid` | QR on the TV | Goes straight to *The Invisible Word Search* (6 clue words) |
| `/play?kiosk=1` | Booth tablets | Same game, but never remembers details and resets for the next player |
| `/screen?key=SCREEN_KEY` | Booth TV | Word-search grid with red camouflage, countdown, clues, leaderboard and QR |
| `/screen/calibrate?key=SCREEN_KEY` | Setup day | Colour test: check every colour through the real red lens |
| `/leaderboard` | Optional second TV | Fastest finishers for both games |
| `/admin` | VisionSure team | Live stats, leads, CSV export, settings, voucher codes, grand prize draw |

## How the games work

- **Registration first.** Name, company, role, work email, mobile, team size and consent. Every player is a lead.
- **Wall game.** Guests read each panel through the red lens and type the 4 keywords.
- **Screen game.** The TV shows a 12×12 grid. Benefit words are drawn in violet, problem words and filler in magentas and pinks, with drifting pink lines on top. Through the red lens, everything pink disappears and the violet benefit words turn dark. Guests get clues ("Glasses, the formal way (10)"), not the words. The grid reshuffles every 90 seconds and gets harder each round (across → down → diagonal → backwards). A secret bonus word appears diagonally every 3rd round.
- **Scoring.** Answers are checked on the server (case, spaces and hyphens ignored). The clock runs on the server, so it can't be faked.
- **One go per game per day** for each email address. Players can still play the other game.
- **Prizes.**
  - Found them all → handkerchief from the self-serve bin.
  - Secret word, or the lucky draw (default 1 in 20 complete players) → premium prize. The next unused voucher code is shown on screen and emailed. A daily cap (default 20) stops you running out.
  - Grand prize: drawn from the admin page, and the winner is emailed.
- **Leads.** Every player goes into the database. Players with 500+ employees, or anyone who taps *Book a free eye camp*, become **hot leads**, and an alert goes to `HOT_LEAD_EMAILS`.
- **Day 2.** Answers switch automatically on 5 Dec (India time). You can also force a day in Admin › Settings.

All words, clues, prizes, colours, consent text and team sizes can be edited in **Admin › Settings**. No redeploy needed.

## Deploy to Vercel (about 15 minutes)

1. **Put the code on GitHub.** Create a private repo and push this folder (`git init && git add . && git commit -m "init" && git push`).
2. **Import it in Vercel.** vercel.com → *Add New › Project* → pick the repo → *Deploy*. The first deploy fails until step 3 is done. That's expected.
3. **Add a database.** In the project: *Storage › Create › Neon (Postgres)* → connect it to the project. This sets `DATABASE_URL` automatically. Tables are created on first use.
4. **Add environment variables** (*Settings › Environment Variables*). See `.env.example`:
   - `ADMIN_PASSWORD`: password for /admin
   - `SESSION_SECRET`: any long random string
   - `SCREEN_KEY`: secret for the TV URL
   - `NEXT_PUBLIC_SITE_URL`: e.g. `https://play.visionsure.in`
   - `RESEND_API_KEY`, `FROM_EMAIL`: for emails (step 5)
   - `HOT_LEAD_EMAILS`: comma-separated sales addresses
5. **Emails.** Create a free account at resend.com, add the `visionsure.in` domain, and ask whoever manages DNS to add the records Resend shows. Then put the API key in `RESEND_API_KEY`. Until then the app works, but emails are only logged.
6. **Redeploy** (*Deployments › Redeploy*).
7. **Own address (optional).** *Settings › Domains* → add `play.visionsure.in` → add the CNAME record Vercel shows.

## Before the event

- [ ] Admin › Settings: real keywords, clue words, bonus words, consent text and privacy link
- [ ] Admin › Vouchers: paste the partner's codes
- [ ] Booth TV: open `/screen/calibrate?key=…`, check every colour through the real lens, and adjust colours in Settings if needed. Set the TV picture mode to *Standard*, with *Vivid* and auto-brightness off.
- [ ] Booth tablets: open `/play?kiosk=1` and pin the browser (Guided Access on iPad, screen pinning on Android)
- [ ] Print QR codes for `/play?game=wall` (wall panels) and `/play` (standees)
- [ ] Test the whole flow on venue Wi-Fi and on the 4G backup
- [ ] Do a test registration with your own email, then delete it from the database (or ignore test emails in the CSV)

## Local development

```
npm install
npm run dev
```

Without `DATABASE_URL`, the app uses an in-memory database (data is lost on restart). The admin password is `admin` and the screen key is `dev`.
