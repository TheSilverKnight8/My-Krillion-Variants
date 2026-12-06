# Daily Deep Cuts

Seven themed daily rarity-trivia games, built from `Krillion_Variants_Design_Doc.md`:
Hawaii, Smash Ultimate, European Geography, English, Star Wars, Chemistry and Kalani High School.
Each day every game gives 7 prompts (Kalani: 5), 25 seconds each. Any correct answer scores;
rarer answers score more.

"Daily Deep Cuts" and the tier names are placeholders (see *Open decisions*).

## Running it

The site is static: plain HTML, CSS and ES modules, with no build step.

```
npm install          # only needed for the data tools
npm run serve        # http://localhost:8080 : serves the site locally
npm test             # matching rules + data checks
```

**Publishing on GitHub Pages.** `.github/workflows/pages.yml` publishes the site on every push to
`main`. In the repository's Settings → Pages, set **Source** to **GitHub Actions**. (Not "Deploy
from a branch": the daily answer job's commits are pushed by a workflow, and those do not start
a branch deploy, so it republishes through this workflow instead.)

**Answer collection.** Every submitted answer is sent to the `answers` table in Supabase (project
URL and publishable key in `js/config.js`). The table's rules let the site add rows but not read,
change or delete them. Answers are also kept in the player's browser; the home page has a
"Download answer log" link to export them. `server/collect.mjs` is an alternative for
self-hosting: set `COLLECT_URL` to `'collect'`.

## Layout

```
index.html, css/, assets/fonts/   page, pixel UI, fonts (Press Start 2P, VT323; OFL)
js/config.js     tiers, timer, time zone, game list, Supabase URL and publishable key
js/match.js      spelling-forgiving matching, aliases, decoy rule
js/daily.js      day key (Hawaii time), today's prompts, answers valid on a given day
js/game.js       intro → prompts → feedback → results, stats, share grid
js/themes.js     per-game colours and animated pixel backgrounds
js/sprites.js    original pixel sprites
data/<game>/prompts.json    answer lists (built; do not hand-edit except Kalani via its seed)
data/<game>/schedule.json   which prompts are played on which day
server/collect.mjs          local static server (+ optional POST /collect → logs/answers.jsonl)
.github/workflows/          Pages deploy; daily answer processing
tools/                      data pipeline (below)
```

## How answers are matched

Input is normalised (case, accents, ʻokina and apostrophes, punctuation, a leading "the/a/an").
An exact match on a name or alias wins. Otherwise a small number of typos is allowed, scaled by
length (none for 4 letters or fewer, 1 up to 7, 2 up to 12, then 3). If two answers are equally
close, nothing is guessed.

Every name known to a game (all its prompts' answers, plus a `vocab` list of non-answers such as
non-European countries) is used as a decoy: if what you typed is closer to a wrong name than to a
right one, it is rejected. This is what stops "Australia" from scoring as "Austria".

Prompts marked `strict` (English word-pattern prompts) need exact spelling, since spelling is the point.

## Data pipeline

```
tools/gen-*.mjs           → tools/seeds/<game>.json      (generated seeds: Europe, Chemistry, Smash, English, Star Wars)
hand-written                tools/seeds/<game>.json      (Hawaii, Kalani, parts of the others)
tools/build.mjs <game>    → data/<game>/prompts.json + tools/flags/<game>.build.json
tools/schedule.mjs all    → data/<game>/schedule.json
npm run build               all of the above for every game
```

**Seeds.** Each prompt lists its answers most-commonly-guessed first. An answer is a string, an
array `[name, alias, …]`, or an object `{ name, aliases, wiki, tier, since }`. Sources:
- Europe: a hand-checked fact table in `gen-europe.mjs` (EU, euro, Schengen and NATO lists checked against Wikipedia).
- Chemistry: a 118-element table in `gen-chemistry.mjs` plus hand-written compound prompts.
- Smash: the Ultimate roster in `gen-smash.mjs` plus hand-written prompts.
- English: word-pattern prompts computed from the ENABLE word list, with the FrequencyWords list
  for commonness; literature prompts are hand-written.
- Star Wars: `gen-starwars.mjs` turns Wookieepedia categories (canon and Legends) into prompts:
  planets by region and by faction, characters of a species, Sith Lords, Jedi Masters, clones,
  smugglers, starfighters, droid models and more. Every article in the category is an answer.
  Canon and Legends articles on the same subject are merged, and Wookieepedia redirects become
  aliases ("Sidious", "Sheev"). There is no pageview data for Wookieepedia, so answers are ranked
  by how much is written about them (canon + Legends article length). The 15 hand-written prompts
  live in `tools/seeds/starwars-hand.json` and are merged in. Fetched data is cached in
  `tools/cache/wookieepedia.json`; delete it to refetch. Run with `NODE_USE_ENV_PROXY=1` behind a proxy.
- Hawaii: hand-written lists.

**Rarity.** Two signals are blended: the seed order (a simulated crowd: how likely a player is to
think of it) and, where an answer has a Wikipedia article, a year of pageviews (a popularity proxy).
`proxyWeight` sets the blend per game or prompt. Answers are ranked and cut into tiers by
percentile (10 / 22 / 42 / 64 / 86 / 100 % of the list). Short lists cannot reach the top tiers:
a 4-answer list tops out at Rare. A `tier` in the seed pins an answer by hand.
Very long lists (the generated Star Wars prompts, some with over 2,000 answers) also use
`rankCuts`: only the first 6 answers can be Common, then 15 / 35 / 80 / 200 for the next tiers,
and everything past rank 200 is One of a Kind, however long the list.

**Flags.** The build holds for review any answer where the two signals disagree strongly, and any
answer whose expected Wikipedia article has no pageviews. Building prints counts only, never
prompts or answers.

**Freezing.** A rebuild never changes a prompt that is in today's game. Answers carry an optional
`since` date and are not accepted before it, so additions apply from tomorrow.

**Schedule.** Days are filled 60 days ahead. Each day draws from the prompts that have gone longest
without being played, spread across categories. Past days and today are never rewritten. Prompts
start repeating after the pool runs out: Smash 22, Hawaii 28, English 35, Chemistry 46,
Europe 65, Star Wars 85 prompts. After adding prompts, `node tools/schedule.mjs <game> --refill`
re-picks every future day (today is kept) so the new ones enter the rotation now.

## Rejected answers

Every submitted answer is stored (game, day, prompt, what was typed, what it matched).

**Daily job** (`.github/workflows/process-answers.yml`, 00:17 Hawaii time, or run it by hand
from the Actions tab):
1. `tools/answers-db.mjs fetch` reads unprocessed answers from days that have ended. Today's game
   is never touched.
2. `tools/process-rejects.mjs --prepare` groups the answers that were not on the lists.
3. Claude Code (`anthropics/claude-code-action`) judges them, signed in with your Claude
   subscription. It may only read files, and returns its verdicts as structured output. Runs count
   against your plan's usage limits; there is no API billing.
4. `tools/process-rejects.mjs --verdicts-env` applies them (rules below), the tests run, and changes
   to `data/` and `tools/flags/` are committed to `main` and republished.
5. `tools/answers-db.mjs mark` marks those answers processed.

It needs two repository secrets (Settings → Secrets and variables → Actions):
`SUPABASE_SECRET_KEY` (the project's `sb_secret_` key) and `CLAUDE_CODE_OAUTH_TOKEN` (run
`claude setup-token` on your own computer). If the Claude step fails, everything is held for review.
The Actions run log shows the answers and prompts it judged, all from days that have ended.

Rules for each answer that was not on the list:
- valid with confidence ≥ 0.9 → added to `data/<game>/prompts.json` from tomorrow, at tier 4 (Deep Pull)
- not valid with confidence ≥ 0.9 → recorded as wrong and not asked about again
- anything else, a refusal, or an error → held in `tools/flags/<game>.rejects.json`

**By hand, with the Claude API instead** (optional; this is billed to a Claude Console account):

```
npm run rejects                              # reads logs/answers.jsonl
node tools/process-rejects.mjs --file answer-log-2026-12-05.json   # a browser export
node tools/process-rejects.mjs --dry-run
```

This calls `claude-opus-5-5` with structured output and server-side fallbacks (`fallbacks:
"default"`), so if the model declines a request another model can complete it. Credentials:
`ant auth login` or `ANTHROPIC_API_KEY`; without either, everything is held for review. The
instructions Claude follows are in `tools/validator-instructions.md`, shared by both routes.

Added answers survive rebuilds. If a later seed lists the same answer, the seed's version wins.

## Review without spoilers

```
npm run review               # interactive, all games
node tools/review.mjs europe --list
```

Only items whose prompt has already been played on a day that has ended are shown. Everything
else is shown only as a count. For a build flag you can keep its tier, set a tier, or remove the
answer as wrong. Those decisions go in `tools/overrides/<game>.json`, which every rebuild applies.
For a held rejected answer you can add it (choosing the name and tier) or reject it.

## Kalani High School

The Kalani game shows "Coming soon" until it has at least 5 prompts. To add them, write prompts in
`tools/seeds/kalani.json`, using the shape in `tools/seeds/kalani.example.json`, then run:

```
node tools/build.mjs kalani --offline
node tools/schedule.mjs kalani
```

Its `proxyWeight` is 0, so tiers come only from the order you list answers in, or from tiers you pin.

## Open decisions

These are choices made while building that you may want to change:
- **Names.** "Daily Deep Cuts" and the tier names (Common, Clever, Sharp, Rare, Deep Pull, One of a
  Kind) are placeholders. They avoid reusing Krillion's own names (Plankton … One in a Krillion).
  The points, 10/15/30/60/85/100, follow the design doc.
- **Day boundary.** New games start at midnight Hawaii time (`TIME_ZONE` in `js/config.js`).
- **One app or separate sites.** Built as one app with a home page and a themed page per game.
- **Europe borders.** Kosovo is excluded, so "borders Serbia/Montenegro/…" do not list it. Gibraltar
  makes Spain and the UK neighbours; Akrotiri and Dhekelia make Cyprus and the UK neighbours.
- **Rarity is approximate.** The crowd order was estimated by a model, and pageviews are only a proxy.
  The doc expects hand-tuning; review flags and the rejected-answer log are where that starts.
- **Added answers start at tier 4.** An answer that only turned up after players typed it was not
  predicted by the list, so it is assumed rare.
- **Supabase free projects pause** after a week of low activity (data is kept; unpause from the
  dashboard). The daily job's requests count as activity, which usually prevents a pause.
- **Anyone with the page can add junk rows** to the answers table, since the publishable key is
  public. Column length limits keep rows small; there is no rate limiting.
- **Small pools repeat soon.** Smash (22 prompts) and Hawaii (28) cycle in about 3 to 4 days at
  7 per day; more prompts in the seeds fix this.
- **Star Wars rarity is by article length.** Legends characters with long write-ups (often from
  games and novels) can rank as more common than players would find them. Review flags do not
  catch this, because there is no second signal to compare against.
- **Star Wars hand-written and generated prompts can overlap**, e.g. "Name a Sith" and
  "Name a Sith Lord" might land on the same day.
- **The Star Wars data file is about 1.5 MB** (about 220 KB compressed), loaded only when that game is opened.

## Credits

- Fonts: Press Start 2P and VT323 (each © its Project Authors), SIL Open Font License; see `assets/fonts/`.
- ENABLE word list (public domain).
- FrequencyWords by Hermit Dave (MIT), from OpenSubtitles.
- Wikipedia pageviews via the Wikimedia REST API.
- Star Wars answer lists from Wookieepedia (starwars.fandom.com), CC BY-SA.
- Mechanics follow the style of Krillion; all names, art and code here are original.
