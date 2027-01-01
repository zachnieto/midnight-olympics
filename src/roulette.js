// Tall Boy Roulette: everyone holds a wrapped can, the screen only rolls. Shares the player list with the board game and nothing else.
import { shuffle } from './logic.js';
export const FACES = {
  left: { i: '⬅️', t: 'Pass left', d: 'Everyone still in passes their can to the left.' }, right: { i: '➡️', t: 'Pass right', d: 'Everyone still in passes their can to the right.' }, double: { i: '⏩', t: 'Double left', d: 'Everyone still in passes left. Then again.' },
  swap: { i: '🔄', t: 'Swap', d: 'Trade cans with anyone who is not locked in.' }, force: { i: '🫵', t: 'Meddle', d: 'Pick two people who are not locked in. They trade cans.' },
  open: { i: '🎁', t: 'Unwrap', d: 'Unwrap your can and show everyone. Already unwrapped? Pick someone else to unwrap theirs.' }, expose: { i: '👀', t: 'Expose', d: 'Pick anyone. They unwrap their can.' },
  lock: { i: '🔒', t: 'Lock in', d: 'That can is yours for good. No more rolling, passing or swapping.' }, heist: { i: '🥷', t: 'Break in', d: 'Trade cans with someone who is locked in. They thought they were safe.' },
  none: { i: '🧍', t: 'Nothing', d: 'Hold your can. Think about your choices.' } };
export const newCans = ids => ({ ids, locked: [], turn: 0, round: 1, act: null, over: false });
// Locking starts in round 2 and gets likelier each round, so the game always closes out.
export const odds = s => ({ left: 3, right: 3, double: 1, none: 1, swap: 3, open: 3, expose: 1, force: s.ids.length - s.locked.length > 2 ? 1 : 0, lock: Math.min(12, (s.round - 1) * 3), heist: s.locked.length ? 1 : 0 });
export function rollCan(s, r = Math.random()) { const o = Object.entries(odds(s)); let x = r * o.reduce((a, [, w]) => a + w, 0); return (o.find(([, w]) => (x -= w) < 0) ?? o[0])[0]; }
export function nextCan(s) { // finish the current roll and move on
  if (s.act === 'lock') s.locked.push(s.ids[s.turn]); s.act = null; if (s.ids.length - s.locked.length < 2) { s.over = true; return s; }
  do { if (++s.turn >= s.ids.length) { s.turn = 0; s.round++; } } while (s.locked.includes(s.ids[s.turn])); return s;
}

export function roulette({ players, read, write, face, esc, tone, say, sfx }) {
  const el = document.createElement('div'); el.id = 'cans'; document.activeElement?.blur(); document.body.append(el); const P = id => players.find(p => p.id === id), $ = q => el.querySelector(q), px = n => Math.round(innerWidth * n / 100), wait = ms => new Promise(r => setTimeout(r, ms));
  let s = read('mo-cans', null), undo = [], out = new Set(players.filter(p => p.noDrink).map(p => p.id)), busy = false, gone = false; if (s?.over || !s?.ids?.every(P)) s = null;
  const save = () => write('mo-cans', s), b = (k, t, c = '') => `<button data-cn="${k}" class="${c}">${t}</button>`, close = () => { gone = true; removeEventListener('keydown', key, true); el.remove(); };
  const strip = (ids, off, tap) => `<div class="strip">${ids.map(id => { const x = `${face(P(id), px(3.4))}<b>${esc(P(id).name)}</b>`, c = `${off(id) ? 'off' : ''} ${s && !s.over && id === s.ids[s.turn] ? 'me' : ''}`; return tap ? `<button data-cn="t${id}" class="${c}" aria-pressed="${!off(id)}">${x}</button>` : `<div class="${c} ${off(id) ? 'lk' : ''}">${x}</div>`; }).join('')}</div>`;
  function view() {
    const tools = `<div class="row tools">${b('undo', 'Undo')}${b('new', 'New game')}${b('quit', 'Close')}</div>`, F = s && FACES[s.act], n = players.length - out.size;
    el.innerHTML = (!s ? `<div class="hub"><h2>Tall Boy Roulette</h2><p>Everyone holds a wrapped can and stands in a circle. When your name comes up, roll and do what it says. The game ends when only one person isn't locked in.</p><div class="row">${n > 1 ? b('go', `Start with ${n} cans`, 'go') : ''}${b('quit', 'Close')}</div><p class="sm">Tap anyone who is sitting this one out.</p></div>${strip(players.map(p => p.id), id => out.has(id), true)}`
      : `<div class="hub">${s.over ? '<h2>Everyone is locked in</h2><p>Unwrap whatever is left. On three, crack them open.</p><div class="row">' + b('new', 'Play again', 'go') + '</div>'
        : `<p class="sm">Round ${s.round}</p><h2>${esc(P(s.ids[s.turn]).name)}</h2><div class="die ${F ? 'hit' : ''}">${F ? F.i : '🎲'}</div>${F ? `<h2 class="res">${F.t}</h2><p>${F.d}</p>` : ''}<div class="row">${F ? b('next', 'Next person <kbd>Space</kbd>', 'go') : b('roll', 'Roll <kbd>Space</kbd>', 'go')}</div>`}${tools}</div>${strip(s.ids, id => s.locked.includes(id))}`);
    const u = $('[data-cn=undo]'); if (u) u.disabled = !undo.length;
  }
  async function roll() {
    busy = true; undo.push(JSON.stringify(s)); const k = rollCan(s), die = $('.die'), all = Object.values(FACES); el.querySelectorAll('.hub button').forEach(x => { x.disabled = true; });
    for (let i = 0; i < 15 && !gone; i++) { die.textContent = all[(i * 3 + s.turn) % all.length].i; die.classList.toggle('tilt'); tone(300 + i * 22, 0, .05, 'square', .07); await wait(50 + i * i * 1.3); }
    if (gone) return; s.act = k; save(); busy = false; tone(k === 'lock' ? 180 : 880, 0, .3, 'square', .14); say(`${P(s.ids[s.turn]).name}. ${FACES[k].t}.`, true); view();
  }
  function act(k) {
    if (k === 'quit') return close(); if (busy) return;
    if (k === 'roll') return roll(); if (k === 'undo') { if (!undo.length) return; s = JSON.parse(undo.pop()); save(); }
    if (k === 'next') { nextCan(s); save(); if (s.over) { sfx.win(); sfx.cheer(); say('Everyone is locked in. Unwrap them. Your fate was sealed in paper.', true); } else say(`${P(s.ids[s.turn]).name}, roll.`, true); }
    if (k === 'new') { if (!s.over && !confirm('Start Tall Boy Roulette over?')) return; s = null; undo = []; save(); }
    if (k === 'go') { s = newCans(shuffle(players.filter(p => !out.has(p.id)).map(p => p.id))); save(); say(`Tall Boy Roulette. Trust no one. ${P(s.ids[0]).name}, you are first.`, true); }
    if (k[0] === 't') { const id = k.slice(1); out.has(id) ? out.delete(id) : out.add(id); } view();
  }
  function key(e) { if (document.querySelector('#nye.full:not([hidden])')) return; e.stopPropagation(); if (e.code !== 'Space' && e.code !== 'Enter') return; e.preventDefault(); if (!e.repeat) { if (!s) { if ($('[data-cn=go]')) act('go'); } else if (!s.over) act(s.act ? 'next' : 'roll'); } }
  addEventListener('keydown', key, true); el.onclick = e => { const t = e.target.closest('[data-cn]'); if (t && !t.disabled) act(t.dataset.cn); }; view();
}
