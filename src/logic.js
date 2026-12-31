// Pure game rules: no DOM, tested by test.mjs.
export const COLORS = ['#ff3d5a', '#2fa8ff', '#35d07f', '#ffc22e', '#b366ff', '#ff8a3d'];
export const NAMES = ['Red', 'Blue', 'Green', 'Gold', 'Purple', 'Orange'];
const MIX = ['quick', 'event', 'tv', 'casino', 'dare', 'group', 'event', 'move', 'tv', 'solo', 'casino', 'dare', 'event', 'tv', 'rule', 'vault', 'chaos', 'quick', 'vote', 'move', 'tv', 'vault', 'dare', 'event'];
export const TYPES = [...new Set(MIX)], ALLEY = ['casino', 'dare', 'chaos'];

// Street geometry shared by rules and 3D: rows joined by U-turns; each U-turn has a back-alley shortcut.
export const STEP = 4.8, GAP = 11, FORK = 6;
export function layout(len) {
  const rows = len <= 18 ? 2 : len <= 30 ? 3 : 4, turn = Math.PI * GAP / 2, width = (len * STEP - (rows - 1) * turn) / rows;
  return { rows, turn, width, forks: Array.from({ length: rows - 1 }, (_, i) => Math.round(((i + 1) * width + (i + .5) * turn) / STEP - FORK / 2)) };
}
// types[1..len-1] are spaces. Alley spaces sit at fork+2 and fork+4 and rejoin at fork+6, so each alley step is worth two.
export function makeBoard(len, off = []) {
  const on = MIX.filter(t => !off.includes(t)), risky = ALLEY.filter(t => !off.includes(t)), mix = on.length ? on : ['quick'];
  let bag = []; while (bag.length < len - 1) bag.push(...shuffle(mix)); bag = bag.slice(0, len - 1);
  const types = ['start'];
  while (bag.length) { const n = bag.findIndex(t => t !== types.at(-1)); types.push(bag.splice(Math.max(0, n), 1)[0]); }
  const forks = layout(len).forks, alleys = {};
  forks.forEach(f => { const [a, b] = shuffle(risky.length ? risky : mix); alleys[f + 2] = a; alleys[f + 4] = b ?? a; });
  return { len, types: [...types, 'end'], forks, alleys };
}
export const typeAt = (b, t) => t.alley ? b.alleys[t.pos] : b.types[t.pos];
// rough minutes [brisk, relaxed], fitted to simulated games with guessed minutes per card type
export const estimate = (len, teams) => [.6, 1.15].map(k => Math.round(len / 4.1 * (teams * 2.5 + 5) * k / 5) * 5);
// Longer street mid-game: spaces already on it keep their type and teams stay put. Forks move, so anyone in a back alley steps onto main street.
export const MAXLEN = 48;
export function extend(s, n) {
  const old = s.board, b = makeBoard(Math.min(MAXLEN, old.len + n), s.off);
  b.types.splice(0, old.len, ...old.types.slice(0, old.len)); s.board = b; s.teams.forEach(t => { t.alley = false; });
}

export const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const banned = (bans, a, b) => bans.some(x => (x.a === a && x.b === b) || (x.a === b && x.b === a));

// Balanced random teams honoring bans. Returns {playerId: team} or null if none was found.
export function makeTeams(players, bans, k) {
  const base = Math.floor(players.length / k), extra = players.length % k;
  const caps = shuffle(Array.from({ length: k }, (_, i) => base + (i < extra ? 1 : 0)));
  const deg = id => bans.filter(b => b.a === id || b.b === id).length;
  const order = shuffle(players.map(p => p.id)).sort((a, b) => deg(b) - deg(a));
  const teams = caps.map(() => []);
  let steps = 0;
  const go = i => {
    if (i === order.length) return true;
    if (++steps > 200000) return false; // ponytail: step cap; party-sized rosters finish in well under 1000
    const triedEmpty = new Set();
    for (const t of shuffle(teams.map((_, j) => j))) {
      if (teams[t].length >= caps[t] || teams[t].some(o => banned(bans, o, order[i]))) continue;
      if (!teams[t].length) { if (triedEmpty.has(caps[t])) continue; triedEmpty.add(caps[t]); }
      teams[t].push(order[i]);
      if (go(i + 1)) return true;
      teams[t].pop();
    }
    return false;
  };
  if (!go(0)) return null;
  return Object.fromEntries(teams.flatMap((ids, t) => ids.map(id => [id, t])));
}

// Breaking news: a twist that lasts one round.
export const NEWS = [
  { id: 'double', icon: '🍸', title: 'Happy hour', text: 'Every medal earned from a challenge counts double this round.' },
  { id: 'surge', icon: '🚕', title: 'Surge pricing', text: 'Every roll moves 2 extra spaces this round.' },
  { id: 'underdog', icon: '🐶', title: 'Underdog special', text: 'The team furthest behind moves double its roll this round.' },
  { id: 'heat', icon: '🥵', title: 'Heat wave', text: 'Every sip is 2 sips this round. Hydrate accordingly.' },
  { id: 'noise', icon: '🤫', title: 'Noise complaint', text: 'Whisper only, all round. Anyone who gets loud sips.' },
  { id: 'royal', icon: '👑', title: 'Royal visit', text: 'The team with the most medals must be called "Your Majesty". Forget and you sip.' },
  { id: 'audit', icon: '🧾', title: 'Tax season', text: 'The richest team just donated 1 medal to the poorest.' },
  { id: 'slow', icon: '🎥', title: 'Slow motion', text: 'Whoever is up must walk everywhere in slow motion this round.' },
];
export const members = (s, t) => s.players.filter(p => p.team === t);
export function placeLate(s, p) {
  const by = s.teams.map((_, t) => t).sort((a, b) => members(s, a).length - members(s, b).length);
  const ok = by.find(t => !members(s, t).some(o => banned(s.bans, o.id, p.id)));
  p.team = ok ?? by[0];
  return ok !== undefined;
}

export const newState = () => ({ phase: 'setup', len: 24, off: [], board: null, pending: null, players: [], bans: [], teamCount: 4, spice: 3, missing: [], teams: [], turn: 0, round: 1, card: null, rules: [], used: [], final: null, news: null, newsSeen: true, aired: [], pot: 1 });
export const MAXPOT = 3; // vault jackpot: +1 a round, never worth more than winning the race
export function startGame(s) {
  s.board = makeBoard(s.len, s.off);
  s.teams = Array.from({ length: s.teamCount }, (_, i) => ({ name: NAMES[i], color: COLORS[i], pos: 0, alley: false, medals: 0 }));
  Object.assign(s, { phase: 'play', turn: 0, round: 1, card: null, pending: null, rules: [], used: [], final: null, news: null, newsSeen: true, aired: [], pot: 1 });
  s.players.forEach(p => { p.picked = p.did = p.missed = 0; p.skipped = false; });
}

const fits = (c, p) => !(c.touch && p.noTouch) && !(c.booze && p.noDrink);
function choose(s, team, c, n) {
  const ps = shuffle(members(s, team).filter(p => fits(c, p))).sort((a, b) => a.picked - b.picked).slice(0, n);
  ps.forEach(p => p.picked++);
  return ps.map(p => p.id);
}

export function deck(s, all, cat) {
  return all.filter(c => c.cat === cat && c.on && c.spice <= s.spice && !c.need.some(x => s.missing.includes(x)));
}
export function draw(s, all, kind, avoid) {
  let pool = deck(s, all, kind).filter(c => (c.tv === 'who' || c.tv === 'frank') && (s.photoCount ?? 0) < 5 ? false :
    ['solo', 'dare', 'event', 'tv'].includes(kind) ? members(s, s.turn).some(p => fits(c, p)) :
    c.fx === 'leader' ? s.teams.some(t => t.pos > s.teams[s.turn].pos) :
    c.fx === 'back' ? s.teams.some(t => t.pos > 0) :
    c.fx === 'trade' ? s.teams.some((_, t) => t !== s.turn && trades(s, s.turn, t).length) : true);
  if (!pool.length) {
    s.card = { kind, cid: null, actors: [] };
    return;
  }
  let fresh = pool.filter(c => !s.used.includes(c.id));
  if (!fresh.length) { s.used = s.used.filter(id => !pool.some(c => c.id === id)); fresh = pool; }
  const others = fresh.filter(c => c.id !== avoid);
  const c = pick(others.length ? others : pool.filter(c => c.id !== avoid).length ? pool.filter(c => c.id !== avoid) : pool);
  s.used.push(c.id);
  s.card = { kind, cid: c.id, actors: [], rival: null, rivals: [] };
  if (kind === 'solo' || kind === 'dare' || (kind === 'tv' && c.goal)) s.card.actors = choose(s, s.turn, c, 1);
}
export function setRival(s, all, t) {
  const c = all.find(x => x.id === s.card.cid);
  const n = Math.max(1, Math.min(c.n, ...[s.turn, t].map(i => members(s, i).filter(p => fits(c, p)).length)));
  s.card.rival = t; s.card.actors = choose(s, s.turn, c, n); s.card.rivals = choose(s, t, c, n);
}
export function repick(s, all) {
  const c = all.find(x => x.id === s.card.cid), old = s.card.actors[0];
  const ps = members(s, s.turn).filter(p => p.id !== old && fits(c, p));
  if (ps.length) { const p = pick(ps); p.picked++; s.card.actors = [p.id]; }
}

// Walks n steps from the team's cell. Stops at a fork that still needs a choice. Mutates t; returns the cells visited.
export function walk(b, t, n, choice = null) {
  const cells = [];
  while (n > 0 && t.pos < b.len) {
    if (!t.alley && b.forks.includes(t.pos)) { if (!choice) return { cells, left: n }; t.alley = choice === 'alley'; choice = null; }
    t.pos += t.alley ? 2 : 1; if (t.alley && !b.alleys[t.pos]) t.alley = false;
    cells.push({ pos: t.pos, alley: t.alley }); n--;
  }
  return { cells, left: 0 };
}
export function roll(s, all) { const n = 1 + Math.floor(Math.random() * 6); const t = s.teams[s.turn], low = Math.min(...s.teams.map(x => x.pos)), total = s.news === 'surge' ? n + 2 : s.news === 'underdog' && t.pos === low ? n * 2 : n; return { n, total, cells: step(s, all, total) }; }
export function step(s, all, n, choice) {
  const t = s.teams[s.turn], { cells, left } = walk(s.board, t, n, choice);
  s.pending = left ? { left } : null;
  if (!left) { if (t.pos >= s.board.len) reachMidnight(s, all); else draw(s, all, typeAt(s.board, t)); }
  return cells;
}
function reachMidnight(s, all) { s.teams[s.turn].medals += 3; startFinal(s, all, s.turn); }
export function startFinal(s, all, first = null) {
  const saved = s.card; draw(s, all, 'final'); const cid = s.card.cid;
  s.card = null; s.pending = null; void saved;
  s.phase = 'final'; s.final = { cid, first, wagers: s.teams.map(() => 1), locked: false };
}
export const maxWager = t => Math.max(2, t.medals);

export const trades = (s, a, b) => members(s, a).flatMap(p => members(s, b).map(q => [p, q])).filter(([p, q]) =>
  !members(s, a).some(o => o !== p && banned(s.bans, o.id, q.id)) && !members(s, b).some(o => o !== q && banned(s.bans, o.id, p.id)));

// Applies a result, advances the turn, returns a line to announce.
export function resolve(s, all, r) {
  const c = all.find(x => x.id === s.card.cid), me = s.teams[s.turn], k = s.card.kind;
  const who = s.players.find(p => p.id === s.card.actors[0]);
  let msg = '';
  if (!r.void && (k === 'solo' || k === 'dare') && (r.ok || !r.free)) s.players.forEach(p => { if (s.card.actors.includes(p.id)) { const f = r.ok ? 'did' : 'missed'; p[f] = (p[f] ?? 0) + 1; } });
  if (r.void || !c) msg = 'No result.';
  else if (k === 'event' || k === 'all' || k === 'tv') {
    if (r.win == null) msg = 'No medal this time.';
    else { const m = (k === 'all' ? 2 : 1) * (s.news === 'double' ? 2 : 1); s.teams[r.win].medals += m; msg = `${s.teams[r.win].name} takes ${m === 1 ? 'a medal' : m + ' medals'}!`; }
  } else if (k === 'casino') { // bounded so gambling can never decide the game on its own
    (r.deltas ?? []).forEach((d, i) => { if (s.teams[i]) s.teams[i].medals = Math.max(0, s.teams[i].medals + Math.max(-2, Math.min(3, d))); }); msg = r.msg ?? '';
  } else if (k === 'vault') {
    if (r.ok) { me.medals += s.pot; msg = `${me.name} cracks the vault: ${s.pot} medal${s.pot > 1 ? 's' : ''}!`; s.pot = 1; } else msg = `The vault holds. ${me.name} sips.`;
  } else if (k === 'solo') {
    if (r.ok) { me.pos = Math.min(s.board.len, me.pos + 2); msg = `${me.name} moves up 2 spaces.`; } else msg = `${who?.name ?? me.name} sips.`;
  } else if (k === 'dare') {
    if (r.ok) { const m = Math.min(3, (c.pay ?? 1) * (s.news === 'double' ? 2 : 1)); me.medals += m; msg = `${me.name} earns ${m === 1 ? 'a medal' : m + ' medals'}.`; }
    else if (r.free && who && !who.skipped) { who.skipped = true; msg = `${who.name} used their free skip.`; }
    else msg = `${who?.name ?? me.name} sips.`;
  } else if (k === 'rule') { s.rules.push({ team: s.turn, title: c.title, text: c.text }); msg = `New rule until ${me.name}'s next turn.`; }
  else if (c.fx) {
    const o = s.teams[r.target];
    if (c.fx === 'swap') { [me.pos, o.pos, me.alley, o.alley] = [o.pos, me.pos, o.alley, me.alley]; msg = `${me.name} and ${o.name} swap places.`; }
    else if (c.fx === 'steal') { if (r.ok && o.medals > 0) { o.medals--; me.medals++; msg = `${me.name} steals a medal from ${o.name}!`; } else msg = r.ok ? `${o.name} has nothing to steal.` : 'Missed. No medal.'; }
    else if (c.fx === 'trade') { const pr = pick(trades(s, s.turn, r.target)); if (pr) { const [p, q] = pr; [p.team, q.team] = [q.team, p.team]; msg = `${p.name} and ${q.name} switch teams!`; } else msg = 'No legal trade.'; }
    else if (c.fx === 'back') { const hi = Math.max(...s.teams.map(t => t.pos)); const L = s.teams.filter(t => t.pos === hi); L.forEach(t => t.pos = Math.max(0, t.pos - 3)); msg = `${L.map(t => t.name).join(' and ')} fall${L.length > 1 ? '' : 's'} back 3 spaces.`; }
    else if (c.fx === 'again') msg = `${me.name} rolls again.`;
    else if (c.fx === 'self') { me.pos = Math.max(0, me.pos - 2); msg = `${me.name} falls back 2 spaces.`; }
    else if (c.fx === 'leader') { const L = s.teams.reduce((a, b) => b.pos > a.pos ? b : a); [me.pos, L.pos, me.alley, L.alley] = [L.pos, me.pos, L.alley, me.alley]; msg = `${me.name} swaps with ${L.name}.`; }
    else if (c.fx === 'others') { s.teams.forEach(t => { if (t !== me) t.pos = Math.max(0, t.pos - 1); }); msg = 'Everyone else falls back 1 space.'; }
    else if (c.fx === 'last') { const lo = Math.min(...s.teams.map(t => t.pos)), l = s.teams.filter(t => t.pos === lo); l.forEach(t => { t.pos = Math.min(s.board.len - 1, t.pos + 4); }); msg = `${l.map(t => t.name).join(' and ')} jump${l.length > 1 ? '' : 's'} 4 spaces.`; }
    else if (c.fx === 'mercy') { me.pos = r.ok ? Math.min(s.board.len, me.pos + 2) : Math.max(0, me.pos - 2); msg = r.ok ? `Mercy! ${me.name} moves up 2.` : `No mercy. ${me.name} falls back 2.`; }
    else if (c.fx === 'gamble') { me.pos = r.ok ? Math.min(s.board.len, me.pos + 4) : Math.max(0, me.pos - 2); msg = r.ok ? `${me.name} moves up 4 spaces!` : `${me.name} falls back 2 spaces.`; }
    else if (c.fx === 'boost') { me.pos = Math.min(s.board.len, me.pos + 3); msg = `${me.name} jumps 3 spaces.`; }
  }
  if (c?.stick && !r.void && (r.ok || k !== 'dare')) s.rules.push({ team: s.turn, title: who ? `${c.title}: ${who.name}` : c.title, text: c.text });
  s.card = null; s.teams.forEach(t => { if (t.alley && !s.board.alleys[t.pos]) t.alley = false; });
  if (me.pos >= s.board.len) reachMidnight(s, all); else if (k === 'all') nextRound(s); else if (c?.fx === 'again' && !r.void) return msg; else advance(s, all);
  return msg;
}
function begin(s, t) { s.turn = t; s.rules = s.rules.filter(r => r.team !== t); }
function nextRound(s) { s.round++; s.news = null; s.pot = Math.min(MAXPOT, s.pot + 1);
  if (s.round % 2 === 0) { const l = NEWS.filter(n => !s.aired.includes(n.id)), n = pick(l.length ? l : NEWS); s.aired = l.length ? [...s.aired, n.id] : [n.id]; s.news = n.id; s.newsSeen = false;
    if (n.id === 'audit') { const o = [...s.teams].sort((a, b) => b.medals - a.medals); if (o[0].medals > o.at(-1).medals) { o[0].medals--; o.at(-1).medals++; } } }
  begin(s, Math.max(0, s.teams.findIndex((_, t) => members(s, t).length))); }
export function advance(s, all) {
  s.card = null; s.pending = null;
  let t = s.turn + 1;
  while (t < s.teams.length && !members(s, t).length) t++;
  if (t < s.teams.length) begin(s, t); else draw(s, all, 'all');
}
// End-of-night awards, one per person where possible. Nothing to brag about, no award.
export function awards(s) {
  const out = [], n = (x, w) => `${x} ${w}${x === 1 ? '' : 's'}`;
  for (const [title, f, t] of [['Athlete of the night', p => p.did, x => n(x, 'challenge') + ' done'], ['Most humbled', p => p.missed, x => n(x, 'failure')], ['Center of attention', p => p.picked, x => 'Called up ' + n(x, 'time')]]) {
    const p = s.players.filter(q => f(q) > 0 && !out.some(o => o.id === q.id)).sort((a, b) => f(b) - f(a))[0]; if (p) out.push({ title, id: p.id, text: t(f(p)) });
  }
  return out;
}
export function finish(s, win) {
  s.teams.forEach((t, i) => { t.medals = Math.max(0, t.medals + (i === win ? 1 : -1) * s.final.wagers[i]); });
  s.phase = 'over';
}
