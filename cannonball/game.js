(()=>{
'use strict'
const $=s=>document.querySelector(s)
const NS='http://www.w3.org/2000/svg'
const scene=$('#scene'),card=$('#card'),bear=$('#bear'),stand=$('#stand'),ball=$('#ball'),board=$('#springboard'),splashG=$('#splash')
const marker=$('#marker'),meter=$('#meter'),hint=$('#hint'),diveBtn=$('#dive'),title=$('#title'),hud=$('#hud'),callout=$('#callout'),controls=$('#controls'),result=$('#result')
const BEST='fd.cannonball.best',SOUND='fd.cannonball.sound',DAILY='fd.cannonball.daily',STYLES_KEY='fd.cannonball.styles',STYLE_KEY='fd.cannonball.style',FACT_KEY='fd.cannonball.fact'
const BOARD={x:178,y:171},RING={x:400,y:380}
const periods=[1.5,1.2,0.95]
const mem={}
const store={get(k){try{const v=localStorage.getItem(k);return v==null?(k in mem?mem[k]:null):v}catch(e){return k in mem?mem[k]:null}},set(k,v){mem[k]=String(v);try{localStorage.setItem(k,v)}catch(e){}}}
const canSave=(()=>{try{localStorage.setItem('fd.t','1');const ok=localStorage.getItem('fd.t')==='1';localStorage.removeItem('fd.t');return ok}catch(e){return false}})()
const json=(k,d)=>{try{const v=JSON.parse(store.get(k));return v==null?d:v}catch(e){return d}}
const SQUARE={perfect:'🟨',great:'🟩',good:'🟧',flop:'🟥'}
const icon=n=>'<svg class="i" aria-hidden="true"><use href="../assets/icons.svg#'+n+'"/></svg>'
const NCG='https://nevadacountygold.com/experience/festivals-fun-events/28-main-menu/about/history/115-even-great-places-can-slip-away'
const NCHS='https://www.youtube.com/watch?v=Gf8A-7XLPA8'
const FACTS=[
  ['Lake Olympia was made by damming Little Wolf Creek in the marshy Glenbrook Basin, between Grass Valley and Nevada City.',NCG],
  ['The lake had a four-tiered high-dive tower, plus rings to swing out over the water.',NCG],
  ['Olympia Park was a resort for swimming, boating, music, dancing and picnics from 1901 to 1958.',NCHS],
  ['A raised walkway about 200 feet long led to an island pavilion, built around 1912, with a dance floor mounted on coil springs.',NCG],
  ['In its heyday, nationally known jazz and swing bands played the island dance floor.',NCHS],
  ['Locals recall swimming lessons from Frank Johnson, the one-armed lifeguard.',NCG],
  ['The Miners’ Union Picnic at the lake had swimming and diving contests, plus mucking and drilling contests and Cornish wrestling.',NCG],
  ['From 1901, Nevada County Traction Company streetcars ran between Grass Valley and Nevada City, as often as every 15 minutes on big event days.',NCG],
  ['One account says pavilion fistfights could end with the loser tossed into the lake, and a staff member’s job was “retrieval by rowboat.”',NCG],
  ['By the late 1950s the dam had washed out twice, and in 1958 the old dance floor, by then a roller rink, burned down.',NCG],
  ['Building of the Glenbrook Plaza shopping center began on the old lake site in the mid-1970s.',NCG]
]
const STYLES=[{id:'cannonball',name:'Cannonball',need:0,perfect:'Perfect cannonball'},{id:'canopener',name:'Can opener',need:200,perfect:'Perfect can opener'},{id:'swan',name:'Swan dive',need:270,perfect:'Gorgeous swan'}]
const track=(n,o)=>{try{if(window.gtag)gtag('event',n,o||{})}catch(e){}}

function today(){
  let y,m,d
  try{const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'numeric',day:'numeric'}).formatToParts(new Date());const g=t=>+parts.find(p=>p.type===t).value;y=g('year');m=g('month');d=g('day')}
  catch(e){const n=new Date();y=n.getFullYear();m=n.getMonth()+1;d=n.getDate()}
  return Math.round((Date.UTC(y,m-1,d)-Date.UTC(2026,11,20))/864e5)+1
}
function conditions(day){
  const r=rand(day*9973+12345);r();r()
  const winds=[-.12,-.08,-.05,0,.05,.08,.12],boards=[['Stiff board',1.15],['Standard board',1],['Springy board',.85]]
  const wind=winds[Math.floor(r()*winds.length)],b=boards[Math.floor(r()*boards.length)],chop=r()<.35?.6:0
  const strength=Math.abs(wind)>.1?'Gusty':Math.abs(wind)>.06?'Breezy':'Light'
  const windLabel=wind===0?'Calm air':strength+' wind '+(wind>0?'→':'←')
  const aim=wind===0?'Aim dead center':'Aim '+(wind>0?'right':'left')+' of center'
  return{center:.5+wind,k:b[1],chop,wind,windLabel,board:b[0],aim,summary:windLabel+' · '+b[0]+(chop?' · Choppy':'')}
}
const FREE={center:.5,k:1,chop:0,wind:0,summary:'Free play',aim:'Aim dead center'}

function rand(seed){return()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646}}
let skip=null,doneAt=0,hop=0,landed=false,state='aim',dive=0,scores=[],kinds=[],t0=performance.now(),pos=.5,raf=0,soundOn=store.get(SOUND)!=='0',audio,started=false
let day=today(),cond=conditions(day),mode='daily',practice=false
let unlocked=json(STYLES_KEY,['cannonball']),style=store.get(STYLE_KEY)||'cannonball'
if(unlocked.indexOf(style)<0)style='cannonball'
function dailyState(){const d=json(DAILY,{});d.scores=d.scores||{};d.streak=d.streak||0;return d}
function liveStreak(d){return d.last===day||d.last===day-1?d.streak:0}
function cur(){return mode==='daily'?cond:FREE}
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
  if(state==='aim'){const c=cur();let u=tri((now-t0)/1000,periods[Math.min(dive,2)]*c.k);if(c.chop)u=u-c.chop*Math.sin(2*Math.PI*u)/(2*Math.PI);pos=u;marker.style.left=(pos*100).toFixed(2)+'%';bounce(now)}
  raf=requestAnimationFrame(loop)
}

const RM=matchMedia('(prefers-reduced-motion: reduce)')
function bounce(now){
  if(RM.matches)return
  const c=cur(),d=Math.abs(pos-c.center),a=Math.min(1,d/Math.max(c.center,1-c.center)),amp=Math.min(1,(now-t0)/400)
  const load=Math.max(0,1-d/.05)*amp,bend=6/c.k*load
  if(load>0&&!landed&&amp===1&&soundOn&&audio&&audio.state==='running')thump()
  landed=load>0
  hop=14*amp*(1-(1-a)*(1-a))
  flexBoard(bend)
  setBear(BOARD.x,BOARD.y-hop+bend*.69,0,1,1-.08*load)
}
function grade(p){
  const d=Math.abs(p-cur().center)
  if(d<.04)return{pts:100,label:STYLES.find(x=>x.id===style).perfect,kind:'perfect'}
  if(d<.15)return{pts:Math.round(95-(d-.04)/.11*20),label:'Huge splash',kind:'great'}
  if(d<.30)return{pts:Math.round(70-(d-.15)/.15*25),label:'Nice splash',kind:'good'}
  return{pts:Math.max(10,Math.round(35-(d-.30)/.2*25)),label:'Belly flop',kind:'flop'}
}
const feet=p=>Math.round(3+p*.27)
const timing={perfect:'Right on target',great:'Just off target',good:'Outside the green',flop:'Missed the target'}

function setBear(x,y,rot=0,sx=1,sy=1){bear.setAttribute('transform',`translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${rot.toFixed(1)}) scale(${sx},${sy})`)}
function flexBoard(bend){board.setAttribute('d',`M107.5,174.5 Q150,174.5 192.5,${(174.5+bend).toFixed(1)}`)}
function pose(which,leg){stand.style.display=which==='stand'?'':'none';ball.style.display=which==='ball'?'':'none';$('#leg').style.display=leg?'':'none'}
function anim(ms,step){return new Promise(res=>{const s=performance.now();const f=now=>{const u=Math.min(1,(now-s)/ms);step(u);u<1?requestAnimationFrame(f):res()};requestAnimationFrame(f)})}
const pause=ms=>new Promise(r=>{const t=setTimeout(done,ms);function done(){clearTimeout(t);skip=null;r()}skip=done})
const ease=u=>1-Math.pow(1-u,3)

async function go(){
  if(state!=='aim')return
  state='flight'
  const g=grade(pos)
  if(!started){started=true;track('cannonball_first_dive')}
  diveBtn.classList.remove('pulse')
  meter.dataset.hit=g.kind
  hint.textContent=timing[g.kind]
  diveBtn.disabled=true
  diveBtn.textContent='In the air'
  title.classList.add('gone');hud.hidden=false
  if(soundOn)boing()
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
  const bend=reduce?0:12/cur().k
  const h0=hop;hop=0
  await anim(160,u=>{
    const load=Math.sin(u*Math.PI)
    if(bend)flexBoard(bend*load)
    setBear(BOARD.x,BOARD.y-h0*(1-ease(u))+bend*load*.69,0,1,1-.12*load)
  })
  const flop=g.kind==='flop',swan=style==='swan'&&!flop,can=style==='canopener'&&!flop
  const sx=BOARD.x,sy=flop||swan?BOARD.y:BOARD.y-40,ex=RING.x,ey=flop?RING.y+8:RING.y,h=flop?110:swan?190:150
  if(can)pose('ball',true);else if(!flop&&!swan)pose('ball')
  if(soundOn&&!flop)setTimeout(whoosh,300)
  let rebounding=Boolean(bend)
  await anim(swan?1050:900,u=>{
    if(rebounding){
      const t=Math.min(1,u/.38)
      flexBoard(-bend*.6*(1-t)*Math.sin(t*Math.PI*3))
      rebounding=t<1
    }
    const x=sx+(ex-sx)*u,y=sy+(ey-sy)*u-4*h*u*(1-u)
    if(flop)setBear(x,y,-90*ease(u))
    else if(swan)setBear(x,y,170*u*u)
    else if(can)setBear(x,y,-30+20*Math.sin(u*Math.PI*3))
    else setBear(x,y,560*u)
  })
  bear.style.display='none'
  const vis=swan?.18:g.pts/100
  splash(vis,flop,can)
  if(soundOn)splashSound(vis)
  diveBtn.textContent='Splash!'
  scores.push(g.pts);kinds.push(g.kind);dive++
  updateHud()
  if(g.kind==='perfect'||flop)shake(flop?6:10)
  if(soundOn)flop?groan():g.kind!=='good'&&cheer(g.kind==='perfect'?1:.55)
  callout.className='callout '+g.kind
  callout.innerHTML=g.label+'<small>'+(flop?'Smack. ':'')+(swan?'Judges: 10/10 grace. 2-ft splash':feet(g.pts)+'-ft splash')+' · +'+g.pts+'</small>'
  void callout.offsetWidth
  callout.classList.add('show')
  await pause(dive>=3?1000:800)
  callout.classList.remove('show')
  delete meter.dataset.hit
  pose('stand');setBear(BOARD.x,BOARD.y);bear.style.display=''
  if(bear.animate)bear.animate([{opacity:0},{opacity:1}],{duration:300})
  diveBtn.textContent='Tap to dive'
  if(dive>=3)return finish()
  state='aim';t0=performance.now();hint.textContent=hintText();diveBtn.disabled=false
}
function hintText(){
  const pre=mode==='daily'?'Daily #'+day+(practice?' practice':'')+' · ':''
  if(dive>=3)return 'Final splash coming up…'
  return pre+'Dive '+(dive+1)+' of 3 · '+(dive===0?cur().aim.toLowerCase():dive===1?'a bit faster now':'last one, fastest!')
}
function paintMeter(){
  const c=cur().center,p=x=>(Math.max(0,Math.min(1,x))*100).toFixed(1)+'%'
  meter.style.background='linear-gradient(90deg,#c4321f 0 '+p(c-.3)+',#e3a21a '+p(c-.3)+' '+p(c-.15)+',#3f9a5c '+p(c-.15)+' '+p(c-.04)+',#fbfbf7 '+p(c-.04)+' '+p(c+.04)+',#3f9a5c '+p(c+.04)+' '+p(c+.15)+',#e3a21a '+p(c+.15)+' '+p(c+.3)+',#c4321f '+p(c+.3)+')'
  const w=cur().wind
  $('#flag').setAttribute('transform',w===0?'translate(0,-24) scale(.3,1) translate(0,24)':'scale('+((w>0?1:-1)*(.6+Math.abs(w)*3.4)).toFixed(2)+',1)')
}
function renderTop(){
  const d=dailyState(),done=d.last===day&&d.scores[day]!=null,st=liveStreak(d)
  $('#modeDaily').innerHTML='Daily #'+day+(done?icon('check')+'<span class="sr">done</span>':'')
  $('#modeDaily').setAttribute('aria-pressed',mode==='daily')
  $('#modeFree').setAttribute('aria-pressed',mode==='free')
  const s=STYLES.find(x=>x.id===style)
  $('#styleBtn').innerHTML='<span class="k">Style</span>'+s.name+(unlocked.length>1?icon('shuffle'):'')
  $('#styleBtn').setAttribute('aria-label','Dive style: '+s.name+(unlocked.length>1?'. Tap to switch':'. More styles unlock with higher scores'))
  $('#sub').textContent=mode==='daily'?(practice?'Practice round. Today’s score: '+d.scores[day]+'. ':'Same lake for everyone today: ')+cond.summary+(st?' · '+st+'-day streak':''):'Tap to dive. Stop the marker in the middle for a giant splash.'
  $('#hint').textContent=hintText()
  paintMeter();fit()
}
function setMode(m){
  if(state!=='aim'||dive)return
  mode=m;const d=dailyState();practice=mode==='daily'&&d.last===day&&d.scores[day]!=null
  t0=performance.now();renderTop()
}
function cycleStyle(){
  if(state!=='aim'||dive)return
  if(unlocked.length<2){const nx=STYLES.find(x=>unlocked.indexOf(x.id)<0);$('#hint').textContent='Score '+nx.need+' to unlock the '+nx.name;return}
  const list=STYLES.filter(x=>unlocked.indexOf(x.id)>=0),i=list.findIndex(x=>x.id===style)
  style=list[(i+1)%list.length].id;store.set(STYLE_KEY,style);renderTop()
}
function shake(px){if(!card.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return;card.animate([{transform:'translate(0,0)'},{transform:'translate('+px+'px,'+(-px/2)+'px)'},{transform:'translate('+(-px)+'px,'+(px/3)+'px)'},{transform:'translate('+(px/2)+'px,0)'},{transform:'translate(0,0)'}],{duration:360})}

function updateHud(){
  $('#diveNo').textContent=dive>=3?'All 3 dives':'Dive '+(dive+1)+' of 3'
  document.querySelectorAll('#pips i').forEach((p,i)=>{p.className=i<dive?'done '+kinds[i]:''})
  $('#total').textContent=scores.reduce((a,b)=>a+b,0)+' pts'
}

function splash(power,flop,tilt){
  const parts=[],n=Math.round(10+28*power),G=900
  const col=document.createElementNS(NS,'path');col.setAttribute('fill','#e9fbf6');col.setAttribute('stroke','#12323a');col.setAttribute('stroke-width','2');splashG.append(col)
  const rings=[0,1,2].map(i=>{const e=document.createElementNS(NS,'ellipse');e.setAttribute('cx',RING.x);e.setAttribute('cy',RING.y+4);e.setAttribute('fill','none');e.setAttribute('stroke','#e9fbf6');e.setAttribute('stroke-width',3-i*.6);splashG.prepend(e);return e})
  for(let i=0;i<n;i++){
    const c=document.createElementNS(NS,'circle')
    c.setAttribute('r',(2+Math.random()*(3+3*power)).toFixed(1))
    c.setAttribute('fill',i%3?'#e9fbf6':'#9fe1d6');c.setAttribute('stroke','#12323a');c.setAttribute('stroke-width','1.2')
    splashG.append(c)
    const spread=flop?1.6:1
    parts.push({c,x:RING.x+(Math.random()-.5)*20,y:RING.y,vx:(Math.random()-.5)*(80+200*power)*spread+(tilt?90*power:0),vy:-(.55+Math.random()*.45)*(flop?160+120*power:200+460*power)})
  }
  const colH=flop?18+20*power:30+190*power,colW=flop?42:16+18*power
  const start=performance.now(),dur=1450
  const f=now=>{
    const t=(now-start)/1000,u=Math.min(1,(now-start)/dur)
    for(const p of parts){const x=p.x+p.vx*t,y=p.y+p.vy*t+.5*G*t*t;p.c.setAttribute('cx',x.toFixed(1));p.c.setAttribute('cy',Math.min(y,RING.y+2).toFixed(1));p.c.style.opacity=y>RING.y?0:1}
    const k=Math.sin(Math.min(1,u*1.6)*Math.PI),hh=colH*k,ww=colW*(1+u*.6),sk=tilt?hh*.35:0
    col.setAttribute('d',`M${RING.x-ww},${RING.y} Q${RING.x-ww*.5+sk*.5},${RING.y-hh*.6} ${RING.x-ww*.25+sk},${RING.y-hh} Q${RING.x+sk},${RING.y-hh*1.12} ${RING.x+ww*.25+sk},${RING.y-hh} Q${RING.x+ww*.5+sk*.5},${RING.y-hh*.6} ${RING.x+ww},${RING.y}Z`)
    col.style.opacity=k<.02&&u>.3?0:1
    rings.forEach((e,i)=>{const v=Math.max(0,u-i*.12);e.setAttribute('rx',(20+v*(70+110*power)).toFixed(1));e.setAttribute('ry',(6+v*(18+26*power)).toFixed(1));e.style.opacity=(1-v)*.8})
    if(u<1)requestAnimationFrame(f);else splashG.replaceChildren()
  }
  requestAnimationFrame(f)
}

const ratings=[[285,'Olympic Bear','Coach says: frame it.'],[240,'Varsity Splasher','The lifeguard got wet. Nice.'],[180,'Junior Varsity','Solid tuck. Bigger next time.'],[100,'Dock Dipper','Respectable. The ducks noticed.'],[0,'Belly Flop Club','Ouch. The team believes in you.']]
function finish(){
  state='done';doneAt=performance.now()
  const total=scores.reduce((a,b)=>a+b,0)
  const r=ratings.find(x=>total>=x[0])
  let kicker,bestLine
  if(mode==='daily'&&!practice){
    const d=dailyState()
    if(d.last!==day){d.streak=d.last===day-1?d.streak+1:1;d.last=day}
    d.scores[day]=total;d.best=Math.max(d.best||0,d.streak)
    const keep={};Object.keys(d.scores).map(Number).filter(k=>k>day-30).forEach(k=>keep[k]=d.scores[k]);d.scores=keep
    store.set(DAILY,JSON.stringify(d))
    kicker='Daily #'+day;bestLine=d.streak+'-day streak'+(d.best>d.streak?' · best '+d.best:'')+' · new lake tomorrow'
    track('cannonball_daily',{value:total,day,streak:d.streak})
  }else if(mode==='daily'){
    kicker='Daily #'+day+' · practice';bestLine='Practice only. Official Daily #'+day+' score: '+dailyState().scores[day]
  }else{
    const prev=+store.get(BEST)||0,best=Math.max(prev,total);store.set(BEST,best)
    kicker='Free play';bestLine=total>prev&&prev?'New personal best! (was '+prev+')':'Personal best: '+best
  }
  if(!canSave)bestLine+=' · This browser won’t save it. Open in Safari/Chrome to keep streaks.'
  const fresh=STYLES.filter(x=>total>=x.need&&unlocked.indexOf(x.id)<0)
  fresh.forEach(x=>{unlocked.push(x.id);track('cannonball_unlock',{style:x.id,value:total})})
  if(fresh.length)store.set(STYLES_KEY,JSON.stringify(unlocked))
  const nx=STYLES.find(x=>unlocked.indexOf(x.id)<0)
  $('#unlock').textContent=fresh.length?'Unlocked: '+fresh.map(x=>x.name).join(' and ')+'. Tap the dive style to switch.':nx?'Next unlock: '+nx.name+' at '+nx.need+' pts':'All dive styles unlocked.'
  $('#unlock').className='unlock'+(fresh.length?' new':'')
  $('#resKicker').textContent=kicker
  $('#finalScore').textContent='0'
  $('#emojis').innerHTML=kinds.map((k,i)=>'<i class="'+k+'" style="--i:'+i+'">'+scores[i]+'</i>').join('')
  $('#rating').textContent=r[1]
  $('#breakdown').textContent=r[2]
  $('#best').textContent=bestLine
  $('#shared').textContent='';$('#copybox').hidden=true
  const fi=(+store.get(FACT_KEY)||0)%FACTS.length,fc=FACTS[fi];store.set(FACT_KEY,fi+1)
  const f=$('#fact');f.textContent='Real history: '+fc[0]+' ';const a=document.createElement('a');a.href=fc[1];a.target='_blank';a.rel='noopener';a.textContent='Source';f.append(a)
  $('#again').textContent=mode==='daily'&&!practice?'Free play':'Dive again'
  controls.hidden=true;result.hidden=false;callout.classList.remove('show')
  result.classList.remove('pop');void result.offsetWidth;result.classList.add('pop')
  const el=$('#finalScore'),reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
  if(soundOn&&!reduce)kinds.forEach((k,i)=>setTimeout(()=>tone(k==='flop'?300:440*Math.pow(1.26,i),.12,.05),250+i*180))
  if(reduce)el.textContent=total
  else anim(700,u=>{el.textContent=Math.round(total*ease(u))}).then(()=>{if(soundOn)fanfare(total)})
  try{$('#again').focus({preventScroll:true})}catch(e){}
  track('cannonball_finish',{value:total,rating:r[1],mode:mode+(practice?'_practice':'')})
}
function restart(){
  const wasOfficial=mode==='daily'&&!practice
  dive=0;scores=[];kinds=[];updateHud();result.hidden=true;controls.hidden=false;diveBtn.disabled=false
  title.classList.remove('gone');hud.hidden=true;state='aim'
  const nd=today();if(nd!==day){day=nd;cond=conditions(day)}
  setMode(wasOfficial?'free':mode)
  track('cannonball_replay')
}
function shareText(){
  const total=scores.reduce((a,b)=>a+b,0),d=dailyState(),st=liveStreak(d),em=kinds.map(k=>SQUARE[k]).join('')
  const url='https://foothill.lessq.ing/cannonball/'
  if(mode==='daily'&&!practice)return 'Lake Olympia Cannonball · Daily #'+day+'\n'+em+' '+total+'/300\n'+st+'-day streak · '+cond.windLabel+'\n'+url
  return 'Lake Olympia Cannonball · '+(mode==='daily'?'Daily #'+day+' practice':'Free play')+'\n'+em+' '+total+'/300 · '+$('#rating').textContent+'\n'+(d.scores[day]!=null?'Daily #'+day+': '+d.scores[day]+' · '+st+'-day streak':'Daily #'+day+' is waiting')+'\n'+url
}
function legacyCopy(text){
  const box=$('#copybox');box.value=text;box.hidden=false
  try{box.focus();box.select();box.setSelectionRange(0,text.length);return document.execCommand('copy')}catch(e){return false}
}
async function share(){
  const text=shareText(),out=$('#shared')
  track('cannonball_share')
  try{
    if(navigator.share){await navigator.share({text});out.textContent='Shared.';return}
  }catch(e){if(e&&e.name==='AbortError')return}
  try{await navigator.clipboard.writeText(text);out.textContent='Copied. Paste it in a comment or post.';return}catch(e){}
  out.textContent=legacyCopy(text)?'Copied. Paste it in a comment or post.':'Copy this and paste it anywhere:'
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
function noise(len,shape){const a=audio,buf=a.createBuffer(1,Math.floor(a.sampleRate*len),a.sampleRate),d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*shape(i/d.length);const s=a.createBufferSource();s.buffer=buf;return s}
function thump(){const a=audio,t=a.currentTime,o=a.createOscillator(),g=a.createGain();o.frequency.setValueAtTime(190,t);o.frequency.exponentialRampToValueAtTime(90,t+.08);g.gain.setValueAtTime(.07,t);g.gain.exponentialRampToValueAtTime(.0001,t+.09);o.connect(g).connect(a.destination);o.start(t);o.stop(t+.1)}
function cheer(v){
  const a=ctx();if(!a)return
  const t=a.currentTime+.05,s=noise(1.6,u=>Math.min(1,u*8)*Math.pow(1-u,1.5)*(.7+.3*Math.sin(u*90))),f=a.createBiquadFilter(),g=a.createGain()
  f.type='bandpass';f.frequency.value=1100;f.Q.value=.6;g.gain.value=.16*v;s.connect(f).connect(g).connect(a.destination);s.start(t)
  for(let i=0;i<Math.round(14*v);i++){const c=noise(.03,u=>1-u),h=a.createBiquadFilter(),k=a.createGain();h.type='highpass';h.frequency.value=1500;k.gain.value=.05+Math.random()*.05;c.connect(h).connect(k).connect(a.destination);c.start(t+.05+Math.random()*1.1)}
}
function groan(){const a=ctx();if(!a)return;const t=a.currentTime+.05,o=a.createOscillator(),f=a.createBiquadFilter(),g=a.createGain();o.type='sawtooth';o.frequency.setValueAtTime(240,t);o.frequency.exponentialRampToValueAtTime(130,t+.7);f.type='lowpass';f.frequency.value=700;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.05,t+.08);g.gain.exponentialRampToValueAtTime(.0001,t+.75);o.connect(f).connect(g).connect(a.destination);o.start(t);o.stop(t+.8)}
function fanfare(total){const notes=total>=240?[523,659,784,1047]:total>=100?[523,659,784]:[392,330];notes.forEach((n,i)=>setTimeout(()=>tone(n,.16,.05),i*110))}
function renderSound(){const b=$('#sound');b.innerHTML=icon(soundOn?'volume-2':'volume-x')+'<span>'+(soundOn?'Sound on':'Sound off')+'</span>';b.setAttribute('aria-label',soundOn?'Sound on':'Sound off');b.setAttribute('aria-pressed',soundOn)}

diveBtn.addEventListener('click',e=>{if(!e.detail)go()})
addEventListener('pointerdown',()=>{if(soundOn)ctx()},{once:true});addEventListener('keydown',()=>{if(soundOn)ctx()},{once:true})
function press(){
  if(state==='aim'){go();return true}
  if(skip){skip();return true}
  if(state==='done'&&performance.now()-doneAt>800){restart();return true}
}
const onCard=e=>{const t=e.target.closest&&e.target.closest('button,a,.result,textarea');if(t&&t!==diveBtn)return;if(press())e.preventDefault()}
if(window.PointerEvent)card.addEventListener('pointerdown',onCard)
else{card.addEventListener('touchstart',onCard,{passive:false});card.addEventListener('mousedown',onCard)}
addEventListener('keydown',e=>{if((e.code==='Space'||e.key==='Enter')&&!e.repeat&&!(e.target.closest&&e.target.closest('a,button,textarea'))&&press())e.preventDefault()})
$('#again').addEventListener('click',restart)
$('#modeDaily').addEventListener('click',()=>setMode('daily'))
$('#modeFree').addEventListener('click',()=>setMode('free'))
$('#styleBtn').addEventListener('click',cycleStyle)
$('#share').addEventListener('click',share)
$('#tee').addEventListener('click',()=>track('cannonball_shop_click'))
$('#sound').addEventListener('click',()=>{soundOn=!soundOn;store.set(SOUND,soundOn?'1':'0');renderSound();if(soundOn)tone(660,.12,.06)})
addEventListener('resize',fit)
if(window.ResizeObserver)new ResizeObserver(fit).observe(card)

pines();{const d=dailyState();if(d.last===day&&d.scores[day]!=null)mode='free'}renderTop();if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fit);renderSound();updateHud();raf=requestAnimationFrame(loop)
window.__cannonball={get state(){return state},get pos(){return pos},get center(){return cur().center},get mode(){return mode},get practice(){return practice},get day(){return day},get unlocked(){return unlocked.slice()},get style(){return style},cond:()=>cond,conditions,shareText,setMode}
})()
