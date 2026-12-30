import {measure,tiers,awards,trails,trailScore,xy,today,nickname} from './rules.mjs'
const $=s=>document.querySelector(s),map=$('#map'),dlg=$('dialog'),panel=$('#panel'),act=$('#actions'),info=$('#info')
const world=$('#world'),browse=$('#browse'),search=$('#search'),matches=$('#matches')
const fmt=n=>n.toLocaleString('en-US'),date=d=>new Date(d*86400000).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'})
const html=(s,t)=>$(s).innerHTML=t,txt=(s,t)=>$(s).textContent=t
const opened=()=>dlg.hasAttribute('open')
function modal(t){info.innerHTML=t;if(!opened()){if(dlg.showModal)dlg.showModal();else dlg.setAttribute('open','')}dlg.scrollTop=0}
function shut(){if(dlg.close)dlg.close();else dlg.removeAttribute('open')}
$('dialog form button').onclick=e=>{if(!dlg.close){e.preventDefault();shut()}}
const site='https://foothill.lessq.ing/daily/'
const track=(n,o)=>{try{if(window.gtag)gtag('event',n,o||{})}catch(e){}}
function uid(){try{if(crypto.randomUUID)return crypto.randomUUID().replace(/-/g,'');const a=new Uint8Array(16);crypto.getRandomValues(a);return Array.prototype.map.call(a,b=>(b+256).toString(16).slice(1)).join('')}catch(e){return (Math.random().toString(16).slice(2)+Math.random().toString(16).slice(2)+'00000000000000000000000000000000').slice(0,32)}}
// Facebook and other in-app browsers can block localStorage. Fall back to sessionStorage, then memory.
const mem={}
let local=true
function load(k){try{return localStorage.getItem(k)}catch(e){local=false}try{return sessionStorage.getItem(k)}catch(e){return k in mem?mem[k]:null}}
function save(k,v){mem[k]=v;try{localStorage.setItem(k,v);return}catch(e){local=false}try{sessionStorage.setItem(k,v)}catch(e){}}
const params=new URLSearchParams(location.search),now=today()
let data,day=now,mode='daily',carry=false,played={},id,rounds,pins=[],index,selected=-1,reveal=false,end=false,hard=false,peek=false
const storage='foothill.atlas.v4',alias=()=>nickname(id)
if(params.has('practice'))mode='practice'
else{const r=Number(params.get('replay'));if(Number.isInteger(r)&&r<now&&r>=now-30){mode='replay';day=r}}
const rival=(params.get('challenge')||'').split('-').map(Number),challenged=()=>mode==='daily'&&rival[0]===day&&Number.isInteger(rival[1])&&rival[1]>=0&&rival[1]<=500
id=load('detour.id');if(!/^[a-f0-9]{32}$/.test(id||'')){id=uid();save('detour.id',id)}
try{played=JSON.parse(load(storage)||'{}')||{}}catch(e){played={}}
hard=load('detour.hard')==='1'
function status(){txt('#sync',mode==='practice'?'Practice · not scored':mode==='replay'?'Replay · not scored':local?'Saved on this device':'Saved in this tab only');txt('#hard','Hard mode: '+(hard?'on':'off'));$('#hard').setAttribute('aria-pressed',hard)}
// When storage is blocked, the URL hash keeps an unfinished route across a reload.
function readHash(){const m=/^#g=([dr])(\d+)\.([\d.]*)$/.exec(location.hash);return m?{mode:m[1]==='d'?'daily':'replay',day:+m[2],pins:m[3]?m[3].split('.').map(Number):[]}:null}
function writeHash(){if(mode==='practice'||(mode==='daily'&&local))return;try{window.history.replaceState(null,'',location.pathname+location.search+'#g='+(mode==='daily'?'d':'r')+day+'.'+pins.join('.'))}catch(e){}}
const okPins=v=>Array.isArray(v)&&v.length<=5&&v.every(i=>Number.isInteger(i)&&i>=0&&i<data.stops.length)
function sync(){
 if(mode==='daily'){played[day]=pins.slice();save(storage,JSON.stringify(played))}
 writeHash();status()
}
function resume(){
 const h=readHash(),pick=(m,d)=>{let v=m==='daily'?played[d]:null;if((!v||!v.length)&&h&&h.mode===m&&h.day===d)v=h.pins;return okPins(v)?v.slice():[]}
 if(mode==='replay')return pick('replay',day)
 let v=pick('daily',now)
 // A route started before midnight stays playable after the date changes.
 if(!v.length){const y=pick('daily',now-1);if(y.length&&y.length<5){day=now-1;carry=true;return y}}
 return v
}
async function start(){
 try{data=await fetch('calendar.json').then(r=>r.json());atlas()}catch(e){txt('#title','Couldn’t load the trails');txt('#sub','Refresh to try again.');act.innerHTML='<a class="cta" href="./">Retry</a>';return}
 if(mode==='practice')return practice()
 pins=resume();rounds=trails(data,day);status()
 if(pins.length===5)finish(false);else next()
 if(params.has('passport'))passport()
}
let z=1,tx=0,ty=0,drag=null,fingers=new Map(),gap=0
let crisp,flight
const W=()=>map.clientWidth,H=()=>map.clientHeight,S=()=>Math.min(W(),H())
const wide=matchMedia('(min-width:800px)')
function transform(fly){
 if(!W()||!H())return
 flight?.cancel()
 const before=world.style.transform||'none'
 // Keep the map on its own layer while moving, then drop it so the browser redraws it sharp at this zoom.
 const w=world;w.style.willChange='transform';clearTimeout(crisp);crisp=setTimeout(()=>{w.style.willChange='auto'},500)
 const s=S()*z,fit=(t,v)=>s<=v?(v-s)/2:Math.max(v-s,Math.min(0,t))
 w.style.width=w.style.height=S()+'px'
 tx=fit(tx,W());ty=fit(ty,H())
 if(rounds&&index!==undefined)paint();w.style.transform='translate('+tx+'px,'+ty+'px) scale('+z+')';map.style.setProperty('--inv',1/z)
 if(fly&&w.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
  flight=w.animate([{transform:before},{transform:w.style.transform}],{duration:480,easing:'cubic-bezier(.16,1,.3,1)'})
}
function zoom(v,x=W()/2,y=H()/2){const next=Math.min(20,Math.max(1,v)),k=next/z;tx=x-(x-tx)*k;ty=y-(y-ty)*k;z=next;transform()}
function focus([x,y],scale,fly=false){z=scale;tx=W()/2-x*S()*z;ty=H()/2-y*S()*z;transform(fly)}
// Phones open slightly zoomed so the map fills the tall frame; the fit button shows all of it.
function home(){focus([.5,.5],wide.matches?1:Math.min(1.35,Math.max(W(),H())/S()))}
$('#plus').onclick=()=>zoom(z*1.6);$('#minus').onclick=()=>zoom(z/1.6);$('#reset').onclick=()=>{
 if(end){index=4;selected=-1;nearMiss=-1}
 zoom(1)
}
map.onpointerdown=e=>{if(e.button!==0)return;flight?.cancel();map.setPointerCapture(e.pointerId);fingers.set(e.pointerId,e);gap=0;drag={x:e.clientX,y:e.clientY,tx,ty,moved:fingers.size>1}}
map.onpointermove=e=>{if(!drag||!fingers.has(e.pointerId))return;fingers.set(e.pointerId,e)
 if(fingers.size>1){let [a,b]=[...fingers.values()],s=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),r=map.getBoundingClientRect();if(gap)zoom(z*s/gap,(a.clientX+b.clientX)/2-r.left,(a.clientY+b.clientY)/2-r.top);gap=s;drag.moved=true;return}
 let x=e.clientX-drag.x,y=e.clientY-drag.y;if(Math.hypot(x,y)>7){drag.moved=true;tx=drag.tx+x;ty=drag.ty+y;transform()}}
map.onpointercancel=e=>{drag=null;fingers.delete(e.pointerId)}
map.onpointerup=e=>{
 fingers.delete(e.pointerId);const d=drag;drag=null;if(!d||d.moved||!rounds||Math.hypot(e.clientX-d.x,e.clientY-d.y)>8)return
 const rect=$('#world').getBoundingClientRect(),x=(e.clientX-rect.left)/rect.width,y=(e.clientY-rect.top)/rect.height
 pickAt(x,y)
}
map.onwheel=e=>{if(!wide.matches&&z===1&&!e.ctrlKey)return;e.preventDefault();let r=map.getBoundingClientRect();zoom(z*(e.deltaY<0?1.2:.8),e.clientX-r.left,e.clientY-r.top)}
if(window.ResizeObserver)new ResizeObserver(()=>transform()).observe(map);else addEventListener('resize',()=>transform())
if(!window.PointerEvent)map.addEventListener('click',e=>{if(!rounds)return;const r=$('#world').getBoundingClientRect();pickAt((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)})
// guess is the player's pin as map fractions. A pin scores within reach(q,j) miles of answer j:
// up to half a mile, but only 40% of the way to the next answer (at least 0.15 mi), so a blind tap
// into a cluster of answers misses.
const HIT=.5
function reach(q,j){
 q.reach=q.reach||{}
 if(!(j in q.reach)){const [x,y]=xy(stop(j));q.reach[j]=Math.min(HIT,Math.max(.15,.4*Math.min(99,...q.ids.filter(k=>k!==j).map(k=>miles([x,y],k)))))}
 return q.reach[j]
}
let centers=[],places=[],guess=null,missBy=0,hitBy=HIT,nearMiss=-1,railroad=[]
function atlas(){
 centers=data.stops.map(p=>xy(p).map(v=>v*1000))
 places=data.stops.map((_,i)=>i).sort((a,b)=>name(a).localeCompare(name(b)))
 // Narrow-gauge stations in track order, starting from the Colfax junction.
 let at={lat:39.0996,lon:-120.9533},left=data.stops.filter(p=>(p.tags||[]).includes('narrow-gauge')&&!/Museum/.test(p.name))
 railroad=[xy(at)]
 while(left.length){left.sort((a,b)=>Math.hypot(a.lat-at.lat,a.lon-at.lon)-Math.hypot(b.lat-at.lat,b.lon-at.lon));at=left.shift();railroad.push(xy(at))}
}
const unit=()=>1000/(S()*z)
const miles=(p,j)=>measure(p[0],p[1],stop(j),0).d,mi=d=>(d<.1?'under 0.1':d<10?d.toFixed(1):Math.round(d))+' mi'
function whereIs(p){
 const [place,d,b]=towns.map(([n,lat,lon])=>[n,measure(p[0],p[1],{lat,lon},0).d,Math.round(Math.atan2((-121.253+.425*p[0]-lon)*.775,39.407-.33*p[1]-lat)*4/Math.PI)]).sort((a,c)=>a[1]-c[1])[0]
 return d<.3?'In central '+place:mi(d)+' '+['north','northeast','east','southeast','south','southwest','west','northwest'][(b+8)%8]+' of '+place
}
function pickAt(x,y){
 if(end)return
 if(mode==='practice'&&reveal&&!peek)retry()
 if(!reveal){place([Math.min(1,Math.max(0,x)),Math.min(1,Math.max(0,y))]);return}
 // After a reveal the dots are visible, and a tap explores the nearest one.
 const distances=centers.map(([a,b])=>Math.hypot(x*1000-a,y*1000-b))
 choose(distances.indexOf(Math.min(...distances)))
}
map.onkeydown=e=>{
 if(!rounds||end)return
 if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat&&!reveal&&guess)commit();return}
 if(e.key.indexOf('Arrow')!==0||reveal)return
 e.preventDefault()
 // Arrow keys move the pin; Shift moves it further.
 const [dx,dy]={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[e.key],step=(e.shiftKey?60:12)/(S()*z)
 const p=guess?[guess[0]+dx*step,guess[1]+dy*step]:[(W()/2-tx)/(S()*z),(H()/2-ty)/(S()*z)]
 place(p.map(v=>Math.min(1,Math.max(0,v))))
 const x=tx+S()*z*guess[0],y=ty+S()*z*guess[1]
 if(x<24||x>W()-24||y<24||y>H()-24)focus(guess,z)
}
const list=()=>rounds[index].list,pts=()=>pins.map((x,i)=>rounds[i].list[x].reward),sum=()=>pts().reduce((a,b)=>a+b,0)
// Map dots and rarity stamps use the same fixed inks on their paper backgrounds.
const palette=['#1e7a46','#1d6697','#7a3e98','#b07a00'],ink=p=>p&&p.valid?palette[p.tier]:'#c4321f',tone=p=>p&&p.valid?'var(--tier'+p.tier+')':'var(--miss)',toneN=t=>'var(--tier'+t+')'
// Map furniture baked into map.svg (map units): road shields, compass, scale bar, Colfax, river names.
const FURNITURE=[[311,220,365,256],[337,857,391,893],[226,586,280,622],[827,308,881,344],[574,681,628,717],[726,840,780,876],[25,0,130,140],[45,880,195,950],[585,920,725,968],[455,115,705,205],[515,840,680,905]]
// Grass Valley and Nevada City orient the player, so they claim label space first.
const TOWN_RANK=['Grass Valley','Nevada City','Penn Valley','Alta Sierra'],TOWNS=new Set(TOWN_RANK),rank=i=>{const k=TOWN_RANK.indexOf(stop(i).name);return k<0?9:k}
const stop=i=>data.stops[i],name=i=>stop(i).name+(stop(i).historical?' · historic':'')
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c])
const tellUs=' · <a href="https://www.facebook.com/profile.php?id=61597370147258" target="_blank" rel="noopener">Think we got this wrong? Tell us</a>'
function paint(){
 if(!W())return
 const root=$('#markers'),u=unit(),w=W(),k=1000/(S()*z),view=[-tx*k,-ty*k,(W()-tx)*k,(H()-ty)*k]
 const seen=([x,y])=>x>view[0]-20*u&&x<view[2]+20*u&&y>view[1]-20*u&&y<view[3]+20*u
 const route=end&&selected<0,q=rounds[index]
 let dots='',ring='',labels=[]
 // The railroad clue is about a line, so its reveal draws the line.
 if(reveal&&!route&&/narrow-gauge/.test(q.title))dots+='<polyline class="rail" points="'+railroad.map(p=>p.map(v=>v*1000).join(',')).join(' ')+'" stroke-width="'+11*u+'"/><polyline points="'+railroad.map(p=>p.map(v=>v*1000).join(',')).join(' ')+'" fill="none" stroke="#2f241a" stroke-width="'+3*u+'"/>'
 // The answer area: every spot where a pin would have scored, shaded like a claim on the survey.
 if(reveal&&!route){
  const upm=1000/measure(0,.5,{lat:39.242,lon:-120.828},0).d,ids=mode==='practice'&&!peek?[nearMiss].filter(j=>j>=0):q.ids
  const zones=ids.filter(j=>seen(centers[j])).map(j=>[centers[j],Math.max(reach(q,j)*upm,4*u)])
  dots+='<g class="claim">'+zones.map(([[x,y],r])=>'<circle cx="'+x+'" cy="'+y+'" r="'+(r+5*u)+'" class="glow"/>').join('')+zones.map(([[x,y],r])=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" stroke-width="'+2*u+'"/>').join('')+'</g>'
 }
 if(reveal&&!route&&guess&&nearMiss>=0){const [a,b]=guess.map(v=>v*1000),[c,d]=centers[nearMiss];dots+='<line x1="'+a+'" y1="'+b+'" x2="'+c+'" y2="'+d+'" stroke="#2f241a" stroke-width="'+2*u+'" stroke-dasharray="'+6*u+' '+4*u+'"/>'}
 if(reveal)centers.forEach((c,i)=>{
 if(!seen(c))return
 const p=list()[i],show=!route&&p.valid&&(mode!=='practice'||peek||i===selected)
 if(route&&!show)return
 dots+='<circle cx="'+c[0]+'" cy="'+c[1]+'" r="'+(show?5.5:w<400?2.6:3.2)*u+'" fill="'+(show?ink(p):'#8b7d66')+'" fill-opacity="'+(show?.95:.5)+'" stroke="#fff7df" stroke-width="'+1.5*u+'"/>'
 if(i===selected||i===nearMiss)ring+='<circle cx="'+c[0]+'" cy="'+c[1]+'" r="'+11*u+'" fill="none" stroke="'+ink(p)+'" stroke-width="'+3*u+'"/>'
 })
 // Labels: towns and famous places first. Each tries above, below, right, left of its dot and is dropped if every spot hits a dot, another label, map furniture or the edge.
 // Before an answer only the four towns are named, so the map orients without giving answers away.
 if(!(hard&&!reveal)){
 const minFame=z>=2.5?0:z>=1.5?1:w<480?3:2,pad=(w<400?4.2:5)*u,box=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1]
 const blocks=FURNITURE.slice(),inside=b=>b[0]>view[0]+3*u&&b[1]>view[1]+3*u&&b[2]<view[2]-3*u&&b[3]<view[3]-3*u
 // zoom buttons and the map caption sit over the map
 const mb=map.getBoundingClientRect(),px=v=>v*u
 for(const el of [$('#zoom'),$('.map-caption')]){const r=el.getBoundingClientRect();if(r.width)blocks.push([view[0]+px(r.left-mb.left-4),view[1]+px(r.top-mb.top-4),view[0]+px(r.right-mb.left+4),view[1]+px(r.bottom-mb.top+4)])}
 if(guess){const [ax,ay]=guess.map(v=>v*1000);blocks.push([ax-60*u,ay-(reveal?74:46)*u,ax+60*u,ay+8*u])}
 centers.forEach((c,i)=>{if(seen(c))blocks.push([c[0]-pad,c[1]-pad,c[0]+pad,c[1]+pad,i])})
 const order=centers.map((c,i)=>i).filter(i=>seen(centers[i])&&i!==selected&&(TOWNS.has(stop(i).name)||reveal&&stop(i).fame>=minFame)).sort((a,b)=>(rank(a)-rank(b))||(stop(b).fame-stop(a).fame)||a-b)
 if(reveal&&selected>=0)order.unshift(selected)
 if(nearMiss>=0&&nearMiss!==selected)order.unshift(nearMiss)
 const townAt=centers.map((c,i)=>i).filter(i=>TOWNS.has(stop(i).name)),placed=[]
 order.forEach(i=>{const [x,y]=centers[i],town=TOWNS.has(stop(i).name),n=town?stop(i).name.toUpperCase():stop(i).name,f=(town?(w<400?11.5:14):12)*u,wd=n.length*f*(town?.51:.45)+4*u,h=f*1.15,g=6*u
 const spots=[[x,y-g-h,'middle'],[x,y+g,'middle'],[x+g+1*u,y-h/2,'start'],[x-g-1*u,y-h/2,'end']]
 // Towns are area names: if the dot's own sides are crowded, set the name in the nearest clear space around the town.
 if(town)for(let r=12;r<=(rank(i)<2?170:100);r+=6)for(let a=0;a<24;a++){const t=a*Math.PI/12;spots.push([x+Math.cos(t)*r*1.6*u,y+Math.sin(t)*r*u-h/2,'middle',1])}
 // Grass Valley and Nevada City must show: if no clear spot exists they take the spot with the fewest covered dots (at most two), then the shortest leader.
 const cap=rank(i)<2?2:0;let best=null
 for(const [sx,top,anchor,far] of spots){
  const l=anchor==='middle'?sx-wd/2:anchor==='start'?sx:sx-wd,bx=[l,top,l+wd,top+h]
  if(!inside(bx))continue
  const hits=blocks.filter(o=>o[4]!==i&&box(bx,o))
  if(hits.length>cap||hits.some(o=>o.length===4))continue
  // town names must not read as another town's: the leader starts nearest its own dot, minor towns keep the whole name nearest, and placed names keep the towns' map order
  const lx=Math.max(bx[0],Math.min(x,bx[2])),ly=Math.max(bx[1],Math.min(y,bx[3]))
  const cx=(bx[0]+bx[2])/2,cy=(bx[1]+bx[3])/2,dist=(ax,ay,j)=>Math.hypot(ax-centers[j][0],ay-centers[j][1])
  if(town&&townAt.some(j=>j!==i&&(dist(lx,ly,j)<dist(lx,ly,i)||(rank(i)>1||rank(j)>1)&&dist(cx,cy,j)<dist(cx,cy,i))))continue
  if(town&&placed.some(([j,px,py])=>(cx-px)*(x-centers[j][0])+(cy-py)*(y-centers[j][1])<=0))continue
  if(far&&blocks.some(o=>o.length===4&&[.15,.3,.45,.6,.75,.9].some(t=>{const px=lx+(x-lx)*t,py=ly+(y-ly)*t;return px>o[0]&&px<o[2]&&py>o[1]&&py<o[3]})))continue
  const cost=hits.length*1e4+Math.hypot(lx-x,ly-y)
  if(!best||cost<best.cost)best={cost,sx,top,anchor,far,bx,lx,ly,cx,cy}
  if(!hits.length)break}
 if(best){const {sx,top,anchor,far,bx,lx,ly,cx,cy}=best
  blocks.push(bx);if(town)placed.push([i,cx,cy])
  if(far)labels.unshift('<line class="lead" x1="'+lx+'" y1="'+ly+'" x2="'+x+'" y2="'+y+'" stroke-width="'+1.2*u+'"/>')
  labels.push('<text'+(town?' class="town" stroke-width="'+4.5*u+'"':'')+' x="'+sx+'" y="'+(top+h*.8)+'" font-size="'+f+'" text-anchor="'+anchor+'">'+esc(n)+'</text>')}})
 }
 const journey=route?'<polyline points="'+pins.map(i=>centers[i].join(',')).join(' ')+'" fill="none" stroke="#923b27" stroke-width="'+2.5*u+'" stroke-dasharray="'+5*u+' '+3*u+'"/>'+pins.map((i,n)=>{
  const [x,y]=centers[i]
  return '<circle cx="'+x+'" cy="'+y+'" r="'+9*u+'" fill="'+ink(rounds[n].list[i])+'" stroke="#fff7df" stroke-width="'+2*u+'"/><text class="route-number" x="'+x+'" y="'+y+'" font-size="'+11*u+'">'+(n+1)+'</text>'
 }).join(''):''
 html('#line',dots+ring+journey+'<g class="names" stroke-width="'+3.5*u+'">'+labels.join('')+'</g>')
 root.innerHTML=''
 if(!guess||route)return
 const [x,y]=guess,p=reveal&&rounds[index].list[pins[index]],hit=p&&p.valid&&missBy<=hitBy
 let mark=document.createElement('div');mark.className='marker';mark.style.cssText='left:'+x*100+'%;top:'+y*100+'%;--paint:'+(!reveal?'#853622':hit?ink(p):'#8e301f')
 mark.innerHTML='<svg width="34" height="43" viewBox="0 0 34 43"><path d="M17 41Q2 24 2 17a15 15 0 1 1 30 0Q32 25 17 41" stroke="white" stroke-width="2" fill="var(--paint)"/><circle cx="17" cy="17" r="6" fill="white"/></svg>'
 if(reveal&&pins[index]!==undefined){const tag=document.createElement('span');tag.className='tag'+(ty+S()*z*y<65?' below':'');tag.style.setProperty('--ax',Math.max(0,Math.min(100,(tx+S()*z*x)/W()*100))+'%');tag.textContent='Your pin · '+mi(missBy)+(hit?'':' off');mark.appendChild(tag)}
 root.appendChild(mark)
}
function hud(){
 $('#trail').hidden=mode==='practice'
 if(mode==='practice'){txt('#date','Practice · clue from '+date(rounds[0].from));txt('#points','Not scored');return}
 txt('#date',(mode==='replay'?'Replay · ':'Nevada County · ')+date(day));txt('#points',fmt(sum())+' pts')
 txt('#trail-label',pins.length===5?'Trail complete':pins.length+' of 5 stops reached')
 $('#trail-ink').style.strokeDasharray=Math.max(0,pins.length-1)+' 5'
 html('#steps',[[12,30],[76,16],[140,25],[204,14],[268,21]].map(([x,y],i)=>{
  const done=i<pins.length
  return '<circle class="'+(!done&&i===index?'current':'')+'" cx="'+x+'" cy="'+y+'" r="9"'+(done?' style="fill:'+tone(rounds[i].list[pins[i]])+'"':'')+'/>'+
   '<text class="'+(done?'reached':'')+'" x="'+x+'" y="'+y+'">'+(i+1)+'</text>'
 }).join(''))
}
function label(){
 if(mode==='practice')return 'Practice · unlimited tries'
 return (mode==='replay'?'Replay · ':carry?'Finishing '+date(day)+' · ':'')+'Clue '+(index+1)+' of 5'+(index===4?' · Lost places':'')+(challenged()?' · Beat '+fmt(rival[1]):'')
}
const placeButton=i=>'<button type="button" data-pick="'+i+'">'+esc(name(i))+'</button>'
const searchKey=s=>s.normalize('NFD').replace(/[\u0300-\u036f'’]/g,'').toLowerCase()
function filterPlaces(){
 const query=searchKey(search.value.trim())
 const results=places.filter(i=>searchKey(name(i)).includes(query))
 matches.innerHTML=results.map(placeButton).join('')
 txt('#match-count',results.length?results.length+' '+(results.length===1?'place':'places'):'No places found. Try a different name.')
 matches.scrollTop=0
}
search.oninput=filterPlaces
browse.ontoggle=()=>{if(browse.open)filterPlaces()}
browse.onclick=e=>{
 const b=e.target.closest('[data-pick]')
 if(!b||hard||reveal||end)return
 const i=+b.dataset.pick
 place(xy(stop(i)));focus(guess,Math.max(z,1.8))
 browse.open=false;$('#go').focus()
}
function resetSearch(){
 browse.hidden=hard;browse.open=false;search.value='';matches.replaceChildren()
}
function goToHeading(){ $('#title').focus({preventScroll:true});window.scrollTo(0,0) }
function next(focus){
 index=pins.length;selected=-1;nearMiss=-1;reveal=false;peek=false;hud();document.body.classList.remove('reveal')
 txt('#round',label());txt('#title',rounds[index].title);txt('#sub',rounds[index].hint);html('#key','')
 $('#vignette').hidden=true;cartRide?.cancel();txt('#comparison','')
 $('#discovery').hidden=true;$('#scene').hidden=$('#haul').hidden=$('#quickshare').hidden=true;resetSearch();home()
 act.innerHTML='<button class="cta" id="go" disabled>Drop pin</button>';$('#go').onclick=commit;place(null)
 if(focus)goToHeading();else window.scrollTo(0,0)
}
function place(p){
 guess=p;paint()
 panel.innerHTML='<small>'+(p?'Pin set':'Where is it?')+'</small><b>'+(p?esc(whereIs(p)):'Tap the map to place a pin')+'</b>'
 $('#go').disabled=!p
}
function choose(i){
 selected=i;paint()
 if(!end)detail(i)
}
function detail(i){
 const p=list()[i],q=rounds[index],s=stop(i),hidden=mode==='practice'&&!peek&&i!==pins[index]&&i!==nearMiss
 const sample=q.history?((q.history.counts[i]||0)+' of '+q.history.n+' prior correct picks'):'Editor-rated rarity'
 const role=p.valid&&i===pins[index]?' · Your answer':i===nearMiss?' · Nearest answer':' · Exploring'
 panel.innerHTML='<small style="color:'+(hidden?'var(--ink-2)':tone(p))+'">'+(hidden?'Not checked':p.valid?tiers[p.tier]+' · +'+p.reward:'Not an answer')+role+'</small><b>'+esc(name(i))+'</b><span class="hint">'+(guess&&i===nearMiss?mi(missBy)+' from your pin':p.valid&&!hidden?sample:esc(s.kind))+'</span>'
}
function center(i,scale,fly=false){focus(xy(stop(i)),scale,fly)}
// Every valid answer, grouped from hidden gems down to familiar picks.
function grouped(q,mine){
 return [3,2,1,0].map(t=>{const ids=q.ids.filter(j=>q.list[j].tier===t);return ids.length?'<div class="tier"><b style="color:'+toneN(t)+'">'+tiers[t]+' · +'+awards[t]+'</b><span>'+ids.map(j=>'<button class="ans'+(j===mine?' mine':'')+'" data-place="'+j+'">'+esc(name(j))+(j===mine?' ✓':'')+'</button>').join('')+'</span></div>':''}).join('')
}
function wire(root,i){root.querySelectorAll('[data-place]').forEach(b=>b.onclick=()=>{const j=+b.dataset.place;index=i;selected=j;center(j,Math.max(z,1.6),true);if(!end)detail(j);map.focus({preventScroll:true});$('#atlas').scrollIntoView({block:'center'})})}
function key(i){
 const q=rounds[i]
 html('#key','<button class="link map-overview" type="button">Fit map to see '+q.ids.length+(q.ids.length===1?' match':' matches')+'</button><details><summary>Browse answers by rarity</summary>'+grouped(q,pins[i])+'</details>')
 $('#key button').onclick=()=>{focus([.5,.5],1,true);map.focus({preventScroll:true});map.scrollIntoView({block:'center'})}
 wire($('#key'),i)
}
// Atlas page links are built by tools/build-places.mjs; reveals work the same without them.
let atlasLinks={}
fetch('../places/links.json').then(r=>r.json()).then(j=>{atlasLinks=j.stops||{}}).catch(()=>{})
const near=['Grass Valley',39.214,-121.065],towns=[near,['Penn Valley',39.198,-121.19],['Nevada City',39.263,-121.020],['Colfax',39.094,-120.953],['Alta Sierra',39.147,-121.063]]
function fieldNote(p){
 if(p.note)return p.note
 const [place,miles,bearing]=towns.map(([n,lat,lon])=>[n,measure(...xy(p),{lat,lon},0).d,Math.round(Math.atan2((p.lon-lon)*.775,p.lat-lat)*4/Math.PI)]).sort((a,b)=>a[1]-b[1])[0]
 const dir=['north','northeast','east','southeast','south','southwest','west','northwest'][(bearing+8)%8]
 let kind=p.kind==='Locale'?'named place':p.kind.toLowerCase();if(p.historical&&kind.indexOf('former')!==0)kind='former '+kind
 // Every stop without a note comes from a TopoQuest page of USGS topo map names.
 return (/^[aeiou]/.test(kind)?'An ':'A ')+kind+' on USGS topo maps, '+(miles<.3?'in central '+place:miles.toFixed(1)+' mi '+dir+' of '+place)+'.'
}
const sourceLink=s=>' <a href="'+esc(s.story||s.src)+'" target="_blank" rel="noopener">Source ↗</a>'
function frame(a,b){
 const span=Math.max(Math.abs(a[0]-b[0])*S()/W(),Math.abs(a[1]-b[1])*S()/H(),.001)
 focus([(a[0]+b[0])/2,(a[1]+b[1])/2],Math.min(1.5,Math.max(1,.5/span)),true)
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let cartRide
function answerScene(i){
 const figure=$('#trail-scene'),watch=$('#watch')
 $('#vignette').hidden=false;figure.hidden=true
 watch.textContent='See the scene';watch.setAttribute('aria-expanded','false')
 txt('#scene-stop','Ore cart arriving at '+name(i))
 watch.onclick=()=>{
  cartRide?.cancel()
  figure.hidden=reduced.matches&&!figure.hidden
  watch.setAttribute('aria-expanded',String(!figure.hidden))
  watch.textContent=figure.hidden?'See the scene':reduced.matches?'Hide the scene':'Watch again'
  if(!reduced.matches)cartRide=figure.querySelector('.ore-cart').animate(
   [{transform:'translate(-243px, 23.5px)'},{transform:'translate(0, 0)'}],
   {duration:1450,easing:'cubic-bezier(.3,.1,.4,1)'})
 }
}
reduced.addEventListener('change',()=>{
 cartRide?.cancel()
 if(!$('#trail-scene').hidden)txt('#watch',reduced.matches?'Hide the scene':'Watch again')
})
function commit(){
 if(reveal||!guess)return
 const q=rounds[index],by=f=>q.ids.slice().sort((a,b)=>f(a)-f(b))[0],best=by(j=>miles(guess,j)-reach(q,j))
 const hit=miles(guess,best)<=reach(q,best),near=hit?best:by(j=>miles(guess,j))
 missBy=miles(guess,near);hitBy=reach(q,near)
 // Saves stay a list of place ids: a hit stores the answer, a miss the nearest place that is not one.
 const credit=hit?near:data.stops.map((_,j)=>j).filter(j=>!q.list[j].valid).sort((a,b)=>miles(guess,a)-miles(guess,b))[0]
 reveal=true;pins.push(credit);nearMiss=near;selected=near
 if(mode!=='practice'){if(pins.length===1)track('detour_start',{mode:mode,day:day});sync()}
 hud();document.body.classList.add('reveal');browse.hidden=true
 const p=q.list[near],s=stop(near)
 const source=sourceLink(s)+(atlasLinks[s.name]?' · <a href="../places/'+esc(atlasLinks[s.name])+'/">Atlas page</a>':'')+tellUs
 $('#title').style.setProperty('--result',hit?tone(p):'var(--miss)')
 txt('#title',hit?tiers[p.tier]+' +'+p.reward:'Missed by '+mi(missBy))
 html('#sub',(hit?'You found <b>'+esc(name(near))+'</b>, '+mi(missBy)+' from your pin. ':'Nearest answer: <b>'+esc(name(near))+'</b>. It counts within '+Math.round(hitBy*100)/100+' mi. ')+esc(fieldNote(s))+source)
 answerScene(near)
 if(mode==='practice'&&!hit){
  html('#key','');$('#discovery').hidden=true
  detail(near);frame(guess,xy(s))
  act.innerHTML='<button class="cta" id="again">Try again</button><button id="all">Show answers</button>'
  $('#again').onclick=retry;$('#all').onclick=showPractice
  goToHeading()
  return
 }
 const alternative=q.ids.filter(j=>j!==near).sort((a,b)=>
  q.list[b].reward-q.list[a].reward||Number(Boolean(stop(b).note))-Number(Boolean(stop(a).note)))[0]
 $('#discovery').hidden=alternative===undefined
 if(alternative!==undefined){
  const other=stop(alternative),result=q.list[alternative]
  html('#discovery','<small style="color:'+tone(result)+'">'+(hit?'Another answer':'A rarer answer')+' · '+tiers[result.tier]+' +'+result.reward+'</small><p><b>'+esc(name(alternative))+'</b> · '+esc(fieldNote(other))+sourceLink(other)+'</p>')
 }
 peek=true;key(index);detail(near);frame(guess,xy(s))
 if(mode==='practice')practiceActions()
 else{
  act.innerHTML='<button class="cta" id="advance">'+(index===4?'See results':'Next clue')+' →</button>'
  $('#advance').onclick=index===4?()=>finish(true):next
 }
 goToHeading()
}
function practice(){
 mode='practice';end=false;document.body.classList.remove('finish')
 const d=data.start+Math.floor(Math.random()*data.days.length),k=Math.floor(Math.random()*5)
 rounds=[trails(data,d)[k]];rounds[0].from=d;pins=[]
 try{window.history.replaceState(null,'',location.pathname+'?practice')}catch(e){}
 track('detour_practice',{clue:rounds[0].id});status();next()
}
function retry(){pins=[];next(true)}
function showPractice(){peek=true;focus([.5,.5],1,true);key(0);txt('#title','Here are the answers');practiceActions();$('#key details').open=true;goToHeading()}
function practiceActions(){act.innerHTML='<button class="cta" id="fresh">New clue →</button><button id="today">Back to today</button>';$('#fresh').onclick=practice;$('#today').onclick=()=>location.href=location.pathname}
function stats(){
 const done=k=>played[k]&&played[k].length===5
 let rows=Object.keys(played).filter(d=>/^\d+$/.test(d)&&done(d)&&okPins(played[d])).sort((a,b)=>b-a).map(d=>[+d].concat(trailScore(data,+d,played[d])))
 let streak=0,k=done(now)?now:now-1
 while(done(k--))streak++
 return {rows,streak,best:Math.max.apply(null,[0].concat(rows.map(r=>r[1]))),gold:rows.reduce((s,r)=>s+r[2],0)}
}
// Every place claimed on a finished daily route, with the day it was first found.
function claims(){
 const found=new Map()
 Object.keys(played).filter(d=>/^\d+$/.test(d)&&played[d].length===5&&okPins(played[d])).sort((a,b)=>a-b).forEach(d=>{
  const t=trails(data,+d);played[d].forEach((j,i)=>{if(t[i].list[j].valid&&!found.has(j))found.set(j,+d)})
 })
 return found
}
const STAMPS=s=>[[s.rows.length,'First detour','Finish a route'],[s.gold,'Off the map','Find a hidden gem'],[s.streak>=3,'Regular','Play three days in a row'],[s.best===500,'Trail master','Score 500']]
// The result screen's comparison with your own routes (and a challenger's), then logbook, claims and stamps.
function claimList(){
 const c=claims();if(!c.size)return '<h3>Claims</h3><p class="hint">Places you find on daily routes are claimed here.</p>'
 return '<h3>Claims · '+c.size+' of '+data.stops.length+'</h3><p class="claimlist">'+[...c.keys()].sort((a,b)=>name(a).localeCompare(name(b))).map(j=>'<span'+(c.get(j)===now?' class="new"':'')+'>'+esc(stop(j).name)+'</span>').join('')+'</p>'
}
function haul(s){
 const h=$('#haul');if(mode!=='daily'){h.hidden=true;return}
 const c=claims(),fresh=[...c.values()].filter(d=>d===day).length,earned=STAMPS(s).filter(a=>a[0]).length,others=s.rows.filter(r=>r[0]!==day)
 const bar=(label,v,me)=>'<div class="bar'+(me?' me':'')+'"><span>'+label+'</span><i style="--w:'+v/5+'%"></i><b>'+fmt(v)+'</b></div>'
 let rows=challenged()?bar('Friend',rival[1]):''
 if(others.length)rows+=bar('Your average',Math.round(others.reduce((t,r)=>t+r[1],0)/others.length))+bar('Your best',Math.max(...others.map(r=>r[1])))
 h.innerHTML=(rows?'<div class="bars">'+bar('Today',sum(),1)+rows+'</div>':'<p class="hint">Play again tomorrow to compare routes, or send a friend your challenge link.</p>')+
  '<div class="cards"><button type="button" id="logbook"><b>Logbook</b><span>'+s.streak+'-day streak</span></button>'+
  '<button type="button" id="claimbook">'+(fresh?'<em>'+fresh+' new</em>':'')+'<b>Claims</b><span>'+c.size+' of '+data.stops.length+' places</span></button>'+
  '<button type="button" id="stampbook"><b>Stamps</b><span>'+earned+' of 4</span></button></div>'
 h.hidden=false
 $('#logbook').onclick=()=>board();$('#claimbook').onclick=$('#stampbook').onclick=passport
}
async function compare(day,score){
 if(day!==today()||!local||!crypto.subtle)return
 try{
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(day+':'+id))
  const key=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
  const response=await fetch('https://daily-scores.lessq.ing/scores',{
   method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({day,score,key}),
   signal:AbortSignal.timeout(3500),
  })
  if(!response.ok)throw new Error('Score service returned '+response.status)
  const {players,beaten,percentile}=await response.json()
  if(!end||mode!=='daily'||today()!==day)return
  if(!players){txt('#comparison','You’re first to finish. Check back later to compare.');return}
  txt('#comparison','You did better than '+percentile+'% of today’s other players ('+beaten+' of '+players+').')
 }catch(error){
  console.warn('Daily Detour scores unavailable:',error)
  if(end&&mode==='daily'&&today()===day)txt('#comparison','Today’s comparison is unavailable. Your score is saved on this device.')
 }
}
function finish(fresh){
 end=reveal=true;nearMiss=-1;browse.hidden=true;$('#discovery').hidden=$('#vignette').hidden=true;cartRide?.cancel()
 document.body.classList.remove('reveal');document.body.classList.add('finish');index=4;selected=-1;guess=null;focus([.5,.5],1);hud();html('#key','')
 const s=stats(),gems=pts().filter(v=>v===100).length
 if(fresh&&mode==='daily')track('detour_finish',{value:sum(),gems:gems,hard:hard});if(fresh&&mode==='replay')track('detour_finish',{value:sum(),gems:gems,mode:'replay'})
 txt('#round',mode==='replay'?'Replay · '+date(day)+' · not scored':'Route complete · '+s.streak+' day streak')
 txt('#title',fmt(sum())+' / 500')
 txt('#sub',pts().filter(Boolean).length+' correct · '+gems+(gems===1?' hidden gem':' hidden gems')+(challenged()?' · '+(sum()===rival[1]?'Tie':fmt(Math.abs(sum()-rival[1]))+(sum()>rival[1]?' ahead':' behind')):mode==='daily'&&sum()===s.best?' · Personal best':''))
 const seal=i=>{const p=rounds[i].list[pins[i]];return '<i class="seal" style="--c:'+tone(p)+'">'+(p&&p.valid?tiers[p.tier]:'Missed')+'</i>'}
 panel.innerHTML='<h2 class="result-heading">The answers</h2>'+pts().map((v,i)=>{
  const q=rounds[i]
  return '<details class="result-answer" name="route-answers"><summary class="choice"><b class="chip" style="background:'+tone(q.list[pins[i]])+'">'+(i+1)+'</b><span><b class="result-clue">'+esc(q.title)+'</b><small>'+(v?esc(name(pins[i])):'Pin near '+esc(stop(pins[i]).name))+seal(i)+'</small></span><b class="gain">+'+fmt(v)+'</b></summary><div class="result-matches"><p class="hint">'+esc(q.hint)+'</p><p class="hint">'+q.ids.length+(q.ids.length===1?' match. ':' matches. ')+'Choose a place to see it on the map.</p>'+grouped(q,pins[i])+'</div></details>'
 }).join('')
 scene();haul(s)
 if(mode==='daily')void compare(day,sum())
 $('#quickshare').hidden=mode!=='daily';$('#quickshare').onclick=()=>share(false)
 panel.querySelectorAll('.result-answer').forEach((answer,i)=>{
  wire(answer,i)
  answer.ontoggle=()=>{
   if(answer.open){index=i;selected=pins[i];focus([.5,.5],1,true)}
   else if(!panel.querySelector('.result-answer[open]')){selected=-1;focus([.5,.5],1,true)}
  }
 })
 const tabs=mode==='replay'?'<button id="today">Today’s route</button><button id="drill">Practice a clue</button>':'<button id="card">Save card</button><button id="post">My routes</button><button id="drill">Practice</button><button id="pastdays">Past days</button>'
 const top=mode==='replay'?'<button class="cta" id="pastdays">Replay another day</button>':'<textarea class="copybox" id="copybox" rows="4" readonly aria-label="Your result to copy"></textarea><div class="share-buttons"><button class="cta" id="copy">Copy result</button></div><div class="sharetext" id="message" role="status"></div>'
 act.innerHTML=top+'<div class="hint" id="time"></div><div class="tabs">'+tabs+'</div>'
 if(mode==='daily')$('#copybox').value=shareText()
 const on=(s,f)=>{const e=$(s);if(e)e.onclick=f}
 on('#post',()=>board());on('#copy',()=>share(true));on('#share',()=>share(false));on('#card',card);on('#drill',practice);on('#pastdays',pastDays);on('#today',()=>location.href=location.pathname)
 countdown();if(fresh)goToHeading();else window.scrollTo(0,0)
}
// The finished route as a survey sketch: foothills, pines and the trail through all five stops.
function scene(){
 const stops=[[34,92],[100,70],[170,86],[238,58],[306,74]],pine=(x,y,s)=>'<path d="M'+x+' '+(y-14*s)+'l'+(-6*s)+' '+14*s+'h'+12*s+'z"/>'
 html('#scene','<svg viewBox="0 0 340 128" role="img" aria-label="Your trail: '+pts().map((v,i)=>(i+1)+' '+(v?tiers[rounds[i].list[pins[i]].tier]:'missed')).join(', ')+'">'+
  '<path class="ridge far" d="M0 62Q40 30 82 50T170 34T262 46T340 28V128H0Z"/><path class="ridge near" d="M0 96Q52 70 110 88T226 80T340 90V128H0Z"/>'+
  '<g class="pines">'+[[12,80,1],[66,106,.9],[134,102,1.1],[148,106,.8],[204,98,.9],[272,104,1.2],[328,106,.9],[86,118,1],[254,120,1]].map(a=>pine(...a)).join('')+'</g>'+
  '<path class="road" d="M'+stops.map(p=>p.join(' ')).join(' L')+'"/>'+
  stops.map(([x,y],i)=>'<g class="stop"><circle cx="'+x+'" cy="'+y+'" r="13" style="fill:'+tone(rounds[i].list[pins[i]])+'"/><text class="route-number" x="'+x+'" y="'+y+'">'+(pts()[i]?i+1:'✕')+'</text></g>').join('')+
  '<text class="cartouche" x="12" y="20">'+(pts().every(Boolean)?'Trail complete':pts().filter(Boolean).length+' of 5 claims staked')+'</text></svg>')
 $('#scene').hidden=false
}
function countdown(){
 if(!end||!$('#time'))return
 if(today()!==now||carry){html('#time','Today’s route is ready · <a href="'+location.pathname+'">Play now →</a>');return}
 let t=new Date().toLocaleTimeString('en-GB',{timeZone:'America/Los_Angeles',hour12:false}).split(':').map(Number),m=1439-t[0]*60-t[1];txt('#time','New route at midnight Pacific · '+Math.floor(m/60)+'h '+(m%60)+'m left')
}
// Only roll over to a new day when no route is half played.
setInterval(()=>{if(mode==='daily'&&today()!==now&&!document.hidden&&!end&&!pins.length&&!opened())location.reload();else countdown()},30000)
function shareText(){
 return 'Daily Detour · '+date(day)+(hard?' · Hard mode':'')+'\n'+pts().map(v=>['⬜','🟩','🟦','🟪','🟨'][v/25]).join('')+' '+fmt(sum())+'/500\n'+site+'?challenge='+day+'-'+sum()
}
function copyBox(text){
 const box=$('#copybox')
 try{box.focus();box.select();box.setSelectionRange(0,text.length);return document.execCommand('copy')}catch(e){return false}
}
async function share(copy){
 const text=shareText();let how='copybox'
 try{
  if(!copy&&navigator.share){await navigator.share({text:text});how='sheet'}
  else{await navigator.clipboard.writeText(text);how='clipboard';txt('#message','Copied! Paste it into a message.')}
 }catch(e){
  if(e&&e.name==='AbortError')return
  how=copyBox(text)?'copybox':'manual'
  txt('#message',how==='copybox'?'Copied! Paste it into a message.':'Press and hold the text to copy it.')
 }
 track('detour_share',{method:how,value:sum()})
}
async function card(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=1080
  const c=canvas.getContext('2d');try{await document.fonts.ready}catch(e){}
  const D='"Barlow Condensed","Arial Narrow",sans-serif',S='"Source Serif 4",Georgia,serif',INK='#1b1f1c'
  c.drawImage($('#world img'),0,0,1080,1080)
  c.fillStyle='#fbfbf7';c.fillRect(90,170,900,740);c.strokeStyle=INK;c.lineWidth=2;c.strokeRect(90,170,900,740);c.strokeRect(78,158,924,764)
  c.textAlign='center';const line=(t,y,size,font,color=INK,w='bold')=>{c.font=w+' '+size+'px '+font;c.fillStyle=color;c.fillText(t,540,y,820)}
  line('NEVADA COUNTY  ·  '+date(day).toUpperCase(),262,36,D,'#4f5a53')
  line('Daily Detour',390,124,D,INK,'800');line(fmt(sum())+' / 500',530,92,D,'#c4321f','800')
  pts().forEach((v,i)=>{const x=200+i*170;c.fillStyle=v?['#1e7a46','#1d6697','#7a3e98','#b07a00'][v/25-1]:'#fbfbf7';c.fillRect(x-62,600,124,100);c.lineWidth=3;c.strokeStyle=INK;c.strokeRect(x-62,600,124,100);c.fillStyle=v?'#fff':INK;c.font='800 48px '+D;c.fillText(v,x,668)})
  line('Can you beat my route?',800,50,S,INK,'italic 600');line('foothill.lessq.ing/daily',862,32,D,'#1d6697','700')
  const a=document.createElement('a');a.download='daily-detour-'+day+'.png';a.href=canvas.toDataURL();a.click()
}
function board(){
 const s=stats()
 modal('<h2>Your routes</h2><p class="hint">Scores saved in this browser on this device. No accounts, no online leaderboard.</p>'+(s.rows.length?s.rows.slice(0,30).map(([d,n,g])=>'<div class="rank"><b>'+date(d)+'</b><span>'+g+(g===1?' hidden gem':' hidden gems')+(d===now?' · Today':'')+'</span><b>'+fmt(n)+'</b></div>').join(''):'<p>No finished routes yet. Finish all five clues to log a score.</p>')+'<div class="stats"><div><b>'+s.rows.length+'</b>Routes</div><div><b>'+s.streak+'</b>Day streak</div><div><b>'+fmt(s.best)+'</b>Best</div></div><p class="hint">Missed a day? <button class="link" id="pd">Replay one of the last 30</button>. Replays are not scored.</p>')
 $('#pd').onclick=pastDays
}
function pastDays(){
 const s=stats(),score={};s.rows.forEach(r=>{score[r[0]]=r[1]})
 let rows='';for(let d=now-1;d>=now-30;d--)rows+='<a class="rank" href="'+location.pathname+'?replay='+d+'"><b>'+date(d)+'</b><span>'+(d in score?'You scored '+fmt(score[d]):'Not played')+'</span><b>Replay →</b></a>'
 modal('<small>Replay</small><h2>Past 30 days</h2><p class="hint">Play an earlier route. Replays are marked “replay” and never change your scores or streak.</p>'+rows)
}
function passport(){
 const s=stats()
 modal('<small>Explorer passport</small><h2>'+alias()+'</h2><p class="hint">'+(local?'Your trail name and routes stay in this browser. Only your anonymous daily total is submitted for comparison.':'This browser is blocking storage. Your route is kept while this tab is open, but not after you leave. Open the game in Safari or Chrome to keep a streak.')+'</p><div class="stats"><div><b>'+s.rows.length+'</b>Routes</div><div><b>'+s.streak+'</b>Day streak</div><div><b>'+fmt(s.best)+'</b>Best</div></div><h3>Field stamps</h3>'+STAMPS(s).map(([ok,label,goal])=>'<div class="stamp '+(ok?'earned':'')+'">'+'<svg class="i" aria-hidden="true"><use href="../assets/icons.svg#'+(ok?'check':'target')+'"/></svg><span><b>'+label+'</b> '+goal+'</span>'+'</div>').join('')+claimList()+(s.rows.length?'<h3>Recent routes</h3>'+s.rows.slice(0,7).map(([d,n,g])=>'<div class="rank">'+date(d)+'<span>'+g+' hidden gems</span>'+fmt(n)+'</div>').join(''):''))
}
function toggleHard(){hard=!hard;save('detour.hard',hard?'1':'0');status();if(rounds&&!reveal&&!end){resetSearch();place(guess);goToHeading()}else if(rounds)paint()}
$('#how').onclick=()=>modal('<h2>Find the overlooked answer</h2><p>Five clues, lots of right answers. Place dots stay hidden: drop a pin where you think one is. A pin scores when it lands close to a right answer: within half a mile, or closer where answers crowd together, and the less obvious the answer, the more you earn. You can also search by name.</p>'+tiers.map((t,i)=>'<div class="rank"><b style="color:'+toneN(i)+'">'+t+'</b>+'+(i+1)*25+' pts</div>').join('')+'<p>Every answer advances your trail, even a miss. See how far off you were, read a sourced local fact, and find the other matches on the map.</p><p><b>Practice</b> gives you a clue with unlimited tries. <b>Past days</b> lets you replay the last 30 routes. Neither counts toward your scores. <b>Hard mode</b> also hides the town names and search.</p><p>Pinch or use the zoom buttons, drag to pan, or focus the map and move the pin with the arrow keys (Shift moves it further). Enter drops it. A new route opens at midnight Pacific. A route you started before midnight stays open until you finish it.</p>')
$('#about').onclick=()=>modal('<h2>Western Nevada County</h2><p>Each dot is an atlas place. Dots appear after you answer. The illustrated map includes nearby foothills. Old sites may be approximate or on private land.</p><p>Our atlas includes TopoQuest features. Source links appear after each pick. Rarity is an editorial estimate.</p>')
$('#me').onclick=$('#sync').onclick=passport;$('#ranks').onclick=()=>board()
$('#practice').onclick=()=>{if(data)practice()};$('#past').onclick=()=>{if(data)pastDays()};$('#hard').onclick=toggleHard
status()
start()
