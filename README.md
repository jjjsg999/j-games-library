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
Mahjong and Happy Valley have one; the others don't yet. The game must be in the same Cloudflare account, and needs:
1. A permanent room for each group, found from the group's key. The first person in opens it and the rest join. A link that goes straight in, like mahjong's `/#g.<key>.<person>`.
2. A `Library` entrypoint with `table(key)`, which says who is there. See `src/worker/index.js` in `Happy-Valley`. A game that keeps results by person, as mahjong does, also needs `names(key)` and `sync(key, people)`.
3. Here: a line in `services` in `wrangler.jsonc`, one in `GAMES` in `src/worker.js` (and in `KEEPERS` if it keeps names), and `table`, `groupLink`, `seats` and `words` in `public/games.js`. `screenLink` adds a big-screen button on computers.

Publish the game first, then the library.

## The library depends on the games, never the other way round
- A game must work fully with this library switched off or broken: its own address, codes, QR codes and links. No game calls the library.
- A game's `Library` entrypoint offers only what is listed above, checks everything it is given, and never lets the library change or remove anything.
- All games on the account share Cloudflare's daily allowance. Ask rarely: every 10 seconds while someone is using the page, every minute when it lies open, less and less when there is no answer.

## Groups
Each group has its own names and its own key. A key the library hasn't seen is looked up in mahjong, whose family list came first. There is no page for creating groups yet. There is no password: whoever has the link can pick any name, so give each circle of friends its own.

**This repository is public. Never put a group's key or real names in it.**

## How it works
`public/` is served as it is, with no build step. Only a group's page uses the server (`src/`), so visits to the public page don't use Cloudflare's free daily request allowance.

- Project name in Cloudflare: `j-games-library`. It must match `name` in `wrangler.jsonc`.
- Build command: none. Deploy command: `npx wrangler deploy`.
- Tests: `npm test`, then `python3 tests/phones.py` (mahjong) and `python3 tests/valley.py` (Happy Valley) with the servers named at the top of each file running.

## Going back
Every game can go back to exactly how it was before group links, in any order and one at a time.
- `home-mahjong` and `Happy-Valley`: the branch `backup-2026-12-25-before-library`.
- This library: the branch `backup-plain-menu`, the earlier page on the present server part. Cloudflare cannot go back past the version that added group storage, so don't use `backup-2026-12-25-before-library` here.

To put one back, publish its contents as a new version: `git push origin $(git commit-tree origin/BACKUP^{tree} -p origin/main -m "Go back"):main`. Mahjong's names and match record are stored apart from the code and stay as they are.

A Chinese title shows in LXGW WenKai TC, but `public/fonts/kai-titles.woff2` holds only the characters used so far. For new ones, make it again with `pyftsubset`, or the phone uses its own Chinese font.

Fonts: Dela Gothic One, M PLUS Rounded 1c and LXGW WenKai TC, all under the SIL Open Font License.
