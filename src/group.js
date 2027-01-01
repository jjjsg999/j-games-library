// One group of players: the names in it, what the group is called, and whether people may add themselves. Each group has its own storage, found only by its long random key.
// No Cloudflare code here, so Node can test it. `sql` is Cloudflare's SQL storage.
export const KEY = /^[a-z0-9]{12}$/, NAME_MAX = 12, PEOPLE_MAX = 30, TITLE_MAX = 24, GROUPS_MAX = 20, CARD_MAX = 40;
const EVER_MAX = 40; // mahjong keeps at most this many names for a group, and never drops one
export const clean = (t, max = NAME_MAX) => [...String(t ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').replace(/\s+/g, ' ').trim()].slice(0, max).join('').trim();
const same = t => t.normalize('NFKC').toLowerCase();

export class Group {
  constructor(sql) { this.sql = sql; if (this.exists) this.extras(); }
  all(q, ...a) { return this.sql.exec(q, ...a).toArray(); }
  get exists() { return this.all("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'person'").length > 0; }
  // people: [{id, name}]. The ids are kept as given, so that results a game has already saved still belong to the same person.
  create(people) {
    if (this.exists || !Array.isArray(people)) return false;
    this.sql.exec('CREATE TABLE person (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL)');
    this.sql.exec('CREATE TABLE told (game TEXT PRIMARY KEY, people INTEGER NOT NULL)'); // how many names each game has been given
    this.extras();
    for (const p of people.slice(0, PEOPLE_MAX)) if (Number.isInteger(p?.id) && clean(p.name)) this.sql.exec('INSERT OR IGNORE INTO person (id, name) VALUES (?, ?)', p.id, clean(p.name));
    return true;
  }
  // Added later, so groups made before them get them here. An older version of the library doesn't know them, and works without them.
  extras() {
    this.sql.exec('CREATE TABLE IF NOT EXISTS about (what TEXT PRIMARY KEY, value TEXT NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS gone (id INTEGER PRIMARY KEY)'); // removed names. Kept, because a game's results may point to them, and so that the same name typed again is the same person
    this.sql.exec('CREATE TABLE IF NOT EXISTS card (id INTEGER PRIMARY KEY, name TEXT NOT NULL)'); // who makes e-cards without a private link, and under which name there. Only the owner fills this in
  }
  // name: what the group is called. open: people may type a name of their own. closed: its link does not work
  about() { const a = this.exists ? Object.fromEntries(this.all('SELECT what, value FROM about').map(r => [r.what, r.value])) : {}; return { name: a.name ?? '', open: a.open !== 'no', closed: a.closed === 'yes' }; }
  set({ name, open, closed }) {
    const put = (what, value) => this.sql.exec('INSERT OR REPLACE INTO about (what, value) VALUES (?, ?)', what, value);
    if (clean(name, TITLE_MAX)) put('name', clean(name, TITLE_MAX)); if (typeof open === 'boolean') put('open', open ? 'yes' : 'no'); if (typeof closed === 'boolean') put('closed', closed ? 'yes' : 'no');
  }
  everyone() { return this.all('SELECT id, name FROM person ORDER BY id'); } // removed ones too
  people() { return this.exists ? this.all('SELECT id, name FROM person WHERE id NOT IN (SELECT id FROM gone) ORDER BY id') : null; }
  remove(id) { if (!this.people()?.some(p => p.id === id)) return false; this.sql.exec('INSERT OR IGNORE INTO gone (id) VALUES (?)', id); this.card(id, ''); return true; }
  cards() { return this.exists ? Object.fromEntries(this.all('SELECT id, name FROM card WHERE id NOT IN (SELECT id FROM gone)').map(c => [c.id, c.name])) : {}; }
  card(id, name) { if (name) this.sql.exec('INSERT OR REPLACE INTO card (id, name) VALUES (?, ?)', id, name); else this.sql.exec('DELETE FROM card WHERE id = ?', id); }
  // Someone typed a name. A name already in the group means that person; otherwise it joins the list, if people may add themselves.
  // byOwner: the owner adds it on the My groups page, which always works.
  join(name, byOwner = false) {
    const n = clean(name), list = this.people(); if (!list || !n) return null; const old = list.find(p => same(p.name) === same(n)); if (old) return old;
    if (!byOwner && !this.about().open || list.length >= PEOPLE_MAX) return null;
    const ever = this.everyone(), back = ever.find(p => same(p.name) === same(n)); if (back) { this.sql.exec('DELETE FROM gone WHERE id = ?', back.id); return back; }
    if (ever.length >= EVER_MAX) return null; this.sql.exec('INSERT INTO person (name) VALUES (?)', n); return this.everyone().at(-1);
  }
  toldAll(game) { return (this.all('SELECT people FROM told WHERE game = ?', game)[0]?.people ?? 0) === this.everyone().length; }
  told(game, n) { this.sql.exec('INSERT OR REPLACE INTO told (game, people) VALUES (?, ?)', game, n); }
}

// The owner's own list: which groups there are. What each one is called and who is in it stays with the group.
export class Register {
  constructor(sql) { this.sql = sql; }
  ready() { this.sql.exec('CREATE TABLE IF NOT EXISTS listed (key TEXT PRIMARY KEY, at INTEGER NOT NULL)'); }
  keys() { this.ready(); return this.sql.exec('SELECT key FROM listed ORDER BY at, key').toArray().map(r => r.key); }
  add(key, at) { if (!KEY.test(key)) return false; const had = this.keys(); if (had.includes(key)) return true; if (had.length >= GROUPS_MAX) return false; this.sql.exec('INSERT INTO listed (key, at) VALUES (?, ?)', key, at); return true; }
}
