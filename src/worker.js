// The small server part of J Games Library. The public page never uses it. A group's private link does: it keeps the group's names,
// passes them on to the games, and asks each game who is at the group's table.
import { DurableObject } from 'cloudflare:workers';
import { Group as Book, Register, KEY, TITLE_MAX, GROUPS_MAX, CARD_MAX, clean } from './group.js';
import { roomOf } from '../public/room.js';

// Games that have a group table. The names here are the ones used in public/games.js.
// ownRoom: the game is asked by the name of the group's room there, and never sees the group's key. The first two came before that and use the key.
const GAMES = { mahjong: { at: env => env.MAHJONG }, valley: { at: env => env.HAPPY_VALLEY }, legends: { at: env => env.LEGENDS, ownRoom: true }, tanks: { at: env => env.TANKS, ownRoom: true } };
// Of those, the ones that keep the group's names themselves. The others are given a name when somebody goes in.
const KEEPERS = ['mahjong'].map(id => [id, GAMES[id].at]);

export class Group extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.book = new Book(ctx.storage.sql); }
  // A key the library has not seen may belong to a family list that a game already keeps. Its names and numbers are taken over.
  async open(key) {
    if (this.book.exists) return true;
    for (const [id, at] of KEEPERS) { const names = await at(this.env).names(key); if (names && this.book.create(names)) { this.book.told(id, this.book.people().length); return true; } }
    return this.book.exists;
  }
  async tell(key) { for (const [id, at] of KEEPERS) if (!this.book.toldAll(id)) { const p = this.book.everyone(); try { if (await at(this.env).sync(key, p)) this.book.told(id, p.length); } catch (e) { console.log(id, 'was not told the names yet:', e?.message); } } }
  // For whoever has the group's link
  async look(key) { if (!await this.open(key) || this.book.about().closed) return null; await this.tell(key); const { name, open } = this.book.about(); return { name, open, people: this.book.people(), makers: Object.keys(this.book.cards()).map(Number) }; }
  async join(key, name) { if (!await this.open(key) || this.book.about().closed) return null; const p = this.book.join(name); if (p) await this.tell(key); return { person: p, people: this.book.people() }; }
  // For the owner, on the My groups page
  make(about, names) { if (!this.book.create([])) return false; this.book.set(about); for (const n of names) this.book.join(n, true); return true; }
  async adopt(key, about) { if (!await this.open(key)) return false; this.book.set(about); return true; }
  card() { return { ...this.book.about(), people: this.book.people() ?? [], cards: this.book.cards() }; }
  change(about) { this.book.set(about); return true; }
  async add(key, name) { const p = this.book.join(name, true); if (p) await this.tell(key); return !!p; }
  async remove(key, id) { if (this.book.cards()[id]) try { await this.env.ECARDS.farewell(await cardRef(key, id)); } catch (e) { console.log('e-cards did not answer:', e?.message); } return this.book.remove(id); } // without a card name here, the pass is refused here too
  // E-cards. The owner gives a person the name they have there; an empty one takes it away. Null if the e-cards did not take it
  async named(key, id, name) {
    if (!this.book.people()?.some(p => p.id === id)) return null; const ref = await cardRef(key, id), n = clean(name, CARD_MAX);
    const r = n ? await this.env.ECARDS.welcome(ref, n) : { name: '', known: await this.env.ECARDS.farewell(ref) }; if (r) this.book.card(id, r.name); return r;
  }
  // For whoever has the group's link and has chosen this name: a pass that opens the e-cards as that person, once
  async pass(key, id) { return this.book.exists && !this.book.about().closed && this.book.cards()[id] ? await this.env.ECARDS.pass(await cardRef(key, id)) : null; }
  // The owner's list is kept by one object of this same kind, under a name no group can have. A kind of its own would stop Cloudflare from going back to an older version.
  get register() { return this.pages ??= new Register(this.ctx.storage.sql); }
  keys() { return this.register.keys(); }
  enlist(key) { return this.register.add(key, Date.now()); }
}

const say = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const tables = async (env, key) => Object.fromEntries(await Promise.all(Object.entries(GAMES).map(async ([id, { at, ownRoom }]) => { try { return [id, await at(env).table(ownRoom ? await roomOf(id, key) : key)]; } catch { return [id, null]; } })));

const object = (env, name) => env.GROUPS.get(env.GROUPS.idFromName(name)), REGISTER = 'the register';
const hash = async t => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), b => b.toString(16).padStart(2, '0')).join('');
const cardRef = (key, id) => hash(`e-cards.${key}.${id}`); // one person of one group, for the e-cards. The group's key cannot be read from it
const newKey = () => { const abc = 'abcdefghijklmnopqrstuvwxyz0123456789'; let k = ''; while (k.length < 12) for (const b of crypto.getRandomValues(new Uint8Array(24))) if (b < 252 && k.length < 12) k += abc[b % 36]; return k; };

// The My groups page. Only its owner has the key. This repository is public, so it holds only the key's hash (ADMIN in wrangler.jsonc), which cannot be turned back into it.
async function mine(req, env) {
  const key = req.headers.get('X-Admin') || ''; if (!/^[a-z0-9]{26}$/.test(key) || await hash(key) !== env.ADMIN) return say({ error: 'admin' }, 403);
  const register = object(env, REGISTER), keys = await register.keys();
  if (req.method === 'POST') {
    const text = await req.text(); let m = null; try { m = text.length < 4000 && JSON.parse(text); } catch {} if (!m || typeof m !== 'object') return say({ error: 'message' }, 400);
    const about = { name: m.name, open: m.open, closed: m.closed }, names = (Array.isArray(m.names) ? m.names : []).map(n => clean(n)).filter(Boolean), titled = !!clean(m.name, TITLE_MAX);
    if (m.do === 'create') {
      if (!titled) return say({ error: 'title' }, 400); if (m.open !== true && !names.length) return say({ error: 'names' }, 400);
      if (keys.length >= GROUPS_MAX) return say({ error: 'full' }, 400);
      m.key = newKey(); await object(env, m.key).make({ name: m.name, open: m.open === true }, names); await register.enlist(m.key); keys.push(m.key);
    } else if (m.do === 'adopt') { // a group that is older than this page
      if (!titled) return say({ error: 'title' }, 400); if (!KEY.test(m.key) || !await object(env, m.key).adopt(m.key, { name: m.name })) return say({ error: 'none' }, 404);
      if (!await register.enlist(m.key)) return say({ error: 'full' }, 400); if (!keys.includes(m.key)) keys.push(m.key);
    } else {
      if (!keys.includes(m.key)) return say({ error: 'none' }, 404); const group = object(env, m.key);
      if (m.do === 'change') { if (m.name !== undefined && !titled) return say({ error: 'title' }, 400); await group.change(about); }
      else if (m.do === 'add') { if (!await group.add(m.key, m.person)) return say({ error: 'name' }, 400); }
      else if (m.do === 'card') { let r = null; try { r = await group.named(m.key, m.id, m.name); } catch (e) { console.log('e-cards did not answer:', e?.message); } if (!r) return say({ error: 'cards' }, 502); return say({ key: m.key, card: r, groups: await cards(env, keys) }); }
      else if (m.do === 'remove') { if (!await group.remove(m.key, m.id)) return say({ error: 'name' }, 400); }
      else return say({ error: 'message' }, 400);
    }
    return say({ key: m.key, groups: await cards(env, keys) });
  }
  return req.method === 'GET' ? say({ groups: await cards(env, keys) }) : say({ error: 'method' }, 405);
}
const cards = (env, keys) => Promise.all(keys.map(async key => ({ key, ...await object(env, key).card() })));

export default {
  async fetch(req, env) {
    const url = new URL(req.url), what = url.pathname.match(/^\/api\/(group|tables|groups|card)$/)?.[1]; if (!what) return new Response('Not found', { status: 404 });
    const from = req.headers.get('Origin'); if (from && new URL(from).host !== url.host) return say({ error: 'origin' }, 403);
    if (what === 'groups') return mine(req, env);
    // The key comes in a header, so it stays out of addresses and logs.
    const key = req.headers.get('X-Group') || ''; if (!KEY.test(key)) return say({ error: 'none' }, 404);
    if (what === 'tables') return req.method === 'GET' ? say({ tables: await tables(env, key) }) : say({ error: 'method' }, 405);
    const group = object(env, key);
    if (req.method === 'GET' && what === 'group') { const seen = await group.look(key); return seen ? say({ ...seen, tables: await tables(env, key) }) : say({ error: 'none' }, 404); }
    if (req.method !== 'POST') return say({ error: 'method' }, 405);
    const text = await req.text(); let name = '', id = 0; try { ({ name, id } = text.length < 300 ? JSON.parse(text) : {}); } catch {}
    if (what === 'card') { let pass = null; try { pass = Number.isInteger(id) ? await group.pass(key, id) : null; } catch (e) { console.log('e-cards did not answer:', e?.message); } return pass ? say({ pass }) : say({ error: 'none' }, 404); }
    const r = await group.join(key, name); return !r ? say({ error: 'none' }, 404) : r.person ? say(r) : say({ error: 'name' }, 400);
  },
};
