import assert from 'node:assert';
import * as L from './src/logic.js';
import { DEFAULTS as D } from './src/challenges.js';
import { DIVES, SORTS, PLACES, sound, miles, roundness } from './src/viral.js';
import { SURVEYS, POINTS, TUNES, match, closest } from './src/shows.js';
import { PRICES, YEAR } from './src/facts.js';
import { newCans, rollCan, nextCan, odds, FACES } from './src/roulette.js';
import { drawOrder } from './src/draft.js';
import { clean, line, LINES } from './src/voice.js';
import { PPP } from './src/games.js';
import { handTotal, HORSES, pickHorse } from './src/tv.js';
const mk = n => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i, picked: 0 }));
for (let len = 14; len <= L.MAXLEN; len++) for (let i = 0; i < 20; i++) { // every street length is well formed
  const b = L.makeBoard(len, i % 2 ? ['casino', 'dare', 'chaos', 'tv'] : []); assert.equal(b.types.length, len + 1); assert(b.types.every(Boolean));
  b.forks.forEach((f, j) => { assert(f >= 1 && f + 6 < len, 'fork fits ' + len); if (j) assert(f >= b.forks[j - 1] + 6, 'forks overlap ' + len); });
  if (i % 2) assert(!b.types.includes('tv') && !Object.values(b.alleys).includes('dare'));
}
{ const b = L.makeBoard(24), f = b.forks[0], t = { pos: f - 1, alley: false }; // alley: 3 steps where main street takes 6
  let r = L.walk(b, t, 4); assert.deepEqual([t.pos, r.left], [f, 3]); r = L.walk(b, t, 3, 'alley'); assert.deepEqual([t.pos, t.alley, r.left], [f + 6, false, 0]);
  const m = { pos: f, alley: false }; L.walk(b, m, 3, 'main'); assert.deepEqual(m, { pos: f + 3, alley: false }); }
assert.equal(new Set(D.map(c => c.id)).size, D.length);
{ const ps = mk(13).map((p, i) => ({ ...p, team: i % 4 })), o = drawOrder(ps, 4); assert.equal(new Set(o).size, 13); assert.equal(new Set(o.slice(0, 4).map(p => p.team)).size, 4); } // the draw names everyone once, one per team each round
{ const p = (id, did, missed, picked) => ({ id, did, missed, picked }); assert.deepEqual(L.awards({ players: [p('a', 3, 5, 9), p('b', 1, 2, 4), p('c', 0, 0, 1)] }).map(x => x.id + x.text), ['a3 challenges done', 'b2 failures', 'cCalled up 1 time']); assert.deepEqual(L.awards({ players: [{ id: 'x' }] }), []); }
for (let i = 0; i < 500; i++) { // bans hold, sizes balanced
  const ps = mk(12 + i % 6), bans = [0, 2, 4, 6].map(j => ({ a: 'p' + j, b: 'p' + (j + 1) })).concat({ a: 'p0', b: 'p2' }), k = 2 + i % 5;
  const m = L.makeTeams(ps, bans, k); assert(m);
  bans.forEach(b => assert.notEqual(m[b.a], m[b.b]));
  const sz = Array(k).fill(0); Object.values(m).forEach(t => sz[t]++); assert(Math.max(...sz) - Math.min(...sz) <= 1);
}
assert.equal(L.makeTeams(mk(6), [['p0', 'p1'], ['p1', 'p2'], ['p0', 'p2']].map(([a, b]) => ({ a, b })), 2), null);
const seen = new Set(); let rounds = 0; const N = 1000;
for (let g = 0; g < N; g++) { // whole random games terminate and respect limits
  const s = L.newState(); s.players = mk(14); s.players[3].noTouch = true; s.players[4].noDrink = true;
  s.bans = [{ a: 'p0', b: 'p1' }, { a: 'p2', b: 'p3' }];
  s.teamCount = 2 + g % 5; s.len = 14 + g % 27; if (g % 3 === 0) s.missing = ['tortillas', 'tape'];
  const m = L.makeTeams(s.players, s.bans, s.teamCount); s.players.forEach(p => p.team = m[p.id]); L.startGame(s);
  let guard = 0;
  while (s.phase === 'play') {
    if (guard === 9 && !s.pending) { const o = s.board, at = s.teams.map(t => t.pos); L.extend(s, 6); assert.equal(s.board.len, Math.min(L.MAXLEN, o.len + 6)); assert.deepEqual(s.board.types.slice(0, o.len), o.types.slice(0, o.len)); assert.deepEqual(s.teams.map(t => t.pos), at); assert.equal(s.board.types.length, s.board.len + 1); }
    assert(++guard < 2000);
    if (s.pending) { L.step(s, D, s.pending.left, Math.random() < .5 ? 'alley' : 'main'); continue; }
    if (!s.card) { L.roll(s, D); continue; }
    const c = D.find(x => x.id === s.card.cid); assert(c, s.card.kind); seen.add(c.cat);
    assert(!c.need.some(x => s.missing.includes(x)));
    const o = (s.turn + 1) % s.teams.length;
    if (s.card.kind === 'event') { L.setRival(s, D, o); assert(s.card.actors.length); }
    for (const id of [...s.card.actors, ...(s.card.rivals ?? [])]) { const p = s.players.find(p => p.id === id); assert(!(c.touch && p.noTouch)); assert(!(c.booze && p.noDrink)); }
    L.resolve(s, D, { win: s.card.kind === 'all' ? 0 : s.turn, ok: Math.random() < .5, free: true, target: o, deltas: s.teams.map(() => Math.floor(Math.random() * 20) - 10) });
    s.bans.forEach(b => assert.notEqual(...[b.a, b.b].map(id => s.players.find(p => p.id === id).team)));
    assert(s.teams.every(t => t.medals >= 0 && t.pos >= 0 && t.pos <= s.board.len && (!t.alley || s.board.alleys[t.pos])));
  }
  assert.equal(s.phase, 'final'); assert(s.final.cid); L.finish(s, 0); assert.equal(s.phase, 'over'); rounds += s.round;
}
assert.equal(seen.size, 13);
{ const s = L.newState(); s.players = mk(4); s.players.forEach((p, i) => { p.team = i; }); L.startGame(s); const play = ok => { s.card = { kind: 'vault', cid: 'j1', actors: [] }; L.resolve(s, D, { ok }); }; // jackpot grows, caps, pays once, resets
  assert.equal(s.pot, 1); for (let i = 0; i < 5; i++) { s.card = { kind: 'all', cid: 'a15', actors: [] }; L.resolve(s, D, {}); } assert.equal(s.pot, L.MAXPOT);
  { const pay = cid => { s.card = { kind: 'dare', cid, actors: [] }; const t = s.turn, m = s.teams[t].medals; s.news = null; L.resolve(s, D, { ok: 1 }); return s.teams[t].medals - m; }; assert.deepEqual([pay('d32'), pay('d30')], [2, 1]); }
  play(false); assert.equal(s.pot, 3); const t = s.turn, m = s.teams[t].medals; play(true); assert.equal(s.teams[t].medals, m + 3); assert.equal(s.pot, 1); }
// deep dive: no answer sits in two tiers, and loose typing still lands
DIVES.forEach(d => [...d.tiers, ...d.more].forEach((l, i) => l.forEach(ns => ns.forEach(n => assert.equal(sound(d, n)?.tier, i % 5, d.q + ': ' + n)))));
{ const f = (q, a) => sound(DIVES.find(d => d.q.includes(q)), a); assert.equal(f('state', ' north dakota ').tier, 4); assert.equal(f('state', 'Deleware').tier, 4); assert.equal(f('NBA', 'Los Angeles Lakers').tier, 0); assert.equal(f('fruit', 'kumquats').tier, 4); assert.equal(f('dog', 'St Bernard').tier, 2); assert.equal(f('dog', 'german shepard').tier, 0); assert.equal(f('dog', 'mongrel').tier, 1); assert.equal(f('board', 'domino').tier, 2); assert.equal(f('cocktail', "Dark 'n' Stormy").tier, 2); assert.equal(f('cocktail', 'champagne'), null); assert.equal(f('dog', 'Dogo Argentino').tier, 3); assert.equal(f('fast food', 'Kentucky Fried Chicken').tier, 1); assert.equal(f('cocktail', 'Kir Royale').tier, 3); assert.equal(f('fast food', "mcdonald's").tier, 0); assert.equal(f('Europe', 'Australia'), null); assert.equal(f('Pixar', 'Cars 4'), null); assert.equal(f('fruit', ''), null); }
// sort it out: exactly 12 different tiles in three fours
SORTS.forEach(g => { assert.equal(g.length, 3); assert(g.every(x => x[1].length === 4)); assert.equal(new Set(g.flatMap(x => x[1])).size, 12); });
assert(PLACES.length > 40 && PLACES.every(p => p.length === 4 && Math.abs(p[1]) <= 90 && Math.abs(p[2]) <= 180)); assert(Math.abs(miles(40.71, -74.01, 34.05, -118.24) - 2446) < 15);
{ const ring = (f, n = 60) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * 2 * Math.PI, r = f(a); return [320 + Math.cos(a) * r, 320 + Math.sin(a) * r]; }); assert(roundness(ring(() => 200), 320, 320) > 99); const egg = roundness(ring(a => 200 + 40 * Math.cos(2 * a)), 320, 320); assert(egg > 40 && egg < 80, 'egg ' + egg); assert.equal(roundness(ring(() => 200).slice(0, 30), 320, 320), null); assert.equal(roundness(ring(() => 20), 320, 320), null); }
// survey: every answer finds itself, and shouted sentences still count
SURVEYS.forEach(s => { assert.equal(s.a.length, POINTS.length, s.q); s.a.forEach((a, i) => a.w.forEach(w => assert.equal(match(s, w), i, s.q + ': ' + w))); });
{ const s = SURVEYS.find(s => s.q.includes('parents')); assert.equal(match(s, 'uh, my dirty dishes'), 3); assert.equal(match(s, 'dignity'), -1); assert.equal(match(s, ''), -1); }
assert.deepEqual(closest([100, 90, 120, null], 110), [0]); assert.deepEqual(closest([200, 150, 150], 110), [1, 2]); assert.deepEqual(closest([110, 0], 110), [0]);
assert(PRICES.length >= 25 && PRICES.every(p => Number.isInteger(p.price) && p.price > 0 && !p.desc.includes('$'))); assert(YEAR.length >= 30 && YEAR.every(y => y.options.length === 4 && new Set(y.options).size === 4)); assert(new Set(TUNES).size === TUNES.length); assert(TUNES.every(s => s.split('~').length === 2));
assert.equal(clean('🍸 Happy  hour'), 'Happy hour'); Object.keys(LINES).forEach(k => assert(!line(k, 'Red').includes('{n}')));
{ const w = PPP.flat(); assert.equal(new Set(w).size, w.length); }
{ const s = L.newState(), w = [0, 0, 0, 0, 0, 0]; s.players = mk(4); s.players.forEach((p, i) => { p.team = i; }); L.startGame(s); for (let i = 0; i < 60000; i++) { s.teams[0].pos = 0; s.pending = null; w[L.roll(s, D).n - 1]++; } w.forEach(x => assert(Math.abs(x / 60000 - 1 / 6) < .01, 'fair die')); console.log('60000 rolls:', w.join(' ')); }
// blackjack totals and horse odds
assert.equal(handTotal([{ r: 'A' }, { r: 'K' }]), 21); assert.equal(handTotal([{ r: 'A' }, { r: 'A' }, { r: '9' }]), 21); assert.equal(handTotal([{ r: 'K' }, { r: 'Q' }, { r: '5' }]), 25);
const w = HORSES.map(() => 0); for (let i = 0; i < 40000; i++) w[pickHorse()]++; HORSES.forEach((h, i) => assert(Math.abs(w[i] / 40000 - h.p) < .012));
console.log('ok, average rounds per game:', (rounds / N).toFixed(1));
{ // Tall Boy Roulette: locked people never roll again, and every game ends with one person loose
  let tot = 0; for (let g = 0; g < 2000; g++) { const n = 2 + g % 15, q = newCans(Array.from({ length: n }, (_, i) => 'p' + i)); let t = 0; while (!q.over) { assert(!q.locked.includes(q.ids[q.turn])); q.act = rollCan(q); assert(FACES[q.act] && odds(q)[q.act] > 0); nextCan(q); assert(++t < 600); } assert.equal(new Set(q.locked).size, n - 1); if (n === 10) tot += t; } console.log('roulette, 10 people: about', Math.round(tot / 133), 'rolls'); }
