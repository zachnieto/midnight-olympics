// Game-show rounds. Same stage API as games.js.
import { hush } from './voice.js';
import { shuffle } from './logic.js';
import { PRICES, YEAR } from './facts.js';
import { nye } from './midnight.js';
// Survey says: six answers each, most popular first. Written for this party, not a real poll. "Answer~words that count for it"
const Q = (q, l) => ({ q, a: l.split('|').map(x => { const [t, w = ''] = x.split('~'); return { t, w: [t, ...w.split(',')].filter(Boolean) }; }) });
export const POINTS = [34, 24, 16, 11, 9, 6];
export const SURVEYS = [
  Q('Name something you hide before your parents visit', 'Alcohol~booze,liquor,beer,wine,bottles|Weed~vape,bong,edibles,drugs,pen,cigarettes,smoking|Sex toys~toy,vibrator,dildo,condoms,lube,handcuffs|The mess~dirty,laundry,clothes,dishes,trash,garbage|Your partner~boyfriend,girlfriend,person,hookup|Mail and bills~bill,debt,letters,credit card,packages'),
  Q('Name a reason you would leave a party early', 'Tired~sleepy,sleep,bed,bedtime|Too drunk~sick,throw up,puke,vomit,wasted|Your ex is there~ex,exes|Work tomorrow~job,morning,shift|Boring~lame,bored,dead,bad music|Hooking up~sex,laid,date'),
  Q('Name something people lie about on a dating app', 'Height~tall|Age~old,years|Job~money,income,salary,career,rich|Photos~picture,looks,pics,weight,body|What they want~relationship,serious,looking for|Hobbies~hiking,travel,gym,interests,reading'),
  Q('Name something you regret buying drunk', 'Food~pizza,tacos,mcdonalds,burger,kebab,doordash|Clothes~shoes,outfit,costume|Plane tickets~flight,trip,vacation,concert tickets|Shots for everyone~drinks,round,tab,bottle service,alcohol|Something from Amazon~amazon,gadget,online,temu|A tattoo~piercing'),
  Q('Name the worst place to run into your ex', 'A wedding~weddings|The gym~working out|A bar~club,party|Grocery store~supermarket,target,walmart,costco|Work~office,interview,meeting|The doctor~clinic,hospital,pharmacy,cvs'),
  Q('Name something you do when you are home alone', 'Walk around naked~nude,no pants,underwear|Sing and dance~sing,dance,karaoke|Masturbate~porn,jerk off,touch yourself|Talk to yourself~talking,talk to pets|Binge TV~netflix,watch,movies,shows,video games|Eat terribly~eat,food,snack,order in'),
  Q('Name something a bad roommate does', 'Leaves dishes~dirty,mess,messy,clean|Eats your food~steal,steals|Loud sex~sex,noise,loud,music|Pays rent late~rent,bills,money|Partner moves in~boyfriend,girlfriend,guests,people over|Hogs the bathroom~shower,hair,drain,toilet'),
  Q('Name something people do on New Year\'s Eve', 'Kiss someone~kiss,make out|Get drunk~drink,champagne,shots,booze|Watch the ball drop~ball,tv,times square,countdown,count down|Fireworks~firework,sparklers|Make resolutions~resolution,goals|Fall asleep early~sleep,stay home,bed'),
  Q('Name a resolution nobody keeps', 'Going to the gym~gym,exercise,work out,fitness,run|Losing weight~diet,weight,eat healthy,sugar,healthy|Quitting drinking~alcohol,sober,dry january,drinking|Saving money~money,budget,spend|Quitting smoking~smoking,vaping,nicotine,vape|Less phone time~phone,social media,screen,instagram,tiktok'),
  Q('Name something you never want to hear in bed', 'Someone else\'s name~wrong name,name,ex|Is it in~is it in yet,small|Laughing~laugh,haha|I love you~love|Snoring~snore,fart,farting,burp|Mom~dad,parents,mother,father,mommy'),
  Q('Name a reason to get kicked out of a bar', 'Fighting~fight,punch|Too drunk~wasted,falling asleep|Throwing up~puke,vomit,sick|Fake ID~underage,id|Sex in the bathroom~sex,hooking up,naked,flashing|Not paying~tab,dine and dash,stealing'),
  Q('Name something people always bring to a potluck', 'Chips~dip,salsa,guac|Dessert~cookies,brownies,cake,pie|Pasta salad~pasta,salad,potato salad|Alcohol~beer,wine,drinks|Mac and cheese~mac|Nothing~excuses,empty handed'),
  Q('Name something you check before a first date', 'Breath~teeth,mint,gum,brush|Their Instagram~instagram,social media,stalk,google,profile|Your hair~hair,makeup,mirror|Your outfit~clothes,outfit,shoes,fly,zipper|Bank account~money,wallet,card|Smell~deodorant,armpits,cologne,perfume,shower'),
  Q('Name something that ruins a road trip', 'Traffic~construction|Car trouble~flat tire,breakdown,car,tire|Needing to pee~bathroom,pee,poop|Bad music~music,aux,playlist|Fighting~argument,arguing,people,company|Getting lost~lost,directions,gps,no signal'),
  Q('Name something you find in a bachelor pad', 'A gaming console~xbox,playstation,video games,ps5,tv|Beer~alcohol,liquor bottles,beer pong|A mattress on the floor~mattress,bed|Dirty clothes~laundry,clothes,mess,dishes|Protein powder~protein,weights,gym|A flag~poster,posters,neon sign'),
  Q('Name something your boss should never see', 'Your texts~group chat,messages,text|Your search history~history,browser,porn|Nudes~naked,nude|Your Instagram~social media,tiktok,photos,camera roll,twitter|Your resume~linkedin,job applications,interview|You drunk~party,hungover'),
  Q('Name something people do at a wedding when drunk', 'Dance badly~dance,dancing|Cry~crying|Give a speech~speech,toast|Hook up~sex,make out,bridesmaid,groomsman|Fight~argue|Fall over~fall,trip,pass out,throw up'),
  Q('Name an animal you could beat in a fight', 'A goose~duck,swan,bird|A cat~kitten|A chicken~rooster,turkey|A raccoon~possum,opossum|A dog~puppy,chihuahua|A rat~mouse,squirrel,hamster,rabbit,bunny'),
  Q('Name something you would do for a million dollars', 'Get naked in public~naked,streak,nude|Quit your job~job,quit|Eat something gross~eat,bug,poop|Shave your head~hair,shave,bald|Get a face tattoo~tattoo|Dump your partner~break up,partner,leave'),
  Q('Name a food you should not eat on a date', 'Spaghetti~pasta,noodles|Garlic~garlic bread,onion,onions|Ribs~wings,barbecue,bbq|Beans~chili,burrito,taco bell,mexican|Tacos~nachos|Crab~lobster,seafood,fish,tuna'),
  Q('Name something you fake', 'An orgasm~orgasm,finish|Being sick~sick,illness,cough|Laughing~laugh,smile|A phone call~phone,busy,texting|Being fine~happy,interest,enthusiasm|Knowing someone\'s name~name,remembering,listening'),
  Q('Name something people do in an Uber at 2 AM', 'Fall asleep~sleep,pass out|Make out~kiss,sex,hook up|Throw up~puke,vomit|Overshare with the driver~talk,driver,cry,crying,trauma|Eat~food,mcdonalds,drive thru|Take the aux~sing,music,play'),
  Q('Name something you would grab first in a fire', 'Phone~cell|Pet~dog,cat,pets|Wallet~purse,money,cards,keys|Laptop~computer,ps5,xbox|Family~kids,partner,people,boyfriend,girlfriend|Photos~passport,documents,albums'),
  Q('Name a sign you are getting old', 'Back pain~back,hurts,knees,sore,pain|Hangovers last days~hangover,hungover|Going to bed early~bed,sleep,tired|Gray hair~grey,balding,wrinkles,hair|Excited by appliances~vacuum,furniture,air fryer,costco,sponge|Hating new music~music,slang,kids'),
];
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(), stem = w => w.replace(/(ing|es|s)$/, '');
// Which answer does this guess match? Longest matching phrase wins, whole words only. -1 = not on the board.
export function match(sv, text) {
  const t = ' ' + norm(text).split(' ').map(stem).join(' ') + ' '; let best = -1, len = 0; if (!t.trim()) return -1;
  sv.a.forEach((a, i) => a.w.forEach(w => { const p = norm(w).replace(/^(a|an|the|your|their) /, '').split(' ').map(stem).join(' '); if (p.length > len && t.includes(' ' + p + ' ')) { best = i; len = p.length; } })); return best;
}
// Closest bid without going over. Everyone over: lowest bid. Returns every tied index.
export function closest(bids, price) { const e = bids.map((b, i) => [b, i]).filter(x => x[0] != null), u = e.filter(x => x[0] <= price), v = u.length ? Math.max(...u.map(x => x[0])) : Math.min(...e.map(x => x[0])); return e.filter(x => x[0] === v).map(x => x[1]); }
// Titles only, never lyrics. A person plays these on whatever music app the party is using.
export const SINGALONG = 'Mr. Brightside~The Killers|Sweet Caroline~Neil Diamond|Party in the U.S.A.~Miley Cyrus|Don\'t Stop Believin\'~Journey|I Want It That Way~Backstreet Boys|Before He Cheats~Carrie Underwood|Since U Been Gone~Kelly Clarkson|All Star~Smash Mouth|Love Story~Taylor Swift|You Belong with Me~Taylor Swift|Pink Pony Club~Chappell Roan|Good 4 U~Olivia Rodrigo|Drivers License~Olivia Rodrigo|Espresso~Sabrina Carpenter|A Thousand Miles~Vanessa Carlton|Bohemian Rhapsody~Queen|Livin\' on a Prayer~Bon Jovi|Dancing Queen~ABBA|Teenage Dream~Katy Perry|Super Bass~Nicki Minaj|Low~Flo Rida|Fergalicious~Fergie|Hey Ya!~OutKast|Gold Digger~Kanye West|Stacy\'s Mom~Fountains of Wayne|Unwritten~Natasha Bedingfield|Complicated~Avril Lavigne|Irreplaceable~Beyoncé|Umbrella~Rihanna|Bad Romance~Lady Gaga|Somebody Like You~Keith Urban|Tequila~Dan + Shay|Wagon Wheel~Darius Rucker|Misery Business~Paramore|Sugar, We\'re Goin Down~Fall Out Boy|I Write Sins Not Tragedies~Panic! at the Disco|Baby~Justin Bieber|What Makes You Beautiful~One Direction|Rolling in the Deep~Adele'.split('|');

// Songs people know within seconds
export const TUNES = [...SINGALONG, ...'Billie Jean~Michael Jackson|Thriller~Michael Jackson|Seven Nation Army~The White Stripes|Smells Like Teen Spirit~Nirvana|Take On Me~a-ha|Africa~TOTO|Crazy in Love~Beyoncé|Single Ladies~Beyoncé|Toxic~Britney Spears|...Baby One More Time~Britney Spears|Uptown Funk~Mark Ronson|Blinding Lights~The Weeknd|Bad Guy~Billie Eilish|Levitating~Dua Lipa|Old Town Road~Lil Nas X|Mo Bamba~Sheck Wes|Sicko Mode~Travis Scott|HUMBLE.~Kendrick Lamar|Not Like Us~Kendrick Lamar|God\'s Plan~Drake|Hotline Bling~Drake|In Da Club~50 Cent|Still D.R.E.~Dr. Dre|Yeah!~Usher|Lose Yourself~Eminem|Poker Face~Lady Gaga|Bring Me to Life~Evanescence|In the End~Linkin Park|Welcome to the Black Parade~My Chemical Romance|Dirt Off Your Shoulder~JAY-Z|Party Rock Anthem~LMFAO|Tik Tok~Kesha|Call Me Maybe~Carly Rae Jepsen|Shake It Off~Taylor Swift|Cruel Summer~Taylor Swift|Good as Hell~Lizzo|Closer~The Chainsmokers|Wake Me Up~Avicii|Levels~Avicii|Sandstorm~Darude|Eye of the Tiger~Survivor|Ice Ice Baby~Vanilla Ice|September~Earth, Wind & Fire|Stayin\' Alive~Bee Gees|Hot to Go!~Chappell Roan|Wannabe~Spice Girls|No Scrubs~TLC|Hips Don\'t Lie~Shakira|Gasolina~Daddy Yankee|Despacito~Luis Fonsi'.split('|')];

const THINGS = [...'🍕🎸🐸🚒🍌👑🧦🌵🎳🦞🍾🧻🚀🐙🎩🥑🦩🔑🧀🎷🍩⏰🐢🌮🎈🪓💍🍒📸🚲'];
// Names only, on purpose: working it out is the game.
export const POSITIONS = ['Missionary', 'Big spoon, little spoon', 'Doggy style', 'Cowgirl', 'Reverse cowgirl', 'The wheelbarrow', 'Standing, against the wall', 'The lotus', 'Legs on the shoulders', 'The scissors', 'The lap dance', '69', 'The pretzel', 'The bent-over desk'];
export const INFO4 = {
  position: { how: 'Two willing teammates. The TV names a position. You have 12 seconds to get into it. Clothes stay on. The room judges. Get 2 of 3.' },
  memory: { how: 'Memorize the screen. Then one thing disappears. First team to shout what is missing gets a point. Five rounds, and they get harder.', now: true },
  tune: { how: 'Shout the song. Got it from 3 seconds: 3 points. 7 seconds: 2. 15 seconds: 1. Five songs, most points wins.', now: true },
  survey: { how: 'Six answers are on the board. Find four before three strikes. Strike out and the other teams can steal.', now: true },
  price: { how: 'Every team bids on three real, ridiculous things. Closest without going over wins each one. The last counts double.', now: true },
  year: { how: 'Seven questions about 2026. On "show", every team holds up 1, 2, 3 or 4 fingers to answer. Most right wins.', now: true },
  lyric: { how: 'Your DJ plays the song. When the TV screams CUT, they pause it and your team sings the next line. Get 2 of 3.' },
};
const usd = n => '$' + n.toLocaleString('en-US');
export const shows = S => {
  const ok = S.teams.map((_, t) => t).filter(t => S.players.some(p => p.team === t)), nm = i => `<b style="color:${S.teams[i].color}">${S.teams[i].name}</b>`, tally = pts => `<span class="tally">${ok.map(i => `<b style="color:${S.teams[i].color}">${S.teams[i].name} ${pts[i]}</b>`).join('')}</span>`;
  const dj = S.dj, live = dj.connected;
  const winner = (pts, small) => { const m = Math.max(...ok.map(i => pts[i])), w = ok.filter(i => pts[i] === m); w.length === 1 ? S.over(S.teams[w[0]].name + ' wins', small) : S.over('It is a tie', `${w.map(i => S.teams[i].name).join(' and ')}: settle it with rock paper scissors.`); };
  return {
    survey() {
      const q = S.deal('survey', SURVEYS.map(s => s.q).filter(q => nye.on || !/New Year|resolution/.test(q)), 1)[0], sv = SURVEYS.find(s => s.q === q), got = new Set(); S.seen.survey.add(q); let miss = 0, steal = null, note = '';
      const board = all => `<div class="svq">${q}</div><div class="svb">${sv.a.map((a, i) => `<div class="${got.has(i) ? 'on' : all ? 'late' : ''}">${got.has(i) || all ? `<span>${a.t}</span><b>${POINTS[i]}</b>` : `<i>${i + 1}</i>`}</div>`).join('')}</div>`;
      const done = w => { S.tone(980, 0, .3, 'square', .12); S.say(`${S.teams[w].name} team wins.`); S.ui(board(true) + `<p class="cue">${nm(w)} wins</p>`, S.b('yes', 'Continue', 'Space'), '<span>Survey says</span><span></span>'); S.key(k => k === 'yes' && S.end(0)); };
      const view = () => { const t = steal ? steal[0] : S.turn; S.ui(board() + `<form class="svf"><input id="sva" autocomplete="off" spellcheck="false" maxlength="50" aria-label="Their answer" placeholder="Type what ${S.esc(S.teams[t].name)} says"></form><p class="cue">${note || '&nbsp;'}</p>`, S.b('yes', 'Survey says...', 'Enter'), `<span>${steal ? 'Steal: ' : ''}${nm(t)}</span><span>${steal ? 'One guess' : '❌'.repeat(miss) || `${got.size} of 4`}</span>`); S.el.querySelector('#sva').focus(); };
      S.key(k => { if (k !== 'yes') return; const inp = S.el.querySelector('#sva'), v = inp.value.trim(); if (!v) return inp.focus(); const i = match(sv, v); if (i >= 0 && got.has(i)) { note = 'Already up there'; return view(); }
        if (i >= 0) { got.add(i); S.tone(1047, 0, .4); S.say(sv.a[i].t, true); note = `${sv.a[i].t}!`; if (steal) return done(steal[0]); if (got.size === 4) return done(S.turn); return view(); }
        S.tone(140, 0, .6, 'sawtooth', .2); S.say(steal ? 'No.' : ['Absolutely not.', 'Nobody said that.', 'Survey says, no.'][miss % 3], true); note = `No "${S.esc(v)}"`; if (steal) { steal.shift(); if (!steal.length) return done(S.turn); return view(); }
        if (++miss < 3) return view(); steal = [...ok.filter(t => t > S.turn), ...ok.filter(t => t < S.turn)]; if (!steal.length) return done(S.turn); note = 'Three strikes! One guess each'; view(); });
      S.say(q); view();
    },
    price() {
      const its = S.deal('price', PRICES.map(p => p.item), 3).slice(0, 3).map(n => PRICES.find(p => p.item === n)), pts = S.teams.map(() => 0); let n = 0;
      const next = () => { if (n >= its.length) return winner(pts, 'A lifetime supply of bad financial decisions.'); const it = its[n++], w = n === its.length ? 2 : 1; S.seen.price.add(it.item); const top = `<span>${w > 1 ? 'Double' : 'Item ' + n + ' of 3'}</span>${tally(pts)}`, head = `<div class="pre">${it.emoji}</div><div class="big mid">${S.esc(it.item)}</div><p>${S.esc(it.desc)}</p>`;
        S.ui(head + `<div class="bids">${ok.map(i => `<label style="--c:${S.teams[i].color}">${S.teams[i].name}<span>$<input inputmode="numeric" data-i="${i}" maxlength="11" autocomplete="off" aria-label="${S.teams[i].name} bid"></span></label>`).join('')}</div>`, S.b('yes', 'Reveal the price', 'Enter'), top); const ins = [...S.el.querySelectorAll('.bids input')]; ins[0].focus(); S.say(`${it.item}. ${it.desc}`, true); ins.forEach(x => { x.oninput = () => { const d = x.value.replace(/\D/g, ''); x.value = d ? (+d).toLocaleString('en-US') : ''; }; });
        S.key(k => { if (k !== 'yes') return; const blank = ins.find(x => !x.value); if (blank) return blank.focus(); const bids = S.teams.map(() => null); ins.forEach(x => { bids[+x.dataset.i] = +x.value.replace(/\D/g, ''); }); const win = closest(bids, it.price); win.forEach(i => { pts[i] += w; }); S.tone(784, 0, .2); S.tone(1175, .15, .4); S.say(`The actual price: ${it.price.toLocaleString('en-US')} dollars.`, true);
          S.ui(head + `<div class="big pop">${usd(it.price)}</div><div class="bids">${ok.map(i => `<label class="${win.includes(i) ? 'won' : ''}" style="--c:${S.teams[i].color}">${S.teams[i].name}<span>${usd(bids[i])}</span><small>${win.includes(i) ? '+' + w : bids[i] > it.price ? 'Over' : ''}</small></label>`).join('')}</div>`, S.b('yes', n < its.length ? 'Next item' : 'Results', 'Space'), `<span>${w > 1 ? 'Double' : 'Item ' + n + ' of 3'}</span>${tally(pts)}`); S.key(j => j === 'yes' && next()); }); };
      next();
    },
    year() {
      const pts = S.teams.map(() => 0), qs = S.deal('year', YEAR.map(y => y.q), 7).slice(0, 7).map(q => YEAR.find(y => y.q === q)); let n = 0;
      const next = () => { if (n >= qs.length) return winner(pts, 'The most online team in the room.'); const y = qs[n++], op = y.options.map((t, i) => [t, i === 0]).sort(() => Math.random() - .5), on = {}; S.seen.year.add(y.q);
        const view = (cue, foot, ans) => S.ui(`<div class="yq">${S.esc(y.q)}</div><div class="yo">${op.map(([t, r], i) => `<div class="${ans ? (r ? 'hit' : 'dim') : ''}"><b>${i + 1}</b>${S.esc(t)}</div>`).join('')}</div><p class="cue">${cue}</p>`, foot, `<span>${n} of 7</span>${tally(pts)}`);
        S.say(y.q, true); view('Hold up 1-4 fingers', S.b('yes', 'Count down', 'Space')); S.key(k => { if (k !== 'yes') return; S.key(() => {}); view('3', ''); ['3', '2', '1', 'SHOW!'].forEach((c, i) => S.later(() => { S.el.querySelector('.cue').textContent = c; S.tone(i < 3 ? 520 : 980, 0, .15); }, i * 700));
          S.later(() => { view('SHOW!', S.b('yes', 'Show answer', 'Space')); S.key(j => { if (j !== 'yes') return; S.tone(784, 0, .25); S.say(op.find(o => o[1])[0], true); const mark = () => view('Tap every team that got it', ok.map(i => `<button data-tv="g${i}" class="tmb ${on[i] ? 'on' : ''}" aria-pressed="${!!on[i]}" style="--c:${S.teams[i].color}">${on[i] ? '✓ ' : ''}${S.teams[i].name}</button>`).join('') + S.b('yes', n < 7 ? 'Next' : 'Results', 'Space'), true); mark();
            S.key(x => { if (x === 'yes') { ok.forEach(i => { if (on[i]) pts[i]++; }); return next(); } if (x[0] === 'g') { on[x[1]] = !on[x[1]]; S.tone(660, 0, .06); mark(); } }); }); }, 2200); }); };
      next();
    },
    position() {
      const q = shuffle(POSITIONS); let n = 0; const top = c => `<span>Position ${n} of 3</span>${c ? `<span class="clk">${c}</span>` : `<span>${S.value()} right</span>`}`;
      const next = () => { if (n >= 3 || S.value() >= 2) return S.over(`${S.value()} right`, S.value() >= 2 ? 'Suspiciously well rehearsed.' : 'We should not have had to watch that.'); n++; const t = `<div class="big mid">${q.pop()}</div>`; let stop;
        const judge = () => { stop?.stop(); S.tone(980, 0, .4, 'square', .12); S.ui(t + '<p class="cue">FREEZE! Does the room buy it?</p>', S.b('yes', 'Nailed it', 'Space') + S.b('no', 'Nope'), top()); S.key(k => { if (k === 'yes') { S.set(S.value() + 1); S.tone(1047, 0, .3); } else if (k !== 'no') return; next(); }); };
        S.ui(t + '<p class="cue">Get into it</p>', S.b('yes', 'Ready', 'Space') + (q.length ? S.b('pass', 'Different one', '→') : ''), top(12)); S.key(k => { if (k === 'yes') judge(); else if (k === 'pass' && q.length) { stop?.stop(); n--; next(); } }); stop = S.clock(12, judge); };
      next();
    },
    memory() {
      const pts = S.teams.map(() => 0); let n = 0; const grid = a => `<div class="grid">${a.map(x => `<span>${x}</span>`).join('')}</div>`, top = c => `<span>Round ${n} of 5</span>${c ? `<span class="clk">${c}</span>` : tally(pts)}`;
      const next = () => { if (n >= 5) return winner(pts, 'Remember this tomorrow.'); const set = shuffle(THINGS).slice(0, 6 + 2 * ++n), gone = set[Math.floor(Math.random() * set.length)], rest = set.filter(x => x !== gone), mixed = n > 2;
        S.key(() => {}); S.ui(grid(set) + '<p class="cue">Memorize it</p>', '', top(8)); S.clock(8, () => { S.ui('<div class="big mid">Something is leaving...</div>', '', top());
          S.later(() => { S.tone(880, 0, .3); S.ui(grid(mixed ? shuffle(rest) : rest) + `<p class="cue">What is missing?${mixed ? ' They moved, too.' : ''}</p>`, S.b('yes', 'Show answer', 'Space'), top());
            S.key(k => { if (k !== 'yes') return; S.tone(784, 0, .25); S.ui(`<div class="big">${gone}</div><p class="cue">Who said it first?</p>`, ok.map(i => `<button data-tv="g${i}" class="tmb" style="--c:${S.teams[i].color}">${S.teams[i].name}</button>`).join('') + S.b('none', 'Nobody'), top()); S.key(j => { if (j[0] === 'g') { pts[+j[1]]++; S.tone(1047, 0, .3); } else if (j !== 'none') return; next(); }); }); }, 1600); }); };
      next();
    },
    tune() {
      const songs = S.deal('tune', TUNES, 5).slice(0, 5), pts = S.teams.map(() => 0), LEN = [3, 7, 15]; let n = 0;
      const next = () => { if (n >= songs.length) return winner(pts, 'Perfect pitch. Wasted on this.'); const s = songs[n++], [t, a] = s.split('~'); S.seen.tune.add(s); let k = -1, turn = 0; const top = () => `<span>Song ${n} of 5</span>${tally(pts)}`;
        const reveal = w => { turn++; if (w != null) { pts[w] += 3 - k; S.tone(1047, 0, .35); } S.ui(live ? `<div class="big mid">${S.esc(t)}</div><p>${S.esc(a)}</p><p class="cue">${w == null ? 'Nobody. Shameful.' : `${nm(w)} +${3 - k}`}</p>` : `<p class="cue">${w == null ? 'Nobody. DJ, tell them.' : `${nm(w)} +${3 - k}`}</p>`, S.b('yes', n < 5 ? 'Next song' : 'Results', 'Space'), top()); if (live) dj.play(s, { sec: 0 }); S.key(j => { if (j !== 'yes') return; if (live) dj.pause(); next(); }); };
        const view = cue => { S.ui(`<div class="eq ${/^[🔊]/u.test(cue) ? '' : 'off'}">${'<i></i>'.repeat(9)}</div><p class="cue">${cue}</p>`, ok.map(i => `<button data-tv="g${i}" class="tmb" style="--c:${S.teams[i].color}">${S.teams[i].name} got it</button>`).join('') + (k < 2 ? S.b('yes', `Play ${LEN[k + 1]} seconds`, 'Space') : '') + S.b('none', 'Nobody'), top()); };
        const clip = () => { hush(); k++; const me = ++turn; view('🔊 Listen...'); const stop = () => S.later(() => { if (me !== turn) return; if (live) dj.pause(); view(live ? 'Name that tune!' : 'DJ, pause! Name that tune!'); }, LEN[k] * 1000); live ? dj.play(s, { sec: 0 }).then(r => S.later(() => { if (me !== turn) return; if (r) stop(); else { k--; view('Spotify did not play it. Try again or tap Nobody.'); } }, 0)) : stop(); };
        const keys = () => S.key(j => { if (j === 'yes' && k < 2) return clip(); if (k < 0) return; if (j === 'none') return reveal(null); if (j[0] === 'g') reveal(+j[1]); });
        S.ui(`<div class="pre">🎧</div><p class="cue">${live ? 'Everyone quiet' : 'DJ: pick any song and keep it secret. Press play when you tap the button.'}</p>`, S.b('yes', 'Play 3 seconds', 'Space'), top()); keys(); };
      next();
    },
    lyric() {
      const songs = S.deal('lyric', SINGALONG, 3).slice(0, 3); let n = 0; const top = () => `<span>Song ${n} of 3</span><span>${S.value()} right</span>`;
      const next = () => { if (n >= 3 || S.value() >= 2) return S.over(`${S.value()} right`, S.value() >= 2 ? 'Book the tour.' : 'Do not book the tour.'); const s = songs[n++], [t, a] = s.split('~'); S.seen.lyric.add(s); S.el.classList.remove('red'); const head = `<div class="big mid">${S.esc(t)}</div><p>${S.esc(a)}</p>`;
        S.ui(head + '<p class="cue">' + (live ? 'Ready? Spotify will play it' : 'DJ: skip to just before the chorus and press play') + '</p>', S.b('yes', live ? 'Play it' : 'It is playing', 'Space') + S.b('pass', 'Different song', '→'), top()); S.key(k => { if (k === 'pass') { const more = S.deal('lyric', SINGALONG, 1).find(x => !songs.includes(x)); if (more) { songs[--n] = more; next(); } return; } if (k !== 'yes') return; hush(); S.key(() => {}); S.ui(head + '<p class="blink">Sing along...</p>', '', top());
          const roll = () => S.later(() => { if (live) dj.pause(); S.el.classList.add('red'); S.tone(160, 0, .7, 'sawtooth', .22); S.ui('<div class="big num">CUT!</div><p>' + (live ? 'Team, sing the next line.' : 'DJ, pause it! Team, sing the next line.') + '</p>', S.b('yes', 'Nailed it', 'Space') + S.b('no', 'Nope') + (live ? S.b('ck', 'Play on to check') : ''), top()); S.key(j => { if (j === 'ck') { S.el.querySelector('[data-tv=ck]').disabled = true; return dj.resume(); } if (live) dj.pause(); if (j === 'yes') { S.set(S.value() + 1); S.tone(784, 0, .2); S.tone(1047, .12, .3); } else if (j !== 'no') return; next(); }); }, 9000 + Math.random() * 11000); live ? dj.play(s, { at: .24, sec: 0 }).then(r => S.later(() => { if (r) roll(); else { S.ui(head + '<p class="cue">Spotify did not play it. DJ, take over.</p>', S.b('yes', 'It is playing', 'Space'), top()); S.key(j => { if (j === 'yes') { S.key(() => {}); roll(); } }); } }, 0)) : roll(); }); };
      next();
    },
  };
};
