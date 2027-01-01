import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { Group, Register, PEOPLE_MAX, GROUPS_MAX } from '../src/group.js';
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
test('a removed name is off the list, and is the same person when it comes back', () => {
  const g = new Group(store()); g.create([{ id: 1, name: 'Ann' }, { id: 2, name: 'Bne' }]); assert.ok(g.remove(2)); assert.deepEqual(g.people().map(p => p.name), ['Ann']); assert.equal(g.remove(2), false); assert.equal(g.remove(9), false);
  assert.equal(g.join('Ben').id, 3); assert.equal(g.join('bne').id, 2); assert.deepEqual(g.people().map(p => p.id), [1, 2, 3]);
});
test('a list can be closed to new names: known ones still work, and the owner can add', () => {
  const g = new Group(store()); g.create([{ id: 1, name: '阿傑' }]); assert.deepEqual(g.about(), { name: '', open: true, closed: false, cards: false }); g.set({ name: ' Family ', open: false }); assert.deepEqual(g.about(), { name: 'Family', open: false, closed: false, cards: false });
  assert.equal(g.join('Eve'), null); assert.equal(g.join('阿傑').id, 1); assert.equal(g.join('芳姨', true).id, 2); g.remove(2); assert.equal(g.join('芳姨'), null); assert.equal(g.join('芳姨', true).id, 2); g.set({ name: '  ' }); assert.equal(g.about().name, 'Family');
});
test('removed names still count as told, and never let a group grow past what mahjong keeps', () => {
  const g = new Group(store()); g.create([]); let id = 0; for (let i = 0; i < 60; i++) { const p = g.join('p' + i); if (p) { id = p.id; g.remove(p.id); } } assert.equal(id, 40); g.told('mahjong', 40); assert.ok(g.toldAll('mahjong')); assert.equal(g.join('p3').id, 4); assert.ok(g.toldAll('mahjong'));
});
test('a group from before names could be removed gets what it lacks, and keeps everyone', () => {
  const s = store(), g = new Group(s); g.create([{ id: 1, name: 'Ann' }]); s.exec('DROP TABLE about'); s.exec('DROP TABLE gone'); const again = new Group(s); assert.deepEqual(again.people(), [{ id: 1, name: 'Ann' }]); assert.equal(again.about().open, true);
});
test("the owner's list: each group once, in order, and not without end", () => {
  const r = new Register(store()), key = i => 'abcdefghij' + String(i).padStart(2, '0'); assert.deepEqual(r.keys(), []); assert.ok(r.add(key(2), 1)); assert.ok(r.add(key(1), 2)); assert.ok(r.add(key(2), 3)); assert.deepEqual(r.keys(), [key(2), key(1)]); assert.equal(r.add('no', 4), false);
  for (let i = 3; i <= GROUPS_MAX; i++) assert.ok(r.add(key(i), i)); assert.equal(r.add(key(50), 50), false); assert.equal(r.keys().length, GROUPS_MAX);
});
test('E-cards are off until the owner switches them on, and nothing else changes with them', () => {
  const g = new Group(store()); g.create([{ id: 1, name: '阿傑' }]); g.set({ name: 'Family', open: false }); assert.equal(g.about().cards, false); g.set({ cards: 'yes' }); assert.equal(g.about().cards, false); g.set({ cards: true }); assert.deepEqual(g.about(), { name: 'Family', open: false, closed: false, cards: true }); assert.deepEqual(g.people(), [{ id: 1, name: '阿傑' }]);
  g.set({ name: 'Home' }); assert.equal(g.about().cards, true); g.set({ cards: false }); assert.equal(g.about().cards, false);
});
