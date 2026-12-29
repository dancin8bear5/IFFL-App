# IFFL terms — the commissioner's rulings (Nov 27, 2026)

Every answer crew is handed this file. A term that is NOT defined here and
that changes the answer is not yours to define: the analyst stops and asks.

## Money
- **Auction price** — the amount paid for a player in the auction.
- **Keeper price** — the price paid to keep a player on your roster instead
  of letting him go to auction. In `players.json` it is `prices[<season>]`
  for a player whose `purchaseYear` is before that season.
- **Kept player (in season S)** — on a roster, `purchaseYear` < S, and not an
  in-season waiver pickup of S. Auction buys and rookie picks made in S are
  not kept players in S.
  **Inactive means dropped, not kept** (ruled Nov 27, 2026): a player whose
  `isActive` is false in `players.json` is on no roster and is never a kept
  player, whatever his `teamName` and `prices` still say. Leave him out of
  the pool and out of every count; say how many were left out.
- Next year's price = this year's price + $5 × contract year
  (contract year = season − purchaseYear + 1). A kept waiver pickup enters at $2.

## Games
- **A game** is an NFL football game the player actually played in —
  typically one a week (ruled Nov 28, 2026). It is NOT a week he sat on a
  fantasy roster: a bye week, a week on IR or a week he was inactive is no
  game.
- **Points per game** = his points ÷ the games he played.
- **How to count it from the data:** the weekly rows carry no "played"
  flag. Count a `PlayerWeek` row as a game when `WeeklyPoints` is not 0.
  This misses a player who played and scored exactly 0; say so in a note,
  with how many of his rows were 0. Never divide by the number of rows.

## Keeper value
- Lowest price with highest output is the ideal player.
- **Who counts:** kept players only.
- **Output:** total fantasy points for the season by a rostered player —
  started, benched or on injured reserve. **A week on IR counts** (ruled
  Nov 28, 2026): any rostered player's points go toward his season total,
  and toward the totals an average starter is worked out from. Only "points
  since a trade, counting the weeks he was started" leaves bench and IR out.
  While a season is in progress, that means points SO FAR — every week
  scraped to date (ruled Nov 27, 2026). Say which week it runs through, and
  that the ranking can still move. The average starter uses the same weeks.
- **Rank by:** points above the average starter at his position, divided by
  keeper price.
- **Average starter at a position:** the mean season total of the top N
  players at that position, where N is how many players at that position the
  league starts in a typical week (the median weekly count of started players
  at that position, flex included).
- Show plain points per dollar beside it, but do not rank by it.

## Analyze a trade
A trade is judged TWICE — for this year and for next year (ruled Nov 28,
2026). One team may be buying points now while the other is buying picks
and cheap keepers for next season; a single verdict hides that. Report the
two parts separately, in this order, and never add them into one score.

**This year — who got points now**
- **Points:** what each side's players scored since the trade date, counting
  only the weeks they were started. Bench points are shown separately.
- **Who they are:** each player's season to date — points, games played
  (see Games), and points per game — so one week since the trade is not the whole picture.
  Say which week it runs through.
- **Cap:** how each team's committed dollars changed this season.

**Next year — who is set up better**
- **Keepers:** for every player in the trade, next year's keeper price (the
  rule under Money) beside his points per game this season, and his keeper
  value at THAT price (the Keeper value rule, with next year's price in
  place of this year's). A player who would be dropped rather than kept
  is listed as such, not valued.
- **Picks:** listed with round, and slot if known, and who holds each now.
  No point value until used.
- **Cap:** each team's committed dollars next year if every traded player
  is kept.

**Verdict:** two short paragraphs after the numbers — who came out ahead
this year, and who is better set for next year. They may be different
teams; say so plainly. Do not name one overall winner.
- TMR rankings are not used.

## Scores against a team, by position
- **Who counts:** players who were started, including one in a flex slot.
- **The number:** total points per game at that position scored AGAINST the
  team, beside the league average for the same weeks. Points per player too.
- **Seasons:** the current season unless another is asked for. Weekly player
  lines exist from 2018 only.
- The same rule serves QB, RB, WR and TE.

## What the data can and cannot say
- `players.json` is TODAY'S rosters and prices. A player kept in August and
  dropped since is not on it — say so when it matters.
- Trades: the two CSVs in `data/` are the COMPLETE record (2022 on), one
  row per asset. `trades.json` is the app's copy — 2025 and 2026 only — and
  adds each player's `id`. Count trades from the CSVs; use `trades.json` to
  find the players.
- Which way a trade went: in the CSV an asset moved FROM `from_team` TO
  `to_team`. In `trades.json`, `assetsFromProposer` is what the proposing
  team GAVE UP (it went to the receiving team), and `assetsFromReceiver`
  went the other way. Say who GOT each asset, and check it against where
  the player is in `players.json` today.
- `picks.json` is the rookie picks the app tracks (this season's and next
  year's), with who holds each now and who it came from.
- `weekly-scores.json` is every team's score by week, all seasons. It has
  team totals only — player lines are in the history CSV.
- The history CSV has every lineup and score by week (`PlayerWeek`,
  `TeamWeek`), and drafts through 2025. It has no 2026 draft rows.
  **It DOES hold the season in progress**, whatever its file name
  (`…2008-2025.csv`) or an older guide says: 2026 `PlayerWeek` and
  `TeamWeek` rows are added every week. `Season` is the SECOND column
  (`RecordType,Season,Week,…`), so a search for lines starting `2026,`
  finds nothing. Count rows where the Season column is 2026 before saying
  a season is missing.
- Team names in the CSV are ESPN's; `espn-team-identity-map.json` names the
  owner for each season. Owners are how the commissioner asks.
