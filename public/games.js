// The list of games, in the order they appear on the page.
// To add one: put a 1200 x 750 picture in covers/, then copy a block below and change it.
// Optional: note: "Test version" puts a small label on the cover.
// screenLink: the game has a big screen that everyone looks at. It is sent the group's room and never a name, because a screen is nobody.
// join: for a game with a big screen but no group room (no table): how phones get in, shown on the big screen's page.
// go: what its button says instead of Play.
// onlyFor: the marks of the groups that see this card (README: "A card for one group"). Nobody else does, and it is not on the public page.
const GAMES = [
  {
    // Not a game: the page where greeting cards are made (repository virtual-e-cards). On the public page it is a plain link: whoever has a private card link goes in, anybody else gets a sample card to play.
    // In a group, somebody whom the owner has given a card name (My groups) goes straight in as that person, with a pass that works once.
    pass: (pass) => `https://virtual-e-cards.jjjsg999.workers.dev/create/#pass.${pass}`,
    name: "E-cards",
    also: "製作賀卡",
    link: "https://virtual-e-cards.jjjsg999.workers.dev/create/",
    go: "Open",
    cover: "covers/e-cards.webp",
    alt: "Two greeting cards side by side: a Christmas tree in the snow, and three sheep in front of a rising sun",
    pitch: "Put someone’s name on a card and send it on WhatsApp.",
    players: "Make cards with your private link, or play a sample",
    ready: "Opens with your name filled in",
    color: "#a2341c",
    button: "#ffe08a",
  },
  {
    name: "何家雀王大賽",
    also: "Family Mahjong Championship", // an optional second line, here the English name
    link: "https://home-mahjong.jjjsg999.workers.dev",
    // the group's own table. table: its name in src/worker.js. words: how its card says who is there
    table: "mahjong",
    groupLink: (key, me) => `https://home-mahjong.jjjsg999.workers.dev/#g.${key}.${me.id}`,
    seats: 4,
    words: { here: "At the table", playing: "Playing now", kept: "Your seat is kept" },
    cover: "covers/family-mahjong.webp",
    alt: "Mahjong tiles on a green table, led by a sparrow tile wearing a gold crown",
    pitch: "Hong Kong mahjong around one table, wherever you are.",
    players: "4 players, a phone each",
    color: "#8a1a27",
    button: "#f6c453",
  },
  {
    // Not a game: the page that keeps the money when four people play with real tiles (docs/LEDGER.md in home-mahjong, where it is /ledger/). It lives with mahjong because it uses the group's names,
    // so like mahjong it is sent the key. It never shows or shares it. onlyFor: only these groups see the card, each by its mark (README: "A card for one group").
    onlyFor: ["e10"],
    name: "記帳簿",
    also: "Mahjong Ledger",
    link: "https://home-mahjong.jjjsg999.workers.dev/ledger/",
    groupLink: (key) => `https://home-mahjong.jjjsg999.workers.dev/ledger/#g.${key}`,
    go: "Open",
    cover: "covers/mahjong-ledger.webp",
    alt: "A blue cloth-bound account book with a red pencil on it, beside a porcelain bowl with three dice on a mahjong table",
    pitch: "Playing with real tiles? It adds up the money and rolls the dice.",
    players: "One phone or iPad for the whole table",
    color: "#22406b",
    button: "#ffd9c7",
  },
  {
    name: "Happy Valley",
    link: "https://happy-valley.jjjsg999.workers.dev",
    table: "valley",
    groupLink: (key, me) => `https://happy-valley.jjjsg999.workers.dev/#g.${key}.${me.id}.${encodeURIComponent(me.name)}`,
    screenLink: (key) => `https://happy-valley.jjjsg999.workers.dev/#g.${key}.tv`, // only to watch on: nobody needs it to race
    seats: 4,
    words: { here: "Waiting to race", playing: "Racing now", kept: "Your horse is still in it" },
    cover: "covers/happy-valley.webp",
    alt: "Horse number 5 leading the field past a packed grandstand at night",
    pitch: "Ride against your friends in a Hong Kong horse race.",
    players: "1 to 4 players, a phone each",
    color: "#2c5a24", // the card
    button: "#ffd15c", // the Play button
  },
  {
    name: "Island Resort", // called Sports Island in its own repository (sport-island) until it is renamed there
    link: "https://sport-island.jjjsg999.workers.dev",
    // No group room yet, so everyone gets the plain link. It is played on a big screen, so a big screen shows it too: there it says how phones join
    screenLink: () => "https://sport-island.jjjsg999.workers.dev",
    join: "Phones join by scanning its code",
    cover: "covers/island-resort.webp",
    alt: "A tennis player swinging at the ball on a grass court beside Victoria Harbour, with the Hong Kong skyline behind",
    pitch: "Swing your phone to play tennis, bowling, swordplay and more.",
    players: "1 to 4 players on a PC, a phone each",
    color: "#006570",
    button: "#dcea4e",
  },
  {
    name: "Legends Abroad",
    link: "https://legends-abroad.jjjsg999.workers.dev",
    table: "legends",
    ownRoom: true, // it is sent the name of the group's room there, never the group's key
    // the fight is on a computer, and the phones are the controllers: a computer has no link as a person, so its card opens the big screen
    groupLink: (room, me, phone) => phone ? `https://legends-abroad.jjjsg999.workers.dev/pad#r.${room}.${me.id}.${encodeURIComponent(me.name)}` : null,
    screenLink: (room) => `https://legends-abroad.jjjsg999.workers.dev/screen#r.${room}`,
    seats: 4,
    words: { here: "Here now", screen: "The big screen is on", noScreen: "Waiting for the big screen" },
    cover: "covers/legends-abroad.webp",
    alt: "A kung fu fighter in a white jacket, palms open, surrounded by boxers, archers and wizards on a rooftop court",
    pitch: "Pick your fighter and take on everyone on the roof.",
    players: "1 to 4 players on a PC, or solo on a phone",
    color: "#4b2a5e",
    button: "#ff9fcb",
  },
  {
    name: "Tanks at Teatime",
    link: "https://tanks-at-teatime.jjjsg999.workers.dev",
    table: "tanks",
    ownRoom: true,
    groupLink: (room, me) => `https://tanks-at-teatime.jjjsg999.workers.dev/#r.${room}.${me.id}.${encodeURIComponent(me.name)}`,
    seats: 4,
    words: { here: "In the room", playing: "Battling now", kept: "Your tank is still in it" },
    cover: "covers/tanks-at-teatime.webp",
    alt: "Tanks among brick walls, water and bushes, seen from above",
    pitch: "Smash through the walls and guard your base.",
    players: "1 to 4 players, a phone each",
    color: "#0e4351",
    button: "#ff8a6b",
  },
  {
    name: "Pit Lane",
    link: "https://pixel-pit-lane.pages.dev",
    cover: "covers/pit-lane.webp",
    alt: "Racing cars beside Victoria Harbour, with the Peak, the tram and the Hong Kong skyline, in pixel art",
    pitch: "Run a racing team, from a lock-up garage to the world tour.",
    players: "1 player, or challenge a friend",
    color: "#17507d",
    button: "#8fd0ff",
  },
];
