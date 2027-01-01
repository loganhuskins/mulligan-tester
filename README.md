# Mulligan

Practice opening hands from your own deck. One person, one private server, no accounts.

## Start a run

1. Paste a list or upload a text file. **Load example** fills both inputs for a quick trial.
2. Add a sideboard plan if you want post-board hands.
3. Choose the hand count and play/draw preference.
4. Select **Start run**.

A mulligan deals a fresh seven for the same matchup and position. On a keep below seven, pick the cards to bottom in order. Practice stops at four.

### Decklist

Use a count and card name per line. Arena set and collector numbers are optional. A blank line, a Sideboard heading or an SB: prefix separates sideboard cards.

```text
4 Shock
4 Opt
4 Island
4 Mountain

Sideboard
2 Negate
```

The example above is a small practice list. The importer accepts 7 to 500 main cards. It does not enforce tournament legality. The format selects the opponent pool.

For JSON, use a main array and an optional sideboard array. Each entry needs a name and a numeric count.

### Sideboard plan

```text
[Control]
+2 Negate
-2 Shock

[Mirror | play]
+1 Negate
-1 Opt

[Mirror | draw]
+2 Negate
-2 Opt
```

- Put each swap on its own line. The app checks quantities against the original deck for each matchup.
- For Markdown guides, use a level-two matchup heading and a level-four **My Sideboard Plan** heading. Put quantity bullets below **In** and **Out** in bold.
- A plan gives one pre-board hand and two post-board hands per three. For other counts, the app rounds the pre-board count to the nearest whole hand. Without a plan, all hands use the main deck.

### Opponents

Open **MTGDecks** under **Run settings** to see the source shares and the date of the last refresh. The app uses the [overall 30-day metagame](https://mtgdecks.net/Standard/metagame:last-30-days) for Standard, Pioneer, Modern, Legacy, Vintage, Pauper, Historic and Timeless.

The dealer takes the top 20 named decks by share. It skips the mixed Rogue category. If the format has fewer than 20 named decks, it uses them all. It scales the selected shares to fill the run. Each deck gets within one hand of its target. Small shares still have a chance in short runs.

| Input              | Opponents                                                                          |
| ------------------ | ---------------------------------------------------------------------------------- |
| Manual order       | The specified sequence                                                             |
| Custom matchup mix | The specified opponents and weights                                                |
| Sideboard plan     | Only matching plans, weighted by share. If none match, all plans get equal weight. |
| Decklist only      | The selected format's field, or Unknown when unavailable                           |

The app recognizes common abbreviations like `UW Momo` for `Azorius Momo`. A specific name matches before an abbreviation. The dealer never guesses between ambiguous plans.

Compose enables weekly refreshes. Use `MTGDECKS_REFRESH=1 pnpm dev` for local development. The server checks the cache at startup and hourly. It requests only missing formats or snapshots at least seven days old. A failed request leaves the last good file intact. The next hourly check retries. Only format names leave the server. The files live in `<DATABASE_PATH>.metagame/` on the data volume.

### Advanced options

| Option       | Behavior                                                                                                                         |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| Start at     | Seven by default. Mixed targets 60% at seven, 30% at six, 8% at five and 2% at four.                                             |
| Matchup mix  | One name per line. Use a percentage like `Control 60%` or let the app split the rest equally. Leave blank for automatic weights. |
| Manual order | One hand per line, e.g. `Control \| draw \| 6`. This replaces the count and matchup mix.                                         |
| Land filter  | Exclude all-land and landless offers. Requires a local card catalog.                                                             |
| Choose hands | Select a subset before you start. With a plan, keep the same pre/post ratio.                                                     |
| Seed         | Case-sensitive. The same list, settings, seed, metagame snapshot and catalog reproduce a deal.                                   |

## Resume, replay and share

**History** searches names, formats and seeds. SQLite stores all offers and each submitted decision. Use **Resume** after a break. **Reuse list** clears the seed for a fresh run.

**Replay seed** uses the saved hands even after a metagame refresh. The original stays intact. **Reuse list** takes the current field. Select **Compare with original** in the new review to see both sets of decisions.

**Export review** downloads one self-contained HTML file. The recipient opens it offline in a browser. It includes the list, plan and every offer you saw. It shows your notes and the order of bottom cards. Unseen redraws and other runs stay out of the file. Use **Print / PDF** for a paper copy or a PDF attachment.

## Development

Use [mise](https://mise.jdx.dev/) for the pinned Node and pnpm versions.

```sh
mise install
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
scripts/doctor
pnpm db:migrate
pnpm dev
```

Run `pnpm check:full` for local checks. Run `pnpm check:container` for the image, migrations and volume persistence. The browser tests create practice runs. Use a disposable database for tests.

## Optional local card catalog

The app can display card types, colors and mana costs from [MTGJSON AtomicCards](https://mtgjson.com/data-models/card/card-atomic/). No deck or plan leaves the server. The illustrations distinguish card categories. They are original art.

```sh
mkdir -p data
curl -fsSL https://mtgjson.com/api/v5/AtomicCards.json.xz -o data/AtomicCards.json.xz
xz -dc data/AtomicCards.json.xz | pnpm --silent cards:catalog > data/cards.json.new
mv data/cards.json.new data/cards.json
```

Put `cards.json` beside the SQLite file before startup. Restart the app after a catalog update. Unknown cards still show their names.

## Deployment

```sh
docker compose -p mulligan -f deploy/compose.yaml up --build --detach --wait
curl -fsS http://127.0.0.1:3000/api/health
```

Compose binds to loopback. Keep the app on a trusted private network. Anyone with access can see and update runs. The migrate service applies the schema before the app starts. The first upgrade from the unused template drops the sample tasks table.

The named volume holds `/data/app.db`. See [Docker and deployment](docs/development/docker.md) for backups and [releases](docs/development/releasing.md) for version tags.
