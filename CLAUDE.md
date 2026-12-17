# DadLingo

Kids' math game (reducing fractions first) styled like a language-learning app. See README.md for the layout and setup. Personal details (kids, family, domains, email, deploy notes) are in CLAUDE.local.md.

## This repo is public

The GitHub repo is public. Kids' names, family members, email addresses, domains and database ids must never go in a tracked file, a commit message or a PR. They belong only in the git-ignored files:

- `public/family.js`: kids, themes, family word-problem lines (shape: `public/family.example.js`)
- `wrangler.jsonc`: routes, D1 id, email addresses, the `KIDS` var (shape: `wrangler.example.jsonc`)
- `CLAUDE.local.md`, `.dev.vars`

When a change adds a field to either private file, update its example file too. Before committing, grep the staged diff for real names and addresses.

## Rules for the game

- **No orphans or runts.** No line of text may end with one word, or one fraction, alone. Keep the CSS `text-wrap: pretty/balance` rules and the JS `glue()` pass (it non-breaks the last space of each text block and glues `.fr` fractions to their neighbours). New text containers go in the `GLUE` selector list. Check at 320px wide.
- **Mobile first.** Check every change at 375px and 320px in the browser before deploying.
- Every response sends `X-Robots-Tag: noindex, nofollow` (`public/_headers` and the Worker) and the page has the robots meta tag. Don't block crawlers in robots.txt.
- Keep it one HTML file with no build step, and within Cloudflare's free tier.
- Secrets (like `DAD_KEY`) go in `wrangler secret put`, never in files.

## Working on it

- Local: `npm run dev` (needs `.dev.vars` and local D1 migrations; see README).
- Deploy: `npx wrangler deploy`. After deploying, curl the live page to confirm the change is there; the browser may cache the old page.
- Topics: `TOPICS` and `LV` in `public/index.html`. Themes per kid: `public/family.js`.
