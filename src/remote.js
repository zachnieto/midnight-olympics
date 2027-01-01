// Phone remote: tells phone-remote.pl which buttons are on screen and presses the ones the phone taps.
const URL_ = 'http://127.0.0.1:8765/game', $ = q => document.querySelector(q);
const SKIP = ['host', 'evid', 'reel', 'photo', 'full'], MINOR = ['undo', 'res:{"void":1}', 'reroll', 'repick', 'refinal', 'end', 'close', 'again'];
export function remote({ info, mute, person, onStatus }) {
  let on = false, rev = Date.now(), sent = '', els = [], up = null, timer, joins = [];
  const seen = b => !b.disabled && b.getClientRects().length > 0;
  function look() { // topmost screen wins, like it does on the TV
    const dlg = $('#dlg'), stage = $('#stage'), g = info(); let root = null, h = g.h, d = g.d, sel = 'button';
    if (dlg.open) { if ($('#dlg [data-act=yes]')) { root = dlg; h = $('#dlg p')?.textContent ?? 'Are you sure?'; d = ''; } else { root = dlg; sel = 'header [data-act=close]'; h = 'A menu is open on the computer'; d = 'Finish there, or close it.'; } }
    else if ($('#cans')) { root = $('#cans'); h = 'Tall Boy Roulette'; d = ''; sel = 'button[data-cn]:not([data-cn^=t])'; }
    else if ($('#draft')) { root = $('#draft'); h = 'The draw'; d = ''; }
    else if (!$('#review').hidden) { h = 'Reviewing cards on the computer'; d = ''; }
    else if (!stage.hidden) { root = stage; h = g.h; d = stage.querySelector('input, canvas') ? 'This part needs the computer.' : ''; }
    else if ($('#overlay').childElementCount) root = $('#overlay');
    else if (g.play) { root = $('#app'); sel = '[data-act=roll], [data-act=fork], [data-act=undo]'; }
    const list = root ? [...root.querySelectorAll(sel)].filter(b => seen(b) && !SKIP.includes(b.dataset.act)).slice(0, 24) : [];
    const b = list.map((e, i) => { const c = e.cloneNode(true), sm = c.querySelector('small'), k = e.dataset.act ?? e.dataset.tv ?? e.dataset.cn ?? e.dataset.dr; c.querySelectorAll('small, kbd').forEach(x => x.remove()); const big = /\b(go|pri)\b/.test(e.className), x = !big && (MINOR.includes(k) || MINOR.includes(k + ':' + e.dataset.v));
      return { i, t: c.textContent.trim(), s: sm?.textContent.trim(), m: big || undefined, x: x || undefined, c: e.style.getPropertyValue('--c').trim() || undefined }; });
    return { list, v: { s: g.s, teams: g.teams, p: g.p, setup: !g.play && !root && $('#review').hidden, k: g.k, ic: $('#cans') ? '🍺' : g.ic, h, d: d || (list.length || !g.play ? '' : 'Hang on...'), b: [...b, { i: 'mute', t: g.muted ? 'Sound is off' : 'Sound is on', x: 1 }] } };
  }
  const view = () => { const { list, v } = look(), t = JSON.stringify(v); if (t !== sent) { sent = t; rev++; } els = list; return { r: rev, ...v }; };
  async function beat() {
    let next = 250;
    try {
      const r = await fetch(URL_, { method: 'POST', body: JSON.stringify(view()), signal: AbortSignal.timeout(4000) }); if (!r.ok) throw 0; const taps = await r.json(); if (up !== true) onStatus(up = true);
      for (const t of taps) { if (t.startsWith('p:')) { try { joins.push(JSON.parse(decodeURIComponent(atob(t.slice(2))))); } catch { /* not ours */ } continue; } const [rv, i] = t.split('-'); if (i === 'mute') { mute(); continue; } view(); if (+rv === rev) els[+i]?.click(); } // a tap for a screen that is already gone does nothing
      while (joins.length && person(joins[0])) joins.shift(); // waits while pieces are moving
    } catch { if (up !== false) onStatus(up = false); next = 3000; }
    if (on) timer = setTimeout(beat, next);
  }
  return { get on() { return on; }, get up() { return !!up; }, set(v) { if (v === on) return; on = v; clearTimeout(timer); up = null; if (on) beat(); } };
}
