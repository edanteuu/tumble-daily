# Tumble Daily

**Five odd objects. One narrow platform. A new stack every day.**

Tumble Daily is a daily stacking game built for Reddit with Devvit Web. Every day at midnight UTC, every player gets the same five objects — a crate, a teapot, a guitar, whatever the day deals — plus the same platform width and the same wind. Drag to aim, drop each piece, and mind each object's heavy side: a teapot balances differently from a book. Your tower's height is your score, and your score is ranked against everyone else who stacked today.

## How to play

1. **Drag** (or use ← →) to aim the falling piece. The dashed outline shows where it will land; the wind nudges it on the way down.
2. **Drop** (button, tap, or Space). A piece stands when its centre of mass lands over its support — the margin shrinks as your tower grows, so tall towers demand precision.
3. After five pieces, your result card shows your height, the share of today's builders you out-stacked, and your daily streak. One scored run per day; practice as much as you like afterwards.

## Daily loop

- **Same deal for everyone:** the day's five pieces, platform width and wind are derived from the date with a seeded RNG, so the challenge is identical for every player and changes daily.
- **Crowd percentile:** scores live in a per-day Redis sorted set; the result card reports the percentage of today's builders below you.
- **Streaks:** consecutive days played are tracked per user and shown in-game and in the player's subreddit flair.
- **Daily post:** a scheduler creates a fresh game post at 00:05 UTC, and the result card invites players into the comments to compare towers.

## Scoring

Score = tower height in centimetres + a stability bonus (up to 2 per standing piece, straighter pieces earn more). The server recomputes the day's maximum possible score and rejects anything above it, so scores can't be faked beyond what the day's pieces allow.

## Tech

- Devvit Web (`@devvit/web`): React 19 + Tailwind CSS 4 client (splash + expanded game entrypoints), Hono server, Redis for scores/streaks, scheduler for the daily post.
- The daily configuration, physics and scoring live in one shared pure module (`src/shared/daily.ts`) used by both client (gameplay) and server (validation), with unit tests covering determinism, stacking and wind.
- Physics is a small deterministic settle model — support overlap, centre-of-mass offset and a shrinking balance margin — rather than a full rigid-body engine, which keeps every drop fair, legible and identical across devices.

## Development

```bash
npm install
npm run dev        # playtest on your dev subreddit
npm run test:unit  # daily-config + physics tests
npm run build
```

Built for Reddit's Game of the Day Hackathon.
