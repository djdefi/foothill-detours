import {measure,tiers,trails,trailScore,xy,today,nickname} from './rules.mjs'
const $=s=>document.querySelector(s),map=$('#map'),dlg=$('dialog'),panel=$('#panel'),act=$('#actions'),info=$('#info')
const fmt=n=>n.toLocaleString('en-US'),date=d=>new Date(d*86400000).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'})
const html=(s,t)=>$(s).innerHTML=t,txt=(s,t)=>$(s).textContent=t,modal=t=>{info.innerHTML=t;if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
// Static build: no server. Profile is offline, rarity is editorial, rankings come from this device only.
const api=async(path,body)=>{if(body)return {ok:true,offline:true};if(path==='profile')return {offline:true};if(path.startsWith('board?atlas'))return {};return {results:[]}}
let data,profile={},day=today(),history={},id,local=true,rounds,pins,index,selected=-1,reveal=false,end=false
const storage='foothill.atlas.v4',alias=()=>nickname(id)
const rival=(new URLSearchParams(location.search).get('challenge')||'').split('-').map(Number),challenged=()=>rival[0]===day&&Number.isInteger(rival[1])&&rival[1]>=0&&rival[1]<=500
try{id=localStorage.getItem('detour.id');if(!/^[a-f0-9]{32}$/.test(id))id=crypto.randomUUID().replaceAll('-','');localStorage.setItem('detour.id',id);history=JSON.parse(localStorage.getItem(storage)||'{}')}catch{local=false;id=crypto.randomUUID().replaceAll('-','')}
function status(){txt('#me','Passport');txt('#sync',local?'Saved on this device':'Progress not saved')}
function sync(){
 history[day]=pins.slice()
 try{localStorage.setItem(storage,JSON.stringify(history))}catch{local=false}
 status()
}
async function start(){
 try{let weights;[data,profile,weights]=await Promise.all([fetch('calendar.json').then(r=>r.json()),api('profile'),api('board?atlas=1')]);data.weights=weights;atlas()}catch{txt('#title','Couldn’t load the trails');txt('#sub','Refresh to try again.');act.innerHTML='<a class="cta" href="./">Retry</a>';return}
 rounds=trails(data,day);pins=history[day]||[];status()
 if(pins.length===5)finish();else next()
 if(new URLSearchParams(location.search).has('passport'))passport()
}
let z=1,tx=0,ty=0,drag=null,fingers=new Map(),gap=0
function transform(){
 let m=map.clientWidth*(1-z)
 tx=Math.max(m,Math.min(0,tx));ty=Math.max(m,Math.min(0,ty))
 if(rounds&&index!==undefined)paint();$('#world').style.transform='translate('+tx+'px,'+ty+'px) scale('+z+')';map.style.setProperty('--inv',1/z)
}
function zoom(v,x=map.clientWidth/2,y=x){let k=Math.min(7,Math.max(1,v))/z;tx=x-(x-tx)*k;ty=y-(y-ty)*k;z*=k;transform()}
$('#plus').onclick=()=>zoom(z*1.6);$('#minus').onclick=()=>zoom(z/1.6);$('#reset').onclick=()=>zoom(1)
map.onpointerdown=e=>{if(e.button!==0)return;map.setPointerCapture(e.pointerId);fingers.set(e.pointerId,e);gap=0;drag={x:e.clientX,y:e.clientY,tx,ty,moved:fingers.size>1}}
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
new ResizeObserver(transform).observe(map)
let cells=[],centers=[],target,aim=[.5,.5]
function atlas(){
 centers=data.stops.map(p=>xy(p).map(v=>v*1000))
 // Voronoi bisectors partition the atlas by nearest named landmark.
 cells=centers.map(([x,y],i)=>{
 let poly=[[0,0],[1000,0],[1000,1000],[0,1000]]
 centers.forEach(([u,v],j)=>{
 if(i===j)return
 const side=([a,b])=>(a-(u+x)/2)*(u-x)+(b-(v+y)/2)*(v-y)
 const out=[]
 poly.forEach((a,k)=>{
 let b=poly[(k+1)%poly.length],m=side(a),n=side(b)
 if(m<=0)out.push(a)
 if((m>0)!==(n>0))out.push(a.map((c,l)=>c+(b[l]-c)*m/(m-n)))
 })
 poly=out
 })
 return 'M'+poly.map(p=>p.map(v=>v.toFixed(2)).join(' ')).join('L')+'Z'
 })
}
function pickAt(x,y){
 if(end)return
 aim=[x,y];let min=Infinity,idx=-1
 centers.forEach(([u,v],j)=>{let d=(x*1000-u)**2+(y*1000-v)**2;if(d<min){min=d;idx=j}})
 choose(idx)
}
map.onkeydown=e=>{
 if(end)return
 if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat&&!reveal&&selected>=0)commit();return}
 if(!e.key.startsWith('Arrow'))return
 e.preventDefault();let k=(e.shiftKey?.003:.018)/z
 pickAt(...aim.map((v,j)=>Math.min(1,Math.max(0,v+k*((e.key===(j?'ArrowDown':'ArrowRight'))-(e.key===(j?'ArrowUp':'ArrowLeft')))))))
}
const list=()=>rounds[index].list,pts=()=>pins.map((x,i)=>rounds[i].list[x].reward),sum=()=>pts().reduce((a,b)=>a+b,0)
const palette=['#27786a','#2768ae','#843d9a','#c77504'],ink=p=>p?.valid?palette[p.tier]:'#b73d24'
const stop=i=>data.stops[i],name=i=>stop(i).name+(stop(i).historical?' · historic':'')
function paint(){
 const root=$('#markers'),color='#153e38'
 let shapes=cells.map((d,i)=>{
 const p=list()[i],active=selected===i,show=reveal&&p.valid
 return '<path d="'+d+'" fill="'+(show?ink(p):active?'#f8b440':'none')+'" fill-opacity="'+(show?.52:.45)+'" stroke="'+(show?ink(p):'#355739')+'" stroke-opacity="'+(show?.88:.35)+'" stroke-width="'+(show?2:1.25)/z+'"/>'
 }).join('')
 if(selected>=0)shapes+='<path d="'+cells[selected]+'" fill="none" stroke="'+(reveal?ink(list()[selected]):'#c04c20')+'" stroke-width="'+4/z+'"/>'
 html('#line',shapes)
 root.replaceChildren()
 if(selected<0)return
 const [x,y]=aim
 let mark=document.createElement('div');mark.className='marker';mark.style.cssText='left:'+x*100+'%;top:'+y*100+'%;--paint:'+(reveal?ink(list()[selected]):'#c54b1e')
 mark.innerHTML='<svg width="34" height="43" viewBox="0 0 34 43"><path d="M17 41Q2 24 2 17a15 15 0 1 1 30 0Q32 25 17 41" stroke="white" stroke-width="2" fill="var(--paint)"/><circle cx="17" cy="17" r="6" fill="white"/></svg>'
 root.append(mark)
}
function hud(){
 txt('#date','Nevada County · '+date(day));txt('#points',fmt(sum())+' pts')
 html('#steps',rounds.map((_,i)=>'<i style="background:'+(pins.length>i?ink(rounds[i].list[pins[i]]):i===index?'#173d37':'#d8d8c8')+'"></i>').join(''))
}
function next(){
 index=pins.length;selected=-1;reveal=false;aim=[.5,.5];zoom(1);hud();document.body.classList.remove('reveal')
 txt('#round','Clue '+(index+1)+' of 5'+(index===4?' · Lost places':'')+(challenged()?' · Beat '+fmt(rival[1]):''))
 txt('#title',rounds[index].title);txt('#sub',rounds[index].hint)
 act.innerHTML='<button class="cta" id="go" disabled>Drop pin</button>';$('#go').onclick=commit;choose(-1);window.scrollTo(0,0)
}
function choose(i){
 selected=i;paint()
 if(reveal){if(!end)detail(i);return}
 panel.innerHTML='<small>'+(i<0?'Rarer answers earn more':'Your pin · tap to move')+'</small><b>'+(i<0?'Tap anywhere on the map':name(i))+'</b>'
 $('#go').disabled=i<0
}
function detail(i){
 const p=list()[i],q=rounds[index],s=stop(i)
 const sample=q.history?((q.history.counts[i]||0)+' of '+q.history.n+' prior correct picks'):'Editor-rated rarity'
 panel.innerHTML='<small style="color:'+ink(p)+'">'+(p.valid?tiers[p.tier]+' · +'+p.reward:'Miss · 0')+(i===pins[index]?' · Your pin':' · Exploring')+'</small><b>'+name(i)+'</b><span class="hint">'+(p.valid?sample:s.kind)+'</span>'
}
function center(i){
 aim=xy(stop(i));let w=map.clientWidth
 z=Math.max(z,2);tx=w*(.5-aim[0]*z);ty=w*(.5-aim[1]*z);transform()
}
function answers(i){
 const q=rounds[i]
 modal('<small>Clue '+(i+1)+' · '+q.ids.length+' matches</small><h2>'+q.title+'</h2><p>'+q.hint+'</p><p class="hint">'+(q.history?'Rated from '+q.history.n+' past correct picks.':'Editor-rated rarity.')+'</p>'+q.ids.slice().sort((a,b)=>q.list[b].reward-q.list[a].reward).map(j=>'<button class="choice" data-place="'+j+'"><span>'+name(j)+(pins[i]===j?' ✓':'')+'</span><b style="color:'+ink(q.list[j])+'">'+tiers[q.list[j].tier]+' +'+q.list[j].reward+'</b></button>').join(''))
 info.querySelectorAll('[data-place]').forEach(b=>b.onclick=()=>{const j=+b.dataset.place;index=i;center(j);selected=j;paint();if(!end)detail(j);dlg.close();$('#atlas').scrollIntoView({block:'center'});if(end)txt('#sub',name(j)+' · '+tiers[q.list[j].tier])})
}
function fieldNote(p){
 if(p.note)return p.note
 const [place,miles,bearing]=[['Grass Valley',39.214,-121.065],['Penn Valley',39.198,-121.19],['Nevada City',39.263,-121.020],['Colfax',39.094,-120.953],['Alta Sierra',39.147,-121.063]].map(([name,lat,lon])=>[name,measure(...xy(p),{lat,lon},0).d,Math.round(Math.atan2((p.lon-lon)*.775,p.lat-lat)*4/Math.PI)]).sort((a,b)=>a[1]-b[1])[0]
 const dir=['north','northeast','east','southeast','south','southwest','west','northwest'][(bearing+8)%8]
 return (p.historical?'Former ':'')+p.kind.toLowerCase()+' · '+(miles<.3?'near central '+place:miles.toFixed(1)+' mi '+dir+' of '+place)+'.'
}
function commit(){
 if(reveal||selected<0)return
 if(day!==today())return location.reload()
 reveal=true;pins.push(selected);sync();hud();document.body.classList.add('reveal')
 const p=list()[selected],s=stop(selected),q=rounds[index]
 zoom(1);paint()
 txt('#round','Clue '+(index+1)+' · '+q.title)
 txt('#title',p.valid?tiers[p.tier]+'  +'+p.reward:'Missed this one')
 $('#title').style.setProperty('--result',ink(p))
 html('#sub',name(selected)+' · '+(p.valid?fieldNote(s):s.kind+'. One match was '+name(q.ids[0])+'.')+' <a href="'+(s.story||s.src)+'" target="_blank" rel="noopener">Source ↗</a> · <a href="https://www.facebook.com/profile.php?id=61597370147258" target="_blank" rel="noopener">Think we got this wrong? Tell us</a>')
 detail(selected)
 act.innerHTML='<button id="all">'+q.ids.length+' answers</button><button class="cta" id="advance">'+(index===4?'Finish':'Next')+' →</button>'
 $('#all').onclick=()=>answers(index);$('#advance').onclick=index===4?finish:next
 window.scrollTo(0,0)
}
function stats(){
 let rows=Object.entries(history).filter(([d,v])=>v.length===5).sort((a,b)=>b[0]-a[0]).map(([d,v])=>[+d,...trailScore(data,+d,v)])
 let streak=0,k=history[day]?.length===5?day:day-1
 while(history[k--]?.length===5)streak++
 return {rows,streak,best:Math.max(0,...rows.map(r=>r[1])),gold:rows.reduce((s,r)=>s+r[2],0)}
}
function finish(){
 end=reveal=true;document.body.classList.remove('reveal');document.body.classList.add('finish');index=4;selected=pins[4];aim=xy(stop(selected));zoom(1);paint();hud()
 const s=stats();txt('#round','Route complete · '+s.streak+' day streak')
 txt('#title',fmt(sum())+' / 500')
 txt('#sub',pts().filter(Boolean).length+' correct · '+pts().filter(v=>v===100).length+(pts().filter(v=>v===100).length===1?' hidden gem':' hidden gems')+(challenged()?' · '+(sum()===rival[1]?'Tie':fmt(Math.abs(sum()-rival[1]))+(sum()>rival[1]?' ahead':' behind')):sum()===s.best?' · Personal best':''))
 panel.innerHTML=pts().map((v,i)=>'<button class="choice"><b class="chip" style="background:'+ink(rounds[i].list[pins[i]])+';color:white">'+(i+1)+'</b><span>'+name(pins[i])+'</span>+'+fmt(v)+'</button>').join('')
 panel.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>review(i))
 let art=rounds.map((r,i)=>stop(pins[i]).art).find(v=>v!=='Roadster')||'Roadster',[title,url]=data.gear[art]
 act.innerHTML='<button class="cta" id="share">Challenge a friend ↗</button><div class="tabs"><button id="card">Save card</button><button id="post">My routes</button></div><div class="sharetext" id="message"></div><div class="hint" id="time"></div><a class="gift" target="_blank" rel="noopener" href="'+url+'?utm_source=daily_detour&utm_medium=game&utm_campaign=first20&utm_content='+day+'"><img alt="" src="'+art+'.png" style="background:'+(['Broad','Air','Gilmore','Ravine'].includes(art)?'#fff7df':'#102d28')+'"><span><small>Shop ↗ · FIRST20 = 20% off</small>'+title+'</span></a>'
 $('#post').onclick=()=>board();$('#share').onclick=share;$('#card').onclick=card;countdown();window.scrollTo(0,0)
}
function countdown(){if(!end)return;let t=new Date().toLocaleTimeString('en-GB',{timeZone:'America/Los_Angeles',hour12:false}).split(':').map(Number),m=1439-t[0]*60-t[1];txt('#time','New route at midnight Pacific · '+Math.floor(m/60)+'h '+(m%60)+'m left')}
setInterval(()=>{if(today()!==day&&!document.hidden)location.reload();else countdown()},30000)
function review(i){answers(i)}
async function share(){
 let text='Daily Detour · '+date(day)+'\n'+pts().map(v=>['⬜','🟩','🟦','🟪','🟨'][v/25]).join('')+' '+fmt(sum())+'/500\nCan you beat my Nevada County route? '+location.origin+location.pathname+'?challenge='+day+'-'+sum()
 try{if(navigator.share)return await navigator.share({text});await navigator.clipboard.writeText(text);txt('#message','Copied! Paste into Facebook or a message.')}catch(e){if(e.name!=='AbortError')txt('#message',text)}
}
async function card(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=1080
 const c=canvas.getContext('2d');await document.fonts.ready
 c.drawImage($('#world img'),0,0,1080,1080);c.fillStyle='#103b36';c.beginPath();c.roundRect(70,150,940,780,50);c.fill()
 c.textAlign='center';function line(t,y,size,font='Work',color='#fff6de'){c.font='bold '+size+'px '+font;c.fillStyle=color;c.fillText(t,540,y,850)}
 line('NEVADA COUNTY   /   '+date(day).toUpperCase(),257,34,'Work','#faca68');line('Daily Detour',395,112,'Field');line(fmt(sum())+' / 500',550,98)
 pts().forEach((v,i)=>{c.fillStyle=['#f8f2df','#76d0a7','#94c5ec','#d9b0f5','#fac65c'][v/25];c.beginPath();c.arc(240+i*150,661,62,0,7);c.fill();c.fillStyle='#153e39';c.font='bold 34px Work';c.fillText(v,240+i*150,674)})
 line('Can you beat my route?',812,48,'Field');line((location.host+location.pathname).replace(/\/(index\.html)?$/,''),875,29,'Work','#faca68')
 const a=document.createElement('a');a.download='daily-detour-'+day+'.png';a.href=canvas.toDataURL();a.click()
}
function board(){
 const s=stats()
 modal('<h2>Your routes</h2><p class="hint">Scores saved in this browser on this device. No accounts, no online leaderboard.</p>'+(s.rows.length?s.rows.slice(0,30).map(([d,n,g])=>'<div class="rank"><b>'+date(d)+'</b><span>'+g+(g===1?' hidden gem':' hidden gems')+(d===day?' · Today':'')+'</span><b>'+fmt(n)+'</b></div>').join(''):'<p>No finished routes yet. Finish all five clues to log a score.</p>')+'<div class="stats"><div><b>'+s.rows.length+'</b>Routes</div><div><b>'+s.streak+'</b>Day streak</div><div><b>'+fmt(s.best)+'</b>Best</div></div><p class="hint">Want to compare? Tap “Challenge a friend” after you finish.</p>')
}
function passport(){
 const s=stats()
 modal('<small>Explorer passport</small><h2>'+alias()+'</h2><p class="hint">'+(local?'Your trail name and routes are saved in this browser on this device. Nothing is sent to a server.':'This browser is blocking storage, so progress won’t be saved after you leave.')+'</p><div class="stats"><div><b>'+s.rows.length+'</b>Routes</div><div><b>'+s.streak+'</b>Day streak</div><div><b>'+fmt(s.best)+'</b>Best</div></div><h3>Field stamps</h3>'+[[s.rows.length,'First detour','Finish a route'],[s.gold,'Off the map','Find a hidden gem'],[s.streak>=3,'Regular','Play three days in a row'],[s.best===500,'Trail master','Score 500']].map(([ok,label,goal])=>'<div class="stamp '+(ok?'earned':'')+'">'+(ok?'✓ ':'○ ')+label+' · '+goal+'</div>').join('')+(s.rows.length?'<h3>Recent routes</h3>'+s.rows.slice(0,7).map(([d,n,g])=>'<div class="rank">'+date(d)+'<span>'+g+' hidden gems</span>'+fmt(n)+'</div>').join(''):''))
}
$('#how').onclick=()=>modal('<h2>Find the overlooked answer</h2><p>Each clue has several answers. Tap anywhere to select the nearest atlas place. Move the pin until you’re happy, then drop it. The less obvious your correct pick, the more you earn.</p>'+tiers.map((t,i)=>'<div class="rank"><b style="color:'+palette[i]+'">'+t+'</b>+'+(i+1)*25+' pts</div>').join('')+'<p>Rarity uses editorial ratings: the less obvious the place, the more it’s worth. Ratings stay fixed for the day.</p><p>Pinch or use + to zoom, drag to pan. Arrow keys move the pin, Shift takes smaller steps and Enter confirms. A new route opens at midnight Pacific.</p>')
$('#about').onclick=()=>modal('<h2>Western Nevada County</h2><p>Each outlined patch selects its nearest atlas landmark. These are game regions, not official boundaries. The illustrated map includes nearby foothills. Old sites may be approximate or on private land.</p><p>Our atlas includes TopoQuest features. Source links appear after each pick. Rarity is an editorial estimate.</p>')
$('#me').onclick=$('#sync').onclick=passport;$('#ranks').onclick=()=>board()
start()
