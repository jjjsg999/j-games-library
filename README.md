# J Games Library

The menu page for our web games: https://j-games-library.jjjsg999.workers.dev

## Two ways to open it
- **The public page:** the cards, and nothing else.
- **A group's private link,** `/#g.<key>`: you pick or type your name once, the cards show who is at the group's table, and a tap takes you to it with no code.
- **A big screen in a group:** on a computer, a tablet on its side or a television, the name page also has **This is the big screen**. That device is nobody: it adds no name and takes no place. It shows only the games with a big screen, and it remembers. Its address bar loses the key, because the whole room may see it.

## My groups
`/groups#my.<key>` is the owner's private page: make a link for a new group, copy links, add or remove names, and choose for each group who can join:
- **Everyone types their own name:** for friends.
- **Only the names you list:** for family. The server refuses any other name.

A device that has opened it remembers it, and then shows **My groups** at the foot of the library. A group can be closed and opened again. A removed name stays in mahjong's own list and results, and is the same person if it comes back. A phone that is in several groups remembers its name in each, and shows them at the top.

The page's key is not in this repository, only its SHA-256, as `ADMIN` in `wrangler.jsonc`. For a new key, make 26 random characters (a-z, 0-9) and put their SHA-256 there; the old link stops working. There is no way yet to give a group a new link: mahjong files its record under the old one.

## Add a game
1. Put a 1200 x 750 picture (.webp or .jpg) in `public/covers/`.
2. In `public/games.js`, copy one block, paste it where the game should appear, and change its name, link, cover, words and colours.
3. Push to `main`. Cloudflare publishes it by itself.

To remove or reorder games, delete or move their blocks. Their place on the page is also at the top of `tests/phones.py`, `tests/valley.py`, `tests/legends.py` and `tests/tanks.py`.

A game that is played on a big screen but has no group room yet (Island Resort) gets `screenLink` with its plain address, so that the big screen's page shows it, and `join`, which says there how phones get in. The link preview picture, `public/share.jpg`, shows every cover: make it again when a game is added.

**E-cards** is not a game but the page where greeting cards are made (repository `virtual-e-cards`). On the public page its card is a plain link: whoever has opened their private card link in that browser goes in, anybody else gets a sample card to play. In a group it can open as the person chosen: in **My groups**, under **Change**, give a person the name that stands on their cards. A tap then fetches a pass from the card site (`POST /api/card`), which works once and for five minutes, and opens the page with it. Nobody needs a private link, and it works from a Home Screen icon too. Anyone with the group's link can choose any of these names, so do this only for groups you trust. The names are stored with the group, not in this repository, and the group's link does not show them. If the card site does not answer, the card opens as on the public page.

## A card for one group
`onlyFor` in `public/games.js` lists the groups that see a card. Everybody else, and the public page, does not have it. A group is named there by its **mark**, three characters worked out from its key (`markOf` in `public/room.js`): enough to know the group again, useless for finding or guessing its key. To get a group's mark, open its link in a browser and type in the console `(await import("/room.js")).markOf(location.hash.slice(3)).then(console.log)`. This only keeps the page tidy, it is no lock: the card's words and address are in this public repository.

**記帳簿** is the first. It is not a game but the page that keeps the money when a family plays mahjong with real tiles (repository `home-mahjong`, `docs/LEDGER.md`). The family asked for it on its own page only. It belongs to mahjong's site and uses the group's names, so it is sent the group's key, as mahjong is. It has no table, so the card never asks the server anything, and it is not shown on a big screen or in `public/share.jpg`. Test: `tests/ledger.py`.

## Give a game a group room
Mahjong, Happy Valley, Legends Abroad and Tanks at Teatime have one. Each game is changed in its own repository and its own chat; only the library is changed here. The game must be in the same Cloudflare account, and needs:
1. **A permanent room, found by a name of 24 characters (0-9, a-f)** that the library sends. The first person in opens it and the rest join. `/#r.<room>.<number>.<name>` goes straight in as that person. `/#r.<room>` is for guests and for the game's QR code, and asks who they are.
2. **A `Library` class (WorkerEntrypoint) with one method, `table(room)`.** It only looks, and answers `{ phase: "lobby" | "play", people: [{ m: number | null, name }], seated: [numbers with a place in the running game] }`, and `screen: true | false` if the game is played on a big screen. Helpers stay outside the class, because the library can call every method in it.
3. Here: a line in `services` in `wrangler.jsonc`, one in `GAMES` in `src/worker.js` with `ownRoom: true`, and `table`, `ownRoom`, `groupLink`, `seats` and `words` in `public/games.js`. A game with a big screen also gets `screenLink`, which carries the room and never a name. If a computer can only be the big screen there, `groupLink` gives `null` on a computer.

**Never send a game the group's key.** The key opens the group's names and mahjong record, and whatever a game knows can end up in its QR code. The room's name comes from `public/room.js`: a different one for every game, and it cannot be turned back into the key. Mahjong (which keeps the names and the record, through `names` and `sync`) and Happy Valley came before this and are sent the key; both keep it out of everything they share. Don't give Happy Valley `ownRoom` before its own chat has changed the game: it does not accept `#r.<room>.<number>.<name>`, and it makes its room's name in its own way.

Publish the game first, then the library: Cloudflare refuses the library if a game it is connected to has no `Library` class yet.

## The library depends on the games, never the other way round
- A game must work fully with this library switched off or broken: its own address, codes, QR codes and links. No game calls the library.
- A game's `Library` entrypoint offers only what is listed above, checks everything it is given, and never lets the library change or remove anything.
- All games on the account share Cloudflare's daily allowance. Ask rarely: every 10 seconds while someone is using the page, every minute when it lies open, less and less when there is no answer.

## Groups
Each group has its own names and its own key. New ones are made on My groups. A key the library hasn't seen is looked up in mahjong, whose family list came first. There is no password: whoever has the link can pick any name on the list, so give each circle of friends its own.

Each group is one storage object (`Group` in `src/worker.js`), and the owner's list is one more of the same kind. A new kind would stop the earlier versions below from being published again.

**This repository is public. Never put a group's key or real names in it.**

## How it works
`public/` is served as it is, with no build step. Only a group's page uses the server (`src/`), so visits to the public page don't use Cloudflare's free daily request allowance.

- Project name in Cloudflare: `j-games-library`. It must match `name` in `wrangler.jsonc`.
- Build command: none. Deploy command: `npx wrangler deploy`.
- Tests: `npm test`, then `python3 tests/cards.py` (E-cards; needs only the library's own server), `tests/ledger.py` (記帳簿, the card for one group; also only the library's own server), `tests/makers.py` (E-cards from a group; also needs `npm run dev` in `virtual-e-cards`), `tests/screen.py` (choosing the big screen), `tests/groups.py` (My groups), `tests/phones.py` (mahjong), `tests/valley.py` (Happy Valley), `tests/legends.py` (Legends Abroad) and `tests/tanks.py` (Tanks at Teatime) with the servers named at the top of each file running.

## Going back
Every game can go back to exactly how it was before group links, in any order and one at a time.
- `home-mahjong` and `Happy-Valley`: the branch `backup-2026-12-25-before-library`.
- This library: `backup-2026-12-25-before-groups` is the version before My groups. Groups made since then go on working, but a list that was closed to new names is open again and removed names come back until My groups is published again. Older: the branch `backup-plain-menu`, the earlier page on the present server part. Cloudflare cannot go back past the version that added group storage, so don't use `backup-2026-12-25-before-library` here.

To put one back, publish its contents as a new version: `git push origin $(git commit-tree origin/BACKUP^{tree} -p origin/main -m "Go back"):main`. Mahjong's names and match record are stored apart from the code and stay as they are.

A Chinese title shows in LXGW WenKai TC, but `public/fonts/kai-titles.woff2` holds only the characters used so far. For new ones, make it again with `pyftsubset`, or the phone uses its own Chinese font.

Fonts: Dela Gothic One, M PLUS Rounded 1c and LXGW WenKai TC, all under the SIL Open Font License.
