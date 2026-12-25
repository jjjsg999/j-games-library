import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { Group, PEOPLE_MAX } from '../src/group.js';
import { roomOf } from '../public/room.js';
const store = () => { const db = new DatabaseSync(':memory:'); return { exec(q, ...a) { const s = db.prepare(q), rows = /^\s*SELECT/i.test(q) ? s.all(...a) : (s.run(...a), []); return { toArray: () => rows.map(r => ({ ...r })) }; } }; };
test('a group starts from the names and numbers a game already has', () => { const g = new Group(store()); assert.equal(g.people(), null); assert.equal(g.join('Ann'), null); assert.ok(g.create([{ id: 2, name: '阿傑' }, { id: 5, name: '芳姨' }])); assert.deepEqual(g.people(), [{ id: 2, name: '阿傑' }, { id: 5, name: '芳姨' }]); assert.equal(g.create([]), false); });
test('typing a name: a known one is that person, a new one joins with a new number', () => { const g = new Group(store()); g.create([{ id: 1, name: '阿傑' }, { id: 4, name: 'Ann' }]); assert.equal(g.join(' ann ').id, 4); assert.equal(g.join('阿傑').id, 1); assert.deepEqual(g.join('  Uncle   Ben\u202e '), { id: 5, name: 'Uncle Ben' }); assert.equal(g.people().length, 3); });
test('a group can start with nobody in it, for friends who all type their names', () => { const g = new Group(store()); assert.ok(g.create([])); assert.deepEqual(g.people(), []); assert.equal(g.join('Ann').id, 1); });
test('empty and very long names, and a full group', () => { const g = new Group(store()); g.create([]); assert.equal(g.join('   '), null); assert.equal(g.join(null), null); assert.equal([...g.join('x'.repeat(50)).name].length, 12); for (let i = 1; i < PEOPLE_MAX; i++) assert.ok(g.join('p' + i)); assert.equal(g.join('one more'), null); assert.ok(g.join('p3')); });
test('it remembers which game still has to be told a new name', () => { const g = new Group(store()); g.create([{ id: 1, name: 'Ann' }]); g.told('mahjong', 1); assert.ok(g.toldAll('mahjong')); g.join('Ben'); assert.equal(g.toldAll('mahjong'), false); g.told('mahjong', 2); assert.ok(g.toldAll('mahjong')); });
test("a group's room in a game has a name that is always the same, differs in every game, and gives nothing away", async () => {
  const key = 'abcdefgh1234', a = await roomOf('legends', key); assert.match(a, /^[0-9a-f]{24}$/); assert.equal(await roomOf('legends', key), a);
  assert.notEqual(await roomOf('tanks', key), a); assert.notEqual(await roomOf('legends', 'abcdefgh1235'), a);
});
