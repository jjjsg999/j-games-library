# J Games Library: working notes

Read `README.md` first.

- The repository is public: no group keys, no key to My groups, no real names, in code, tests, notes or commit messages.
- `main` is the live page. If a change needs something new in a game, publish the game first.
- Change only this repository here. Each game is changed in its own chat; read the games' repositories, never write to them.
- Never send a game the group's key: send the name of its room (`public/room.js`).
- The library depends on the games, never the other way round (see `README.md`). A fault here must not be able to break a game.
- The public page must keep working without the server, and must never call it.
- Work on the library doesn't need the games opened or played. Use the information in their repositories.
