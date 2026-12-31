// The announcer: the computer's built-in speech, so it works offline. Never speaks secret words or answers.
import { pick } from './logic.js';
const synth = globalThis.speechSynthesis; let on = true, name = '', quiet = () => false, before = () => null, after = () => {}, gen = 0; const talking = new Set();
export const voices = () => (synth?.getVoices() ?? []).filter(v => /^en/i.test(v.lang)).sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));
const score = v => (/premium/i.test(v.name) ? 8 : 0) + (/enhanced|natural/i.test(v.name) ? 6 : 0) + (/^(Daniel|Samantha|Google UK English Male)/i.test(v.name) ? 3 : 0) + (v.localService ? 1 : 0) - (/^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Fred|Junior|Ralph|Kathy)/i.test(v.name) ? 9 : 0);
export const voice = { ready: () => !!synth, get on() { return on; }, get name() { return name || voices()[0]?.name || ''; }, set(o) { if ('on' in o) on = o.on; if ('name' in o) name = o.name; if (!on) hush(); }, muteWhen(f) { quiet = f; }, around(b, a) { before = b; after = a; }, onVoices(f) { synth?.addEventListener('voiceschanged', f); } };
export const hush = () => { gen++; talking.clear(); synth?.cancel(); after(true); };
export const clean = t => String(t).replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, '').replace(/\s+/g, ' ').trim();
// cut: drop whatever is being said and start this now. Otherwise it waits its turn.
export function say(text, cut) {
  if (!synth || !on || quiet()) return; const t = clean(text); if (!t) return; if (cut) { gen++; talking.clear(); synth.cancel(); }
  const u = new SpeechSynthesisUtterance(t), v = voices().find(x => x.name === name) ?? voices()[0]; if (v) { u.voice = v; u.lang = v.lang; } u.rate = 1.04; u.pitch = .95;
  // turn the music down first, and back up when the last line ends (some browsers forget to say so, hence the timer)
  const g = gen, fin = () => { if (talking.delete(u) && !talking.size) after(); }, go = () => { if (g === gen) synth.speak(u); }; talking.add(u); u.onend = u.onerror = fin; setTimeout(fin, 8000 + t.length * 130); const p = before(); p ? p.then(go) : go();
}
const L = { // {n} is a player or team
  start: ['Welcome to the Midnight Olympics. No training. No sponsors. No dignity.', 'Athletes, welcome. Your parents think you are doing something nice tonight.'],
  turn: ['{n} team, you are up. Roll.', '{n} team. The street awaits.', 'Over to {n} team. Try to look athletic.', '{n} team, your turn. We have low expectations.', 'Somebody wake up {n} team.'],
  win: ['One for {n} team. Suspicious.', '{n} team takes it. Check their pockets.', 'Medal for {n} team. Standards have dropped.', 'Congratulations, {n} team. Tell nobody how you did that.', '{n} team wins, and will now be unbearable.'],
  did: ['{n} did it. I am as surprised as you are.', 'That is a medal for {n}. Put it on the resume.', '{n}, everybody. A true athlete.', 'Well done, {n}. Your ancestors looked away.'],
  fail: ['{n} has failed. Again.', 'Oh, {n}. We believed in you for almost a second.', 'Not {n}\'s finest work. Although, maybe it is.', '{n}, thank you for participating.', 'And {n} goes home with nothing. Except the memory.'],
  final: ['This is it. The final event. Bet your medals like you bet on your ex.'],
  over: ['{n} team are your Midnight Olympics champions. Everyone else, thank you for your service.'],
  tie: ['A tie. How completely unsatisfying.'],
  soon: ['One minute to midnight. Get a drink, and find someone you like. Or someone you can tolerate.'],
  zero: ['Happy New Year! You all made it. Barely.'],
};
export const line = (k, n = '') => pick(L[k]).replaceAll('{n}', n);
export const LINES = L;
