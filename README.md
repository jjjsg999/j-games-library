# J Games Library

The menu page for our web games: https://j-games-library.jjjsg999.workers.dev

## Two ways to open it
- **The public page:** the cards, and nothing else.
- **A group's private link,** `/#g.<key>`: you pick or type your name once, the cards show who is at the group's table, and a tap takes you to it with no code.

## Add a game
1. Put a 1200 x 750 picture (.webp or .jpg) in `public/covers/`.
2. In `public/games.js`, copy one block, paste it where the game should appear, and change its name, link, cover, words and colours.
3. Push to `main`. Cloudflare publishes it by itself.

To remove or reorder games, delete or move their blocks.

## Give a game a group table
Mahjong has one; the others don't yet. The game must be in the same Cloudflare account, and needs:
1. A permanent room for each group, found from the group's key. The first person in opens it and the rest join. A link that goes straight in, like mahjong's `/#g.<key>.<person>`.
2. A `Library` entrypoint with `table(key)`, `names(key)` and `sync(key, people)`. See `src/worker.js` in `home-mahjong`.
3. Here: a line in `services` in `wrangler.jsonc`, one in `GAMES` in `src/worker.js`, and `table`, `groupLink` and `seats` in `public/games.js`.

Publish the game first, then the library.

## Groups
Each group has its own names and its own key. A key the library hasn't seen is looked up in mahjong, whose family list came first. There is no page for creating groups yet. There is no password: whoever has the link can pick any name, so give each circle of friends its own.

**This repository is public. Never put a group's key or real names in it.**

## How it works
`public/` is served as it is, with no build step. Only a group's page uses the server (`src/`), so visits to the public page don't use Cloudflare's free daily request allowance.

- Project name in Cloudflare: `j-games-library`. It must match `name` in `wrangler.jsonc`.
- Build command: none. Deploy command: `npx wrangler deploy`.
- Tests: `npm test`, and `python3 tests/phones.py` with both servers running (see the top of that file).

A Chinese title shows in LXGW WenKai TC, but `public/fonts/kai-titles.woff2` holds only the characters used so far. For new ones, make it again with `pyftsubset`, or the phone uses its own Chinese font.

Fonts: Dela Gothic One, M PLUS Rounded 1c and LXGW WenKai TC, all under the SIL Open Font License.
