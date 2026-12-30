# Foothill Detours games

Free browser games for [Foothill Detours](https://foothilldetours-shop.fourthwall.com/). Real places. Imaginary souvenirs.

- **Daily Detour** (`/daily/`): five clues about western Nevada County. Place dots stay hidden: drop a pin where you think an answer is (or search by name). A pin scores when it lands close to a right answer (within half a mile, or closer where answers crowd together), and rarer answers score more; every answer advances the trail. Hard mode also hides town names and search. The result compares today with a friend's challenge and your own routes, and collects every place you claim in your passport.
- **Hidden in Plain Sight** (`/hidden/`): one real spot a day. Pick what used to be there, then guess the year of the old image, TimeGuessr style (up to 5,000 points each; years are the `y` range in `hidden/rounds.js`). Now vs. then, with sourced facts and freely licensed historic images (credits on screen).
- **Which Came First?** (`/timeline/`): order six local history cards in three tries each day, or play Streak to place one card at a time with three lives and beat your saved best. Every card has a source; the deck is `timeline/events.js`.
- **Lake Olympia Cannonball!** (`/cannonball/`): three dives, one bear, one big splash.
- **Place atlas** (`/places/`): one static page per sourced place from the games. Built by `node tools/build-places.mjs` from `daily/calendar.json` and `hidden/rounds.js`; it also writes `places/links.json` (used by the game reveals) and `sitemap.xml`. Rerun it after changing either data file.

Plain static files served by GitHub Pages at https://djdefi.github.io/foothill-detours/. No build step, no server, no accounts. Scores and progress stay in the player's browser (`localStorage`). Analytics: GA4 only.

To run locally, serve the parent directory so the `/foothill-detours/` subpath matches production:

```sh
cd .. && python3 -m http.server 8000
# open http://localhost:8000/foothill-detours/
```

Fonts: Barlow, Barlow Condensed and Source Serif 4 (SIL Open Font License, self-hosted from Fontsource, see `assets/fonts/`). Icons: Lucide (ISC, see `assets/icons-LICENSE.txt`). Reset: modern-normalize (MIT). The contour texture was drawn once with d3-contour. Team and club names are invented; the places are real.
