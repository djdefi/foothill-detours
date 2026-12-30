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
// Static build: no server. Rarity is editorial, rankings come from this device only.
const api=async(path,body)=>{if(body)return {ok:true,offline:true};if(path==='profile')return {offline:true};if(path.indexOf('board?atlas')===0)return {};return {results:[]}}
function uid(){try{if(crypto.randomUUID)return crypto.randomUUID().replace(/-/g,'');const a=new Uint8Array(16);crypto.getRandomValues(a);return Array.prototype.map.call(a,b=>(b+256).toString(16).slice(1)).join('')}catch(e){return (Math.random().toString(16).slice(2)+Math.random().toString(16).slice(2)+'00000000000000000000000000000000').slice(0,32)}}
// Facebook and other in-app browsers can block localStorage. Fall back to sessionStorage, then memory.
const mem={}
let local=true
function load(k){try{return localStorage.getItem(k)}catch(e){local=false}try{return sessionStorage.getItem(k)}catch(e){return k in mem?mem[k]:null}}
function save(k,v){mem[k]=v;try{localStorage.setItem(k,v);return}catch(e){local=false}try{sessionStorage.setItem(k,v)}catch(e){}}
const params=new URLSearchParams(location.search),now=today()
let data,profile={},day=now,mode='daily',carry=false,played={},id,rounds,pins=[],index,selected=-1,reveal=false,end=false,hard=false,peek=false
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
 try{let weights;[data,profile,weights]=await Promise.all([fetch('calendar.json').then(r=>r.json()),api('profile'),api('board?atlas=1')]);data.weights=weights;atlas()}catch(e){txt('#title','Couldn’t load the trails');txt('#sub','Refresh to try again.');act.innerHTML='<a class="cta" href="./">Retry</a>';return}
 if(mode==='practice')return practice()
 pins=resume();rounds=trails(data,day);status()
 if(pins.length===5)finish(false);else next()
 if(params.has('passport'))passport()
}
let z=1,tx=0,ty=0,drag=null,fingers=new Map(),gap=0
let crisp,flight
function transform(fly){
 if(!map.clientWidth)return
 flight?.cancel()
 const before=world.style.transform||'none'
 // Keep the map on its own layer while moving, then drop it so the browser redraws it sharp at this zoom.
 const w=world;w.style.willChange='transform';clearTimeout(crisp);crisp=setTimeout(()=>{w.style.willChange='auto'},500)
 let m=map.clientWidth*(1-z)
 tx=Math.max(m,Math.min(0,tx));ty=Math.max(m,Math.min(0,ty))
 if(rounds&&index!==undefined)paint();w.style.transform='translate('+tx+'px,'+ty+'px) scale('+z+')';map.style.setProperty('--inv',1/z)
 if(fly&&w.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
  flight=w.animate([{transform:before},{transform:w.style.transform}],{duration:480,easing:'cubic-bezier(.16,1,.3,1)'})
}
function zoom(v,x=map.clientWidth/2,y=x){const next=Math.min(20,Math.max(1,v)),k=next/z;tx=x-(x-tx)*k;ty=y-(y-ty)*k;z=next;transform()}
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
map.onwheel=e=>{if(z===1&&!e.ctrlKey)return;e.preventDefault();let r=map.getBoundingClientRect();zoom(z*(e.deltaY<0?1.2:.8),e.clientX-r.left,e.clientY-r.top)}
if(window.ResizeObserver)new ResizeObserver(()=>transform()).observe(map);else addEventListener('resize',()=>transform())
if(!window.PointerEvent)map.addEventListener('click',e=>{if(!rounds)return;const r=$('#world').getBoundingClientRect();pickAt((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)})
let centers=[],places=[],aim=[.5,.5],nearMiss=-1
function atlas(){
 centers=data.stops.map(p=>xy(p).map(v=>v*1000))
 places=data.stops.map((_,i)=>i).sort((a,b)=>name(a).localeCompare(name(b)))
}
const unit=()=>1000/(map.clientWidth*z)
function pickAt(x,y){
 if(end)return
 if(mode==='practice'&&reveal&&!peek)retry()
 const distances=centers.map(([a,b])=>Math.hypot(x*1000-a,y*1000-b))
 const idx=distances.indexOf(Math.min(...distances))
 aim=xy(stop(idx));choose(idx)
}
map.onkeydown=e=>{
 if(end)return
 if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat&&!reveal&&selected>=0)commit();return}
 if(e.key.indexOf('Arrow')!==0)return
 e.preventDefault();const dir={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[e.key],[ax,ay]=aim.map(v=>v*1000)
 if(selected<0){const w=map.clientWidth;pickAt((.5-tx/w)/z,(.5-ty/w)/z);return}
 // Arrow keys hop to the nearest dot in that direction.
 let best=-1,score=Infinity
 centers.forEach(([u,v],j)=>{if(j===selected)return;const along=(u-ax)*dir[0]+(v-ay)*dir[1],side=Math.abs((u-ax)*dir[1]-(v-ay)*dir[0]);if(along<=.5)return;const s=along+2*side;if(s<score){score=s;best=j}})
 if(best>=0){
  aim=xy(stop(best))
  const w=map.clientWidth,x=tx+w*z*aim[0],y=ty+w*z*aim[1]
  if(x<12||x>w-12||y<40||y>w-12)center(best,z)
  choose(best)
 }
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
 if(!map.clientWidth)return
 const root=$('#markers'),u=unit(),w=map.clientWidth,view=[-tx/(w*z)*1000,-ty/(w*z)*1000,1000/z]
 const seen=([x,y])=>x>view[0]-20*u&&x<view[0]+view[2]+20*u&&y>view[1]-20*u&&y<view[1]+view[2]+20*u
 const route=end&&selected<0
 let dots='',ring='',labels=[]
 if(nearMiss>=0&&reveal&&selected>=0){const [a,b]=centers[selected],[c,d]=centers[nearMiss];dots+='<line x1="'+a+'" y1="'+b+'" x2="'+c+'" y2="'+d+'" stroke="#1b1f1c" stroke-width="'+2*u+'" stroke-dasharray="'+5*u+' '+4*u+'"/>'}
 centers.forEach((c,i)=>{
 if(!seen(c))return
 const p=list()[i],show=reveal&&!route&&p.valid&&(mode!=='practice'||peek||i===selected),big=i===selected||i===nearMiss
 dots+='<circle cx="'+c[0]+'" cy="'+c[1]+'" r="'+(show?5.5:w<400?3.2:4)*u+'" fill="'+(show?ink(p):reveal?'#7d847e':'#1b1f1c')+'" fill-opacity="'+(reveal&&!show?.55:.9)+'" stroke="#ffffff" stroke-width="'+1.5*u+'"/>'
 if(big)ring+='<circle cx="'+c[0]+'" cy="'+c[1]+'" r="'+11*u+'" fill="none" stroke="'+(i===nearMiss?palette[0]:reveal?ink(p):'#c4321f')+'" stroke-width="'+3*u+'"/>'
 })
 // Labels: towns and famous places first. Each tries above, below, right, left of its dot and is dropped if every spot hits a dot, another label, map furniture or the edge.
 if(!(hard&&!reveal)){
 const minFame=z>=2.5?0:z>=1.5?1:w<480?3:2,pad=(w<400?4.2:5)*u,box=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1]
 const blocks=FURNITURE.slice(),inside=b=>b[0]>view[0]+3*u&&b[1]>view[1]+3*u&&b[2]<view[0]+view[2]-3*u&&b[3]<view[1]+view[2]-3*u
 // zoom buttons sit over the map's bottom-right corner
 const zb=$('#zoom').getBoundingClientRect(),mb=map.getBoundingClientRect(),px=v=>v*u
 if(zb.width)blocks.push([view[0]+px(zb.left-mb.left-4),view[1]+px(zb.top-mb.top-4),view[0]+view[2],view[1]+view[2]])
 if(selected>=0){const [ax,ay]=[aim[0]*1000,aim[1]*1000],tw=(stop(selected).name.length*8+20)*u;blocks.push([ax-Math.max(20*u,tw/2),ay-(hard&&!reveal?46:74)*u,ax+Math.max(20*u,tw/2),ay+8*u])}
 centers.forEach((c,i)=>{if(seen(c))blocks.push([c[0]-pad,c[1]-pad,c[0]+pad,c[1]+pad,i])})
 const order=centers.map((c,i)=>i).filter(i=>seen(centers[i])&&i!==selected&&(TOWNS.has(stop(i).name)||stop(i).fame>=minFame)).sort((a,b)=>(rank(a)-rank(b))||(stop(b).fame-stop(a).fame)||a-b)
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
 if(selected<0)return
 const [x,y]=aim
 let mark=document.createElement('div');mark.className='marker';mark.style.cssText='left:'+x*100+'%;top:'+y*100+'%;--paint:'+(reveal?ink(list()[selected]):'#c4321f')
 mark.innerHTML='<svg width="34" height="43" viewBox="0 0 34 43"><path d="M17 41Q2 24 2 17a15 15 0 1 1 30 0Q32 25 17 41" stroke="white" stroke-width="2" fill="var(--paint)"/><circle cx="17" cy="17" r="6" fill="white"/></svg>'
 // Name tag above the pin so phone players see the place before they drop it.
 if(!(hard&&!reveal)){const tag=document.createElement('span'),w=map.clientWidth;tag.className='tag'+(ty+w*z*y<65?' below':'');tag.style.setProperty('--ax',Math.max(0,Math.min(100,(tx/w+z*x)*100))+'%');tag.textContent=stop(selected).name;mark.appendChild(tag)}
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
 center(i,Math.max(z,1.8));choose(i)
 browse.open=false;$('#go').focus()
}
function resetSearch(){
 browse.hidden=hard;browse.open=false;search.value='';matches.replaceChildren()
}
function goToHeading(){ $('#title').focus({preventScroll:true});window.scrollTo(0,0) }
function next(focus){
 index=pins.length;selected=-1;nearMiss=-1;reveal=false;peek=false;aim=[.5,.5];hud();document.body.classList.remove('reveal')
 txt('#round',label());txt('#title',rounds[index].title);txt('#sub',rounds[index].hint);html('#key','')
 $('#discovery').hidden=true;resetSearch();zoom(1)
 act.innerHTML='<button class="cta" id="go" disabled>Lock in place</button>';$('#go').onclick=commit;choose(-1)
 if(focus)goToHeading();else window.scrollTo(0,0)
}
function choose(i){
 selected=i;paint()
 if(reveal){if(!end)detail(i);return}
 panel.innerHTML='<small>'+(i<0?'Set a survey pin':'Pin placed')+'</small><b>'+(i<0?'Tap the map':hard?'Hidden place':esc(name(i)))+'</b>'
 $('#go').disabled=i<0
}
function detail(i){
 const p=list()[i],q=rounds[index],s=stop(i),hidden=mode==='practice'&&!peek&&i!==pins[index]
 const sample=q.history?((q.history.counts[i]||0)+' of '+q.history.n+' prior correct picks'):'Editor-rated rarity'
 panel.innerHTML='<small style="color:'+(hidden?'var(--ink-2)':tone(p))+'">'+(hidden?'Not checked':p.valid?tiers[p.tier]+' · +'+p.reward:'Miss · 0')+(i===pins[index]?' · Your pin':' · Exploring')+'</small><b>'+esc(name(i))+'</b><span class="hint">'+(p.valid&&!hidden?sample:esc(s.kind))+'</span>'
}
function center(i,scale,fly=false){
 aim=xy(stop(i));let w=map.clientWidth
 z=scale;tx=w*(.5-aim[0]*z);ty=w*(.5-aim[1]*z);transform(fly)
}
// Every valid answer, grouped from hidden gems down to familiar picks.
function grouped(q,mine){
 return [3,2,1,0].map(t=>{const ids=q.ids.filter(j=>q.list[j].tier===t);return ids.length?'<div class="tier"><b style="color:'+toneN(t)+'">'+tiers[t]+' · +'+awards[t]+'</b><span>'+ids.map(j=>'<button class="ans'+(j===mine?' mine':'')+'" data-place="'+j+'">'+esc(name(j))+(j===mine?' ✓':'')+'</button>').join('')+'</span></div>':''}).join('')
}
function wire(root,i,after){root.querySelectorAll('[data-place]').forEach(b=>b.onclick=()=>{const j=+b.dataset.place;index=i;selected=j;center(j,2,true);if(!end)detail(j);if(after)after();map.focus({preventScroll:true});$('#atlas').scrollIntoView({block:'center'})})}
function key(i){
 const q=rounds[i]
 html('#key','<button class="link map-overview" type="button">Fit map to see '+q.ids.length+(q.ids.length===1?' match':' matches')+'</button><details><summary>Browse answers by rarity</summary>'+grouped(q,pins[i])+'</details>')
 $('#key button').onclick=()=>{zoom(1);map.focus();map.scrollIntoView({block:'center'})}
 wire($('#key'),i)
}
function answers(i){
 const q=rounds[i]
 modal('<small>Clue '+(mode==='practice'?'':(i+1)+' · ')+q.ids.length+' matches</small><h2>'+esc(q.title)+'</h2><p>'+esc(q.hint)+'</p><p class="hint">'+(q.history?'Rated from '+q.history.n+' past correct picks.':'Editor-rated rarity. Tap a name to see it on the map.')+'</p>'+grouped(q,pins[i]))
 wire(info,i,shut)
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
const dist=(a,b)=>Math.hypot(stop(a).lat-stop(b).lat,(stop(a).lon-stop(b).lon)*.775)
const sourceLink=s=>' <a href="'+esc(s.story||s.src)+'" target="_blank" rel="noopener">Source ↗</a>'
function commit(){
 if(reveal||selected<0)return
 reveal=true;pins.push(selected)
 if(mode!=='practice'){if(pins.length===1)track('detour_start',{mode:mode,day:day});sync()}
 hud();document.body.classList.add('reveal');browse.hidden=true
 const p=list()[selected],s=stop(selected),q=rounds[index]
 const source=sourceLink(s)+(atlasLinks[s.name]?' · <a href="../places/'+esc(atlasLinks[s.name])+'/">Atlas page</a>':'')+tellUs
 $('#title').style.setProperty('--result',tone(p))
 if(mode==='practice'&&!p.valid){
  txt('#title','Not a match · +0');html('#key','')
  html('#sub','<b>'+esc(name(selected))+'</b> · '+esc(fieldNote(s))+source)
  detail(selected);center(selected,1.9,true)
  act.innerHTML='<button class="cta" id="again">Try again</button><button id="all">Show answers</button>'
  $('#again').onclick=retry;$('#all').onclick=showPractice
  goToHeading()
  return
 }
 txt('#title',p.valid?tiers[p.tier]+' +'+p.reward:'Not a match · +0')
 const close=q.ids.slice().sort((a,b)=>dist(a,selected)-dist(b,selected))[0]
 nearMiss=p.valid?-1:close
 html('#sub','<b>'+esc(name(selected))+'</b> · '+esc(fieldNote(s))+source)
 const alternative=p.valid?q.ids.filter(j=>j!==selected).sort((a,b)=>
  q.list[b].reward-q.list[a].reward||Number(Boolean(stop(b).note))-Number(Boolean(stop(a).note)))[0]:close
 if(alternative!==undefined){
  const other=stop(alternative),result=q.list[alternative]
  html('#discovery','<small style="color:'+tone(result)+'">'+(p.valid?'Another answer':'Nearest match')+' · '+tiers[result.tier]+' +'+result.reward+'</small><p><b>'+esc(name(alternative))+'</b> · '+esc(fieldNote(other))+sourceLink(other)+'</p>')
  $('#discovery').hidden=false
 }
 peek=true;key(index);detail(selected);center(selected,1.9,true)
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
function showPractice(){peek=true;zoom(1);key(0);txt('#title','Here are the answers');practiceActions();$('#key details').open=true;goToHeading()}
function practiceActions(){act.innerHTML='<button class="cta" id="fresh">New clue →</button><button id="today">Back to today</button>';$('#fresh').onclick=practice;$('#today').onclick=()=>location.href=location.pathname}
function stats(){
 const done=k=>played[k]&&played[k].length===5
 let rows=Object.keys(played).filter(d=>/^\d+$/.test(d)&&done(d)&&okPins(played[d])).sort((a,b)=>b-a).map(d=>[+d].concat(trailScore(data,+d,played[d])))
 let streak=0,k=done(now)?now:now-1
 while(done(k--))streak++
 return {rows,streak,best:Math.max.apply(null,[0].concat(rows.map(r=>r[1]))),gold:rows.reduce((s,r)=>s+r[2],0)}
}
function finish(fresh){
 end=reveal=true;nearMiss=-1;browse.hidden=true;$('#discovery').hidden=true
 document.body.classList.remove('reveal');document.body.classList.add('finish');index=4;selected=-1;zoom(1);hud();html('#key','')
 const s=stats(),gems=pts().filter(v=>v===100).length
 if(fresh&&mode==='daily')track('detour_finish',{value:sum(),gems:gems,hard:hard});if(fresh&&mode==='replay')track('detour_finish',{value:sum(),gems:gems,mode:'replay'})
 txt('#round',mode==='replay'?'Replay · '+date(day)+' · not scored':'Route complete · '+s.streak+' day streak')
 txt('#title',fmt(sum())+' / 500')
 txt('#sub',pts().filter(Boolean).length+' correct · '+gems+(gems===1?' hidden gem':' hidden gems')+(challenged()?' · '+(sum()===rival[1]?'Tie':fmt(Math.abs(sum()-rival[1]))+(sum()>rival[1]?' ahead':' behind')):mode==='daily'&&sum()===s.best?' · Personal best':''))
 panel.innerHTML=pts().map((v,i)=>'<button class="choice"><b class="chip" style="background:'+tone(rounds[i].list[pins[i]])+'">'+(i+1)+'</b><span>'+esc(name(pins[i]))+'</span>+'+fmt(v)+'</button>').join('')
 panel.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>answers(i))
 const tabs=mode==='replay'?'<button id="today">Today’s route</button><button id="drill">Practice a clue</button>':'<button id="card">Save card</button><button id="post">My routes</button><button id="drill">Practice</button><button id="pastdays">Past days</button>'
 const top=mode==='replay'?'<button class="cta" id="pastdays">Replay another day</button>':'<textarea class="copybox" id="copybox" rows="4" readonly aria-label="Your result to copy"></textarea><div class="share-buttons"><button class="cta" id="copy">Copy result</button><button id="share">Share</button></div><div class="sharetext" id="message" role="status"></div>'
 act.innerHTML=top+'<div class="hint" id="time"></div><div class="tabs">'+tabs+'</div>'
 if(mode==='daily')$('#copybox').value=shareText()
 const on=(s,f)=>{const e=$(s);if(e)e.onclick=f}
 on('#post',()=>board());on('#copy',()=>share(true));on('#share',()=>share(false));on('#card',card);on('#drill',practice);on('#pastdays',pastDays);on('#today',()=>location.href=location.pathname)
 countdown();if(fresh)goToHeading();else window.scrollTo(0,0)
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
 modal('<small>Explorer passport</small><h2>'+alias()+'</h2><p class="hint">'+(local?'Your trail name and routes are saved in this browser on this device. Nothing is sent to a server.':'This browser is blocking storage. Your route is kept while this tab is open, but not after you leave. Open the game in Safari or Chrome to keep a streak.')+'</p><div class="stats"><div><b>'+s.rows.length+'</b>Routes</div><div><b>'+s.streak+'</b>Day streak</div><div><b>'+fmt(s.best)+'</b>Best</div></div><h3>Field stamps</h3>'+[[s.rows.length,'First detour','Finish a route'],[s.gold,'Off the map','Find a hidden gem'],[s.streak>=3,'Regular','Play three days in a row'],[s.best===500,'Trail master','Score 500']].map(([ok,label,goal])=>'<div class="stamp '+(ok?'earned':'')+'">'+'<svg class="i" aria-hidden="true"><use href="../assets/icons.svg#'+(ok?'check':'target')+'"/></svg><span><b>'+label+'</b> '+goal+'</span>'+'</div>').join('')+(s.rows.length?'<h3>Recent routes</h3>'+s.rows.slice(0,7).map(([d,n,g])=>'<div class="rank">'+date(d)+'<span>'+g+' hidden gems</span>'+fmt(n)+'</div>').join(''):''))
}
function toggleHard(){hard=!hard;save('detour.hard',hard?'1':'0');status();if(rounds&&!reveal&&!end){if(hard)aim=[.5,.5];resetSearch();choose(-1);goToHeading()}else if(rounds)paint()}
$('#how').onclick=()=>modal('<h2>Find the overlooked answer</h2><p>Five clues, lots of right answers. Tap the map to pin the nearest place, then lock it in. You can also search by name. The less obvious your correct pick, the more you earn.</p>'+tiers.map((t,i)=>'<div class="rank"><b style="color:'+toneN(i)+'">'+t+'</b>+'+(i+1)*25+' pts</div>').join('')+'<p>Every answer advances your trail, even a miss. See what you scored, read a sourced local fact, and look for the other matches on the map.</p><p><b>Practice</b> gives you a clue with unlimited tries. <b>Past days</b> lets you replay the last 30 routes. Neither counts toward your scores. <b>Hard mode</b> hides place names and search until you reveal an answer.</p><p>Pinch or use the zoom buttons, drag to pan, or focus the map and use the arrow keys to move between dots. Enter locks in your pin. A new route opens at midnight Pacific. A route you started before midnight stays open until you finish it.</p>')
$('#about').onclick=()=>modal('<h2>Western Nevada County</h2><p>Each dot is an atlas place. A tap picks the nearest dot. The illustrated map includes nearby foothills. Old sites may be approximate or on private land.</p><p>Our atlas includes TopoQuest features. Source links appear after each pick. Rarity is an editorial estimate.</p>')
$('#me').onclick=$('#sync').onclick=passport;$('#ranks').onclick=()=>board()
$('#practice').onclick=()=>{if(data)practice()};$('#past').onclick=()=>{if(data)pastDays()};$('#hard').onclick=toggleHard
status()
start()
