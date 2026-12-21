(()=>{
'use strict'
const $=s=>document.querySelector(s)
const NS='http://www.w3.org/2000/svg'
const scene=$('#scene'),card=$('#card'),bear=$('#bear'),stand=$('#stand'),ball=$('#ball'),splashG=$('#splash')
const marker=$('#marker'),diveBtn=$('#dive'),title=$('#title'),hud=$('#hud'),callout=$('#callout'),controls=$('#controls'),result=$('#result')
const BEST='fd.cannonball.best',SOUND='fd.cannonball.sound'
const BOARD={x:178,y:171},RING={x:400,y:380}
const periods=[1.5,1.2,0.95]
const mem={}
const store={get(k){try{const v=localStorage.getItem(k);return v==null?(k in mem?mem[k]:null):v}catch(e){return k in mem?mem[k]:null}},set(k,v){mem[k]=String(v);try{localStorage.setItem(k,v)}catch(e){}}}
const EMOJI={perfect:'💯',great:'🌊',good:'💦',flop:'🫠'}
const FACTS=[
  'Real history: Lake Olympia was a man-made swimming lake in the Glenbrook Basin, between Grass Valley and Nevada City. It had a four-tiered high-dive tower.',
  'Real history: besides the high dive, Lake Olympia had rings to swing out over the water, plus canoes and rowboats.',
  'Real history: the Miners’ Union Picnic at Lake Olympia had swimming and diving contests. The site is now the Glenbrook Plaza shopping center.'
]
const SRC='https://nevadacountygold.com/experience/festivals-fun-events/28-main-menu/about/history/115-even-great-places-can-slip-away'
const track=(n,o)=>{try{if(window.gtag)gtag('event',n,o||{})}catch(e){}}

let state='aim',dive=0,scores=[],kinds=[],t0=performance.now(),pos=.5,raf=0,soundOn=store.get(SOUND)==='1',audio,started=false,rounds=0

function rand(seed){return()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646}}
function pines(){
  const r=rand(42),g=$('#pines');let d=''
  for(let x=-1200;x<1800;x+=9+r()*16){
    if(x>20&&x<140)continue
    const h=14+r()*26,w=h*.34,y=300+r()*3
    d+=`M${x.toFixed(1)},${(y-h).toFixed(1)}L${(x+w).toFixed(1)},${y.toFixed(1)}L${(x-w).toFixed(1)},${y.toFixed(1)}Z`
  }
  const p=document.createElementNS(NS,'path');p.setAttribute('d',d);g.append(p)
}
function fit(){
  const w=card.clientWidth,h=card.clientHeight;if(!w||!h)return
  const RX=30,RY=55,RW=440,RH=350
  const top=title.offsetTop+title.offsetHeight+6,bottom=h-controls.offsetTop+6
  const aw=w,ah=Math.max(120,h-top-bottom),s=Math.min(aw/RW,ah/RH)
  const x0=RX+RW/2-(w/2)/s,y0=RY+RH/2-(top+ah/2)/s
  scene.setAttribute('viewBox',`${x0.toFixed(1)} ${y0.toFixed(1)} ${(w/s).toFixed(1)} ${(h/s).toFixed(1)}`)
}
function tri(t,period){const u=(t/period)%1;return u<.5?u*2:2-u*2}
function loop(now){
  if(state==='aim'){pos=tri((now-t0)/1000,periods[dive]);marker.style.left=(pos*100).toFixed(2)+'%'}
  raf=requestAnimationFrame(loop)
}

function grade(p){
  const d=Math.abs(p-.5)
  if(d<.04)return{pts:100,label:'PERFECT CANNONBALL!',kind:'perfect'}
  if(d<.15)return{pts:Math.round(95-(d-.04)/.11*20),label:'Huge splash!',kind:'great'}
  if(d<.30)return{pts:Math.round(70-(d-.15)/.15*25),label:'Nice splash',kind:'good'}
  return{pts:Math.max(10,Math.round(35-(d-.30)/.2*25)),label:'Belly flop! Ouch.',kind:'flop'}
}
const feet=p=>Math.round(3+p*.27)

function setBear(x,y,rot=0,sx=1,sy=1){bear.setAttribute('transform',`translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${rot.toFixed(1)}) scale(${sx},${sy})`)}
function pose(which){stand.style.display=which==='stand'?'':'none';ball.style.display=which==='ball'?'':'none'}
function anim(ms,step){return new Promise(res=>{const s=performance.now();const f=now=>{const u=Math.min(1,(now-s)/ms);step(u);u<1?requestAnimationFrame(f):res()};requestAnimationFrame(f)})}
const wait=ms=>new Promise(r=>setTimeout(r,ms))
const ease=u=>1-Math.pow(1-u,3)

async function go(){
  if(state!=='aim')return
  state='flight'
  const g=grade(pos)
  if(!started){started=true;track('cannonball_first_dive')}
  diveBtn.classList.remove('pulse')
  $('#meter').setAttribute('data-hit',g.kind)
  controls.classList.add('off');diveBtn.disabled=true
  title.classList.add('gone');hud.hidden=false
  if(soundOn)boing()
  await anim(160,u=>setBear(BOARD.x,BOARD.y,0,1,1-.12*Math.sin(u*Math.PI)))
  const flop=g.kind==='flop',sx=BOARD.x,sy=flop?BOARD.y:BOARD.y-40,ex=RING.x,ey=flop?RING.y+8:RING.y,h=flop?110:150
  if(!flop)pose('ball')
  await anim(900,u=>{
    const x=sx+(ex-sx)*u,y=sy+(ey-sy)*u-4*h*u*(1-u)
    flop?setBear(x,y,-90*ease(u)):setBear(x,y,560*u)
  })
  if(soundOn&&!flop)whoosh()
  bear.style.display='none'
  splash(g.pts/100,flop)
  if(soundOn)splashSound(g.pts/100)
  scores.push(g.pts);kinds.push(g.kind);dive++
  updateHud()
  $('#hint').textContent=dive>=3?'Final splash coming up…':dive===2?'Dive 3 of 3 · last one, fastest marker!':'Dive 2 of 3 · a bit faster now'
  if(g.kind==='perfect'||flop)shake(flop?6:10)
  callout.className='callout '+g.kind
  callout.innerHTML='<span class="em">'+EMOJI[g.kind]+'</span>'+g.label+'<small>'+(flop?'Smack. ':'')+feet(g.pts)+'-ft splash · +'+g.pts+'</small>'
  void callout.offsetWidth
  callout.classList.add('show')
  await wait(1250)
  callout.classList.remove('show')
  $('#meter').removeAttribute('data-hit')
  pose('stand');setBear(BOARD.x,BOARD.y);bear.style.display=''
  if(bear.animate)bear.animate([{opacity:0},{opacity:1}],{duration:300})
  if(dive>=3)return finish()
  state='aim';t0=performance.now();controls.classList.remove('off');diveBtn.disabled=false
}
function shake(px){if(!card.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return;card.animate([{transform:'translate(0,0)'},{transform:'translate('+px+'px,'+(-px/2)+'px)'},{transform:'translate('+(-px)+'px,'+(px/3)+'px)'},{transform:'translate('+(px/2)+'px,0)'},{transform:'translate(0,0)'}],{duration:360})}

function updateHud(){
  $('#diveNo').textContent=dive>=3?'All 3 dives':'Dive '+(dive+1)+' of 3'
  document.querySelectorAll('#pips i').forEach((p,i)=>{p.className=i<dive?'done '+kinds[i]:'';p.textContent=i<dive?EMOJI[kinds[i]]:''})
  $('#total').textContent=scores.reduce((a,b)=>a+b,0)+' pts'
}

function splash(power,flop){
  const parts=[],n=Math.round(10+28*power),G=900
  const col=document.createElementNS(NS,'path');col.setAttribute('fill','#e9fbf6');col.setAttribute('stroke','#12323a');col.setAttribute('stroke-width','2');splashG.append(col)
  const rings=[0,1,2].map(i=>{const e=document.createElementNS(NS,'ellipse');e.setAttribute('cx',RING.x);e.setAttribute('cy',RING.y+4);e.setAttribute('fill','none');e.setAttribute('stroke','#e9fbf6');e.setAttribute('stroke-width',3-i*.6);splashG.prepend(e);return e})
  for(let i=0;i<n;i++){
    const c=document.createElementNS(NS,'circle')
    c.setAttribute('r',(2+Math.random()*(3+3*power)).toFixed(1))
    c.setAttribute('fill',i%3?'#e9fbf6':'#9fe1d6');c.setAttribute('stroke','#12323a');c.setAttribute('stroke-width','1.2')
    splashG.append(c)
    const spread=flop?1.6:1
    parts.push({c,x:RING.x+(Math.random()-.5)*20,y:RING.y,vx:(Math.random()-.5)*(80+200*power)*spread,vy:-(.55+Math.random()*.45)*(flop?160+120*power:200+460*power)})
  }
  const colH=flop?18+20*power:30+190*power,colW=flop?42:16+18*power
  const start=performance.now(),dur=1450
  const f=now=>{
    const t=(now-start)/1000,u=Math.min(1,(now-start)/dur)
    for(const p of parts){const x=p.x+p.vx*t,y=p.y+p.vy*t+.5*G*t*t;p.c.setAttribute('cx',x.toFixed(1));p.c.setAttribute('cy',Math.min(y,RING.y+2).toFixed(1));p.c.style.opacity=y>RING.y?0:1}
    const k=Math.sin(Math.min(1,u*1.6)*Math.PI),hh=colH*k,ww=colW*(1+u*.6)
    col.setAttribute('d',`M${RING.x-ww},${RING.y} Q${RING.x-ww*.5},${RING.y-hh*.6} ${RING.x-ww*.25},${RING.y-hh} Q${RING.x},${RING.y-hh*1.12} ${RING.x+ww*.25},${RING.y-hh} Q${RING.x+ww*.5},${RING.y-hh*.6} ${RING.x+ww},${RING.y}Z`)
    col.style.opacity=k<.02&&u>.3?0:1
    rings.forEach((e,i)=>{const v=Math.max(0,u-i*.12);e.setAttribute('rx',(20+v*(70+110*power)).toFixed(1));e.setAttribute('ry',(6+v*(18+26*power)).toFixed(1));e.style.opacity=(1-v)*.8})
    if(u<1)requestAnimationFrame(f);else splashG.replaceChildren()
  }
  requestAnimationFrame(f)
}

const ratings=[[285,'Olympic Bear 🥇','Coach says: frame it.'],[240,'Varsity Splasher','The lifeguard got wet. Nice.'],[180,'Junior Varsity','Solid tuck. Bigger next time.'],[100,'Dock Dipper','Respectable. The ducks noticed.'],[0,'Belly Flop Club','Ouch. The team believes in you.']]
function finish(){
  state='done'
  const total=scores.reduce((a,b)=>a+b,0),prev=+store.get(BEST)||0,best=Math.max(prev,total)
  store.set(BEST,best)
  const r=ratings.find(x=>total>=x[0])
  $('#finalScore').textContent='0'
  $('#emojis').textContent=kinds.map(k=>EMOJI[k]).join(' ')
  $('#rating').textContent=r[1]
  $('#breakdown').textContent=scores.map((s,i)=>'Dive '+(i+1)+': '+s).join(' · ')+' · '+r[2]
  $('#best').textContent=total>prev&&prev?'New personal best! (was '+prev+')':'Personal best: '+best
  $('#shared').textContent='';$('#copybox').hidden=true
  const f=$('#fact');f.textContent=FACTS[rounds%FACTS.length]+' ';const a=document.createElement('a');a.href=SRC;a.target='_blank';a.rel='noopener';a.textContent='Source';f.append(a)
  rounds++
  controls.hidden=true;result.hidden=false;callout.classList.remove('show')
  result.classList.remove('pop');void result.offsetWidth;result.classList.add('pop')
  const el=$('#finalScore'),reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
  if(reduce)el.textContent=total
  else anim(700,u=>{el.textContent=Math.round(total*ease(u))}).then(()=>{if(soundOn)fanfare(total)})
  try{$('#again').focus({preventScroll:true})}catch(e){}
  track('cannonball_finish',{value:total,rating:r[1]})
}
function restart(){
  dive=0;scores=[];kinds=[];updateHud();result.hidden=true;controls.hidden=false;controls.classList.remove('off');diveBtn.disabled=false
  $('#hint').textContent='Dive 1 of 3 · stop the marker in the middle';state='aim';t0=performance.now()
  track('cannonball_replay')
}
function shareText(){
  const total=scores.reduce((a,b)=>a+b,0)
  return '🐻 Lake Olympia Cannonball '+total+'/300\n'+kinds.map(k=>EMOJI[k]).join('')+' '+$('#rating').textContent+'\n'+location.origin+location.pathname
}
function legacyCopy(text){
  const box=$('#copybox');box.value=text;box.hidden=false
  try{box.focus();box.select();box.setSelectionRange(0,text.length);return document.execCommand('copy')}catch(e){return false}
}
async function share(){
  const text=shareText(),out=$('#shared')
  track('cannonball_share')
  try{
    if(navigator.share){await navigator.share({text});out.textContent='Thanks for sharing!';return}
  }catch(e){if(e&&e.name==='AbortError')return}
  try{await navigator.clipboard.writeText(text);out.textContent='Copied! Paste it in a comment or post.';return}catch(e){}
  out.textContent=legacyCopy(text)?'Copied! Paste it in a comment or post.':'Copy this and paste it anywhere:'
}

function ctx(){if(!audio){const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;audio=new C()}if(audio.state==='suspended')audio.resume();return audio}
function tone(freq,dur,vol){const a=ctx();if(!a)return;const o=a.createOscillator(),g=a.createGain();o.type='sine';o.frequency.setValueAtTime(freq,a.currentTime);o.frequency.exponentialRampToValueAtTime(freq*1.8,a.currentTime+dur);g.gain.setValueAtTime(vol,a.currentTime);g.gain.exponentialRampToValueAtTime(.0001,a.currentTime+dur);o.connect(g).connect(a.destination);o.start();o.stop(a.currentTime+dur)}
function splashSound(power){
  const a=ctx();if(!a)return
  const len=.25+power*.6,buf=a.createBuffer(1,Math.floor(a.sampleRate*len),a.sampleRate),d=buf.getChannelData(0)
  for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,2)
  const s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain()
  s.buffer=buf;f.type='lowpass';f.frequency.value=600+power*1400;g.gain.value=.25+power*.35
  s.connect(f).connect(g).connect(a.destination);s.start()
}
function boing(){const a=ctx();if(!a)return;const t=a.currentTime,o=a.createOscillator(),g=a.createGain();o.type='triangle';o.frequency.setValueAtTime(140,t);o.frequency.exponentialRampToValueAtTime(420,t+.12);o.frequency.exponentialRampToValueAtTime(220,t+.28);g.gain.setValueAtTime(.12,t);g.gain.exponentialRampToValueAtTime(.0001,t+.3);o.connect(g).connect(a.destination);o.start(t);o.stop(t+.3)}
function whoosh(){const a=ctx();if(!a)return;const len=.5,buf=a.createBuffer(1,Math.floor(a.sampleRate*len),a.sampleRate),d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.sin(Math.PI*i/d.length)*.5;const s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain(),t=a.currentTime;s.buffer=buf;f.type='bandpass';f.Q.value=1.2;f.frequency.setValueAtTime(400,t);f.frequency.exponentialRampToValueAtTime(1600,t+len);g.gain.value=.08;s.connect(f).connect(g).connect(a.destination);s.start(t-.0)}
function fanfare(total){const notes=total>=240?[523,659,784,1047]:total>=100?[523,659,784]:[392,330];notes.forEach((n,i)=>setTimeout(()=>tone(n,.16,.05),i*110))}
function renderSound(){const b=$('#sound');b.textContent=soundOn?'Sound on':'Sound off';b.setAttribute('aria-pressed',soundOn)}

diveBtn.addEventListener('click',go)
const onCard=e=>{if(e.target.closest&&e.target.closest('button,a,.result,textarea'))return;if(state==='aim'){e.preventDefault();go()}}
if(window.PointerEvent)card.addEventListener('pointerdown',onCard)
else{card.addEventListener('touchstart',onCard,{passive:false});card.addEventListener('mousedown',onCard)}
addEventListener('keydown',e=>{if((e.code==='Space'||e.key==='Enter')&&state==='aim'&&!(e.target.closest&&e.target.closest('a,button,textarea'))){e.preventDefault();go()}})
$('#again').addEventListener('click',restart)
$('#share').addEventListener('click',share)
$('#sound').addEventListener('click',()=>{soundOn=!soundOn;store.set(SOUND,soundOn?'1':'0');renderSound();if(soundOn)tone(660,.12,.06)})
addEventListener('resize',fit)
if(window.ResizeObserver)new ResizeObserver(fit).observe(card)

pines();fit();if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fit);renderSound();updateHud();raf=requestAnimationFrame(loop)
window.__cannonball={get state(){return state},get pos(){return pos},get scores(){return scores.slice()},shareText}
})()
