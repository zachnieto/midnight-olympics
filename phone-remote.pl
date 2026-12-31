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
    if (length $c->{b} > 200_000) { drop($s); next }
    next unless $c->{b} =~ /^(.*?)\r\n\r\n(.*)$/s; my ($h, $body) = ($1, $2); my $len = $h =~ /^content-length:\s*(\d+)/im ? $1 : 0; next if length $body < $len;
    my ($m, $p) = $h =~ m{^(\w+) (\S+)} or do { drop($s); next };
    if ($p eq '/game') { # the game itself: same machine, opened as a file
      my $o = $h =~ /^origin:\s*(\S+)/im ? $1 : ''; if ($s->peerhost ne '127.0.0.1' || $o ne 'null') { reply($s, '403 No', 'text/plain', 'no'); next }
      my $cors = "Access-Control-Allow-Origin: null\r\nAccess-Control-Allow-Methods: POST\r\nAccess-Control-Allow-Headers: *\r\nAccess-Control-Allow-Private-Network: true\r\nAccess-Control-Allow-Local-Network: true\r\n";
      if ($m ne 'POST') { reply($s, '204 OK', 'text/plain', '', $cors); next }
      ($state, $pushed) = ($body, time); my @t = map { $_->[0] } grep { time - $_->[1] < 3 } @taps; @taps = (); reply($s, '200 OK', 'application/json', '[' . join(',', map { "\"$_\"" } @t) . ']', $cors);
    }
    elsif ($p eq "/$key") { reply($s, '200 OK', 'text/html', $page) }
    elsif ($p eq "/$key/s") { reply($s, '200 OK', 'application/json', time - $pushed < 5 ? $state : 'null') }
    elsif ($p eq "/$key/t" && $m eq 'POST') { push @taps, [$body, time] if $body =~ /\A\d{1,16}-\w{1,8}\z/ && @taps < 20; reply($s, '200 OK', 'text/plain', 'ok') }
    else { reply($s, '404 Not found', 'text/plain', 'Wrong address. Check the code in the Terminal window on the Mac.') }
  }
  for (values %c) { drop($_->{s}) if time - $_->{t} > 10 } # browsers open spare connections and leave them
}
__DATA__
<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="apple-mobile-web-app-capable" content="yes"><title>Olympics remote</title><style>
*{box-sizing:border-box}html{touch-action:manipulation;-webkit-text-size-adjust:100%}body{margin:0;min-height:100dvh;background:#150d2b;color:#fff;font:600 18px/1.35 system-ui,sans-serif;display:flex;flex-direction:column;padding:max(16px,env(safe-area-inset-top)) 16px max(16px,env(safe-area-inset-bottom))}
#s{color:#c9bdf0;font-size:15px;min-height:20px}h1{font-size:28px;line-height:1.15;margin:4px 0 6px}#d{font-weight:500;color:#e6defc;margin:0 0 14px}#b{display:grid;gap:12px;margin-top:auto}
button{font:800 20px/1.2 system-ui,sans-serif;color:#fff;background:#2b1f59;border:2px solid var(--c,#5b479c);border-radius:16px;min-height:64px;padding:12px 16px;width:100%;user-select:none;-webkit-user-select:none}button small{display:block;font:500 14px/1.3 system-ui;opacity:.8;margin-top:3px}
button.m{background:#ffd76a;border-color:#ffd76a;color:#22143f;min-height:92px;font-size:26px}button.x{min-height:50px;font-size:16px;background:none}button:active{transform:scale(.97)}button.w{opacity:.45}#x{display:grid;grid-template-columns:1fr 1fr;gap:10px}#b:empty+#x{margin-top:auto}#x{margin-top:12px}
</style></head><body><div id="s">Connecting...</div><h1 id="h"></h1><p id="d"></p><div id="b"></div><div id="x"></div><script>
const $=i=>document.getElementById(i),base=location.pathname.replace(/\/$/,'');let last='',lost=0;
const tap=async(e,t)=>{e.classList.add('w');navigator.vibrate?.(15);setTimeout(()=>e.classList.remove('w'),500);try{await fetch(base+'/t',{method:'POST',body:t})}catch{$('s').textContent='That tap did not go through.'}};
const mk=(o,rev)=>{const e=document.createElement('button');e.textContent=o.t;if(o.s){const m=document.createElement('small');m.textContent=o.s;e.append(m)}if(o.m)e.className='m';if(o.x)e.className='x';if(o.c)e.style.setProperty('--c',o.c);e.onclick=()=>{if(!e.classList.contains('w'))tap(e,rev+'-'+o.i)};return e};
const show=g=>{$('s').textContent=g.s;$('h').textContent=g.h;$('d').textContent=g.d;$('b').replaceChildren(...g.b.filter(o=>!o.x).map(o=>mk(o,g.r)));$('x').replaceChildren(...g.b.filter(o=>o.x).map(o=>mk(o,g.r)))};
const poll=async()=>{try{const r=await fetch(base+'/s',{signal:AbortSignal.timeout(4000)});if(!r.ok)throw r.status;const t=await r.text();lost=0;if(t!==last){last=t;const g=JSON.parse(t);show(g??{s:'',h:'Waiting for the game',d:'On the Mac, open the game and turn on Phone remote.',b:[],r:0})}}catch(e){if(++lost>2){last='';show({s:'',h:'Lost the Mac',d:e===404?'The remote was restarted. Open the new address from the Terminal window.':'Check that the Terminal window is still open and you are on the same Wi-Fi.',b:[],r:0})}}setTimeout(poll,document.hidden?2000:300)};poll();
</script></body></html>
