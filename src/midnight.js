// New Year's Eve mode. Until the host picks, it is on for December 31 and January 1 only.
const saved = () => { try { return JSON.parse(localStorage.getItem('mo-nye')); } catch { return null; } };
export const isNye = d => d.getMonth() === 11 && d.getDate() === 31 || d.getMonth() === 0 && d.getDate() === 1;
export const nye = { on: saved() ?? isNye(new Date()) };
// The real thing: a clock on the board, a one-minute warning, and a full-screen countdown to the new year.
export function startCountdown({ tone, onZero, onSoon }) {
  const now = new Date(), year = now.getFullYear() + 1, target = new Date(year, 0, 1).getTime();
  if (target - now > 36 * 3600e3) return; // only on the night itself
  const el = document.createElement('div'); el.id = 'nye'; el.hidden = true; document.body.append(el); let prev = null, done = false;
  const block = e => { if (!el.hidden && el.className === 'full') { e.stopPropagation(); e.preventDefault(); } }; addEventListener('keydown', block, true);
  el.addEventListener('click', e => { if (e.target.closest('button')) { el.hidden = true; } });
  setInterval(() => {
    const left = Math.ceil((target - Date.now()) / 1000), c = document.querySelector('#clock');
    if (!nye.on) { if (c) c.textContent = ''; if (left > -20) el.hidden = true; return; }
    if (c) { const t = left > 0 ? `${Math.floor(left / 3600)}:${String(Math.floor(left / 60) % 60).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}` : `Happy ${year}`; const h = left > 0 ? `<b>${t}</b> to midnight` : `<b>${t}</b>`; if (c.innerHTML !== h) c.innerHTML = h; c.classList.toggle('hot', left > 0 && left < 600); }
    if (left === prev) return; prev = left; if (left < -20 || done) return;
    if (left <= 60 && left > 20) { if (el.hidden) { onSoon(true); tone(880, 0, .4); tone(1175, .2, .5); } el.hidden = false; el.className = 'soon'; el.innerHTML = `<b>${left}</b> seconds to midnight. Everyone grab a drink!`; }
    else if (left <= 20 && left > 0) { if (el.className !== 'full') onSoon(); el.hidden = false; el.className = 'full'; el.innerHTML = `<p>${left > 10 ? 'Get ready' : 'Count it down!'}</p><div class="n ${left <= 10 ? 'big' : ''}">${left}</div>`; tone(left <= 10 ? 660 : 440, 0, .15, 'square', .12); }
    else if (left <= 0) { done = true; onSoon(); el.hidden = false; el.className = 'full hny'; el.innerHTML = `<p>Happy New Year</p><div class="n big">${year}</div><button class="go">Back to the party</button>`; onZero(); setTimeout(onZero, 9000); }
  }, 100);
}
