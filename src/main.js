import * as L from './logic.js';
import { CATS, DEFAULTS, REWRITTEN, SUPPLIES } from './challenges.js';
import { createBoard } from './board.js';
import { runTV } from './tv.js';
import { nye, startCountdown } from './midnight.js';
import { draft } from './draft.js';
import { roulette } from './roulette.js';
import { voice, voices, say, line, hush } from './voice.js';
import { dj, REDIRECT } from './spotify.js';
import { remote } from './remote.js';
import { addEvidence, listEvidence, clearEvidence } from './evidence.js';

const $ = q => document.querySelector(q), app = $('#app'), overlay = $('#overlay'), dlg = $('#dlg');
const esc = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { toast('Could not save: browser storage is full or blocked.'); } };

let S = { ...L.newState(), ...read('mo-state', {}) }, photos = read('mo-photos', {}), edits = read('mo-edits', {}), words = read('mo-words', []);
let all = [], undo = [], busy = false, muted = read('mo-muted', false);
const wait = ms => new Promise(r => setTimeout(r, ms)), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const merge = () => { all = DEFAULTS.map(c => { const e = edits[c.id]; return e && REWRITTEN.some(x => e.text.startsWith(x)) ? { ...c, on: e.on } : e ?? c; }).concat(Object.values(edits).filter(c => c.custom)).map(c => CATS[c.cat] ? c : { ...c, cat: 'dare' }); };
merge();
const save = () => { S.photoCount = S.players.filter(p => photos[p.id]).length; write('mo-state', S); };
const snap = () => { undo.push(JSON.stringify(S)); if (undo.length > 40) undo.shift(); };
const P = id => S.players.find(p => p.id === id), C = id => all.find(c => c.id === id);

if (S.phase !== 'setup' && !S.board) S = { ...S, phase: 'setup', card: null }; // save from an older version
if (S.board) S.board = JSON.parse(JSON.stringify(S.board).replaceAll('"couple"', '"dare"')); // saves from before couple spaces were removed
if (S.card?.kind === 'couple') L.draw(S, all, 'dare');
let board; const none = async () => {};
try { board = createBoard($('#scene')); } catch (e) { console.error(e); board = new Proxy({ move: none, rollDie: none, intro: none }, { get: (o, k) => o[k] ?? (() => {}) });  setTimeout(() => toast('3D is unavailable here. The game still works.')); }

let simple = read('mo-simple', false); board.setSimple(simple);
voice.set(read('mo-voice', {})); voice.muteWhen(() => muted); dj.onWarn(m => toast(m)); voice.around(dj.duck, dj.unduck); dj.recover();
// ---- sound (synthesized) ----
let ac;
function tone(f, at = 0, d = .15, type = 'triangle', v = .16) {
  if (muted) return; try { ac ??= new AudioContext(); ac.resume(); const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); } catch { /* sound is optional */ }
}
const sfx = { hop: () => tone(520, 0, .1), roll: () => { for (let i = 0; i < 9; i++) tone(180 + Math.random() * 160, i * .11, .06, 'square', .06); }, win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .1, .3)), sad: () => [300, 250, 190].forEach((f, i) => tone(f, i * .16, .25, 'sawtooth', .07)), card: () => { tone(392, 0, .12); tone(587, .09, .2); }, tick: () => tone(880, 0, .05, 'square', .05), cheer: () => { if (muted || !ac) return; try { const n = ac.sampleRate * 1.8, buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) { const k = i / n; d[i] = (Math.random() * 2 - 1) * Math.min(1, k * 8) * (1 - k) ** 1.5 * (.7 + .3 * Math.sin(i / 900)); } const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf; f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = .6; g.gain.value = .3; s.connect(f).connect(g).connect(ac.destination); s.start(); } catch { /* optional */ } }, whoosh: () => { for (let i = 0; i < 7; i++) tone(200 + i * 90, i * .035, .08, 'sine', .07); }, news: () => [660, 660, 880, 660, 990].forEach((f, i) => tone(f, i * .13, .12, 'square', .07)), end: () => [0, .22, .44].forEach(t => tone(980, t, .18, 'square', .12)) };

let tt; function toast(m) { if (!m) return; const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 3600); }
const face = (p, s = 48, c) => `<span class="face" style="--s:${s}px;${c ? `--c:${c};` : ''}${photos[p.id] ? `background-image:url(${photos[p.id]})` : ''}">${photos[p.id] ? '' : esc(p.name[0] ?? '?').toUpperCase()}</span>`;
const btn = (act, txt, o = {}) => `<button data-act="${act}" ${o.v != null ? `data-v="${esc(o.v)}"` : ''} class="${o.k ?? ''}" ${o.c ? `style="--c:${o.c}"` : ''} ${o.p != null ? `aria-pressed="${!!o.p}"` : ''} ${o.d ? 'disabled' : ''}>${txt}</button>`;
const teamBtns = (act, skipMe, suffix = '') => S.teams.map((t, i) => (skipMe && i === S.turn) || !L.members(S, i).length ? '' : btn(act, esc(t.name) + suffix, { v: i, k: 'tm', c: t.color })).join('');
const dice = (html, t = 'Random') => html.split('<button').length > 2 ? html + btn('rnd', '🎲 ' + t) : html; // only worth rolling with two or more teams to pick from

// ---- setup ----
const assigned = () => S.players.length && S.players.every(p => p.team != null && p.team < S.teamCount);
function setupView() {
  const clash = S.bans.filter(b => assigned() && P(b.a).team === P(b.b).team);
  app.innerHTML = `<main class="setup"><header><h1><span>Midnight</span> <span>Olympics</span></h1>${btn('review', 'Review cards', { k: 'go' })}${btn('arcade', 'Play a TV game')}${btn('cans', 'Tall Boy Roulette')}${phoneBtn()}${btn('editor', 'Edit challenges')}${btn('mute', muted ? 'Sound off' : 'Sound on')}${btn('full', 'Full screen')}</header>
  <div class="cols"><div><section><h2>Players (${S.players.length})</h2>
   <form id="addp" class="row"><input id="pname" class="grow" placeholder="Name" aria-label="Player name" maxlength="18" autocomplete="off"><button class="go">Add player</button></form>
   ${S.players.length ? '' : '<p class="hint">Add everyone who is playing. Photos are optional and stay on this computer.</p>'}
   <ul class="list">${S.players.map(p => `<li>${face(p)}<span class="nm">${esc(p.name)}</span>${btn('photo', photos[p.id] ? 'Retake' : 'Photo', { v: p.id, k: 'tog' })}${btn('nodrink', 'Not drinking', { v: p.id, k: 'tog', p: p.noDrink })}${btn('notouch', 'No touching', { v: p.id, k: 'tog', p: p.noTouch })}${btn('delp', '✕<span hidden> Remove</span>', { v: p.id, k: 'tog' })}</li>`).join('')}</ul></section></div>
  <div><section><h2>Keep apart</h2>${apartUI()}</section>
  <section><h2>Sound</h2>${soundUI()}</section>
  <section><h2>Settings</h2><div class="row" style="margin-bottom:12px">${gfx()}<span class="hint">Turn on if the street looks choppy.</span></div><div class="row" style="margin-bottom:12px">${nyeBtn()}<span class="hint">Midnight countdown and New Year's wording. Turns itself on for December 31.</span></div><div class="row"><label>Teams <select data-ch="teams">${[2, 3, 4, 5, 6].map(n => `<option ${n === S.teamCount ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
   ${spiceUI()}</div>
   <label style="margin:14px 0 4px">Street length <input type="range" class="grow" data-ch="len" min="14" max="40" value="${S.len}"><b>${S.len} spaces</b></label><p class="hint">About ${Math.round(S.len / 5.4)} turns per team: ${L.estimate(S.len, S.teamCount).join(' to ')} minutes with ${S.teamCount} teams, depending on how much everyone lingers. You can add spaces mid-game from the Host menu. Most medals wins. Reaching the rooftop first earns 3 and starts the final.</p>
   <p class="hint">Spaces on the street</p><div class="row" style="margin-bottom:12px">${L.TYPES.map(x => btn('type', CATS[x].icon + ' ' + CATS[x].name, { v: x, k: 'tog', p: !S.off.includes(x) })).join('')}</div>
   ${supplyUI()}</section></div></div>
  <section><div class="row"><h2 style="margin:0 12px 0 0">Teams</h2>${btn('shuffle', assigned() ? 'Shuffle again' : 'Shuffle teams', { k: 'go', d: S.players.length < S.teamCount })}${assigned() ? btn('start', 'Start the game', { k: 'go' }) : ''}</div>
   ${S.players.length < S.teamCount ? `<p class="hint">Add at least ${S.teamCount} players to shuffle.</p>` : ''}
   ${clash.length ? `<p class="hint" style="color:#ff9ec9">Same team: ${clash.map(b => esc(P(b.a).name) + ' and ' + esc(P(b.b).name)).join(', ')}</p>` : ''}
   ${assigned() ? teamGrid() : ''}</section></main>`;
}
// shared by the setup screen and the Host menu
const spiceUI = () => `<label>Spice <select data-ch="spice">${['Tame', 'Flirty', 'Unhinged'].map((n, i) => `<option value="${i + 1}" ${i + 1 === S.spice ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
const supplyUI = () => `<p class="hint">Supplies you have. Turn one off to drop its challenges.</p><div class="row">${SUPPLIES.map(x => btn('supply', x, { v: x, k: 'tog', p: !S.missing.includes(x) })).join('')}</div>`;
const apartUI = () => { const opts = S.players.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join(''); return `<div class="row"><select id="ba" class="grow" aria-label="First person">${opts}</select><select id="bb" class="grow" aria-label="Second person">${opts}</select></div>
   <div class="row" style="margin-top:8px">${btn('ban', 'Keep apart', { d: S.players.length < 2 })}</div>
   <p class="hint">These two never end up on the same team.</p>
   <ul class="list">${S.bans.map((b, i) => `<li><span class="nm">${esc(P(b.a).name)} and ${esc(P(b.b).name)}${S.phase !== 'setup' && P(b.a).team === P(b.b).team ? ' <span class="hint">On the same team now. Move one under People.</span>' : ''}</span>${btn('unban', '✕', { v: i, k: 'tog' })}</li>`).join('')}</ul>`; };
const nyeBtn = () => btn('nye', `New Year's Eve mode ${nye.on ? 'on' : 'off'}`, { k: 'tog', p: nye.on });
const gfx = () => btn('gfx', 'Simple graphics ' + (simple ? 'on' : 'off'), { k: 'tog', p: simple });
const soundUI = () => `<div class="row">${btn('voice', 'Announcer ' + (voice.on ? 'on' : 'off'), { k: 'tog', p: voice.on })}${voice.on ? `<select data-ch="voice" class="grow" aria-label="Announcer voice">${voices().map(v => `<option ${v.name === voice.name ? 'selected' : ''}>${esc(v.name)}</option>`).join('') || '<option>No voices found</option>'}</select>${btn('voicetest', 'Test')}` : ''}</div><div class="row" style="margin-top:8px">${btn('spot', dj.connected ? 'Spotify connected' : 'Connect Spotify', { k: 'tog', p: dj.connected })}${djMode()}${dj.connected ? `<label>Music while announcer talks <select data-ch="under">${[[20, 'Very quiet'], [35, 'Quiet'], [50, 'Half volume'], [70, 'A bit lower'], [100, 'No change']].map(([v, n]) => `<option value="${v}" ${v === dj.under ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}</div>${dj.connected ? '' : '<p class="hint">Connect Spotify and the music gets quieter while the announcer talks.</p>'}`;
const djMode = () => dj.connected ? `<label>Takes over <select data-ch="djmode">${[['off', 'never'], ['big', 'for big moments'], ['all', 'on every space']].map(([v, t]) => `<option value="${v}" ${v === dj.mode ? 'selected' : ''}>${t}</option>`).join('')}</select></label>` : '';
function spotDialog(err = '') {
  open('Spotify', dj.connected ? `<p>Connected. The game borrows the music for a moment, then puts your song back where it was.</p><div class="row">${djMode()}${btn('sptest', 'Test it', { k: 'go' })}${btn('spback', 'Give me my music back')}${btn('spoff', 'Disconnect')}</div><p class="hint">Start your playlist in the Spotify app first. Needs Premium.</p>`
    : `<ol class="steps"><li>Open <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noopener">developer.spotify.com/dashboard</a>, log in, and create an app. Any name works. Tick <b>Web API</b>.</li><li>For Redirect URI, enter exactly <code>${REDIRECT}</code></li><li>Copy the app's <b>Client ID</b> here:<form id="spid" class="row"><input class="grow" value="${esc(dj.id)}" placeholder="Client ID" aria-label="Client ID" autocomplete="off" spellcheck="false"><button class="go">Log in to Spotify</button></form></li><li>After you agree, the page will say it can't be reached. That is expected. Copy its whole address and paste it here:<form id="spurl" class="row"><input class="grow" placeholder="${REDIRECT}?code=..." aria-label="Address from the page" autocomplete="off" spellcheck="false"><button>Finish</button></form></li></ol><p class="hint" role="alert" style="color:#ff9ec9">${esc(err)}</p><p class="hint">Needs Spotify Premium. The login stays in this browser on this computer.</p>`); dlg.classList.add('wide');
}
const teamGrid = () => `<div class="teams">${Array.from({ length: S.phase === 'setup' ? S.teamCount : S.teams.length }, (_, t) => `<div class="team" data-team="${t}" style="--c:${L.COLORS[t]}"><h3>${L.NAMES[t]}</h3>${S.players.filter(p => p.team === t).map((p, i) => `<div class="chip" draggable="true" data-pid="${p.id}" style="animation:none">${face(p, 38, L.COLORS[t])}${esc(p.name)}<select data-ch="moveteam" data-v="${p.id}" aria-label="Team for ${esc(p.name)}">${L.NAMES.slice(0, S.phase === 'setup' ? S.teamCount : S.teams.length).map((n, j) => `<option value="${j}" ${j === t ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`).join('')}</div>`).join('')}</div>`;

// ---- phone remote ----
const phone = remote({ person: o => fromPhone(o), mute: () => A.mute(), onStatus: up => { if (up) toast('Phone remote is ready.'); render(); if (dlg.open && dlg.querySelector('[data-act=remote]')) refreshDlg(); }, info: () => {
  const c = S.card && C(S.card.cid), on = S.phase !== 'setup', me = S.teams[S.turn], base = { play: on, muted, p: S.players.map(p => ({ id: p.id, n: p.name, ph: !!photos[p.id] })), s: on ? `Round ${S.round}` : 'Midnight Olympics', teams: on ? S.teams.map((t, i) => ({ n: t.name, c: t.color, m: t.medals, on: S.phase === 'play' && i === S.turn })) : [], k: on && S.phase === 'play' ? me.color : '#ffd76a', ic: on ? '🎲' : '🏅' };
  if (!on) return { ...base, h: $('#stage').hidden ? 'Set up on the computer' : 'TV game', d: $('#stage').hidden ? 'Add players here. Then shuffle teams and start on the computer.' : '' };
  if (S.phase === 'final') return { ...base, ic: '🎆', h: C(S.final.cid)?.title ?? 'Sudden death', d: S.final.locked ? 'Who won?' : 'Type the bets on the computer, then lock them.' };
  if (S.phase === 'over') return { ...base, ic: '🎆', h: nye.on ? 'Happy New Year' : 'Final results', d: '' };
  if (c && !busy) return { ...base, k: CATS[S.card.kind].color, ic: CATS[S.card.kind].icon, h: c.title, d: [S.card.actors, S.card.rivals ?? []].filter(x => x.length).map(x => x.map(i => P(i)?.name).join(', ')).join(' vs ') + (S.card.actors.length ? ': ' : '') + c.text };
  return { ...base, h: !busy && !S.card && !S.newsSeen && S.news ? newsOf().title : me.name + ' is up', d: '' };
} });
function fromPhone({ id, name, img }) { // someone joined, or took a photo, on the phone
  if (busy) return false;
  let p = P(id); const n = String(name ?? '').trim().slice(0, 18);
  if (!p && n) { p = S.players.find(x => x.name.toLowerCase() === n.toLowerCase()); if (p && !img) { toast(`${p.name} is already in.`); return true; }
    if (!p) { p = { id: 'p' + Date.now() + Math.floor(Math.random() * 999), name: n, noDrink: false, noTouch: false, team: null, picked: 0 }; if (S.phase !== 'setup') { snap(); L.placeLate(S, p); } S.players.push(p); toast(S.phase === 'setup' ? `${n} is in.` : `${n} joins ${S.teams[p.team].name}.`); } }
  if (!p) return true;
  if (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(img ?? '')) { photos[p.id] = img; write('mo-photos', photos); }
  const el = $('#pname'), typed = el?.value, had = document.activeElement === el; save(); rebuild(); render(); if (typed) $('#pname').value = typed; if (had) $('#pname').focus(); refreshDlg(); return true;
}
const phoneBtn = () => btn('remote', phone.on ? (phone.up ? 'Phone remote on' : 'Phone remote: start the helper') : 'Phone remote', { p: phone.on });
// ---- play ----
function playView() {
  const me = S.teams[S.turn];
  app.innerHTML = `<main class="hud"><div class="score">${S.teams.map((t, i) => `<div class="sc ${i === S.turn && S.phase === 'play' ? 'on' : ''}" style="--c:${t.color}"><div class="top"><b>${esc(t.name)}</b><span class="md" data-m="${t.medals}">🏅 ${t.medals}</span></div><small>${t.pos >= S.board.len ? 'Rooftop' : `Space ${t.pos} of ${S.board.len}${t.alley ? ', back alley' : ''}`}</small><div class="faces">${L.members(S, i).map(p => face(p, 32, t.color)).join('')}</div></div>`).join('')}</div>
  <div class="side"><div id="clock"></div><div class="menu">${btn('undo', 'Undo', { d: !undo.length || busy })}${btn('host', 'Host menu', { d: busy })}</div>${hasVault() ? `<div class="rule vlt">🏦 Vault <b>${S.pot} medal${S.pot > 1 ? 's' : ''}</b></div>` : ''}${S.news ? `<div class="rule newsr"><b>${newsOf().icon} ${newsOf().title}</b>${newsOf().text}</div>` : ''}${S.rules.map(r => `<div class="rule" style="--c:${S.teams[r.team].color}"><b>${esc(r.title)}</b>${esc(r.text)}</div>`).join('')}</div>
  ${S.phase === 'play' && !S.card && !S.pending && !busy ? `<div class="turn"><h2>Round ${S.round}: <span style="color:${me.color}">${esc(me.name)}</span> is up</h2>${btn('roll', 'Roll', { k: 'go' })}</div>` : ''}${S.pending && !busy ? forkUI(me) : ''}</main>`; board.setPot(S.pot); board.setFork(S.pending && !busy ? me.pos : null, S.turn); board.setTurn(S.phase === 'play' && !S.card ? S.turn : -1);
}
function forkUI(me) {
  const land = ch => { const t = { pos: me.pos, alley: me.alley }; L.walk(S.board, t, S.pending.left, ch); const k = L.typeAt(S.board, t); return k === 'end' ? '🎆 The rooftop' : CATS[k] ? `${CATS[k].icon} ${CATS[k].name}` : ''; };
  return `<div class="turn fork"><h2><span style="color:${me.color}">${esc(me.name)}</span>, which way? ${S.pending.left} to go</h2><div class="row">${btn('fork', `Main street<small>The long way. You'd land on ${land('main')}</small>`, { v: 'main', k: 'go' })}${btn('fork', `Back alley<small>Shortcut: dares, casino, chaos. You'd land on ${land('alley')}</small>`, { v: 'alley', k: 'go bad' })}</div></div>`;
}
const hasVault = () => S.board.types.includes('vault');
const newsOf = () => L.NEWS.find(n => n.id === S.news);
function newsView() { const n = newsOf(); overlay.innerHTML = `<article class="news"><div class="nh"><b>LIVE</b> Street News, round ${S.round}</div><div class="nb"><span>${n.icon}</span><div><h2>${n.title}</h2><p>${n.text}</p></div></div><div class="tick"><div>${Array(2).fill('Local man insists he is fine to drive the board&nbsp; • &nbsp;Tortilla prices soar on rising slap demand&nbsp; • &nbsp;Casino denies everything&nbsp; • &nbsp;Horse named Tax Fraud under investigation&nbsp; • &nbsp;Experts: water is free and you should have some&nbsp; • &nbsp;Tattoo Shop: no refunds&nbsp; • &nbsp;').join('')}</div></div>${btn('newsok', 'Back to the street', { k: 'go' })}</article>`; }
const need = c => c.need.length ? `<p class="need">You need: ${c.need.map(esc).join(', ')}</p>` : '';
const timerUI = c => c.t ? `<div class="row" style="margin:12px 0"><span class="timer" id="tm">${c.t}</span>${btn('timer', 'Start timer', { v: c.t })}</div>` : '';
const people = (ids, c, s = 92) => ids.map(P).filter(Boolean).map(p => `<figure>${face(p, s, c ?? S.teams[p.team]?.color)}${esc(p.name)}</figure>`).join('');
const shell = (kind, right, body) => `<article class="card" style="--k:${CATS[kind].color}"><i class="wm" aria-hidden="true">${CATS[kind].icon}</i><div class="kind"><span>${CATS[kind].icon} ${CATS[kind].venue && CATS[kind].venue !== CATS[kind].name ? CATS[kind].venue + ': ' : ''}${CATS[kind].name}</span><span>${right}</span></div><div class="in">${body}</div></article>`;

function cardView() {
  if (busy) { overlay.innerHTML = ''; return; }
  if (S.phase === 'final') return finalView();
  if (S.phase === 'over') return overView();
  if (!S.newsSeen && S.news && S.phase === 'play' && !S.card) return newsView();
  if (!S.card) { overlay.innerHTML = ''; board.setActive(null); return; }
  const k = S.card.kind, c = C(S.card.cid), me = S.teams[S.turn];
  board.setActive(k === 'solo' || k === 'dare' || k === 'tv' ? S.card.actors[0] : null);
  if (!c) { overlay.innerHTML = shell(k, '', `<h2>Free pass</h2><p>No challenges are switched on for this space. Take a breather.</p>${btn('res', 'Continue', { v: '{"void":1}', k: 'pri' })}`); return; }
  const J = JSON.stringify, who = P(S.card.actors[0]); let mid = '', act = '';
  if (k === 'event') {
    if (S.card.rival == null) act = `<p><b>${esc(me.name)}, pick your rival:</b></p><div class="row">${dice(teamBtns('rival', true))}</div>`;
    else { const o = S.teams[S.card.rival]; mid = `<div class="who">${people(S.card.actors)}<span class="vs">vs</span>${people(S.card.rivals)}</div>${timerUI(c)}`; act = `<div class="row">${[S.turn, S.card.rival].map(i => btn('res', S.teams[i].name + ' wins', { v: J({ win: i }), k: 'tm', c: S.teams[i].color })).join('')}</div><p class="need">Winner takes 1 medal. Losing players sip.</p>`; void o; }
  } else if (k === 'all') {
    mid = timerUI(c);
    act = `<div class="row">${S.teams.map((t, i) => L.members(S, i).length ? btn('res', t.name + ' wins', { v: J({ win: i }), k: 'tm', c: t.color }) : '').join('')}${btn('res', 'No medal', { v: '{}' })}</div><p class="need">Winner takes 2 medals. Last place sips.</p>`;
  } else if (k === 'tv') {
    mid = c.goal ? `<div class="who">${people(S.card.actors, null, 120)}${S.card.score != null ? `<span class="vs">${c.goal === 1 ? (S.card.score ? 'Nailed it' : 'Missed') : S.card.score + ' of ' + c.goal}</span>` : ''}</div>` : '';
    act = c.goal && S.card.score == null ? '' : c.goal ? `<div class="row">${btn('res', 'Did it: 1 medal', { v: J({ win: S.turn }), k: S.card.score >= c.goal ? 'pri' : '' })}${btn('res', 'Failed: team sips', { v: '{}', k: S.card.score < c.goal ? 'pri' : '' })}</div>`
      : `<div class="row">${teamBtns('tvwin', false, ' wins')}${btn('res', 'No medal', { v: '{}' })}</div><p class="need">Winner takes 1 medal.</p>`;
  } else if (k === 'vault') act = `<p class="pot">${'🥇'.repeat(S.pot)} <b>${S.pot} medal${S.pot > 1 ? 's' : ''} inside</b></p><div class="row">${btn('res', `Sunk it: take ${S.pot}`, { v: '{"ok":1}', k: 'pri' })}${btn('res', 'Missed: sip', { v: '{}' })}</div>`;
  else if (k === 'casino') act = S.card.score ? `<p><b>${esc(S.card.score.msg)}</b></p>${btn('settle', 'Settle up', { k: 'pri' })}` : '';
  else if (k === 'solo') { mid = `<div class="who">${people(S.card.actors, null, 120)}</div>${timerUI(c)}`; act = `<div class="row">${btn('res', 'Nailed it: move up 2', { v: '{"ok":1}', k: 'pri' })}${btn('res', 'Failed: sip', { v: '{}' })}</div>`; }
  else if (k === 'dare') { mid = `<div class="who">${people(S.card.actors, null, 120)}</div>${timerUI(c)}`; act = `<div class="row">${btn('res', `${c.truth ? 'Answered' : 'Did it'}: ${c.pay > 1 ? c.pay + ' medals' : '1 medal'}`, { v: '{"ok":1}', k: 'pri' })}${btn('res', 'Drink instead', { v: '{}' })}${who && !who.skipped ? btn('res', 'Use free skip', { v: '{"free":1}' }) : ''}</div>`; }
  else if (c.fx === 'steal') act = `<p><b>Steal from:</b></p><div class="row">${dice(S.teams.map((t, i) => i === S.turn ? '' : btn('res', `Made it: rob ${esc(t.name)} (${t.medals})`, { v: J({ target: i, ok: 1 }), k: 'tm', c: t.color })).join(''), 'Made it: rob at random')}${btn('res', 'Missed', { v: J({ target: (S.turn + 1) % S.teams.length }) })}</div>`;
  else if (c.fx === 'swap' || c.fx === 'trade') act = `<p><b>Pick a team:</b></p><div class="row">${dice(S.teams.map((t, i) => i === S.turn || (c.fx === 'trade' && !L.trades(S, S.turn, i).length) ? '' : btn('res', `${esc(t.name)}${c.fx === 'swap' ? ' (space ' + t.pos + ')' : ''}`, { v: J({ target: i }), k: 'tm', c: t.color })).join(''))}</div>`;
  else if (c.fx === 'mercy') act = `<div class="row">${btn('res', 'Mercy: up 2', { v: '{"ok":1}', k: 'pri' })}${btn('res', 'No mercy: back 2', { v: '{}' })}</div>`;
  else if (c.fx === 'gamble') act = `<div class="row">${btn('res', 'Made it: up 4', { v: '{"ok":1}', k: 'pri' })}${btn('res', 'Missed: back 2', { v: '{}' })}</div>`;
  else act = btn('res', k === 'rule' ? 'Make it law' : 'Done', { v: '{}', k: 'pri' });
  overlay.innerHTML = shell(k, k === 'all' ? `End of round ${S.round}` : `<b>${esc(me.name)}</b>, space ${me.pos}`, `<h2>${esc(c.title)}</h2><p>${esc(c.text)}</p>${need(c)}${mid}${c.tv && !(k === 'event' && S.card.rival == null) && !(k === 'casino' && S.card.score) ? `<div class="row" style="margin-bottom:14px">${btn('tv', S.card.score != null ? 'Play it again' : 'Start on the TV', { k: 'pri' })}</div>` : ''}${act}
   <div class="foot row">${btn('reroll', 'Different challenge')}${k === 'solo' || k === 'dare' || (k === 'tv' && c.goal) ? btn('repick', 'Different person') : ''}${!c.fx ? btn('res', 'Skip', { v: '{"void":1}' }) : ''}${btn('undo', 'Undo', { d: !undo.length })}${btn('host', 'Host menu')}${btn('evid', '📸 Evidence')}</div>`);
}
function finalView() {
  const f = S.final, c = C(f.cid) ?? { title: 'Sudden death', text: 'One pong shot per team. Keep going until only one team has made it.', need: [], t: 0 };
  overlay.innerHTML = shell('final', f.first != null ? `${esc(S.teams[f.first].name)} reached the rooftop first: +3 medals` : nye.on ? 'Last event of the year' : 'The last event', `<h2>${esc(c.title)}</h2><p>${esc(c.text)}</p>${need(c)}` +
    (f.locked ? `${timerUI(c)}<p><b>Who won?</b></p><div class="row">${S.teams.map((t, i) => btn('finish', `${esc(t.name)} (bet ${f.wagers[i]})`, { v: i, k: 'tm', c: t.color })).join('')}</div>`
      : `<p><b>Bet your medals.</b> The winner gains their bet, everyone else loses theirs. Every team can bet at least 2.</p><div class="who">${S.teams.map((t, i) => `<figure><label style="display:block">${esc(t.name)} (has ${t.medals})<br><input type="number" data-ch="wager" data-v="${i}" min="0" max="${L.maxWager(t)}" value="${f.wagers[i]}"> of ${L.maxWager(t)}</label></figure>`).join('')}</div>${btn('lock', 'Lock bets', { k: 'pri' })}`) +
    `<div class="foot row">${btn('refinal', 'Different final', { d: f.locked })}${btn('undo', 'Undo', { d: !undo.length })}${btn('host', 'Host menu')}</div>`);
}
function overView() {
  const r = S.teams.map((t, i) => ({ ...t, i })).sort((a, b) => b.medals - a.medals), top = r.filter(t => t.medals === r[0].medals), low = r.filter(t => t.medals === r.at(-1).medals), names = a => a.map(t => esc(t.name)).join(' and ');
  overlay.innerHTML = shell('final', nye.on ? 'Happy New Year' : 'Final results', `<h2>${top.length > 1 ? 'Tie: ' + names(top) : names(top) + ' wins'}</h2>${top.length > 1 ? '<p>Settle it with one pong shot each, sudden death.</p>' : ''}
   <ol class="rank">${r.map(t => `<li><span style="color:${t.color};-webkit-text-stroke:1px #22143f">●</span><span>${esc(t.name)}</span><span>🏅 ${t.medals}</span></li>`).join('')}</ol>${low.length < r.length ? `<p>${names(low)} give${low.length > 1 ? '' : 's'} the ${nye.on ? 'midnight' : 'final'} toast.</p>` : ''}
   <div class="row">${btn('reel', 'Tonight\'s evidence', { k: 'pri' })}${btn('fw', 'More fireworks')}${btn('again', 'Play again')}${btn('undo', 'Undo', { d: !undo.length })}</div>`)
   + `<div class="awards">${L.awards(S).map(a => `<div>${face(P(a.id), 64, S.teams[P(a.id).team]?.color)}<p><small>${a.title}</small><b>${esc(P(a.id).name)}</b><span>${a.text}</span></p></div>`).join('')}</div>`;
}
let shownCard = null, podiumOn = false;
function render() {
  if (S.phase === 'over') { if (!podiumOn) { podiumOn = true; board.podium(S.teams.map((t, i) => i).sort((a, b) => S.teams[b].medals - S.teams[a].medals)); } } else if (podiumOn) { podiumOn = false; board.clearPodium(); }
  document.body.dataset.phase = S.phase;
  if (S.phase === 'setup') { overlay.innerHTML = ''; setupView(); return; }
  const old = [...document.querySelectorAll('.md')].map(e => +e.dataset.m); playView(); document.querySelectorAll('.md').forEach((e, i) => { if (old[i] < +e.dataset.m) e.classList.add('up'); }); cardView(); overlay.classList.toggle('over', S.phase === 'over');
  const key = busy || !S.card ? null : S.card.kind + S.card.cid; if (key && key !== shownCard) { sfx.card(); announce(); } else if (!key && shownCard) hush(); shownCard = key;
}
// ---- announcer ----
const names = ids => ids.map(P).filter(Boolean).map(p => p.name).join(' and ');
function announce() { const c = C(S.card.cid); if (!c) return; const k = S.card.kind, who = k === 'tv' && !c.goal ? '' : names(S.card.actors); say(`${who ? who + '. ' : ''}${c.title}. ${c.text}`, true); }
function nextUp() { if (S.phase === 'final') return say(line('final')); if (S.phase !== 'play' || S.card) return; if (!S.newsSeen && S.news) say(`Breaking news. ${newsOf().title}. ${newsOf().text}`); else say(line('turn', S.teams[S.turn].name)); }
const rebuild = () => { if (S.phase !== 'setup') { board.setBoard(S.board); board.setTeams(S.teams, S.players, photos); } };

// ---- dialogs ----
let stream, camT; // stays warm for a minute between photos so a line of people goes quickly
const stopCam = () => { clearTimeout(camT); camT = setTimeout(() => { stream?.getTracks().forEach(t => t.stop()); stream = null; }, 60000); };
dlg.addEventListener('close', () => { if (dlg.open) return; dlg.classList.remove('wide'); stopCam(); dlg.innerHTML = ''; answer(false); });
const open = (title, body) => { stopCam(); dlg.classList.remove('wide'); dlg.innerHTML = `<header><h2>${title}</h2>${btn('close', 'Close')}</header>${body}`; if (!dlg.open) dlg.showModal(); };
// in-page confirm: browsers can silently block the native one
let answer = () => {};
const ask = (q, yes) => { open('Are you sure?', `<p>${esc(q)}</p><div class="row">${btn('yes', yes, { k: 'go' })}${btn('close', 'Cancel')}</div>`); return new Promise(r => { answer = r; }); };
async function photoDialog(id) {
  open('Photo of ' + esc(P(id).name), `<video autoplay playsinline muted></video><p class="hint" id="camhint">Starting camera...</p><div class="row">${btn('snap', 'Take photo', { v: id, k: 'go', d: true })}<label>or upload <input type="file" accept="image/*" data-ch="upload" data-v="${id}"></label>${photos[id] ? btn('nophoto', 'Remove photo', { v: id }) : ''}</div>`);
  const v = dlg.querySelector('video'); clearTimeout(camT);
  try {
    if (!stream?.active) stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
    if (!v.isConnected) return stopCam();
    v.onloadeddata = () => { $('#camhint').textContent = 'Best face, please.'; dlg.querySelector('[data-act=snap]').disabled = false; }; v.srcObject = stream;
  } catch { const h = $('#camhint'); if (h) h.textContent = 'No camera available. Allow camera access in the browser, or upload a photo.'; dlg.querySelector('video')?.remove(); }
}
function setPhoto(id, src, w, h, flip) {
  const c = document.createElement('canvas'), n = Math.min(w, h), g = c.getContext('2d'); c.width = c.height = 240;
  if (flip) { g.translate(240, 0); g.scale(-1, 1); }
  g.drawImage(src, (w - n) / 2, (h - n) / 2, n, n, 0, 0, 240, 240); photos[id] = c.toDataURL('image/jpeg', .82);
  write('mo-photos', photos); dlg.close(); rebuild(); render();
}
function hostDialog() {
  open('Host menu', `<div class="row">${btn('skip', 'Skip this turn', { d: S.phase !== 'play' })}${btn('tofinal', 'Go to final event', { d: S.phase !== 'play' })}${btn('extend', 'Add 6 spaces', { d: S.phase !== 'play' || !!S.pending || S.board.len >= L.MAXLEN })}${btn('review', 'Review cards')}${btn('arcade', 'Play a TV game')}${btn('cans', 'Tall Boy Roulette')}${phoneBtn()}${btn('editor', 'Edit challenges')}${btn('mute', muted ? 'Sound off' : 'Sound on')}${gfx()}${nyeBtn()}${btn('full', 'Full screen')}${btn('evid', '📸 Take evidence')}${btn('reel', 'Evidence reel')}${btn('newgame', 'End game')}</div>
  <h3 style="margin:22px 0 8px;font-size:1.4rem">Sound</h3>${soundUI()}
  <h3 style="margin:22px 0 8px;font-size:1.4rem">Medals</h3><div class="row">${S.teams.map((t, i) => `<span class="row" style="margin-right:14px"><b style="color:${t.color}">${esc(t.name)} ${t.medals}</b>${btn('medal', '−', { v: i + ',-1', k: 'tog' })}${btn('medal', '+', { v: i + ',1', k: 'tog' })}</span>`).join('')}</div>
  <h3 style="margin:22px 0 8px;font-size:1.4rem">People</h3><form id="late" class="row"><input id="lname" class="grow" placeholder="Late arrival's name" aria-label="Late arrival's name" maxlength="18" autocomplete="off"><select id="lban" aria-label="Keep apart from"><option value="">Keep apart from nobody</option>${S.players.map(p => `<option value="${p.id}">Keep apart from ${esc(p.name)}</option>`).join('')}</select><button>Add to smallest team</button></form>
  <ul class="list">${S.players.map(p => `<li>${face(p, 38, S.teams[p.team]?.color)}<span class="nm">${esc(p.name)}</span>${btn('photo', 'Photo', { v: p.id, k: 'tog' })}${btn('nodrink', 'Not drinking', { v: p.id, k: 'tog', p: p.noDrink })}${btn('notouch', 'No touching', { v: p.id, k: 'tog', p: p.noTouch })}<select data-ch="moveteam" data-v="${p.id}" aria-label="Team for ${esc(p.name)}">${S.teams.map((t, i) => `<option value="${i}" ${i === p.team ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>${btn('delp', 'Left', { v: p.id, k: 'tog' })}</li>`).join('')}</ul>
  <h3 style="margin:22px 0 8px;font-size:1.4rem">Challenges</h3><div class="row" style="margin-bottom:10px">${spiceUI()}</div>${supplyUI()}
  <h3 style="margin:22px 0 8px;font-size:1.4rem">Keep apart</h3>${apartUI()}`);
}
let openCat = null;
function editorDialog() {
  open('Challenges', `<div class="row">${btn('edit', 'Add your own', { v: 'new', k: 'go' })}<span class="hint">Tap On/Off to include or drop one. Changes apply right away.</span></div><form id="wordf" class="row" style="margin:12px 0"><input id="wordi" class="grow" aria-label="Your own Headbands words" placeholder="Inside jokes for Headbands, separated by commas" value="${esc(words.join(', '))}"><button>Save words</button></form>` + Object.entries(CATS).map(([k, v]) => { const cs = all.filter(c => c.cat === k); return `<details data-cat="${k}" ${openCat === k ? 'open' : ''}><summary>${v.icon} ${v.name} (${L.deck(S, all, k).length} of ${cs.length} in play)</summary><ul class="list">${cs.map(c => `<li><span class="nm">${esc(c.title)}<br><span class="hint" style="font-weight:400">${esc(c.text)}</span></span>${btn('onoff', c.on ? 'On' : 'Off', { v: c.id, k: 'tog', p: c.on })}${btn('edit', 'Edit', { v: c.id, k: 'tog' })}</li>`).join('')}</ul></details>`; }).join(''));
}
function editDialog(id) {
  const c = C(id) ?? { id: 'u' + Date.now(), cat: openCat ?? 'dare', title: '', text: '', spice: 2, n: 1, t: 0, need: [], on: true, custom: true };
  open(id === 'new' ? 'New challenge' : 'Edit challenge', `<form id="editf" class="form" data-id="${c.id}"><label>Type<select name="cat" ${c.fx ? 'disabled' : ''}>${Object.entries(CATS).map(([k, v]) => `<option value="${k}" ${k === c.cat ? 'selected' : ''}>${v.name}</option>`).join('')}</select></label><label>Title<input name="title" required maxlength="40" value="${esc(c.title)}"></label><label>Instructions<textarea name="text" required rows="3" maxlength="400">${esc(c.text)}</textarea></label>
  <div class="row"><label>Spice <select name="spice">${['Tame', 'Flirty', 'Unhinged'].map((n, i) => `<option value="${i + 1}" ${i + 1 === c.spice ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label>Timer (sec) <input name="t" type="number" min="0" max="900" value="${c.t}" style="width:90px"></label><label>Players per side <input name="n" type="number" min="1" max="6" value="${c.n}" style="width:70px"></label></div>
  <div class="row"><label><input type="checkbox" name="touch" ${c.touch ? 'checked' : ''}>Involves touching</label><label><input type="checkbox" name="booze" ${c.booze ? 'checked' : ''}>Needs alcohol</label></div>
  <div class="row">Needs: ${SUPPLIES.map(x => `<label><input type="checkbox" name="need" value="${x}" ${c.need.includes(x) ? 'checked' : ''}>${x}</label>`).join('')}</div>
  <div class="row"><button class="go">Save</button>${btn('editor', 'Back').replace('<button', '<button type="button"')}${c.custom && id !== 'new' ? btn('delc', 'Delete', { v: c.id }).replace('<button', '<button type="button"') : ''}${!c.custom && edits[c.id] ? btn('delc', 'Restore original', { v: c.id }).replace('<button', '<button type="button"') : ''}</div></form>`);
}
const saveEdits = () => { write('mo-edits', edits); merge(); };

// ---- review: every card one at a time, keep or cut ----
let rv = null, seenCards = read('mo-review', {}); const rvEl = $('#review');
const setOn = (id, on) => { const d = DEFAULTS.find(c => c.id === id), n = { ...C(id), on }; if (d && JSON.stringify(n) === JSON.stringify(d)) delete edits[id]; else edits[id] = n; saveEdits(); };
function openReview(cat = '') { const list = Object.keys(CATS).filter(k => !cat || k === cat).flatMap(k => all.filter(c => c.cat === k).map(c => c.id)), i = list.findIndex(id => !seenCards[id]); rv = { cat, list, i: i < 0 ? list.length : i }; dlg.close(); rvEl.hidden = false; reviewView(); rvEl.focus(); }
function reviewView() {
  const { list, i, cat } = rv, c = C(list[i]), cut = all.filter(x => !x.on), done = list.filter(id => seenCards[id]).length;
  const head = `<header><b>Review cards</b><select data-ch="rvcat" aria-label="Category"><option value="">All ${all.length} cards</option>${Object.entries(CATS).map(([k, v]) => `<option value="${k}" ${k === cat ? 'selected' : ''}>${v.icon} ${v.name}</option>`).join('')}</select><span class="hint">${done} of ${list.length} decided, ${cut.length} cut in total</span><span class="grow"></span>${btn('rvlist', 'See my cuts')}${btn('rvclose', 'Done')}</header><div class="bar"><i style="width:${list.length ? done / list.length * 100 : 0}%"></i></div>`;
  if (!c) { const empty = Object.keys(CATS).filter(k => !L.deck({ spice: 3, missing: [] }, all, k).length);
    rvEl.innerHTML = head + `<article class="card" style="--k:#ffd98a"><div class="in"><h2>${cut.length ? `${cut.length} cut, ${all.length - cut.length} kept` : 'Nothing cut'}</h2>${empty.length ? `<p><b>No cards left in ${empty.map(k => CATS[k].name).join(', ')}.</b> Turn those spaces off in setup, or they become free passes.</p>` : ''}<div class="cuts">${cut.map(x => `<span>${CATS[x.cat].icon} ${esc(x.title)}${x.cat === 'vote' ? ' ' + esc(x.text.split('.')[0].toLowerCase()) : ''} ${btn('rvback', 'Put back', { v: x.id })}</span>`).join('') || '<p>Everything is still in play.</p>'}</div>
      <p class="need">Moving to another computer? Copy this code there and load it.</p><form id="rvcode" class="row"><input class="grow" style="width:auto" aria-label="Review code" value="MO:${cut.map(x => x.id).join(',')}">${btn('rvcopy', 'Copy').replace('<button', '<button type="button"')}<button>Load code</button></form><div class="foot row">${btn('rvprev', 'Back to the cards')}${btn('rvagain', 'Start the review over')}${btn('rvclose', 'Done')}</div></div></article>`; return; }
  const v = seenCards[c.id], tags = [['Tame', 'Flirty', 'Unhinged'][c.spice - 1], c.t ? c.t + ' seconds' : '', c.touch ? 'Touching' : '', c.booze ? 'Needs alcohol' : ''].filter(Boolean).join(' · ');
  rvEl.innerHTML = head + shell(c.cat, `${i + 1} of ${list.length}`, `<h2>${esc(c.title)}</h2><p>${esc(c.text)}</p>${need(c)}<p class="need">${tags}${v ? ` · <b>${c.on ? 'Kept' : 'Cut'}</b>` : ''}</p>${c.tv ? `<div class="row" style="margin-bottom:16px">${btn('try', '▶ Try it on the TV (T)', { v: c.id })}</div>` : ''}<div class="row rvb">${btn('rvno', '✕ Cut <kbd>←</kbd>', { k: 'no' })}${btn('rvyes', '✓ Keep <kbd>→</kbd>', { k: 'yes' })}</div><div class="foot row">${btn('rvprev', 'Previous <kbd>↑</kbd>', { d: !i })}${btn('rvskip', 'Decide later <kbd>↓</kbd>')}${btn('edit', 'Edit wording', { v: c.id })}</div>`);
}
const decide = on => { const id = rv.list[rv.i]; if (!id) return; setOn(id, on); seenCards[id] = 1; write('mo-review', seenCards); tone(on ? 784 : 220, 0, .1); rv.i++; reviewView(); };

// ---- play any TV game for practice; nothing is scored ----
function arcadeDialog() {
  open('Play a TV game', '<p class="hint">Practice only. Nothing here changes medals or the board.</p><div class="arc">' + all.filter(c => c.tv).sort((a, b) => a.title.localeCompare(b.title)).map(c => btn('try', `<b>${esc(c.title)}</b><small>${CATS[c.cat].name}${c.on ? '' : ', cut'}</small>`, { v: c.id })).join('') + '</div>'); dlg.classList.add('wide');
}
const drawFace = i => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 240; const R = (x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }; g.fillStyle = L.COLORS[i % 6]; g.fillRect(0, 0, 240, 240); R(120, 96, 84, ['#2b1a12', '#7a4a22', '#d9b25a', '#a33a1c'][i % 4]); R(120, 126, 70, ['#f2c9a5', '#c98d62', '#8a5a3c', '#e8b48c', '#5e3b28'][i % 5]); R(95, 108, 9, '#222'); R(145, 108, 9, '#222'); g.lineWidth = 8; g.beginPath(); g.arc(120, 140 + i % 3 * 4, 20 + i % 4 * 6, .2, 2.9); g.stroke(); return c.toDataURL('image/jpeg'); };
async function tryTV(id) {
  const c = C(id), back = dlg.open, live = S.phase === 'play', teams = live ? S.teams : L.NAMES.slice(0, 4).map((name, i) => ({ name, color: L.COLORS[i], pos: 0, medals: 2 }));
  const real = S.players.length >= teams.length ? S.players : 'Alex Sam Jordan Casey Riley Morgan Taylor Jamie'.split(' ').map((name, i) => ({ id: 'demo' + i, name })), players = real.map((p, i) => ({ ...p, team: live ? p.team : i % teams.length })), ph = { ...photos }; // stand-in faces so photo games can be tried early
  players.forEach((p, i) => { ph[p.id] ??= drawFace(i); }); dlg.close(); const r = await runTV(c.tv, { players, photos: ph, extra: words, title: c.title, tone, teams, turn: live ? S.turn : 0 });
  toast(r?.msg ? 'Practice: ' + r.msg : c.goal ? `Practice: ${r ?? 0} of ${c.goal}` : 'Practice round over'); if (back) arcadeDialog();
}

// ---- venue splash ----
async function splash(kind) { const c = CATS[kind]; sfx.whoosh(); const d = document.createElement('div'); d.id = 'splash'; d.style.setProperty('--k', c.color); d.innerHTML = `<div class="sp"><span>${c.icon}</span><b>${c.venue ?? c.name}</b><i>${c.venue && c.venue !== c.name ? c.name : ''}</i></div>`; document.body.append(d); await wait(1350); d.remove(); }

// ---- evidence photos (stored only on this computer) ----
async function evidence() {
  const who = (S.card?.actors ?? []).map(P).filter(Boolean).map(p => p.name).join(' and '), cap = (who ? who + ': ' : '') + (C(S.card?.cid)?.title ?? 'Tonight');
  open('Evidence', '<div class="shot"><video autoplay playsinline muted></video><b id="cd"></b></div><p class="hint" id="eh">Starting camera...</p><div class="row">' + btn('esnap', 'Take it in 3', { k: 'go', d: true, v: cap }) + btn('reel', 'See tonight so far') + '</div>'); dlg.classList.add('wide');
  const v = dlg.querySelector('video'); clearTimeout(camT);
  try { if (!stream?.active) stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } }); if (!v.isConnected) return stopCam(); v.onloadeddata = () => { const h = $('#eh'); if (h) h.textContent = cap; const b = dlg.querySelector('[data-act=esnap]'); if (b) b.disabled = false; }; v.srcObject = stream; } catch { const h = $('#eh'); if (h) h.textContent = 'No camera available. Allow camera access in the browser.'; }
}
async function reel() {
  const all = await listEvidence(); if (!all.length) return toast('No evidence yet. Use 📸 on any card.');
  let i = 0; open('Tonight\'s evidence', ''); dlg.classList.add('wide'); const show = () => { const e = all[i % all.length], url = URL.createObjectURL(e.blob); dlg.innerHTML = `<header><h2>Tonight's evidence</h2>${btn('close', 'Close')}</header><figure class="pola"><img src="${url}" alt=""><figcaption>${esc(e.cap)}</figcaption></figure><div class="row"><a class="dl" download="evidence-${i % all.length + 1}.jpg" href="${url}">Save photo</a><span class="hint">${i % all.length + 1} of ${all.length}</span>${btn('evclear', 'Delete all photos')}${btn('close', 'Done')}</div>`; };
  show(); const t = setInterval(() => { if (!dlg.open || !dlg.querySelector('.pola')) return clearInterval(t); i++; show(); }, 4500);
}

// ---- timer ----
let ti; function runTimer(sec) {
  clearInterval(ti); const el = $('#tm'), end = Date.now() + sec * 1000; let prev = sec; el.classList.remove('end');
  ti = setInterval(() => { if (!el.isConnected) return clearInterval(ti); const n = Math.max(0, Math.ceil((end - Date.now()) / 1000)); if (n !== prev) { prev = n; el.textContent = n; if (n && n <= 5) sfx.tick(); if (n <= 5) el.classList.add('end'); if (!n) { sfx.end(); clearInterval(ti); el.textContent = 'Time!'; } } }, 100);
}
// Animate any teams whose position changed since `before`.
const spots = () => S.teams.map(t => ({ pos: t.pos, alley: t.alley }));
async function glide(before) {
  for (let i = 0; i < S.teams.length; i++) { const a = before[i], z = spots()[i]; if (a.pos === z.pos && a.alley === z.alley) continue;
    const cells = [], d = Math.sign(z.pos - a.pos); if (!a.alley && !z.alley) for (let p = a.pos + d; p !== z.pos; p += d) cells.push({ pos: p, alley: false }); await board.move(i, [...cells, z], sfx.hop); }
  board.sync(S.teams);
}

// ---- actions ----
const refreshDlg = () => { if (dlg.open && S.phase !== 'setup') { const y = dlg.scrollTop; hostDialog(); dlg.scrollTop = y; } }, snapLive = () => { if (S.phase !== 'setup') snap(); };
const A = {
  close: () => dlg.close(), yes() { answer(true); dlg.close(); }, editor: editorDialog, edit: v => editDialog(v), host: hostDialog, photo: photoDialog,
  voice() { voice.set({ on: !voice.on }); write('mo-voice', { on: voice.on, name: read('mo-voice', {}).name ?? '' }); say('Announcer reporting for duty.', true); render(); refreshDlg(); }, voicetest() { say(line('fail', S.players[0]?.name ?? 'Kevin'), true); },
  spot: () => spotDialog(), async spoff() { await dj.forget(); spotDialog(); }, sptest: async () => { if (await dj.play('Eye of the Tiger~Survivor', { sec: 10 })) toast('Playing for 10 seconds, then your music comes back.'); }, spback: () => dj.back(),
  remote() { const v = !phone.on; write('mo-remote', v); phone.set(v); if (v) toast('Looking for the helper. Start phone-remote.pl if you have not.'); render(); refreshDlg(); },
  mute() { muted = !muted; if (muted) hush(); write('mo-muted', muted); render(); refreshDlg(); },
  full() { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); },
  snap(id) { const v = dlg.querySelector('video'); if (v?.videoWidth) setPhoto(id, v, v.videoWidth, v.videoHeight, true); },
  nophoto(id) { delete photos[id]; write('mo-photos', photos); dlg.close(); rebuild(); render(); },
  nodrink(id) { P(id).noDrink = !P(id).noDrink; save(); render(); refreshDlg(); }, notouch(id) { P(id).noTouch = !P(id).noTouch; save(); render(); refreshDlg(); },
  async delp(id) {
    const host = dlg.open; if (!await ask(`Remove ${P(id).name}?`, 'Remove')) return host && hostDialog(); if (S.phase !== 'setup') snap();
    S.players = S.players.filter(p => p.id !== id); S.bans = S.bans.filter(b => b.a !== id && b.b !== id);
    if (S.card && [...S.card.actors, ...(S.card.rivals ?? [])].includes(id)) L.draw(S, all, S.card.kind);
    if (S.phase === 'setup') { delete photos[id]; write('mo-photos', photos); }
    save(); rebuild(); render(); if (host) hostDialog();
  },
  ban() { const a = $('#ba').value, b = $('#bb').value; if (a === b) return toast('Pick two different people.'); if (L.banned(S.bans, a, b)) return toast('They are already kept apart.'); snapLive(); S.bans.push({ a, b }); save(); render(); refreshDlg(); },
  unban(i) { snapLive(); S.bans.splice(+i, 1); save(); render(); refreshDlg(); },
  type(x) { S.off = S.off.includes(x) ? S.off.filter(y => y !== x) : [...S.off, x]; save(); render(); },
  supply(x) { snapLive(); S.missing = S.missing.includes(x) ? S.missing.filter(y => y !== x) : [...S.missing, x]; save(); render(); refreshDlg(); },
  shuffle() { const m = L.makeTeams(S.players, S.bans, S.teamCount); if (!m) return toast('No split fits those keep-apart pairs. Add a team or remove a pair.'); S.players.forEach(p => { p.team = m[p.id]; }); save(); render(); draft({ players: S.players, k: S.teamCount, face, esc, tone, say, sfx }).then(v => { if (v === 'again') return A.shuffle(); $('.teams').scrollIntoView({ behavior: 'smooth', block: 'center' }); }); },
  async start() { undo = []; L.startGame(S); save(); rebuild(); scrollTo(0, 0); busy = true; render(); sfx.win(); board.fireworks(6); say(line('start'), true); await board.intro(); busy = false; render(); nextUp(); },
  async evclear() { if (!await ask('Delete every evidence photo from tonight? This cannot be undone.', 'Delete all')) return; await clearEvidence(); toast('Evidence destroyed.'); },
  newsok() { S.newsSeen = true; save(); render(); hush(); nextUp(); },
  arcade: arcadeDialog, try: id => tryTV(id), review: () => openReview(), rvyes: () => decide(true), rvno: () => decide(false), rvskip() { rv.i++; reviewView(); }, rvprev() { rv.i = Math.max(0, Math.min(rv.i, rv.list.length) - 1); reviewView(); }, rvlist() { rv.i = rv.list.length; reviewView(); },
  rvclose() { rvEl.hidden = true; rvEl.innerHTML = ''; rv = null; render(); }, rvback(id) { setOn(id, true); reviewView(); }, rvagain() { seenCards = {}; write('mo-review', seenCards); openReview(rv.cat); },
  async rvcopy() { const i = $('#rvcode input'); i.select(); try { await navigator.clipboard.writeText(i.value); } catch { document.execCommand('copy'); } toast('Copied.'); },
  evid: () => evidence(), reel: () => reel(),
  async roll() {
    if (busy || S.card || S.pending || S.phase !== 'play') return; snap(); const t = S.turn, r = L.roll(S, all); save(); // saved before animating: refresh-safe
    busy = true; render(); sfx.roll(); await board.rollDie(r.n); toast(`${S.teams[t].name} rolled ${r.n}${r.total !== r.n ? `, moves ${r.total}` : ''}`); board.hideDie(); await A.walked(t, r.cells); },
  async fork(ch) { if (busy || !S.pending) return; snap(); const t = S.turn, cells = L.step(S, all, S.pending.left, ch); save(); busy = true; render(); await A.walked(t, cells); },
  async walked(t, cells) {
    if (cells.length) await board.move(t, cells, sfx.hop); board.sync(S.teams); board.hideDie(); $('#toast').classList.remove('show'); if (S.card) dj.cue(S.card.kind); if (S.card && !still) await splash(S.card.kind); busy = false;
    if (S.phase === 'final') { board.fireworks(10); sfx.win(); dj.cue('final'); say(line('final'), true); } render();
  },
  rnd() { const b = [...overlay.querySelectorAll('.tm')]; tone(520, 0, .1); b[Math.floor(Math.random() * b.length)]?.click(); },
  rival(i) { L.setRival(S, all, +i); save(); render(); },
  reroll() { const old = S.card.cid; L.draw(S, all, S.card.kind, old); if (S.card.cid === old) toast('That is the only one switched on.'); save(); render(); },
  repick() { L.repick(S, all); S.card.score = null; save(); render(); },
  async res(v) {
    if (busy || !S.card) return; snap(); const r = JSON.parse(v), before = spots(), kind = S.card.kind, who = names(S.card.actors), medals = S.teams.map(t => t.medals), tms = JSON.stringify(S.players.map(p => p.team)), msg = L.resolve(S, all, r); save(); toast(msg);
    const won = S.teams.some((t, i) => t.medals > medals[i]); if (won) { board.fireworks(kind === 'all' ? 8 : 3); sfx.win(); sfx.cheer(); S.teams.forEach((t, i) => { if (t.medals > medals[i]) board.cheer(i); }); } else if (!r.void && !r.ok && (kind === 'solo' || kind === 'dare')) sfx.sad();
    const w = S.teams.findIndex((t, i) => t.medals > medals[i]), solo = kind === 'solo' || kind === 'dare'; hush(); if (!r.void) { if (solo && who && !r.free) say(line(r.ok ? 'did' : 'fail', who)); else if (won && w >= 0 && S.teams.filter((t, i) => t.medals > medals[i]).length === 1) say(line('win', S.teams[w].name)); }
    busy = true; render(); if (tms !== JSON.stringify(S.players.map(p => p.team))) { board.setTeams(S.teams, S.players, photos); } await glide(before); await new Promise(r => setTimeout(r, won ? 1200 : 300)); busy = false; render(); if (S.card?.kind === 'all') dj.cue('all'); nextUp();
  },
  cans() { if (busy) return; if (S.players.length < 2) return toast('Add at least 2 players first.'); dlg.close(); roulette({ players: S.players, read, write, face, esc, tone, say, sfx }); },
  nye() { nye.on = !nye.on; write('mo-nye', nye.on); rebuild(); render(); refreshDlg(); },
  gfx() { simple = !simple; write('mo-simple', simple); board.setSimple(simple); render(); refreshDlg(); },
  undo() { if (!undo.length || busy) return; S = JSON.parse(undo.pop()); save(); rebuild(); render(); toast('Undone.'); },
  skip() { snap(); L.advance(S, all); save(); dlg.close(); render(); nextUp(); },
  extend() { snap(); L.extend(S, 6); save(); dlg.close(); rebuild(); render(); toast(`The street is now ${S.board.len} spaces long.`); },
  tofinal() { snap(); L.startFinal(S, all); save(); dlg.close(); board.fireworks(8); render(); dj.cue('final'); nextUp(); },
  medal(v) { const [i, d] = v.split(',').map(Number); snap(); S.teams[i].medals = Math.max(0, S.teams[i].medals + d); save(); render(); hostDialog(); },
  lock() { snap(); S.final.locked = true; save(); render(); },
  refinal() { const w = S.final; L.startFinal(S, all, w.first); S.final.wagers = w.wagers; save(); render(); },
  finish(i) { snap(); L.finish(S, +i); save(); render(); { const top = Math.max(...S.teams.map(t => t.medals)), w = S.teams.filter(t => t.medals === top); say(w.length === 1 ? line('over', w[0].name) : line('tie'), true); dj.cue('over'); } board.fireworks(30); board.confetti(); sfx.win(); sfx.cheer(); }, fw() { board.fireworks(20); board.confetti(); sfx.win(); sfx.cheer(); },
  again() { S.phase = 'setup'; S.card = null; save(); render(); },
  async newgame() { if (await ask('End this game and go back to setup? Players and photos are kept.', 'End game')) A.again(); },
  onoff(id) { const c = C(id); openCat = c.cat; edits[id] = { ...c, on: !c.on }; saveEdits(); const y = dlg.scrollTop; editorDialog(); dlg.scrollTop = y; },
  async delc(id) { if (!await ask(C(id).custom ? 'Delete this challenge?' : 'Restore the original version?', C(id).custom ? 'Delete' : 'Restore')) return editorDialog(); delete edits[id]; saveEdits(); if (S.card?.cid === id && !C(id)) L.draw(S, all, S.card.kind); save(); render(); editorDialog(); },
  timer: v => runTimer(+v),
  async esnap(cap) { const b = dlg.querySelector('[data-act=esnap]'), v = dlg.querySelector('video'), cd = $('#cd'); b.disabled = true; for (let n = 3; n; n--) { cd.textContent = n; tone(520, 0, .1); await wait(800); if (!v.isConnected) return; } cd.textContent = ''; const c = document.createElement('canvas'); c.width = 1280; c.height = Math.round(1280 * v.videoHeight / v.videoWidth); const g = c.getContext('2d'); g.translate(1280, 0); g.scale(-1, 1); g.drawImage(v, 0, 0, c.width, c.height); tone(1200, 0, .08, 'square'); c.toBlob(async bl => { try { await addEvidence({ blob: bl, cap, at: Date.now() }); toast('Saved to tonight\'s evidence.'); } catch { toast('Could not save that photo.'); } dlg.close(); }, 'image/jpeg', .85); },
  settle: () => A.res(JSON.stringify(S.card.score)),
  tvwin: i => A.res(JSON.stringify({ win: +i })),
  async tv() { const cid = S.card.cid, sc = await runTV(C(cid).tv, { players: S.players, photos, extra: words, title: C(cid).title, tone, teams: S.teams, turn: S.turn }); if (S.card?.cid === cid) { S.card.score = sc; save(); render(); } },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) A[b.dataset.act](b.dataset.v); });
document.addEventListener('toggle', e => { if (e.target.dataset?.cat && e.target.open) openCat = e.target.dataset.cat; }, true);
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target;
  if (f.id === 'addp') { const n = $('#pname').value.trim(); if (!n) return; S.players.push({ id: 'p' + Date.now() + Math.floor(Math.random() * 999), name: n, noDrink: false, noTouch: false, team: null, picked: 0 }); save(); render(); $('#pname').focus(); }
  if (f.id === 'late') { const n = $('#lname').value.trim(), b = $('#lban').value; if (!n) return; snap(); const p = { id: 'p' + Date.now(), name: n, noDrink: false, noTouch: false, picked: 0, skipped: false }; if (b) S.bans.push({ a: p.id, b }); const ok = L.placeLate(S, p); S.players.push(p); save(); rebuild(); render(); hostDialog(); toast(`${n} joins ${S.teams[p.team].name}.${ok ? '' : ' No team keeps those two apart.'}`); }
  if (f.id === 'rvcode') { const m = f.querySelector('input').value.trim().match(/^MO:([\w,]*)$/); if (!m) return toast('That does not look like a review code.'); const cut = new Set(m[1].split(',')); all.map(c => c.id).forEach(id => { if (C(id).on === cut.has(id)) setOn(id, !cut.has(id)); seenCards[id] = 1; }); write('mo-review', seenCards); reviewView(); toast('Loaded.'); }
  if (f.id === 'spid') { const id = f.querySelector('input').value.trim(); if (!/^[0-9a-f]{32}$/i.test(id)) return toast('A Client ID is 32 letters and numbers.'); const w = window.open('about:blank', '_blank'); dj.login(id).then(u => { if (w) { w.opener = null; w.location = u; } else toast('Allow pop-ups for this page, then try again.'); }); }
  if (f.id === 'spurl') { dj.finish(f.querySelector('input').value).then(() => { spotDialog(); if (S.phase === 'setup') render(); toast('Spotify connected.'); }, e => spotDialog(e instanceof TypeError ? 'Could not reach Spotify. Check the internet and log in again.' : e.message)); }
  if (f.id === 'wordf') { words = $('#wordi').value.split(',').map(x => x.trim()).filter(Boolean); write('mo-words', words); toast(`${words.length} of your own words saved.`); }
  if (f.id === 'editf') { const d = new FormData(f), id = f.dataset.id, old = C(id) ?? { id, custom: true, on: true }, num = (k, lo, hi) => Math.max(lo, Math.min(hi, Math.round(+d.get(k)) || lo)); edits[id] = { ...old, cat: old.fx ? old.cat : d.get('cat'), title: d.get('title').trim(), text: d.get('text').trim(), spice: +d.get('spice'), t: num('t', 0, 900), n: num('n', 1, 6), touch: d.has('touch'), booze: d.has('booze'), need: d.getAll('need') }; openCat = edits[id].cat; saveEdits(); render(); if (rv) { dlg.close(); reviewView(); } else editorDialog(); }
});
function moveTeam(id, t) { if (S.phase !== 'setup') snap(); P(id).team = +t; if (S.card && [...S.card.actors, ...(S.card.rivals ?? [])].includes(id)) L.draw(S, all, S.card.kind); save(); rebuild(); render(); refreshDlg(); }
document.addEventListener('change', async e => {
  const el = e.target, v = el.dataset.v;
  switch (el.dataset.ch) {
    case 'voice': voice.set({ name: el.value }); write('mo-voice', { on: voice.on, name: el.value }); A.voicetest(); break;
    case 'djmode': dj.setMode(el.value); break;
    case 'under': dj.setUnder(+el.value); A.voicetest(); break;
    case 'rvcat': openReview(el.value); break;
    case 'teams': S.teamCount = +el.value; S.players.forEach(p => { p.team = null; }); save(); render(); break;
    case 'len': S.len = +el.value; save(); render(); break;
    case 'spice': snapLive(); S.spice = +el.value; save(); render(); refreshDlg(); break;
    case 'moveteam': moveTeam(v, el.value); break;
    case 'wager': S.final.wagers[v] = Math.max(0, Math.min(L.maxWager(S.teams[v]), Math.round(+el.value) || 0)); el.value = S.final.wagers[v]; save(); break;
    case 'upload': { const f = el.files[0]; if (!f) return; try { const b = await createImageBitmap(f); setPhoto(v, b, b.width, b.height, false); } catch { toast('That image could not be read. Try a JPG or PNG (iPhone HEIC often fails).'); } }
  }
});
document.addEventListener('dragstart', e => { const c = e.target.closest?.('[data-pid]'); if (c) e.dataTransfer.setData('text/plain', c.dataset.pid); });
document.addEventListener('dragover', e => { const t = e.target.closest?.('[data-team]'); if (t) { e.preventDefault(); t.classList.add('over'); } });
document.addEventListener('dragleave', e => e.target.closest?.('[data-team]')?.classList.remove('over'));
document.addEventListener('drop', e => { const t = e.target.closest?.('[data-team]'), id = e.dataTransfer.getData('text/plain'); if (t && P(id)) { e.preventDefault(); moveTeam(id, t.dataset.team); } });
document.addEventListener('keydown', e => { if (!rv || dlg.open || !$('#stage').hidden || /INPUT|SELECT/.test(document.activeElement.tagName)) return; const a = { ArrowRight: 'rvyes', ArrowLeft: 'rvno', ArrowUp: 'rvprev', ArrowDown: 'rvskip' }[e.code]; if (a && (rv.i < rv.list.length || a === 'rvprev')) { e.preventDefault(); if (!e.repeat) A[a](); } else if (e.code === 'KeyT' && C(rv.list[rv.i])?.tv) tryTV(rv.list[rv.i]); });
document.addEventListener('keydown', e => { if (e.code === 'Space' && !rv && !dlg.open && $('#stage').hidden && !/INPUT|TEXTAREA|SELECT|BUTTON/.test(document.activeElement.tagName) && $('[data-act=roll]')) { e.preventDefault(); A.roll(); } });
voice.onVoices(() => { if (S.phase === 'setup' && !/INPUT|SELECT/.test(document.activeElement.tagName)) render(); });
rebuild(); render(); let rung = false;
startCountdown({ tone: (...a) => tone(...a), onZero: () => { if (!rung) { rung = true; say(line('zero'), true); dj.cue('midnight'); } board.fireworks(60); board.confetti(); sfx.win(); sfx.cheer(); }, onSoon: first => { if (dlg.open) dlg.close(); if (first) say(line('soon'), true); } });
if (read('mo-remote', false)) phone.set(true);
