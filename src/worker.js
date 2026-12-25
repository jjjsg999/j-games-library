// The small server part of J Games Library. The public page never uses it. A group's private link does: it keeps the group's names,
// passes them on to the games, and asks each game who is at the group's table.
import { DurableObject } from 'cloudflare:workers';
import { Group as Book, KEY } from './group.js';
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
  async tell(key) { for (const [id, at] of KEEPERS) if (!this.book.toldAll(id)) { const p = this.book.people(); try { if (await at(this.env).sync(key, p)) this.book.told(id, p.length); } catch (e) { console.log(id, 'was not told the names yet:', e?.message); } } }
  async people(key) { if (!await this.open(key)) return null; await this.tell(key); return this.book.people(); }
  async join(key, name) { if (!await this.open(key)) return null; const p = this.book.join(name); if (p) await this.tell(key); return { person: p, people: this.book.people() }; }
}

const say = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const tables = async (env, key) => Object.fromEntries(await Promise.all(Object.entries(GAMES).map(async ([id, { at, ownRoom }]) => { try { return [id, await at(env).table(ownRoom ? await roomOf(id, key) : key)]; } catch { return [id, null]; } })));

export default {
  async fetch(req, env) {
    const url = new URL(req.url), what = url.pathname.match(/^\/api\/(group|tables)$/)?.[1]; if (!what) return new Response('Not found', { status: 404 });
    const from = req.headers.get('Origin'); if (from && new URL(from).host !== url.host) return say({ error: 'origin' }, 403);
    // The key comes in a header, so it stays out of addresses and logs.
    const key = req.headers.get('X-Group') || ''; if (!KEY.test(key)) return say({ error: 'none' }, 404);
    if (what === 'tables') return req.method === 'GET' ? say({ tables: await tables(env, key) }) : say({ error: 'method' }, 405);
    const group = env.GROUPS.get(env.GROUPS.idFromName(key));
    if (req.method === 'GET') { const people = await group.people(key); return people ? say({ people, tables: await tables(env, key) }) : say({ error: 'none' }, 404); }
    if (req.method !== 'POST') return say({ error: 'method' }, 405);
    const text = await req.text(); let name = ''; try { name = text.length < 300 ? JSON.parse(text).name : ''; } catch {}
    const r = await group.join(key, name); return !r ? say({ error: 'none' }, 404) : r.person ? say(r) : say({ error: 'name' }, 400);
  },
};
