# J Games Library

The menu page for our web games: https://j-games-library.jjjsg999.workers.dev

## Add a game
1. Put a 1200 x 750 picture (.webp or .jpg) in `public/covers/`.
2. In `public/games.js`, copy one block, paste it where the game should appear, and change its name, link, cover, words and colours.
3. Push to `main`. Cloudflare publishes it by itself.

To remove or reorder games, delete or move their blocks.

## How it works
Plain files in `public/`, with no build step and no server code. Because of that, visits don't use Cloudflare's free daily request allowance.

- Project name in Cloudflare: `j-games-library`. It must match `name` in `wrangler.jsonc`.
- Build command: none. Deploy command: `npx wrangler deploy`.

This repository is public, so keep private notes out of it.

A Chinese title shows in LXGW WenKai TC, but `public/fonts/kai-titles.woff2` holds only the characters used so far. For new ones, make it again with `pyftsubset`, or the phone uses its own Chinese font.

Fonts: Dela Gothic One, M PLUS Rounded 1c and LXGW WenKai TC, all under the SIL Open Font License.
