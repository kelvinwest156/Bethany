# Bethany — Protestant Union Community

A warm, sunlit **light-theme** full-stack campus church web application for **Protestant Union Community** — uniting **GHAMSU** (Yellow/Blue/White), **EPSU** (Deep Wine/White), **ZISAM** (Black/Light Teal/White), and **Associates** (Light Blue/Gray) for Sunday Gift Exchanges (*The Magi's Draw*), reusable campus events (*Gatherings*), leadership & community (*The Upper Room*), and Scripture games (*Courts of Galilee*).

## Key Features

### 1. The Magi's Draw (Random Secret Gift Exchange)
- **The Star of Bethlehem Algorithm**: Cryptographically fair derangement matcher that guarantees nobody draws themselves and honors **Household Guard** exclusion rules (so spouses or siblings never draw each other).
- **Gold, Frankincense & Myrrh Wishlists**: Members share practical (*Gold*), spiritual/thoughtful (*Frankincense*), and treat/fun (*Myrrh*) gift hints plus allergy notes.
- **The Scroll of Lots**: Interactive wax-seal parchment reveal protected by an optional personal 4-digit PIN so nobody peeking on a shared device sees your match. Secret assignments are never leaked in public API payloads!
- **The 11th Hour Worker (Matthew 20)**: Latecomers who arrive on Sunday *after* the draw can seamlessly be spliced into the active exchange without ruining everyone else's draw.
- **Nicodemus Whisper (John 3)**: Anonymous two-way messaging between a Secret Giver and their recipient.
- **Alabaster Box Reveal Day**: Flip to public Reveal Day after everyone unwraps their gifts.
- **Live Sunday "Left–Right" Pass Game**: Built-in MC teleprompter story (*Journey to Bethlehem*) with highlighted **LEFT** and **RIGHT** cues.

### 2. Gatherings (Reusable Multi-Event Platform)
Create any church program anytime — not limited to gift exchanges! Toggle any mix of 5 modules per event:
- **The Magi's Draw** (Gift Exchange)
- **The Census** (RSVPs & Attendance)
- **Loaves & Fishes** (Potluck & Volunteer Sign-ups)
- **Event Courtyard** (Live Event Chat Wall)
- **Courts of Galilee** (Event Games)

### 3. The Upper Room (Ongoing Church Community)
- Biblically named rooms: **#upper-room**, **#mount-olive** (Prayer Wall with live *"I'm Praying"* counter), **#joppa-market**, and **#galilee-lounge**.
- Post updates, prayer requests, testimonies, appreciation shoutouts, and interactive **Live Church Polls**.
- **Fellowship Directory** with **Barnabas Boosts** (Acts 4:36 encouragement notes).

### 4. Courts of Galilee (Biblical Games & Cooperative Monument)
- **Scrolls of Solomon**: Timed Bible trivia organized by Bible books with **Aaron's Rod** (50/50), **Joshua's Sun** (Freeze Clock), and **Solomon's Insight** (Hint) lifelines.
- **Walls of Jericho**: 7-March word puzzle featuring Bible characters, places, and books + **Rahab's Scarlet Cord** lifeline.
- **Who Am I? — Upper Room Mystery**: 5-clue progressive Bible character deduction game.
- **Road to Emmaus**: Interactive *Compass of Israel* (*Cana*, *Bethany*, *Mount Sinai*, *Nineveh*) icebreaker spinner that posts answers straight to the community feed!
- **Hall of Heroes (Hebrews 11)** leaderboard, **Biblical Place Ranks** (*Nazareth* → *Mount Zion*), **Bible Character Badges**, and **Nehemiah's Wall** cooperative church progress bar.

## Quick Start

```bash
npm install
npm run build
npm start
```

Open **http://localhost:3001** in your browser (or share your local network IP with phones on the church Wi-Fi!).

For hot-reload development:
```bash
npm run dev
```

## Going Live for Your Real Church This Sunday
1. Click the **Steward** button in the top-right header.
2. Enter the default Steward PIN: `7777`.
3. Use **Sunday Launch → Start Fresh Clean Church Hub for Sunday** to wipe the sample demo members and customize your church name, Sunday event title, and new Steward PIN.
4. Use **Bulk Add Roster** to paste a list of church members (or let everyone join right from their phones using **"I'm New — Join Hub"**!).

## Hosting Online on Vercel
Bethany is pre-configured for **Vercel** via `vercel.json` and `api/index.js`:
- **Frontend:** Built with Vite (`dist/`) and served globally from Vercel's CDN.
- **Backend API:** Runs as an Express Vercel Function on Fluid Compute (`/api/*`).
- **Shared Database:** Automatically uses **Upstash Redis** when `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are connected via the Vercel Marketplace (`vercel install upstash`), so all church members testing on phones share the same live data. Locally it writes to `server/data/db.json`.

