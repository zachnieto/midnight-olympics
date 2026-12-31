#!/usr/bin/perl
# Phone remote for Midnight Olympics. Uses only what macOS ships with. Run on the Mac:  perl phone-remote.pl
# The game (127.0.0.1 only) posts what is on screen; the phone, holding the code, shows it and sends taps back.
use strict; use warnings; use IO::Socket::INET; use IO::Select; use Time::HiRes 'time';
$| = 1; $SIG{PIPE} = 'IGNORE';
my $port = 8765; my $key = $ENV{REMOTE_KEY} || join '', map { (2 .. 9)[rand 8] } 1 .. 5;
my $srv = IO::Socket::INET->new(LocalAddr => '0.0.0.0', LocalPort => $port, Listen => 20, ReuseAddr => ($^O eq 'darwin' ? 1 : 0)) or die "Could not start: $!. Is the remote already running in another window?\n";
my $u = IO::Socket::INET->new(Proto => 'udp', PeerAddr => '192.0.2.1', PeerPort => 9); my $ip = $u ? $u->sockhost : 'YOUR-MAC-IP'; # sends nothing, only asks which address we use
system("caffeinate -di -w $$ &") if $^O eq 'darwin'; # keeps the Mac and TV awake while this runs
print "\n  Phone remote is running. Keep this window open.\n\n  On your phone (same Wi-Fi), open:\n\n      http://$ip:$port/$key\n\n  In the game, turn on Phone remote in the Host menu or on the setup screen.\n  To stop, press Ctrl+C.\n\n";
my $page = do { local $/; <DATA> }; my ($state, $pushed, @taps) = ('null', 0); my $sel = IO::Select->new($srv); my %c;
sub drop { my $s = shift; $sel->remove($s); delete $c{fileno $s}; close $s }
sub reply { my ($s, $code, $type, $body, $extra) = @_; syswrite $s, "HTTP/1.1 $code\r\nContent-Type: $type; charset=utf-8\r\nContent-Length: " . length($body) . "\r\nCache-Control: no-store\r\nConnection: close\r\n" . ($extra // '') . "\r\n$body"; drop($s) }
while (1) {
  for my $s ($sel->can_read(2)) {
    if ($s == $srv) { my $n = $srv->accept or next; $sel->add($n); $c{fileno $n} = { b => '', t => time, s => $n }; next }
    my $c = $c{fileno $s}; my $got = sysread $s, my $x, 65536; if (!$got) { drop($s); next } $c->{b} .= $x;
    if (length $c->{b} > 400_000) { drop($s); next }
    next unless $c->{b} =~ /^(.*?)\r\n\r\n(.*)$/s; my ($h, $body) = ($1, $2); my $len = $h =~ /^content-length:\s*(\d+)/im ? $1 : 0; next if length $body < $len;
    my ($m, $p) = $h =~ m{^(\w+) (\S+)} or do { drop($s); next };
    if ($p eq '/game') { # the game itself: same machine, opened as a file
      my $o = $h =~ /^origin:\s*(\S+)/im ? $1 : ''; if ($s->peerhost ne '127.0.0.1' || $o ne 'null') { reply($s, '403 No', 'text/plain', 'no'); next }
      my $cors = "Access-Control-Allow-Origin: null\r\nAccess-Control-Allow-Methods: POST\r\nAccess-Control-Allow-Headers: *\r\nAccess-Control-Allow-Private-Network: true\r\nAccess-Control-Allow-Local-Network: true\r\n";
      if ($m ne 'POST') { reply($s, '204 OK', 'text/plain', '', $cors); next }
      ($state, $pushed) = ($body, time); my @t = map { $_->[0] } grep { time - $_->[1] < ($_->[0] =~ /^p:/ ? 120 : 3) } @taps; @taps = (); reply($s, '200 OK', 'application/json', '[' . join(',', map { "\"$_\"" } @t) . ']', $cors);
    }
    elsif ($p eq "/$key") { reply($s, '200 OK', 'text/html', $page) }
    elsif ($p eq "/$key/s") { reply($s, '200 OK', 'application/json', time - $pushed < 5 ? $state : 'null') }
    elsif ($p eq "/$key/t" && $m eq 'POST') { push @taps, [$body, time] if $body =~ /\A\d{1,16}-\w{1,8}\z/ && @taps < 20; reply($s, '200 OK', 'text/plain', 'ok') }
    elsif ($p eq "/$key/p" && $m eq 'POST') { my $ok = $body =~ m{\A[A-Za-z0-9+/=]{4,300000}\z} && @taps < 20; push @taps, ["p:$body", time] if $ok; reply($s, $ok ? '200 OK' : '400 No', 'text/plain', 'ok') } # a new player or photo, base64 so it is always safe to pass on
    else { reply($s, '404 Not found', 'text/plain', 'Wrong address. Check the code in the Terminal window on the Mac.') }
  }
  for (values %c) { drop($_->{s}) if time - $_->{t} > 10 } # browsers open spare connections and leave them
}
__DATA__
<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#150d2b"><meta name="apple-mobile-web-app-capable" content="yes"><title>Midnight Olympics</title><style>
*{box-sizing:border-box}html{touch-action:manipulation;-webkit-text-size-adjust:100%;background:#150d2b}:root{--f:ui-rounded,"SF Pro Rounded",system-ui,sans-serif}
body{--k:#ffd76a;margin:0;min-height:100dvh;color:#fff;font:600 18px/1.4 var(--f);display:flex;flex-direction:column;gap:14px;padding:max(16px,env(safe-area-inset-top)) 16px max(18px,env(safe-area-inset-bottom));overflow-x:hidden}
body:before{content:"";position:fixed;inset:0;z-index:-1;background:radial-gradient(90% 45% at 50% 0,color-mix(in srgb,var(--k) 34%,transparent),transparent),radial-gradient(#ffffff14 1.2px,transparent 1.6px) 0 0/26px 26px,linear-gradient(#22134a,#120a26);transition:background .4s}
#s{color:#d5caf5;font-size:14px;letter-spacing:.02em}#t{display:flex;gap:8px}#t:empty{display:none}#t div{flex:1;min-width:0;padding:8px 4px;border-radius:14px;background:#0005;border:2px solid transparent;text-align:center;font:800 13px/1.2 var(--f);color:var(--c)}#t b{display:block;font-size:22px;color:#fff;font-variant-numeric:tabular-nums}#t .on{border-color:var(--c);background:color-mix(in srgb,var(--c) 24%,#120a26)}
#c{position:relative;overflow:hidden;border-radius:22px;padding:20px 20px 22px;background:#fff3d6;color:#22143f;border-top:10px solid var(--k);box-shadow:0 10px 30px #0007}#c.new{animation:in .32s cubic-bezier(.2,.9,.3,1.15)}@keyframes in{from{transform:translateY(14px) scale(.97);opacity:0}}
#i{position:absolute;right:-8px;bottom:-22px;font-size:110px;line-height:1;opacity:.14;pointer-events:none}h1{font:900 30px/1.1 var(--f);margin:0;text-wrap:balance;position:relative}#d{position:relative;font:500 18px/1.4 system-ui,sans-serif;margin:8px 0 0}#d:empty{display:none}
#b{display:grid;gap:12px;margin-top:auto}#b.g{grid-template-columns:1fr 1fr}#b.g .m{grid-column:1/-1}#x{display:grid;grid-template-columns:1fr 1fr;gap:10px}#x button:last-child:nth-child(odd){grid-column:1/-1}
button{--b:#3a2a78;font:800 20px/1.2 var(--f);color:#fff;background:var(--b);border:0;border-radius:18px;min-height:66px;padding:12px 14px;width:100%;box-shadow:inset 0 2px #ffffff2b,0 6px color-mix(in srgb,var(--b) 55%,#000);transition:transform .08s,box-shadow .08s;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
button.t{--b:color-mix(in srgb,var(--c) 62%,#150d2b)}button.m{--b:#ffd15c;color:#22143f;min-height:96px;font-size:28px;font-weight:900}button.x{--b:#241748;min-height:50px;font-size:16px;color:#d5caf5;box-shadow:inset 0 0 0 2px #4a3a86}button small{display:block;font:600 14px/1.3 var(--f);opacity:.85;margin-top:4px}
button:active,button.w{transform:translateY(5px);box-shadow:inset 0 2px #ffffff2b,0 1px color-mix(in srgb,var(--b) 55%,#000)}button.x:active,button.x.w{transform:scale(.97);box-shadow:inset 0 0 0 2px #4a3a86}button.w{opacity:.6}button:focus-visible{outline:3px solid #fff;outline-offset:3px}@media(prefers-reduced-motion:reduce){#c.new{animation:none}}
#p{display:none;flex-direction:column;gap:14px;flex:1}.pp #p{display:flex}.pp #t,.pp #c,.pp #b,.pp #x{display:none}#p form{display:grid;grid-template-columns:1fr 1fr;gap:10px;border-radius:22px;padding:18px;background:#fff3d6;color:#22143f;border-top:10px solid #ffd15c;box-shadow:0 10px 30px #0007}#p h2{font:900 26px/1.1 var(--f);margin:0;grid-column:1/-1}
#nm{grid-column:1/-1;font:700 20px var(--f);padding:14px;border-radius:14px;border:2px solid #b9a67a;background:#fff;color:#22143f;width:100%;min-width:0}#p .m{grid-column:1/-1;min-height:72px;font-size:22px}#msg{grid-column:1/-1;margin:0;font:600 15px/1.35 system-ui,sans-serif;min-height:20px}#l{display:grid;gap:8px}
#l div{display:flex;align-items:center;gap:12px;background:#0005;border-radius:16px;padding:8px 10px}#l i{flex:none;width:44px;height:44px;border-radius:50%;background:#3a2a78 center/cover;display:grid;place-items:center;font-style:normal;font-weight:900}#l span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}#l button{width:auto;min-height:46px;font-size:15px;padding:8px 14px}#dn{margin-top:auto}
</style></head><body><div id="s">Connecting...</div><div id="t"></div><div id="c"><span id="i" aria-hidden="true"></span><h1 id="h">Midnight Olympics</h1><p id="d"></p></div><div id="b"></div><div id="x"></div><div id="p"><form id="f"><h2>Join the game</h2><input id="nm" placeholder="Your name" aria-label="Your name" maxlength="18" autocomplete="off" autocapitalize="words" enterkeyhint="done"><button type="button" class="m" id="sf">📸 Take a selfie and join</button><button type="submit" class="x" style="grid-column:1/-1;--b:#5b479c">Join without a photo</button><p id="msg" role="status"></p></form><div id="l"></div><button type="button" class="x" id="dn">Back to the game</button><input type="file" id="fl" accept="image/*" capture="user" hidden></div><script>
const $=i=>document.getElementById(i),base=location.pathname.replace(/\/$/,'');let last='',lost=0;
const tap=async(e,t)=>{e.classList.add('w');navigator.vibrate?.(15);setTimeout(()=>e.classList.remove('w'),500);try{await fetch(base+'/t',{method:'POST',body:t})}catch{$('s').textContent='That tap did not go through.'}};
const mk=(o,rev)=>{const e=document.createElement('button');e.textContent=o.t;if(o.s){const m=document.createElement('small');m.textContent=o.s;e.append(m)}e.className=o.m?'m':o.x?'x':o.c?'t':'';if(o.c)e.style.setProperty('--c',o.c);e.onclick=()=>{if(!e.classList.contains('w'))tap(e,rev+'-'+o.i)};return e};
let who=null,mine={};const say=t=>{$('msg').textContent=t},pp=v=>{document.body.classList.toggle('pp',v);scrollTo(0,0)};
const send=async o=>{const r=await fetch(base+'/p',{method:'POST',body:btoa(encodeURIComponent(JSON.stringify(o)))});if(!r.ok)throw 0};
const shrink=f=>new Promise((ok,no)=>{const i=new Image,u=URL.createObjectURL(f);i.onload=()=>{const n=Math.min(i.naturalWidth,i.naturalHeight),c=document.createElement('canvas');c.width=c.height=240;c.getContext('2d').drawImage(i,(i.naturalWidth-n)/2,(i.naturalHeight-n)/2,n,n,0,0,240,240);URL.revokeObjectURL(u);ok(c.toDataURL('image/jpeg',.82))};i.onerror=no;i.src=u});
const cam=w=>{who=w;$('fl').value='';$('fl').click()},name=()=>{const n=$('nm').value.trim();if(!n){say('Type your name first.');$('nm').focus()}return n};
$('sf').onclick=()=>{const n=name();if(n)cam({name:n})};$('f').onsubmit=async e=>{e.preventDefault();const n=name();if(!n)return;try{await send({name:n});$('nm').value='';$('nm').blur();say(n+' is in. Pass the phone on.')}catch{say('That did not go through. Try again.')}};
$('fl').onchange=async()=>{const f=$('fl').files[0],w=who;if(!f||!w)return;say('Sending...');let img;try{img=await shrink(f)}catch{return say('That photo could not be read. Try again.')}try{await send({...w,img});mine[w.id??w.name]=img;if(w.name)$('nm').value='';say((w.name??w.n)+(w.name?' is in. Pass the phone on.':': new photo sent.'))}catch{say('That did not go through. Try again.')}};
$('dn').onclick=()=>pp(false);
const people=g=>{$('l').replaceChildren(...[...(g.p??[])].reverse().map(p=>{const e=document.createElement('div'),i=document.createElement('i'),n=document.createElement('span'),b=document.createElement('button'),m=mine[p.id]??mine[p.n];if(m)i.style.backgroundImage='url('+m+')';else i.textContent=p.ph?'✓':p.n[0].toUpperCase();n.textContent=p.n;b.type='button';b.className='x';b.textContent=p.ph?'Retake':'Add photo';b.onclick=()=>cam({id:p.id,n:p.n});e.append(i,n,b);return e}));$('dn').textContent=g.setup?'Back':'Back to the game'};
const show=g=>{people(g);$('s').textContent=g.s;document.body.style.setProperty('--k',g.k??'#ffd76a');$('i').textContent=g.ic??'🏅';if($('h').textContent!==g.h){$('c').classList.remove('new');void $('c').offsetWidth;$('c').classList.add('new')}$('h').textContent=g.h;$('d').textContent=g.d;
$('t').replaceChildren(...(g.teams??[]).map(t=>{const e=document.createElement('div'),b=document.createElement('b');b.textContent=t.m;e.append(b,t.n);e.style.setProperty('--c',t.c);if(t.on)e.className='on';return e}));
const big=g.b.filter(o=>!o.x),n=big.filter(o=>!o.m).length;$('b').className=n>1&&n%2===0&&big.every(o=>o.t.length<20&&!o.s)||n>4?'g':'';$('b').replaceChildren(...big.map(o=>mk(o,g.r)));$('x').replaceChildren(...g.b.filter(o=>o.x).map(o=>mk(o,g.r)));if(g.p){const top=g.setup,e=mk({t:'Players and photos',m:top,x:!top},0);e.onclick=()=>{say('');pp(true)};$(top?'b':'x').prepend(e)}else pp(false)};
const poll=async()=>{try{const r=await fetch(base+'/s',{signal:AbortSignal.timeout(4000)});if(!r.ok)throw r.status;const t=await r.text();lost=0;if(t!==last){last=t;const g=JSON.parse(t);show(g??{s:'',h:'Waiting for the game',d:'On the Mac, open the game and turn on Phone remote.',b:[],r:0})}}catch(e){if(++lost>2){last='';show({s:'',ic:'📡',h:'Lost the Mac',d:e===404?'The remote was restarted. Open the new address from the Terminal window.':'Check that the Terminal window is still open and you are on the same Wi-Fi.',b:[],r:0})}}setTimeout(poll,document.hidden?2000:300)};poll();
</script></body></html>
