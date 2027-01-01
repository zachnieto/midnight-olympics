// Optional: lets the game borrow the host's own Spotify Premium playback, then hand it back.
// Sign-in is PKCE with no server: Spotify sends the browser to a dead 127.0.0.1 page and the host pastes that address back.
export const REDIRECT = 'http://127.0.0.1:8888/callback';
const get = k => { try { return JSON.parse(localStorage.getItem('mo-sp-' + k)); } catch { return null; } }, put = (k, v) => { try { v == null ? localStorage.removeItem('mo-sp-' + k) : localStorage.setItem('mo-sp-' + k, JSON.stringify(v)); } catch { /* storage blocked */ } };
export const MOMENTS = { // big: also plays in "big moments" mode
  event: { big: 1, s: 'Eye of the Tiger~Survivor' }, casino: { s: 'Viva Las Vegas~Elvis Presley' }, dare: { s: 'Pony~Ginuwine' }, solo: { s: 'Lose Yourself~Eminem' }, all: { big: 1, s: 'Get Ready for This~2 Unlimited' }, chaos: { s: 'Jump Around~House of Pain' }, vault: { big: 1, s: 'Bad Guy~Billie Eilish' }, group: { s: 'We Like to Party~Vengaboys' },
  final: { big: 1, s: 'The Final Countdown~Europe', sec: 40 }, over: { big: 1, s: 'We Are the Champions~Queen', at: .16, sec: 45 }, midnight: { big: 1, s: 'Auld Lang Syne~Guy Lombardo', sec: 60 },
};
let warn = () => {}, busyUntil = 0, saved = null, gen = 0, timer, mode = get('mode') ?? 'big';
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, ''), rnd = n => b64(crypto.getRandomValues(new Uint8Array(n)));
async function token(body) {
  const r = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', body: new URLSearchParams({ client_id: get('id'), ...body }) }), j = await r.json().catch(() => ({}));
  if (!r.ok) { if (j.error === 'invalid_grant' && body.grant_type === 'refresh_token') put('tok', null); throw Error(j.error_description || j.error || 'Spotify said no (' + r.status + ')'); }
  put('tok', { a: j.access_token, r: j.refresh_token ?? get('tok')?.r, x: Date.now() + (j.expires_in - 60) * 1000 });
}
let refreshing;
async function api(path, { method = 'GET', body } = {}) {
  if (Date.now() < busyUntil) throw Error('Spotify asked us to slow down.'); if (!get('tok')) throw Error('Spotify is not connected.');
  if (Date.now() > get('tok').x) { refreshing ??= token({ grant_type: 'refresh_token', refresh_token: get('tok').r }).finally(() => { refreshing = null; }); await refreshing; }
  const r = await fetch('https://api.spotify.com/v1' + path, { method, headers: { Authorization: 'Bearer ' + get('tok').a, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(8000) });
  if (r.status === 429) { busyUntil = Date.now() + (+r.headers.get('Retry-After') || 60) * 1000; throw Error('Spotify asked us to slow down. The game carries on without it.'); }
  const t = await r.text(); let j = null; try { j = t && JSON.parse(t); } catch { /* some replies are not JSON */ }
  if (!r.ok) throw Object.assign(Error(j?.error?.message || 'Spotify error ' + r.status), { status: r.status }); return j;
}
async function find(song) {
  const known = get('songs') ?? {}; if (known[song]) return known[song]; const [t, a] = song.split('~'), j = await api('/search?' + new URLSearchParams({ q: `track:${t} artist:${a}`, type: 'track', limit: '10' }));
  const n = s => s.toLowerCase().replace(/[^a-z0-9]/g, ''), l = (j.tracks?.items ?? []).filter(x => x && x.is_playable !== false && x.artists.some(y => n(y.name).includes(n(a)) || n(a).includes(n(y.name)))), bad = x => /karaoke|live|remix|acoustic|instrumental|sped|slowed|cover|demo/i.test(x.name) && !/karaoke|live|remix/i.test(t), x = l.find(x => n(x.name) === n(t)) ?? l.find(x => !bad(x)) ?? l[0];
  if (!x) throw Error('Could not find ' + t + ' on Spotify.'); known[song] = { uri: x.uri, ms: x.duration_ms }; put('songs', known); return known[song];
}
const play = body => api('/me/player/play', { method: 'PUT', body }).catch(async e => { // nothing active: wake a device up
  if (e.status !== 404) throw e; const d = (await api('/me/player/devices'))?.devices ?? [], to = d.find(x => x.type === 'Computer') ?? d[0]; if (!to) throw Error('Open Spotify and press play once, so there is something to control.'); return api('/me/player/play?device_id=' + encodeURIComponent(to.id), { method: 'PUT', body }); });
async function remember() { if (saved) return; const s = await api('/me/player'); saved ??= s?.item ? { ctx: s.context?.uri, uri: s.item.uri, at: s.progress_ms ?? 0, on: s.is_playing } : { none: true }; }
async function restore() {
  clearTimeout(timer); const s = saved; saved = null; if (!s) return;
  if (s.none || !s.on) return void await api('/me/player/pause', { method: 'PUT' });
  const one = { uris: [s.uri], position_ms: s.at }; if (!s.ctx) return void await play(one); await play({ context_uri: s.ctx, offset: { uri: s.uri }, position_ms: s.at }).catch(e => { if (e.status === 400 || e.status === 403 || e.status === 404) return play({ context_uri: s.ctx }); throw e; });
}
const safe = async f => { try { return await f(); } catch (e) { warn(e.name === 'TimeoutError' || e instanceof TypeError ? 'Spotify is not answering. The game carries on without it.' : e.message); return null; } };
// ---- quieter while the announcer talks. The real volume is stored, so a closed tab never leaves the music low.
let want = false, low = null, last = null, running = null, upT, told = false; const nap = ms => new Promise(r => setTimeout(r, ms)), setVol = (v, id) => api('/me/player/volume?' + new URLSearchParams({ volume_percent: v, ...(id ? { device_id: id } : {}) }), { method: 'PUT' });
const settle = () => running ??= (async () => {
  let tries = 0; while (want !== !!low) {
    if (want) { low = { none: true }; try { const s = await api('/me/player'), d = s?.device; let v = d?.volume_percent; if (s?.is_playing && d?.supports_volume === false && !told) { told = true; warn('Spotify cannot lower the volume on that device. Play from the Spotify app on this computer.'); }
      if (s?.is_playing && v > 0 && d.supports_volume !== false) { if (last && Date.now() - last.t < 15000 && Math.abs(v - last.q) < 3) v = last.v; const q = Math.max(1, Math.round(v * dj.under / 100)); low = { v, q, id: d.id }; put('vol', low); await setVol(q, d.id); } } catch { /* talk over it */ } }
    else { try { if (low.v) { await setVol(low.v, low.id); last = { ...low, t: Date.now() }; put('vol', null); } low = null; } catch (e) { if (!get('tok') || ++tries > 6) { low = null; break; } await nap(Math.max(1500, busyUntil - Date.now() + 500)); } }
  }
})().finally(() => { running = null; });
export const dj = {
  get under() { return get('under') ?? 50; }, setUnder(n) { put('under', n); },
  duck() { if (!dj.connected) return null; clearTimeout(upT); want = true; return low && !running ? null : Promise.race([settle(), nap(700)]); },
  unduck(now) { clearTimeout(upT); if (want) upT = setTimeout(() => { want = false; settle(); }, now ? 0 : 500); },
  recover() { if (dj.connected && get('vol')?.v) { low = get('vol'); settle(); } },
  get id() { return get('id') ?? ''; }, get connected() { return !!get('tok'); }, get mode() { return mode; }, setMode(m) { mode = m; put('mode', m); if (m === 'off') dj.back(); }, onWarn(f) { warn = f; },
  async login(id) { const v = rnd(48), state = rnd(9); put('id', id); put('pend', { v, state }); return 'https://accounts.spotify.com/authorize?' + new URLSearchParams({ client_id: id, response_type: 'code', redirect_uri: REDIRECT, state, scope: 'user-modify-playback-state user-read-playback-state', code_challenge_method: 'S256', code_challenge: b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v))) }); },
  async finish(address) { let q; try { q = new URL(address.trim()).searchParams; } catch { throw Error('Paste the whole address, starting with http://127.0.0.1'); } const p = get('pend'); if (q.get('error')) throw Error('Spotify login was cancelled.'); if (!q.get('code')) throw Error('That address has no login code in it.'); if (!p || q.get('state') !== p.state) throw Error('That address is from an older login. Press Log in again.'); await token({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: REDIRECT, code_verifier: p.v }); put('pend', null); },
  async forget() { gen++; clearTimeout(timer); saved = null; clearTimeout(upT); want = false; if (low?.v) await Promise.race([settle(), nap(2500)]); put('vol', null); ['tok', 'pend', 'songs'].forEach(k => put(k, null)); },
  // Play a song now, then give the party its music back.
  cue(k) { const m = MOMENTS[k]; if (!m || !dj.connected || mode === 'off' || (mode === 'big' && !m.big)) return; return dj.play(m.s, { at: m.at, sec: m.sec ?? 25 }); },
  play(song, { at = 0, sec = 25 } = {}) { if (!dj.connected) return Promise.resolve(false); const g = ++gen; clearTimeout(timer); return safe(async () => { const t = await find(song); if (g !== gen) return false; await remember(); if (!sec) { clearTimeout(upT); want = false; await settle(); } if (g !== gen) return false; await play({ uris: [t.uri], position_ms: Math.round(t.ms * at) }); if (g !== gen) return false; if (sec) timer = setTimeout(dj.back, sec * 1000); return true; }); },
  pause() { return dj.connected ? safe(() => api('/me/player/pause', { method: 'PUT' })) : Promise.resolve(); },
  resume() { return dj.connected ? safe(() => play()) : Promise.resolve(); },
  back() { gen++; return safe(restore); },
};
