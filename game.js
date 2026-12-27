(() => {
'use strict';
const $ = id => document.getElementById(id), T = 60, COLS = 24, ROWS = 15, W = COLS*T, H = ROWS*T, TAU = 7;
const canvas = $('c'), ctx = canvas.getContext('2d'), art = document.createElement('canvas'), a = art.getContext('2d');
art.width = W; art.height = H;
document.body.classList.add('game');
// name, ground, road, roof colours, building density, tree density
const ENVS = [
 ['Rural village','#8cc265','#c9a66b',['#b5523b','#a8743a'],.2,.16],
 ['Market town','#b9c58a','#8d8a84',['#d9603b','#2f8f9d','#e0a526'],.4,.08],
 ['Busy city','#a9a9a3','#4b4f58',['#5b6c8f','#8f5b6c','#dad5c8'],.62,.03],
 ['Borderland','#d8bd7e','#9b7d55',['#6f7045','#8a6a4a'],.22,.1],
 ['Night frontier','#2f4858','#54606e',['#6b4c7a','#3c6e71'],.45,.1]];

// ---------- saving ----------
const KEY = 'border-dash-v1', FRESH = {level:1,coins:0,best:0,boots:0,music:true,sfx:true};
let save = {...FRESH};
try {
  const d = JSON.parse(localStorage.getItem(KEY)) || {};
  for (const k in FRESH) if (typeof d[k] === typeof FRESH[k] && !(d[k] < 0)) save[k] = d[k];
  save.level = Math.max(1, Math.floor(save.level));
} catch (e) { /* blocked or corrupted: use defaults */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };

// ---------- audio (created only after a click or key) ----------
let ac, note = 0;
function tone(f, d=.12, type='square', vol=.04) {
  if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t+d);
  o.connect(g).connect(ac.destination); o.start(); o.stop(t+d);
}
const sfx = (...f) => save.sfx && f.forEach((n,i) => setTimeout(tone, i*90, n));
function unlock() {
  const C = window.AudioContext || window.webkitAudioContext;
  if (!ac && C) ac = new C();
  if (ac && ac.state === 'suspended') ac.resume();
}
setInterval(() => { if (save.music && G && G.mode === 'play') tone([131,165,196,165,147,175,220,175][note++%8], .25, 'triangle', .035); }, 280);

// ---------- map and pathfinding ----------
let G = null, map = [], seed = 1;
const rnd = () => (seed = seed*16807 % 2147483647) / 2147483647;
const solid = (c,r) => c<0 || r<0 || c>=COLS || r>=ROWS || map[r*COLS+c] > 1;
const cell = o => (o.y/T|0)*COLS + (o.x/T|0);
const centre = i => ({x:(i%COLS+.5)*T, y:((i/COLS|0)+.5)*T});
const dist = (p,q) => Math.hypot(p.x-q.x, p.y-q.y);
function flood(from) { // breadth-first distances and parents
  const d = Array(COLS*ROWS).fill(-1), prev = d.slice(), q = [from]; d[from] = 0;
  for (const i of q) for (const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]]) {
    const c = i%COLS+x, r = (i/COLS|0)+y, j = r*COLS+c;
    if (!solid(c,r) && d[j] < 0) { d[j] = d[i]+1; prev[j] = i; q.push(j); }
  }
  return {d, prev, q};
}
function build(level) {
  const e = (level-1)%5, env = ENVS[e];
  seed = level*7919 + 13;
  map = Array(COLS*ROWS).fill(0);
  for (let r=0; r<ROWS; r++) for (let c=0; c<COLS; c++) {
    const i = r*COLS+c, road = r%4 === 2 || c%6 === 2;
    if (c === 15 && e !== 2) map[i] = road && r%4 === 2 ? 1 : 4; // river with bridges
    else if (road) map[i] = 1;
    else map[i] = rnd() < env[4] ? 2 : rnd() < env[5] ? 3 : 0;
  }
  const start = 6*COLS+8, seen = flood(start).d;
  map.forEach((v,i) => { if (v < 2 && seen[i] < 0) map[i] = 3; }); // seal unreachable pockets
  paint(env, e);
  return start;
}
function box(g,x,y,w,h,col) { g.fillStyle = col; g.fillRect(x,y,w,h); }
function disc(g,x,y,r,col) { g.fillStyle = col; g.beginPath(); g.arc(x,y,r,0,TAU); g.fill(); }
function paint(env, e) {
  map.forEach((v,i) => {
    const x = i%COLS*T, y = (i/COLS|0)*T;
    box(a,x,y,T,T,v === 1 ? env[2] : env[1]);
    for (let k=0; k<5; k++) box(a,x+rnd()*56,y+rnd()*56,4,4,'#0001');
    if (v === 1 && i%COLS === 15 && e !== 2) { box(a,x,y,T,7,'#6b3f22'); box(a,x,y+53,T,7,'#6b3f22'); }
    else if (v === 1 && (i/COLS|0)%4 === 2) box(a,x+18,y+28,24,4,'#fff8');
    if (v === 2) {
      const col = env[3][rnd()*env[3].length|0];
      box(a,x+8,y+10,54,52,'#0004'); box(a,x+2,y+2,56,54,col); box(a,x+2,y+2,56,24,'#fff3');
      if (e === 2 || e === 4) for (let k=0; k<6; k++) box(a,x+10+k%3*16,y+14+(k/3|0)*20,8,10,e === 4 ? '#ffe27a' : '#cfefff');
      else { box(a,x+2,y+27,56,4,'#0004'); box(a,x+40,y+7,9,12,'#553'); }
    }
    if (v === 3) { disc(a,x+36,y+38,23,'#0003'); disc(a,x+30,y+30,24,e === 3 ? '#77803c' : '#2e7d46'); disc(a,x+23,y+23,11,'#fff2'); }
    if (v === 4) { box(a,x,y,T,T,'#3796c4'); box(a,x+10,y+18,22,3,'#fff6'); box(a,x+30,y+42,20,3,'#fff6'); }
  });
}

// ---------- mission ----------
const TYPES = ['Catch and escort','Gather evidence','Stop the border run'];
function start() {
  const level = save.level, s = build(level), from = flood(s);
  const open = from.q.filter(i => from.d[i] > 7);
  const spot = () => centre(open[rnd()*open.length|0] ?? s);
  const type = level === 1 ? 0 : (level-1)%3, hard = Math.min(level,12);
  const gate = centre(from.q[from.q.length-1]);
  let target = spot();
  for (let n=0; n<50 && dist(target,gate) < 600; n++) target = spot();
  G = {mode:'play', level, type, hard, s, gate, home:centre(s), p:{...centre(s),a:0}, m:{...target,a:0},
    files: type === 1 ? [spot(),spot(),spot()] : [], coins: Array.from({length:12},spot),
    guards: Array.from({length:Math.min(4,level-1)}, () => ({...spot(),next:null})),
    time: 110, stam: 100, got: false, score: 0, radar: 0, wait: 0, think: 0, goal: null, pop: [], msg: '', msgT: 0, t: 0, leak: 0};
  $('screen').hidden = true; $('hud').hidden = false; touchUI();
  document.activeElement.blur(); sfx(392,523);
}
const say = m => { G.msg = m; G.msgT = 2.5; };
function burst(o, col) { for (let i=0; i<24; i++) G.pop.push({x:o.x,y:o.y,vx:Math.random()*300-150,vy:Math.random()*300-150,life:.7,col}); }
function catchHim() {
  if (!G || G.mode !== 'play' || G.got) return;
  if (G.files.length) return say('Collect all 3 case files first.');
  if (dist(G.p,G.m) > 55) { sfx(150); return say('Too far. Get close until the ring turns green.'); }
  G.got = true; G.time += 30; G.score += 500; G.wait = 2; burst(G.m,'#ffc93c'); sfx(523,659,784);
  say('Caught! Walk him to the green checkpoint.');
}
function radar() { if (G && G.mode === 'play' && G.radar <= 0) { G.radar = 10; sfx(880,988); } }

// walk one body toward a neighbouring tile centre along the shortest path
function follow(o, goal, speed, dt) {
  const here = cell(o);
  let next = goal;
  if (here !== goal) { const back = flood(goal).prev[here]; next = back >= 0 ? back : here; }
  const c = centre(next), d = dist(o,c), step = Math.min(d, speed*dt);
  if (d > .1) { o.a = Math.atan2(c.y-o.y, c.x-o.x); o.x += (c.x-o.x)/d*step; o.y += (c.y-o.y)/d*step; }
}
function slide(o, dx, dy) { // axis-separated collision, radius 15
  const free = (x,y) => [[-15,-15],[15,-15],[-15,15],[15,15]].every(([i,j]) => !solid(Math.floor((x+i)/T), Math.floor((y+j)/T)));
  if (free(o.x+dx,o.y)) o.x += dx;
  if (free(o.x,o.y+dy)) o.y += dy;
}
function flee() { // pick an escape tile
  const mine = flood(cell(G.m)), threat = flood(cell(G.p)).d, gate = cell(G.gate);
  const near = dist(G.p,G.m) < 260 + G.hard*8;
  if (G.type === 2 && !near) return gate;
  let best = cell(G.m), top = -1e9;
  for (const i of mine.q) {
    if (mine.d[i] > 4 + (G.hard/3|0)) break;
    const exits = [1,-1,COLS,-COLS].filter(k => map[i+k] < 2).length; // avoids dead ends
    const score = threat[i]*3 - mine.d[i] + exits*2 + Math.random()*(near ? 2 : 12);
    if (score > top) { top = score; best = i; }
  }
  return best;
}
function update(dt) {
  const {p,m} = G;
  G.t += dt; G.time -= dt; G.radar -= dt; G.wait -= dt; G.msgT -= dt; G.think -= dt;
  let x = !!(keys.KeyD||keys.ArrowRight) - !!(keys.KeyA||keys.ArrowLeft) + joy.x;
  let y = !!(keys.KeyS||keys.ArrowDown) - !!(keys.KeyW||keys.ArrowUp) + joy.y;
  const n = Math.hypot(x,y); if (n > 1) { x /= n; y /= n; }
  const run = n > .1 && G.stam > 1 && (keys.ShiftLeft||keys.ShiftRight||sprintTouch);
  G.stam = Math.max(0, Math.min(100, G.stam + (run ? -28 : 16+save.boots*6)*dt));
  if (n > .1) { p.a = Math.atan2(y,x); const v = (run ? 255 : 165)*dt; slide(p, x*v, y*v);
    // nudge toward the lane centre so corners do not snag
    const c = centre(cell(p)); if (Math.abs(x) > .9) slide(p,0,(c.y-p.y)*dt*5); if (Math.abs(y) > .9) slide(p,(c.x-p.x)*dt*5,0); }
  if (!G.got) {
    if (G.think <= 0 || cell(m) === G.goal) { G.goal = flee(); G.think = .7; }
    const burstRun = G.level > 2 && G.t%7 < 1.5 ? 45 : 0; // timed dashes
    follow(m, G.goal, G.t < 2 ? 60 : 135 + G.hard*4 + burstRun, dt);
    if (G.type === 2 && dist(m,G.gate) < 30) return end(false,'He slipped through the border gate.');
  } else {
    if (dist(p,m) > 48) follow(m, cell(p), 190, dt);
    if (dist(p,G.home) < 50 && dist(m,G.home) < 90) return end(true);
  }
  for (const g of G.guards) { // cronies patrol, then rush an escort
    if (g.next === null || cell(g) === g.next) { const q = flood(cell(g)).q; g.next = q[Math.random()*Math.min(q.length,40)|0]; }
    follow(g, G.got && dist(g,m) < 250 ? cell(m) : g.next, 70+G.hard*5, dt);
    if (G.got && G.wait <= 0 && dist(g,m) < 30) { G.got = false; G.wait = 3; G.goal = null; sfx(220,165); say('A crony freed him! Catch him again.'); }
    else if (dist(g,p) < 28) G.stam = Math.max(0, G.stam-60*dt);
  }
  G.coins = G.coins.filter(c => dist(p,c) > 30 || (save.coins += 5, G.score += 50, sfx(1175), false));
  G.files = G.files.filter(f => dist(p,f) > 32 || (G.score += 150, sfx(659,880), say('Case file secured.'), false));
  G.pop = G.pop.filter(q => (q.x += q.vx*dt, q.y += q.vy*dt, (q.life -= dt) > 0));
  if (G.time <= 0) end(false,'Time ran out.');
}
function end(win, why) {
  if (win) { G.score = Math.round((G.score + G.time*10) * Math.min(3, 1+(G.level-1)*.2)); save.level++; save.coins += 30; sfx(523,659,784,1047); }
  else sfx(330,262,196);
  save.best = Math.max(save.best, G.score); G.mode = win ? 'won' : 'lost'; store();
  show(win ? 'won' : 'lost', why);
}

// ---------- screens ----------
const btn = (act,label,cls='') => `<button data-act="${act}" class="${cls}">${label}</button>`;
let view = 'menu', sure = false;
function show(v, why) {
  view = v; $('screen').hidden = false; $('touch').hidden = true; $('hud').hidden = v !== 'pause';
  const sound = btn('music','Music: '+(save.music?'on':'off')) + btn('sfx','Effects: '+(save.sfx?'on':'off'));
  const next = ENVS[(save.level-1)%5][0];
  const html = {
    menu: `<h1>Border Dash</h1><p><b>Catch the Minister</b><br>He packed the loot. You have a whistle.</p><p>Next: level ${save.level}, ${next}<br>Best ${save.best}, coins ${save.coins}, areas unlocked ${Math.min(5,save.level)}/5</p>
      <div>${save.level > 1 ? btn('play','Continue','main')+btn('new','New game') : btn('play','Start game','main')}</div>
      <div>${sound}${save.boots < 3 ? btn('boots',`Better boots ${save.boots}/3 (100 coins)`) : ''}${btn('reset',sure?'Tap again to erase':'Reset progress')}</div>
      <p><a href="pages/help.html">How to play</a> &nbsp; <a href="pages/about.html">About</a> &nbsp; <a href="pages/privacy.html">Privacy</a></p>`,
    pause: `<h2>Paused</h2><div>${btn('resume','Resume','main')}${btn('play','Restart')}${btn('menu','Main menu')}</div><div>${sound}</div>`,
    won: `<h1>Caught!</h1><p>Level complete. Score ${G&&G.score}. You earned 30 bonus coins.<br>Next stop: ${next}.</p><div>${btn('play','Next level','main')}${btn('menu','Main menu')}</div>`,
    lost: `<h1>He got away</h1><p>${why} Score ${G&&G.score}.</p><div>${btn('play','Try again','main')}${btn('menu','Main menu')}</div>`
  }[v];
  $('screen').innerHTML = `<section class="card">${html}</section>`;
}
function pause() {
  if (G && G.mode === 'play') { G.mode = 'pause'; release(); store(); show('pause'); }
}
function resume() { G.mode = 'play'; $('screen').hidden = true; $('hud').hidden = false; touchUI(); document.activeElement.blur(); }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act; unlock(); sfx(440);
  if (act !== 'reset') sure = false;
  if (act === 'pause') return pause();
  if (act === 'resume') return resume();
  if (act === 'play') return start();
  if (act === 'new') { save.level = 1; store(); return start(); }
  if (act === 'music' || act === 'sfx') save[act] = !save[act];
  if (act === 'boots' && save.coins >= 100) { save.coins -= 100; save.boots++; }
  if (act === 'reset') { if (sure) save = {...FRESH}; sure = !sure; }
  if (act === 'menu') G = null;
  store(); show(act === 'menu' || !G ? 'menu' : view);
});

// ---------- input ----------
const keys = {}, joy = {x:0,y:0}; let sprintTouch = false, touch = matchMedia('(pointer:coarse)').matches;
const touchUI = () => $('touch').hidden = !(touch && G && G.mode === 'play');
function release() { for (const k in keys) keys[k] = false; joy.x = joy.y = 0; sprintTouch = false; $('knob').style.transform = ''; }
addEventListener('keydown', e => {
  unlock();
  if (e.code === 'Escape' && !e.repeat) { if (view === 'pause' && G && G.mode === 'pause') resume(); else pause(); return; }
  if (!G || G.mode !== 'play') return;
  if (/Arrow|Space/.test(e.code)) e.preventDefault();
  keys[e.code] = true;
  if (e.code === 'Space' && !e.repeat) catchHim();
  if (e.code === 'KeyM') radar();
});
addEventListener('keyup', e => keys[e.code] = false);
addEventListener('blur', () => { release(); pause(); });
document.addEventListener('visibilitychange', () => document.hidden && pause());
addEventListener('touchstart', () => { touch = true; touchUI(); }, {passive:true});
let stick = null;
function move(e) {
  if (e.pointerId !== stick) return;
  const r = $('joy').getBoundingClientRect(), x = (e.clientX-r.left-r.width/2)/45, y = (e.clientY-r.top-r.height/2)/45, n = Math.max(1,Math.hypot(x,y));
  joy.x = x/n; joy.y = y/n; $('knob').style.transform = `translate(${joy.x*38}px,${joy.y*38}px)`;
}
$('joy').onpointerdown = e => { stick = e.pointerId; $('joy').setPointerCapture(stick); move(e); };
$('joy').onpointermove = move;
$('joy').onpointerup = $('joy').onpointercancel = e => { if (e.pointerId === stick) { stick = null; joy.x = joy.y = 0; $('knob').style.transform = ''; } };
$('run').onpointerdown = e => { $('run').setPointerCapture(e.pointerId); sprintTouch = true; };
$('run').onpointerup = $('run').onpointercancel = () => sprintTouch = false;
$('catch').onpointerdown = () => { unlock(); catchHim(); };
$('radar').onpointerdown = radar;
addEventListener('contextmenu', e => e.preventDefault());

// ---------- drawing ----------
function person(o, shirt, kind) {
  const bob = Math.sin(performance.now()/90 + o.x)*2;
  ctx.save(); ctx.translate(o.x,o.y);
  disc(ctx,3,8,17,'#0004');
  disc(ctx,-7,13+bob,6,'#222'); disc(ctx,7,13-bob,6,'#222');
  disc(ctx,0,2,16,shirt); disc(ctx,0,-10,11,'#e8ac7c');
  disc(ctx,Math.cos(o.a)*5-4,-11+Math.sin(o.a)*3,2,'#111'); disc(ctx,Math.cos(o.a)*5+4,-11+Math.sin(o.a)*3,2,'#111');
  if (kind === 'm') { // top hat, moustache, loot case
    box(ctx,-14,-21,28,4,'#111'); box(ctx,-9,-35,18,15,'#111'); box(ctx,-9,-25,18,4,'#e4423b');
    box(ctx,-9,-5,18,4,'#2b1a10'); box(ctx,13,2,17,13,'#8a5a20'); box(ctx,19,6,5,5,'#ffc93c');
  } else { box(ctx,-12,-21,24,7,kind === 'p' ? '#14213d' : '#4a2467'); if (kind === 'p') disc(ctx,0,-18,3,'#ffc93c'); }
  ctx.restore();
}
function ring(o,r,col) { ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(o.x,o.y,r,0,TAU); ctx.stroke(); }
function draw() {
  const dpr = Math.min(2,devicePixelRatio||1), w = innerWidth, h = innerHeight;
  if (canvas.width !== Math.round(w*dpr) || canvas.height !== Math.round(h*dpr)) { canvas.width = Math.round(w*dpr); canvas.height = Math.round(h*dpr); }
  if (!G) { ctx.setTransform(1,0,0,1,0,0); ctx.drawImage(art,0,0,canvas.width,canvas.height); return; }
  const z = Math.max(.65, Math.min(1.4, Math.min(w,h)/600, Math.max(w/W,h/H)));
  const top = 100, bottom = touch ? 180 : 0; // room for HUD and thumbs
  const cam = (pos,view,size,a0,b0) => size*z <= view-a0-b0 ? (view+a0-b0-size*z)/2 : Math.min(a0, Math.max(view-b0-size*z, (view+a0-b0)/2-pos*z));
  ctx.setTransform(dpr,0,0,dpr,0,0); box(ctx,0,0,w,h,'#14213d');
  ctx.translate(cam(G.p.x,w,W,0,0), cam(G.p.y,h,H,top,bottom)); ctx.scale(z,z);
  ctx.drawImage(art,0,0);
  const pulse = 30 + Math.sin(G.t*5)*5;
  if (G.got) { // dotted route to the checkpoint
    const prev = flood(cell(G.home)).prev;
    for (let i = prev[cell(G.p)]; i >= 0; i = prev[i]) { const c = centre(i); disc(ctx,c.x,c.y,6,'#fff'); }
  }
  ring(G.home,pulse,'#35e08f'); box(ctx,G.home.x-2,G.home.y-44,4,44,'#fff'); box(ctx,G.home.x+2,G.home.y-44,24,15,'#17745c');
  if (G.type === 2) { ring(G.gate,pulse,'#e4423b'); box(ctx,G.gate.x-28,G.gate.y-6,56,12,'#e4423b'); box(ctx,G.gate.x-10,G.gate.y-6,20,12,'#fff'); }
  for (const c of G.coins) { disc(ctx,c.x,c.y,9,'#ffc93c'); disc(ctx,c.x,c.y,4,'#c98b00'); }
  for (const f of G.files) { box(ctx,f.x-12,f.y-15,24,30,'#fff'); box(ctx,f.x-7,f.y-7,14,3,'#e4423b'); box(ctx,f.x-7,f.y+2,14,3,'#333'); ring(f,pulse,'#fff'); }
  for (const g of G.guards) person(g,'#7b3fa0');
  if (!G.got) ring(G.m,28,dist(G.p,G.m) <= 55 && !G.files.length ? '#35e08f' : '#e4423b');
  person(G.m,'#f4f1ff','m'); person(G.p,'#17745c','p');
  if (G.radar > 7) { // arrow to the target
    ctx.save(); ctx.translate(G.p.x,G.p.y); ctx.rotate(Math.atan2(G.m.y-G.p.y,G.m.x-G.p.x));
    box(ctx,35,-4,30,8,'#e4423b'); disc(ctx,70,0,9,'#e4423b'); ctx.restore(); ring(G.m,pulse+20,'#fff');
  }
  for (const q of G.pop) box(ctx,q.x,q.y,7,7,q.col);
}
function hud() {
  const t = Math.max(0,Math.ceil(G.time));
  const goal = G.msgT > 0 ? G.msg : G.got ? 'Escort him to the green checkpoint.' : G.files.length ? `Find ${G.files.length} case file(s).` : G.type === 2 ? 'Catch him before he reaches the red gate.' : 'Catch the minister.';
  const set = (id,v) => { if ($(id).textContent !== v) $(id).textContent = v; };
  set('lvl',`Level ${G.level}: ${ENVS[(G.level-1)%5][0]}`); set('time',`Time ${t}`); set('score',`Score ${G.score}`); set('coins',`Coins ${save.coins}`);
  set('goal',`${TYPES[G.type]}. ${goal}`); $('stam').style.width = G.stam+'%'; set('radar',G.radar > 0 ? String(Math.ceil(G.radar)) : 'Radar');
}
let last = 0;
function frame(now) {
  const dt = Math.min(.05,(now-last)/1000 || 0); last = now;
  if (G && G.mode === 'play') update(dt);
  if (G) hud();
  draw(); requestAnimationFrame(frame);
}
build(save.level); show('menu'); requestAnimationFrame(frame);
window.borderDash = {get game(){return G}, get save(){return save}}; // used for testing
})();
