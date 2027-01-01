// The draw: names come out one at a time and each lands on a team. Teams are already decided and saved, so this is pure show.
import { shuffle, pick, NAMES, COLORS } from './logic.js';
const QUIPS = ['{n}. {t} team. My condolences.', '{n} goes to {t} team. They looked so happy before.', '{t} team gets {n}. No refunds.', '{n}, {t} team. I had nothing to do with this.', '{t} team, please welcome {n}. Try to look pleased.'];
// Rounds of one per team, so no team fills up early and the last names still matter.
export function drawOrder(players, k) {
  const teams = Array.from({ length: k }, (_, t) => shuffle(players.filter(p => p.team === t))), out = [];
  for (let r = 0; teams.some(t => t[r]); r++) out.push(...shuffle(teams.map(t => t[r]).filter(Boolean)));
  return out;
}
export function draft({ players, k, face, esc, tone, say, sfx }) {
  return new Promise(done => {
    const el = document.createElement('div'), order = drawOrder(players, k), left = shuffle(players), got = Array.from({ length: k }, () => []), size = got.map((_, t) => players.filter(p => p.team === t).length); let skip = false, hurry = null, over = false;
    el.id = 'draft'; document.activeElement?.blur(); document.body.append(el); const px = n => Math.round(innerWidth * n / 100), $ = q => el.querySelector(q);
    const wait = ms => skip ? Promise.resolve() : new Promise(r => { const t = setTimeout(r, ms); hurry = () => { clearTimeout(t); r(); }; });
    el.innerHTML = `<h2>The draw</h2><div class="dmid"></div><div class="dpool">${left.map(p => `<div data-p="${p.id}">${face(p, px(3.6))}</div>`).join('')}</div><div class="dteams" style="--k:${k}">${got.map((_, t) => `<div class="dt" style="--c:${COLORS[t]}"><h3>${NAMES[t]}</h3><div>${'<span class="slot"></span>'.repeat(size[t])}</div></div>`).join('')}</div><div class="row"><button data-dr="skip">Skip to the teams</button></div>`;
    const cols = [...el.querySelectorAll('.dt')], mid = $('.dmid'), light = (list, on) => list.forEach(x => x.classList.toggle('lit', x === on));
    const seat = (p, slam) => { const s = cols[p.team].querySelector('.slot'); s.outerHTML = `<div class="seat ${slam ? 'slam' : ''}">${face(p, px(3), COLORS[p.team])}<b>${esc(p.name)}</b></div>`; got[p.team].push(p); $(`[data-p="${p.id}"]`).remove(); };
    // lights hop around a list, slowing down, and stop on the target
    const spin = async (list, target, steps, from, to, f) => { let last; for (let i = 0; i < steps && !skip; i++) { const o = list.filter(x => x !== last && (i < steps - 2 || x !== target)); last = i === steps - 1 ? target : pick(o.length ? o : list); light(list, last); tone(f + i * 12, 0, .05, 'square', .06); await wait(from + (to - from) * (i / steps) ** 2); } };
    const key = e => { if (over) return; if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) hurry?.(); } else if (e.code === 'Escape') { skip = true; hurry?.(); } e.stopPropagation(); };
    const close = v => { removeEventListener('keydown', key, true); el.remove(); done(v); };
    addEventListener('keydown', key, true); el.onclick = e => { const a = e.target.closest('[data-dr]')?.dataset.dr; if (a === 'skip') { skip = true; hurry?.(); } else if (a) close(a); };
    (async () => {
      mid.innerHTML = '<p>Friendships end here.</p>'; say('Time for the draw. Friendships end here.', true); await wait(2600);
      for (const [i, p] of order.entries()) {
        const last = i === order.length - 1, v = last ? 1.35 : i < 2 ? 1 : .6, chips = [...el.querySelectorAll('.dpool>div')], open = cols.filter((_, t) => got[t].length < size[t]);
        if (!skip) { mid.innerHTML = `<p>${last ? 'And finally...' : 'Next up...'}</p>`; if (chips.length > 1) await spin(chips, $(`[data-p="${p.id}"]`), 10, 50 * v, 260 * v, 420); else await wait(900); }
        if (!skip) { mid.innerHTML = `<div class="dwho">${face(p, px(9))}<div><b>${esc(p.name)}</b><p>goes to...</p></div></div>`; tone(760, 0, .2, 'square', .1); await wait(650 * v); }
        if (!skip) { const c = cols[p.team]; await spin(open.length > 1 ? open : cols, c, 13, 60 * v, 420 * v, 260); await wait(250 * v); }
        if (!skip) { mid.querySelector('p').innerHTML = `<span style="color:${COLORS[p.team]}">${NAMES[p.team]}!</span>`; [523, 784].forEach((f, j) => tone(f, j * .08, .3)); tone(90, 0, .3, 'sawtooth', .2); say((i % 3 === 1 || last ? pick(QUIPS) : '{n}. {t} team.').replace('{n}', p.name).replace('{t}', NAMES[p.team]), true); }
        seat(p, !skip); await wait(1150 * v); light(cols);
      }
      over = true; removeEventListener('keydown', key, true); $('.dpool').remove(); mid.innerHTML = '<div class="dset">Teams are set</div>'; say('Teams are set. Complaints will be ignored.', true); sfx.win(); sfx.cheer();
      el.querySelector('.row').innerHTML = '<button data-dr="ok" class="go">Looks good</button><button data-dr="again">Draw again</button>'; $('[data-dr=ok]').focus();
    })();
  });
}
