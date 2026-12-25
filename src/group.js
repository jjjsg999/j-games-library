// One group of players: the names in it, and nothing else. Each group has its own storage, found only by its long random key.
// No Cloudflare code here, so Node can test it. `sql` is Cloudflare's SQL storage.
export const KEY = /^[a-z0-9]{12}$/, NAME_MAX = 12, PEOPLE_MAX = 30;
export const clean = t => [...String(t ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').replace(/\s+/g, ' ').trim()].slice(0, NAME_MAX).join('').trim();
const same = t => t.normalize('NFKC').toLowerCase();

export class Group {
  constructor(sql) { this.sql = sql; }
  all(q, ...a) { return this.sql.exec(q, ...a).toArray(); }
  get exists() { return this.all("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'person'").length > 0; }
  // people: [{id, name}]. The ids are kept as given, so that results a game has already saved still belong to the same person.
  create(people) {
    if (this.exists || !Array.isArray(people)) return false;
    this.sql.exec('CREATE TABLE person (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL)');
    this.sql.exec('CREATE TABLE told (game TEXT PRIMARY KEY, people INTEGER NOT NULL)'); // how many names each game has been given
    for (const p of people.slice(0, PEOPLE_MAX)) if (Number.isInteger(p?.id) && clean(p.name)) this.sql.exec('INSERT OR IGNORE INTO person (id, name) VALUES (?, ?)', p.id, clean(p.name));
    return true;
  }
  people() { return this.exists ? this.all('SELECT id, name FROM person ORDER BY id') : null; }
  // Someone typed a name. A name already in the group means that person; otherwise it joins the list.
  join(name) {
    const n = clean(name), list = this.people(); if (!list || !n) return null; const old = list.find(p => same(p.name) === same(n)); if (old) return old;
    if (list.length >= PEOPLE_MAX) return null; this.sql.exec('INSERT INTO person (name) VALUES (?)', n); return this.people().at(-1);
  }
  toldAll(game) { return (this.all('SELECT people FROM told WHERE game = ?', game)[0]?.people ?? 0) === this.people().length; }
  told(game, n) { this.sql.exec('INSERT OR REPLACE INTO told (game, people) VALUES (?, ?)', game, n); }
}
