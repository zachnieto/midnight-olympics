// Full-screen TV mini games. runTV(kind, ctx) shows the stage and resolves with the score (or null).
import { shuffle } from './logic.js';
import { games, INFO2, SONGS } from './games.js';
import { viral, INFO3 } from './viral.js';
import { shows, INFO4 } from './shows.js';
import { say, hush } from './voice.js';
import { dj } from './spotify.js';
const W = s => s.split('|');
export const DECKS = {
  words: W('Hangover|Uber driver|Hot tub|Karaoke|Roommate|Tax return|Vegas|Situationship|Costco|Tequila|Wedding DJ|Gym selfie|Speeding ticket|Bachelor party|Air fryer|IKEA|Therapist|Group chat|Dentist|Chipotle|Mechanical bull|Landlord|Walk of shame|Bouncer|Pickleball|Flight attendant|Edible|Sunburn|Mullet|Best man|Open bar|Hinge|Jury duty|Stripper pole|Skinny dipping|Food poisoning|Lifeguard|Magician|Spray tan|Chicken wings|Mosh pit|Escape room|Personal trainer|Porta potty|Ghosting|Baby shower|Fake ID|Cruise ship|Sugar daddy|Beer belly|Toupee|Love handles|Waterbed|Parole officer|Cowboy|Nude beach|Haunted house|Bidet|Speedo|Timeshare'),
  people: W('Shrek|Taylor Swift|Gordon Ramsay|Santa Claus|Batman|Kim Kardashian|The Rock|Beyoncé|Dracula|Mr. Bean|Snoop Dogg|Barbie|Spider-Man|Paris Hilton|Darth Vader|Guy Fieri|Michael Jackson|Harry Potter|Lady Gaga|Kanye West|James Bond|Dora the Explorer|Elvis|Cookie Monster|Britney Spears|Homer Simpson|Danny DeVito|Voldemort|Oprah|SpongeBob|Pitbull|Mike Tyson|Cleopatra|The Grinch|Joe Exotic|Borat|Dolly Parton|Tarzan|Jack Sparrow|Bigfoot'),
  act: W('Walking in on your parents|Sneaking out after a hookup|Getting a wax|Peeing in the ocean|Being too drunk to find your keys|A terrible lap dance|Sending a text to the wrong person|Clogging a toilet at a party|Putting on skinny jeans|A proctologist|Giving birth|Getting kicked out of a club|Fighting a goose|Pretending to be sober|Trying to unhook a bra|Bombing at stand-up|A prison visit|Stepping on a Lego|Pole dancing for the first time|A bad massage|Holding in a fart on a date|Getting tased|Milking a cow|Being caught in a lie|Throwing up in a purse|A stage five clinger|Riding a mechanical bull|Seeing your ex at the grocery store'),
  emoji: [['🦁👑', 'The Lion King'], ['🚢🧊💔', 'Titanic'], ['🕷️🧑', 'Spider-Man'], ['👻🚫', 'Ghostbusters'], ['🐟🔍', 'Finding Nemo'], ['🧙‍♂️💍🌋', 'The Lord of the Rings'], ['🦖🏞️', 'Jurassic Park'], ['🤡🎈', 'It'], ['👠👸🕛', 'Cinderella'], ['🐼🥋', 'Kung Fu Panda'], ['🍫🏭', 'Charlie and the Chocolate Factory'], ['🦈🌊', 'Jaws'], ['🎩🐇🕳️', 'Alice in Wonderland'], ['🐀👨‍🍳', 'Ratatouille'], ['👽📞🏠', 'E.T.'], ['🏠🎈👴', 'Up'], ['😴💭🌀', 'Inception'], ['💊🔴🔵', 'The Matrix'], ['🐺💵', 'The Wolf of Wall Street'], ['👰🔪', 'Kill Bill'], ['🐝🎬', 'Bee Movie'], ['❄️👸⛄', 'Frozen'], ['🥊🏛️🏃', 'Rocky'], ['🌙🚶', 'Moonlight'], ['👩👩👠💗💅', 'Mean Girls'], ['🎸🏫', 'School of Rock'], ['🧛🌇❤️🐺', 'Twilight'], ['🚗⚡🕰️', 'Back to the Future'], ['🏴‍☠️🚢', 'Pirates of the Caribbean'], ['🐯🥧🚣', 'Life of Pi'], ['🐅🛁🎰', 'The Hangover'], ['👶💼', 'The Boss Baby']],
  zoom: [['🍕', 'Pizza'], ['🦞', 'Lobster'], ['🧀', 'Cheese'], ['🦒', 'Giraffe'], ['🎳', 'Bowling'], ['🌮', 'Taco'], ['🦩', 'Flamingo'], ['🧨', 'Firecracker'], ['🥨', 'Pretzel'], ['🎸', 'Guitar'], ['🦀', 'Crab'], ['🍍', 'Pineapple'], ['🚒', 'Fire truck'], ['🐙', 'Octopus'], ['🧦', 'Socks'], ['🥑', 'Avocado'], ['🎷', 'Saxophone'], ['🦥', 'Sloth'], ['🪩', 'Disco ball'], ['🌵', 'Cactus'], ['🍔', 'Burger'], ['🐸', 'Frog'], ['🎠', 'Carousel'], ['🦃', 'Turkey'], ['🧻', 'Toilet paper'], ['🍾', 'Champagne'], ['🐢', 'Turtle'], ['🎻', 'Violin']],
  memory: W('🍕|🎸|🐸|🚒|🍌|👑|🧦|🌵|🎳|🦞|🍾|🧻|🚀|🐙|🎩|🥑|🪩|🦩|🔑|🧀|🎷|🍩|⏰|🐢|🌮|🎈|🪓|💍|🍒|📸'),
};
const INK = [['RED', '#ff3d5a'], ['BLUE', '#3f9bff'], ['GREEN', '#35d07f'], ['YELLOW', '#ffe03d'], ['PURPLE', '#b366ff'], ['ORANGE', '#ff8a3d']];
const esc = s => String(s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m]);
const seen = {}; // avoids repeats across the night
const deal = (k, list, min = 8) => { seen[k] ??= new Set(); let l = list.filter(x => !seen[k].has(String(x))); if (l.length < min) { seen[k].clear(); l = list; } return shuffle(l); };

export const TV = { // how the round works, shown before starting
  words: { sec: 60, how: 'Guesser stands under the TV, back to the screen. Team describes. No saying the word.' },
  people: { sec: 60, how: 'Guesser stands under the TV, back to the screen. Team answers yes or no, or does the impression.' },
  act: { sec: 75, how: 'Guesser stands under the TV, back to the screen. The whole team acts it out. No talking.' },
  stroop: { sec: 30, how: 'Say the COLOR of the ink, not the word.' },
  stop: { sec: 0, how: 'Watch the clock disappear. Hit Space at exactly 10 seconds.' },
  emoji: { sec: 0, how: 'Shout the movie. First team to get 3 wins.' },
  zoom: { sec: 0, how: 'It zooms out slowly. Shout what it is. First team to get 3 wins.' },
  who: { sec: 0, how: 'Somebody in this room, slowly coming into focus. Shout the name. First team to get 3 wins.' },
  memory: { sec: 0, how: '10 seconds to memorize. Then teams take turns naming one. Repeat or miss and you are out.' },
  light: { sec: 0, how: 'One runner per team, start at the back wall. Move on green, freeze on red. First to touch the TV stand wins.' },
  race: { how: 'Every team picks a horse. Long shots pay more.', now: true },
  blackjack: { how: 'One hand against the house. Dealer stands on 17.', now: true },
  hilo: { how: 'Higher or lower? Aces are low, ties are safe. Cash out before you get greedy.', now: true },
  slots: { how: 'Two of a kind drinks. Three of a kind pays.', now: true },
  draw: { how: 'Wait for DRAW, then hit Space. Do not flinch.' },
  mash: { how: 'Tap Space as fast as you can for 10 seconds.' },
  ...INFO2, ...INFO3, ...INFO4,
  potato: { sec: 0, how: 'Pass a cup around the room. Name something in the category before you pass. Holding it at the bang? You drink and your team is out.' },
};
export const HORSES = [['Tax Fraud', .32, '2:1', 1], ['Emotional Damage', .24, '3:1', 1], ['Mommy Issues', .18, '5:1', 1], ['Two Beers Deep', .13, '7:1', 2], ['Glue Factory', .08, '12:1', 3], ['Already Limping', .05, '20:1', 3]].map(([name, p, odds, pay]) => ({ name, p, odds, pay }));
export const pickHorse = () => { let x = Math.random(); return Math.max(0, HORSES.findIndex(h => (x -= h.p) < 0)); };
const RANKS = W('A|2|3|4|5|6|7|8|9|10|J|Q|K'), newDeck = () => shuffle(['♠', '♥', '♦', '♣'].flatMap(s => RANKS.map((r, v) => ({ r, s, v }))));
export const handTotal = h => { let t = h.reduce((a, c) => a + (c.r === 'A' ? 11 : +c.r || 10), 0), aces = h.filter(c => c.r === 'A').length; while (t > 21 && aces--) t -= 10; return t; };
const cardUI = c => c ? `<span class="pc ${'♥♦'.includes(c.s) ? 'r' : ''}">${c.r}<i>${c.s}</i></span>` : '<span class="pc back"></span>';
const POTATO = W('Beers|Reasons to get dumped|Things in a strip club|Pizza toppings|Cocktails|Bad first date spots|Taylor Swift songs|Things you hide from your parents|Fast food chains|Excuses for being late|Cartoon characters|Things you should not say at a funeral|Countries in Europe|Bad tattoos|Sex shop items|NBA teams');

const HERO = { words: '🗣️', people: '🌟', act: '🎭', stroop: '🌈', stop: '⏱️', emoji: '🤔', zoom: '🔍', who: '🕵️', memory: '🧠', light: '🚦', potato: '💣', race: '🏇', blackjack: '🃏', hilo: '🎴', slots: '🎰', draw: '🤠', mash: '👊', hum: '🎵', closest: '🎯', split: '⚖️', pitch: '🦈', alibi: '🚨', lie: '🤥', simon: '🫡', pose: '🕺', wheel: '🎡', plinko: '🪙', cups: '🥤', frank: '🧟', ppp: '🍝', pop: '🍾', dive: '🤿', geo: '🌍', circle: '⭕', sketch: '🎨', sort: '🧩', survey: '📋', price: '💸', year: '📆', lyric: '🎤', tune: '🎧' };
const THEME = { race: 'turf', blackjack: 'felt', hilo: 'felt', slots: 'velvet', wheel: 'velvet', plinko: 'arcade', cups: 'velvet', emoji: 'cinema', zoom: 'cinema', who: 'cinema', memory: 'cinema', stroop: 'arcade', stop: 'arcade', draw: 'arcade', mash: 'arcade', lie: 'arcade', potato: 'danger', light: 'arcade', frank: 'cinema', ppp: 'arcade', pop: 'velvet', dive: 'deep', geo: 'cinema', circle: 'arcade', sketch: 'burst', sort: 'cinema', survey: 'show', price: 'show shop', year: 'desk', lyric: 'burst gig', tune: 'show studio' };
export function runTV(kind, { players, photos, extra, tone, teams, turn, title = '' }) {
  const el = document.querySelector('#stage'), info = TV[kind]; let live = true, timers = [], onKey = () => {}, score = null;
  const me = teams[turn], pay = (msg, fn) => ({ msg, deltas: teams.map((t, i) => fn(i) || 0) });
  const later = (f, ms) => timers.push(setTimeout(() => live && f(), ms)), every = (f, ms) => { const i = setInterval(() => live && f(), ms); timers.push(i); return i; };
  const ui = (main, foot = '', top = '') => { el.innerHTML = `<div class="set" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div class="stop">${top || `<span class="ttl">${esc(title)}</span>`}</div><div class="smain">${main}</div><div class="sfoot">${foot}<button data-tv="end">End round</button></div>`; };
  const b = (k, t, key) => `<button data-tv="${k}" class="${k === 'yes' ? 'go' : ''}">${t}${key ? ` <kbd>${key}</kbd>` : ''}</button>`;
  el.hidden = false; const base = THEME[kind] ?? 'burst'; el.className = base; el.style.setProperty('--team', teams[turn].color);
  return new Promise(done => {
    const end = v => { if (!live) return; live = false; timers.forEach(t => { clearTimeout(t); clearInterval(t); }); removeEventListener('keydown', key, true); el.onclick = null; el.hidden = true; el.innerHTML = ''; hush(); if (['lyric', 'tune'].includes(kind)) dj.back(); done(v); };
    const act = k => k === 'end' ? end(score) : onKey(k);
    const key = e => { if (e.target.tagName === 'INPUT' && e.code !== 'Enter' && e.code !== 'Escape') return; const k = { Space: 'yes', ArrowRight: 'pass', Enter: 'yes', Escape: 'end' }[e.code]; if (k) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) act(k); } };
    addEventListener('keydown', key, true); el.onclick = e => { const x = e.target.closest('[data-tv]'); if (x) { x.blur(); act(x.dataset.tv); } };
    const over = (big, small) => { onKey = k => k === 'yes' && end(score); tone(980, 0, .3, 'square', .12); ui(`<div class="big">${big}</div><p>${small}</p>`, b('yes', 'Continue', 'Space')); };
    const count = go => { let n = 3; onKey = () => {}; const f = () => { if (!n) return go(); ui(`<div class="big num">${n}</div>`); tone(520, 0, .12); n--; later(f, 800); }; f(); };
    const clockRun = (sec, fin, solo) => { const t1 = Date.now() + sec * 1000; let prev; const id = every(() => { const n = Math.max(0, Math.ceil((t1 - Date.now()) / 1000)); if (n === prev) return; prev = n; const c = el.querySelector('.clk'); if (c) c.textContent = n; if (n && n <= 5) tone(880, 0, .05, 'square', .06); if (!n) { solo ? clearInterval(id) : timers.forEach(clearInterval); fin(); } }, 100); const left = () => prev ?? sec; left.stop = () => clearInterval(id); return left; };

    const GAMES = {
      guess() {
        const list = kind === 'words' ? [...DECKS.words, ...extra] : kind === 'hum' ? SONGS : kind === 'people' ? [...DECKS.people, ...players.map(p => p.name)] : DECKS.act;
        const q = deal(kind, list); let i = 0;
        const left = clockRun(info.sec, () => over(`${score} right`, 'Time!'));
        const show = () => { const w = q[i++ % q.length]; seen[kind].add(w); ui(`<div class="big" style="font-size:${w.length > 16 ? 9 : 13}vw">${esc(w)}</div>`, b('yes', 'Got it', 'Space') + b('pass', 'Pass', '→'), `<span class="clk">${left()}</span><span>${score} right</span>`); };
        onKey = k => { if (k === 'yes') { score++; tone(784, 0, .15); } else tone(240, 0, .12); show(); }; show();
      },
      stroop() {
        const left = clockRun(info.sec, () => over(`${score} right`, 'Time!')); let last;
        const show = () => { let w, c; do { [w, c] = shuffle(INK); } while (w[0] + c[0] === last); last = w[0] + c[0]; ui(`<div class="big" style="color:${c[1]}">${w[0]}</div>`, b('yes', 'Right', 'Space') + b('pass', 'Wrong', '→'), `<span class="clk">${left()}</span><span>${score} right</span>`); };
        onKey = k => { if (k === 'yes') { score++; tone(784, 0, .1); } else tone(200, 0, .15, 'square'); show(); }; show();
      },
      stop() {
        const t0 = performance.now(); ui('<div class="big num" id="sw">0.00</div>', b('yes', 'STOP', 'Space'));
        const i = every(() => { const s = (performance.now() - t0) / 1000, d = el.querySelector('#sw'); if (d) d.textContent = s < 3 ? s.toFixed(2) : '?'; if (s >= 3) clearInterval(i); }, 40);
        onKey = k => { if (k !== 'yes') return; const s = (performance.now() - t0) / 1000, off = Math.abs(s - 10); score = off <= .5 ? 1 : 0; over(s.toFixed(2), off <= .5 ? `Off by ${off.toFixed(2)}. That counts.` : `Off by ${off.toFixed(2)}. You needed half a second.`); };
      },
      reveal() {
        const src = kind === 'emoji' ? DECKS.emoji : kind === 'zoom' ? DECKS.zoom : players.filter(p => photos[p.id]).map(p => [p.id, p.name]);
        const q = deal(kind, src); let i = 0;
        const next = () => {
          if (i >= q.length || i >= 9) return over('That\'s all', 'Most points wins.');
          const [a, ans] = q[i++]; seen[kind].add(String([a, ans])); let shown = false;
          const vis = kind === 'who' ? '<canvas id="pix" width="240" height="240"></canvas>' : kind === 'zoom' ? `<div class="zoom"><span>${a}</span></div>` : `<div class="big emo">${a}</div>`;
          const paint = tag => ui(vis + (tag ? `<div class="ans">${esc(ans)}</div>` : ''), b('yes', tag ? 'Next one' : 'Show answer', 'Space'), `<span>Round ${i}</span>`); paint(false);
          if (kind === 'who') { const im = new Image(); im.onload = () => { let n = 4; const small = document.createElement('canvas'); const draw = m => { const c = el.querySelector('#pix'); if (!c) return; small.width = small.height = m; small.getContext('2d').drawImage(im, 0, 0, m, m); const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(small, 0, 0, 240, 240); }; draw(n); const t = every(() => { if (shown) return clearInterval(t); n = Math.min(60, n + 1); draw(n); }, 700); im.full = () => draw(240); }; im.src = photos[a]; onKey = k => { if (k !== 'yes') return; if (shown) return next(); shown = true; paint(true); im.full?.(); tone(784, 0, .2); }; return; }
          onKey = k => { if (k !== 'yes') return; if (shown) return next(); shown = true; paint(true); el.querySelector('.zoom')?.classList.add('done'); tone(784, 0, .2); };
        }; next();
      },
      memory() {
        const set = shuffle(DECKS.memory).slice(0, 14), grid = `<div class="grid">${set.map(x => `<span>${x}</span>`).join('')}</div>`; ui(grid, '', '<span class="clk">10</span>');
        clockRun(10, () => { onKey = k => k === 'yes' && (ui(grid, b('yes', 'Continue', 'Space')), onKey = j => j === 'yes' && end(0)); ui('<div class="big">Go!</div><p>Take turns naming one. 14 to find.</p>', b('yes', 'Show them again', 'Space')); });
      },
      light() {
        let green = false; const flip = () => { green = !green; el.className = base + ' ' + (green ? 'grn' : 'red'); ui(`<div class="big">${green ? 'GO' : 'FREEZE'}</div>`, b('yes', 'We have a winner', 'Space')); tone(green ? 700 : 180, 0, .35, 'square', .14); later(flip, green ? 900 + Math.random() * 2600 : 1500 + Math.random() * 2200); };
        onKey = k => k === 'yes' && end(1); flip();
      },
      potato() {
        const cat = deal('potato', POTATO)[0]; seen.potato.add(cat); const boom = 18000 + Math.random() * 32000, t0 = Date.now(); ui(`<div class="bomb">💣</div><p>Name...</p><div class="big mid">${esc(cat)}</div>`);
        const tick = () => { const k = (Date.now() - t0) / boom; if (k >= 1) { el.className = base + ' red'; [0, .1, .2].forEach(t => tone(90, t, .5, 'sawtooth', .25)); onKey = j => { if (j === 'yes') { el.className = base; timers.forEach(clearTimeout); count(GAMES.potato); } }; ui('<div class="big">BOOM</div><p>Holding the cup? Drink. Your team is out.</p>', b('yes', 'Next round', 'Space')); return; } tone(600, 0, .04, 'square', .07); const bm = el.querySelector('.bomb'); if (bm) bm.style.setProperty('--k', k); later(tick, 650 - 380 * k); }; tick();
      },
      race() {
        const picks = teams.map(() => null), ok = teams.map((_, i) => players.some(p => p.team === i));
        const bet = () => { const t = teams.findIndex((_, i) => ok[i] && picks[i] == null); if (t < 0) return run();
          ui(`<p><b style="color:${teams[t].color}">${teams[t].name}</b>, pick your horse</p><div class="horses">${HORSES.map((h, i) => `<button data-tv="h${i}">${h.name}<small>${h.odds}, pays ${h.pay} medal${h.pay > 1 ? 's' : ''}</small></button>`).join('')}</div>`);
          onKey = k => { if (k[0] === 'h') { picks[t] = +k.slice(1); tone(660, 0, .1); bet(); } }; };
        const run = () => { onKey = () => {}; const win = pickHorse(), ms = 14000, fin = HORSES.map((_, i) => i === win ? 1 : .8 + Math.random() * .16), ph = HORSES.map(() => [Math.random() * 6, 2 + Math.random() * 2, .1 + Math.random() * .16]), t0 = performance.now();
          ui(`<div class="crowd">${'👏🥳🙌😱🍻🤑📣🥳👏😭🙌🍾🤑😱👏🥳'.repeat(2)}</div><div class="track">${HORSES.map((h, i) => `<div class="ln"><div class="lane"><span class="hn">${i + 1}. ${h.name}</span><span class="hs"><b>🏇</b>${teams.map((t, j) => picks[j] === i ? `<i style="background:${t.color}">${t.name}</i>` : '').join('')}</span></div></div>`).join('')}</div>`);
          const hs = [...el.querySelectorAll('.hs')]; let n = 0;
          const i = every(() => { const k = Math.min(1, (performance.now() - t0) / ms); hs.forEach((h, j) => { const [a, f, m] = ph[j], x = Math.max(0, fin[j] * k + m * Math.sin(a + k * f * Math.PI) * k * (1 - k) * 2); h.style.left = Math.min(1, x) * 93 + '%'; }); if (n++ % 4 === 0) tone(150 + (n % 8) * 15, 0, .04, 'square', .05);
            if (k >= 1) { clearInterval(i); const H = HORSES[win], ws = teams.filter((_, j) => picks[j] === win); score = pay(`${H.name} wins. ${ws.length ? ws.map(t => t.name).join(' and ') + ` collect${ws.length > 1 ? '' : 's'} ${H.pay} medal${H.pay > 1 ? 's' : ''}. Everyone else sips.` : 'Nobody picked it. Everybody sips.'}`, j => picks[j] === win ? H.pay : 0); later(() => over(`<span style="font-size:9vw">${H.name}</span>`, score.msg), 1500); } }, 50); };
        bet();
      },
      blackjack() {
        const broke = !me.medals, max = Math.max(1, Math.min(2, me.medals)); let d = newDeck(), you, house, stake;
        ui(`<p><b style="color:${me.color}">${me.name}</b>${broke ? ' is broke. The house is staking you 1 medal.' : `, how much? You have ${me.medals}.`}</p>`, Array.from({ length: max }, (_, i) => b('b' + (i + 1), `Bet ${i + 1}`)).join(''));
        const table = hide => `<div class="bj"><p>House ${hide ? '' : handTotal(house)}</p><div>${house.map((c, i) => cardUI(hide && i ? null : c)).join('')}</div><p style="color:${me.color}">${me.name} ${handTotal(you)}</p><div>${you.map(cardUI).join('')}</div></div>`;
        const settle = (delta, msg) => { if (broke) delta = Math.max(0, delta); score = pay(`${msg} ${delta > 0 ? `${me.name} wins ${delta}.` : delta < 0 ? `${me.name} loses ${-delta} and sips.` : msg.startsWith('Push') ? 'Nobody wins.' : `${me.name} sips.`}`, i => i === turn ? delta : 0); onKey = k => k === 'yes' && end(score); ui(table(false) + `<div class="ans">${score.msg}</div>`, b('yes', 'Continue', 'Space')); tone(delta > 0 ? 784 : 200, 0, .3); };
        const dealer = () => { onKey = () => {}; ui(table(false)); if (handTotal(house) < 17) return later(() => { house.push(d.pop()); tone(400, 0, .06); dealer(); }, 900); later(() => { const y = handTotal(you), h = handTotal(house); h > 21 ? settle(stake, 'House busts!') : y > h ? settle(stake, 'You beat the house!') : y < h ? settle(-stake, 'House wins.') : settle(0, 'Push.'); }, 900); };
        const turnUI = () => { ui(table(true), b('hit', 'Hit', '→') + b('yes', 'Stand', 'Space')); onKey = k => { if (k === 'hit' || k === 'pass') { you.push(d.pop()); tone(500, 0, .06); const t = handTotal(you); t > 21 ? settle(-stake, 'Bust.') : t === 21 ? dealer() : turnUI(); } else if (k === 'yes') dealer(); }; };
        onKey = k => { if (k[0] !== 'b') return; stake = +k[1]; you = [d.pop(), d.pop()]; house = [d.pop(), d.pop()]; if (handTotal(you) === 21) return handTotal(house) === 21 ? settle(0, 'Push.') : settle(stake + 1, 'Blackjack!'); turnUI(); };
      },
      hilo() {
        const d = newDeck(); let cur = d.pop(), pot = 0;
        const cash = () => { score = pay(pot ? `${me.name} walks away with ${pot} medal${pot > 1 ? 's' : ''}.` : `${me.name} walks away with nothing.`, i => i === turn ? pot : 0); over(pot, score.msg); };
        const show = () => { ui(`<div class="bj">${cardUI(cur)}</div>`, b('hi', 'Higher') + b('lo', 'Lower') + (pot ? b('cash', `Cash out ${pot}`) : ''), `<span>Pot: ${pot}</span>`);
          onKey = k => { if (k === 'cash') return cash(); if (k !== 'hi' && k !== 'lo') return; const n = d.pop(), good = n.v === cur.v || (k === 'hi') === (n.v > cur.v); cur = n;
            if (!good) { score = pay(`Wrong. ${me.name} loses the pot and sips.`, () => 0); onKey = j => j === 'yes' && end(score); tone(180, 0, .4, 'square'); return ui(`<div class="bj">${cardUI(cur)}</div><div class="ans">${score.msg}</div>`, b('yes', 'Continue', 'Space')); }
            pot++; tone(600 + pot * 120, 0, .2); pot >= 3 ? cash() : show(); }; }; show();
      },
      slots() {
        const pool = shuffle(players).slice(0, 5), f = p => `<div class="reel">${photos[p.id] ? `<img src="${photos[p.id]}" alt="">` : `<b>${esc(p.name[0])}</b>`}<span>${esc(p.name)}</span></div>`, rnd = () => pool[Math.floor(Math.random() * pool.length)];
        const fin = [rnd(), rnd(), rnd()]; onKey = () => {}; let n = 0;
        const i = every(() => { n++; const stop = [14, 22, 32]; ui(`<div class="reels">${fin.map((p, j) => f(n >= stop[j] ? p : rnd())).join('')}</div>`); tone(300 + (n % 5) * 60, 0, .04, 'square', .05);
          if (n < 33) return; clearInterval(i); const c = fin.map(p => fin.filter(q => q === p).length), m = Math.max(...c), who = fin[c.indexOf(m)];
          score = pay(m === 3 ? `JACKPOT! ${me.name} wins 2 medals.` : m === 2 ? `Two of a kind. ${who.name} drinks.` : `No match. ${me.name} sips.`, i => i === turn && m === 3 ? 2 : 0);
          onKey = k => k === 'yes' && end(score); ui(`<div class="reels">${fin.map(f).join('')}</div><div class="ans">${esc(score.msg)}</div>`, b('yes', 'Continue', 'Space')); tone(m === 3 ? 1000 : 300, 0, .4); }, 90);
      },
      draw() {
        let on = 0; const fin = (ok, big, why) => { timers.forEach(clearTimeout); el.className = base; score = ok ? 1 : 0; over(big, why); };
        ui('<div class="big">WAIT</div>'); el.className = base + ' red'; onKey = k => k === 'yes' && fin(false, 'Too early', 'You flinched.');
        later(() => { on = performance.now(); el.className = base + ' grn'; tone(900, 0, .2, 'square', .15); ui('<div class="big">DRAW</div>'); onKey = k => { if (k !== 'yes') return; const s = (performance.now() - on) / 1000; fin(s < .35, s.toFixed(3), s < .35 ? 'Fast enough.' : 'Too slow. You needed 0.350.'); }; }, 2000 + Math.random() * 5000);
      },
      mash() {
        const left = clockRun(10, () => { onKey = () => {}; ui(`<div class="big num">${score}</div><p>taps</p>`); later(() => over(score, 'taps'), 1500); }); // pause so leftover taps don't skip the result
        const show = () => ui(`<div class="big num">${score}</div>`, '', `<span class="clk">${left()}</span>`); onKey = k => { if (k === 'yes') { score++; show(); } }; show();
      },
    };
    const stage = { el, ui, b, later, every, over, end, tone, deal, seen, esc, say, dj, me, teams, turn, players, photos, pay, key: f => { onKey = f; }, set: v => { score = v; }, value: () => score, clock: (s, f) => { const t = clockRun(s, f, true); return t; } }; Object.assign(GAMES, games(stage), viral(stage), shows(stage));
    const G = GAMES[{ hum: 'guess', words: 'guess', people: 'guess', act: 'guess', emoji: 'reveal', zoom: 'reveal', who: 'reveal' }[kind] ?? kind];
    onKey = k => { if (k !== 'yes') return; hush(); if (typeof score !== 'number' && !info.now) score = 0; info.now ? G() : count(G); };
    ui(`<div class="hero ${title.length > 22 ? "sm" : ""}">${HERO[kind] ?? '📺'}</div><div class="big mid">${esc(title)}</div><p style="max-width:36ch;font-size:3.2vw">${info.how}</p>`, b('yes', 'Start', 'Space')); say(info.how, true);
  });
}
