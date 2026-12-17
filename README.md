# DadLingo

A small math game for kids, in the style of a language-learning app: bite-size lessons, hearts, XP, a daily goal, streaks, combos and badges. Each kid gets their own link and their own themes, so the word problems are about things they're into. A dog mascot cheers them on.

The first topic is **reducing fractions** (6/8 → 3/4), with denominators up to 36, across five units that get harder. Question types: shaded bars, typing the answer on a keypad, multiple choice, "find the greatest common factor", "is it in simplest form?" and matching pairs.

At the end of each lesson, the parent gets an email with the score, time spent and every missed problem. A private `/dad` dashboard shows streaks, XP, accuracy and recent sessions for each kid.

## How it's built

- `public/index.html`: the whole game in one file (HTML, CSS, JavaScript; no build step). Mobile first.
- `public/family.js`: your kids, their themes and family word-problem lines. Git-ignored; start from `public/family.example.js`.
- `src/index.js`: a Cloudflare Worker. It saves lesson results to D1, serves each kid's progress so it follows them across devices, sends the lesson emails, and renders the `/dad` dashboard.
- `migrations/`: the D1 schema.
- `wrangler.jsonc`: your Cloudflare config. Git-ignored; start from `wrangler.example.jsonc`.

It runs on Cloudflare's free tier.

## Set it up

1. `npm install wrangler --save-dev` and `npx wrangler login`.
2. `cp public/family.example.js public/family.js` and edit the kids, themes and family lines.
3. `cp wrangler.example.jsonc wrangler.jsonc`, then:
   - `npx wrangler d1 create dadlingo` and paste the database id in.
   - Set `KIDS` to the same kids as `family.js`.
   - Set your route (or use `workers_dev`), and your email addresses. The lesson emails use [Cloudflare Email Routing](https://developers.cloudflare.com/email-routing/); remove `send_email` to skip them.
4. `npx wrangler d1 migrations apply dadlingo --remote`
5. `npx wrangler secret put DAD_KEY` and pick a password for the dashboard.
6. `npx wrangler deploy`

Each kid plays at `/<their key>` (for example `/sam`). The dashboard is at `/dad?key=<DAD_KEY>`; after the first visit a cookie remembers the key.

For local development, put `DAD_KEY=anything` in `.dev.vars`, run `npx wrangler d1 migrations apply dadlingo --local`, then `npm run dev`.

## Adding a topic

Topics live in `TOPICS` in `public/index.html`. A topic is a ladder of units, each with a difficulty level and a goal. List the topic in a kid's `topics` in `family.js`, and set `hidden: true` once they've mastered it.
