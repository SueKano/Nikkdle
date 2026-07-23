# Nikkdle

A daily character-guessing web game for **NIKKE: Goddess of Victory**, with three
modes, no backend, no login, responsive, deployable as a static site (GitHub Pages /
Netlify). Built with Vue 3 (`<script setup>`) + Vite + TypeScript. No state-management
or UI libraries — plain `ref`/`reactive` and a handful of composables.

> Nikkdle is an unofficial fan game. All characters and images are property of
> Shift Up / Level Infinite.

## Modes

- **Classic (A)** — Loldle-style. Guess the daily Nikke; matching attributes turn green,
  release year shows a higher/lower arrow. *Normal* = unlimited guesses (Honorific bonus
  hint at attempt 10); *Hard* = 7 guesses max (bonus hint at attempt 5).
- **Clues (B)** — One clue is revealed for free; each wrong guess reveals the next. Attempt
  limit equals the number of active attributes.
- **Image (C)** — A blurred portrait sharpens with every wrong guess. Free play, unlimited
  rounds, a random entry each round (skins included).

Modes A and B are once-per-day (same answer for everyone, computed in **UTC**). Mode C is
always free play.

## Architecture — built for reuse

Everything that is *Nikke-specific* lives in data; the game engine is universe-agnostic.
To retheme the whole game to another universe (e.g. an anime), swap one data file — no
logic changes.

```
src/
  engine/        # pure, generic — knows nothing about Nikke
    types.ts       universe/entity/attribute types
    universe.ts    active-attribute derivation, image URL resolution
    compare.ts     attribute comparison (match / mismatch / higher / lower)
    daily.ts       UTC daily pick (deterministic, append-stable)
    share.ts       Wordle-style emoji grid + twitter intent URL
  composables/   # Vue glue
    useUniverse, useI18n, useStorage, usePlayer, useAutocomplete, useGuessGame
  modes/         # ModeA / ModeB / ModeC(+Round)
  components/    # GuessInput, GuessTable, BlurImage, ShareButton, StatsBar, …
  i18n/          # en.ts / es.ts — all UI text (browser-detected, manual selector, persisted)
public/
  universes/nikke.json   # THE data file: game name, attribute defs, value sets, characters
  images/nikke/          # downloaded art (gitignored — meant for the CDN)
```

- Attributes are **dynamic**: the engine reads however many attributes the data file
  declares. An attribute that is `null` for every entry is auto-deactivated, so mode B's
  limit scales on its own (it is 6 today; filling `bust` makes it 7).
- The mode-B clue reveal order comes from each attribute's `hint` field in the config.
- `imageBaseUrl` in the config is prepended to every image path — point it at the
  Cloudflare CDN for production; it defaults to `/images/nikke/` for local dev.

## Data extraction

The dataset is generated from the NIKKE Fandom wiki via the MediaWiki API. Entries that
transclude `{{Playable Character}}` become characters (over-spec/alt units included);
cross-IP collabs (`manufacturer = abnormal`) are excluded; non-default costumes from
`Module:NikkeCostume/data` become `type: "skin"` entries for mode C.

```sh
node scripts/extract-nikke.mjs                 # report only (no writes/downloads)
node scripts/extract-nikke.mjs --write          # write public/universes/nikke.json
node scripts/extract-nikke.mjs --write --images # also download all art to public/images/nikke
node scripts/validate-universe.mjs              # integrity checks on the generated data
```

Current dataset: **174 characters + 130 skins**.

### Manual enrichment (pending)

Two attributes are not in the wiki and are left `null` until hand-curated (the game runs
fine without them):

- **`bust`** — subjective size category (define 3–5 buckets once the art is reviewed for
  mode C). Filling it activates it as the 7th attribute automatically.
- **`honorific`** — the mode-A bonus hint (shows "unknown" until set).

## Develop

```sh
npm install
npm run dev          # dev server
npm run build        # type-check + production build
npm run preview      # serve the production build
```