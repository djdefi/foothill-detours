(function(){
'use strict';
var E=window.TIMELINE_EVENTS||[];
var LAUNCH=Date.UTC(2026,11,23)/864e5;
var URL='https://foothill.lessq.ing/timeline/';
var KEY='fd.timeline.v1';
var DAY_MS=864e5,N=6,TRIES=3,GAP=4,RECENT=2;
// Eras so every deal mixes the Gold Rush with later times; GAP keeps near-tie years out of one deal.
var ERAS=[[0,1859],[1860,1899],[1900,1969],[1970,9999]];
function $(id){return document.getElementById(id)}
function icon(n){return '<svg class="i" aria-hidden="true"><use href="../assets/icons.svg#'+n+'"/></svg>'}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function track(n,o){try{if(window.gtag)window.gtag('event',n,o||{})}catch(e){}}

var mem={};
var store={get:function(k){try{var v=window.localStorage.getItem(k);if(v!=null)return v}catch(e){}return k in mem?mem[k]:null},
  set:function(k,v){mem[k]=String(v);try{window.localStorage.setItem(k,v)}catch(e){}}};
var canSave=(function(){try{window.localStorage.setItem('fd.t','1');var ok=window.localStorage.getItem('fd.t')==='1';window.localStorage.removeItem('fd.t');return ok}catch(e){return false}})();
function load(){try{var d=JSON.parse(store.get(KEY));if(d&&typeof d==='object'&&d.days)return d}catch(e){}return{days:{}}}
function save(){store.set(KEY,JSON.stringify(data))}

function pacificDay(){
  var y,m,d;
  try{var parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'numeric',day:'numeric'}).formatToParts(new Date());
    var g=function(t){for(var i=0;i<parts.length;i++)if(parts[i].type===t)return+parts[i].value};y=g('year');m=g('month');d=g('day')}
  catch(e){var n=new Date();y=n.getFullYear();m=n.getMonth()+1;d=n.getDate()}
  return Math.round(Date.UTC(y,m-1,d)/DAY_MS);
}
function num(day){return day-LAUNCH+1}
function rand(seed){var s=seed>>>0;return function(){s=(s+0x6D2B79F5)>>>0;var t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
function shuffle(a,rnd){for(var i=a.length-1;i>0;i--){var j=Math.floor(rnd()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a}
var byId={};for(var k=0;k<E.length;k++)byId[E[k].id]=E[k];
function era(e){for(var i=0;i<ERAS.length;i++)if(e.y>=ERAS[i][0]&&e.y<=ERAS[i][1])return i;return 0}
function fits(e,hand){for(var i=0;i<hand.length;i++)if(Math.abs(hand[i].y-e.y)<GAP)return false;return true}
function draw(pool,rnd){
  for(var a=0;a<400;a++){
    var p=shuffle(pool.slice(),rnd),hand=[],i,j;
    for(i=0;i<ERAS.length;i++)for(j=0;j<p.length;j++)if(era(p[j])===i&&hand.indexOf(p[j])<0&&fits(p[j],hand)){hand.push(p[j]);break}
    for(j=0;j<p.length&&hand.length<N;j++)if(hand.indexOf(p[j])<0&&fits(p[j],hand))hand.push(p[j]);
    if(hand.length===N&&hand.map(era).filter(function(v,x,s){return s.indexOf(v)===x}).length===ERAS.length)return hand;
  }
  return null;
}
// Each deal skips the cards from the previous RECENT days, so it is built day by day from launch and cached.
var deals={};
function dealFor(day){
  if(deals[day])return deals[day];
  var from=day;while(from>LAUNCH&&!deals[from-1])from--;
  for(var d=from;d<=day;d++){
    var recent={};for(var b=1;b<=RECENT;b++){var pr=deals[d-b];if(pr)for(var i=0;i<pr.ids.length;i++)recent[pr.ids[i]]=1}
    var rnd=rand(d*104729+31),hand=draw(E.filter(function(e){return!recent[e.id]}),rnd)||draw(E,rnd);
    var answer=hand.slice().sort(function(x,y){return x.y-y.y}).map(function(e){return e.id});
    var start=answer.slice();
    // Deal the cards so none starts in its right place.
    for(var t=0;t<200;t++){shuffle(start,rnd);var hit=0;for(i=0;i<N;i++)if(start[i]===answer[i])hit++;if(!hit)break}
    deals[d]={ids:answer.slice().sort(),answer:answer,start:start};
  }
  return deals[day];
}
function fmtDate(day){
  var d=new Date(day*DAY_MS);
  try{return d.toLocaleDateString('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric'})}catch(e){return d.toUTCString().slice(0,11)}
}
function streak(today){
  var s=0,d=today;
  if(!(data.days[d]&&data.days[d].done))d--;
  while(d>=LAUNCH&&data.days[d]&&data.days[d].won){s++;d--}
  return s;
}

var data=load(),today=pacificDay(),day=today,practice=false,deal,rec,sel=null,started={};

function locked(i){return!!(rec.lock&&rec.lock[i])}
function play(d,isPractice){
  day=d;practice=!!isPractice;deal=dealFor(day);sel=null;
  var key=deal.answer.join(',');
  if(practice)rec=null;else rec=data.days[day];
  if(!rec||rec.key!==key)rec={key:key,order:deal.start.slice(),tries:[],hints:{},lock:[],done:false,won:false};
  $('date').textContent=(practice?'Past day · ':'')+fmtDate(day)+' · #'+num(day);
  var st=streak(today);$('streak').innerHTML=st?icon('flame')+st+'-day streak':'';
  $('reveal').hidden=true;$('play').hidden=false;
  if(rec.done)reveal(false);
  else{
    drawCards();status();
    if(!practice&&!started[day]){started[day]=1;track('timeline_start',{day:num(day)})}
  }
  try{window.scrollTo(0,0)}catch(e){}
}
function status(){
  var left=TRIES-rec.tries.length,h=$('hint'),last=rec.tries[rec.tries.length-1];
  if(!rec.tries.length){h.className='';h.textContent='Put them in order, earliest at the top.'}
  else{var ok=0;for(var i=0;i<N;i++)if(last[i]===deal.answer[i])ok++;
    h.className='miss';h.textContent=ok+' of '+N+' in the right spot. The arrows show which way the others go.'}
  var segs=$('tries').getElementsByTagName('i');
  for(var j=0;j<segs.length;j++){var t=rec.tries[j];segs[j].className=t?(t.join()===deal.answer.join()?'hit':'miss'):''}
  $('trytext').textContent=left===1?'Last try':left+' tries left';
}
function drawCards(){
  var ol=$('cards');ol.innerHTML='';
  for(var i=0;i<N;i++)ol.appendChild(cardEl(rec.order[i],i));
  bindDrag();
}
function cardEl(id,i){
  var e=byId[id],li=document.createElement('li'),lk=locked(i),hint=!lk&&rec.hints[id];
  li.className='ev'+(lk?' ok':'')+(hint?' '+hint:'')+(sel===i?' sel':'');li.setAttribute('data-id',id);
  var h=lk?'<span class="grip" aria-hidden="true">'+icon('check')+'</span>':'<span class="grip" aria-hidden="true" title="Drag">'+icon('grip-vertical')+'</span>';
  h+='<button type="button" class="body"'+(lk?' disabled':' aria-pressed="'+(sel===i)+'"')+'><span class="t">'+esc(e.t)+'</span>';
  if(lk)h+='<span class="fb">'+icon('check')+'In the right spot</span>';
  else if(hint)h+='<span class="fb">'+icon(hint==='early'?'arrow-up':'arrow-down')+(hint==='early'?'Goes earlier':'Goes later')+'</span>';
  h+='</button>';
  if(!lk){var up=step(i,-1),dn=step(i,1);
    h+='<span class="mv"><button type="button" class="up" aria-label="Move earlier: '+esc(e.t)+'"'+(up<0?' disabled':'')+'>'+icon('chevron-up')+'</button><button type="button" class="dn" aria-label="Move later: '+esc(e.t)+'"'+(dn<0?' disabled':'')+'>'+icon('chevron-down')+'</button></span>'}
  li.innerHTML=h;
  if(!lk){
    li.querySelector('.body').onclick=function(){tap(idx(id))};
    li.querySelector('.up').onclick=function(){nudge(id,-1,'.up')};
    li.querySelector('.dn').onclick=function(){nudge(id,1,'.dn')};
  }
  return li;
}
function idx(id){return rec.order.indexOf(id)}
function step(i,dir){for(var j=i+dir;j>=0&&j<N;j+=dir)if(!locked(j))return j;return -1}
function moved(id){if(rec.hints[id]){delete rec.hints[id]}}
// Move within the unlocked cards only; locked cards keep their places.
function moveTo(from,to){
  if(from===to)return;
  var U=[],i;for(i=0;i<N;i++)if(!locked(i))U.push(i);
  var V=U.map(function(p){return rec.order[p]}),a=U.indexOf(from),b=U.indexOf(to);
  var x=V.splice(a,1)[0];V.splice(b,0,x);
  for(i=0;i<U.length;i++)rec.order[U[i]]=V[i];
  moved(x);persist();
}
function nudge(id,dir,cls){
  var i=idx(id),j=step(i,dir);if(j<0)return;
  var other=rec.order[j];rec.order[j]=id;rec.order[i]=other;moved(id);moved(other);sel=null;persist();drawCards();
  say(byId[id].t+', now '+(j+1)+' of '+N);
  var li=$('cards').children[j],b=li&&li.querySelector(cls);
  if(b&&b.disabled)b=li.querySelector(cls==='.up'?'.dn':'.up');
  if(b&&!b.disabled)b.focus();else if(li)li.querySelector('.body').focus();
}
function tap(i){
  if(sel===null){sel=i;drawCards();$('cards').children[i].querySelector('.body').focus();say('Picked '+byId[rec.order[i]].t+'. Tap another card to swap.');return}
  if(sel===i){sel=null;drawCards();$('cards').children[i].querySelector('.body').focus();return}
  var a=rec.order[sel],b=rec.order[i];rec.order[sel]=b;rec.order[i]=a;moved(a);moved(b);
  sel=null;persist();drawCards();$('cards').children[i].querySelector('.body').focus();say('Swapped');
}
function say(t){$('live').textContent=t}
function persist(){if(!practice){data.days[day]=rec;save()}}

var drag=null;
function bindDrag(){
  var items=$('cards').children;
  for(var i=0;i<items.length;i++){if(items[i].className.indexOf(' ok')>=0)continue;
    (function(li){var g=li.querySelector('.grip');g.addEventListener('pointerdown',function(e){startDrag(e,li)})})(items[i])}
}
function startDrag(e,li){
  if(e.button>0)return;e.preventDefault();
  var r=li.getBoundingClientRect();
  drag={li:li,id:li.getAttribute('data-id'),grab:e.clientY-r.top,pid:e.pointerId};
  sel=null;var s=$('cards').querySelector('.sel');if(s)s.className=s.className.replace(' sel','');
  li.classList.add('drag');
  try{li.querySelector('.grip').setPointerCapture(e.pointerId)}catch(x){}
  document.addEventListener('pointermove',onDrag);document.addEventListener('pointerup',endDrag);document.addEventListener('pointercancel',endDrag);
}
function place(y){
  var ol=$('cards'),top=ol.getBoundingClientRect().top;
  drag.li.style.transform='translateY('+(y-drag.grab-top-drag.li.offsetTop)+'px)';
}
function onDrag(e){
  if(!drag||e.pointerId!==drag.pid)return;
  var y=e.clientY,items=$('cards').children,i=idx(drag.id);
  for(var k=0;k<items.length;k++){if(k===i||locked(k))continue;
    var r=items[k].getBoundingClientRect(),mid=r.top+r.height/2;
    if((k>i&&y>mid&&y<r.bottom+8)||(k<i&&y<mid&&y>r.top-8)){
      moveTo(i,k);var ol=$('cards');for(var n=0;n<N;n++)ol.appendChild(ol.querySelector('[data-id="'+rec.order[n]+'"]'));
      break}
  }
  place(y);
  if(y<48)window.scrollBy(0,-10);else if(y>window.innerHeight-48)window.scrollBy(0,10);
}
function endDrag(e){
  if(!drag||(e&&e.pointerId!==drag.pid))return;
  document.removeEventListener('pointermove',onDrag);document.removeEventListener('pointerup',endDrag);document.removeEventListener('pointercancel',endDrag);
  var id=drag.id;drag=null;drawCards();var i=idx(id);say(byId[id].t+', now '+(i+1)+' of '+N);
}

function submit(){
  if(rec.done)return;
  var cur=rec.order.slice(),ok=0,i;rec.tries.push(cur);rec.hints={};
  rec.lock=[];
  for(i=0;i<N;i++){rec.lock[i]=cur[i]===deal.answer[i];if(rec.lock[i])ok++;else rec.hints[cur[i]]=deal.answer.indexOf(cur[i])<i?'early':'late'}
  if(ok===N){rec.won=true;rec.done=true}else if(rec.tries.length>=TRIES)rec.done=true;
  persist();
  if(!practice)track('timeline_submit',{day:num(day),try:rec.tries.length,correct:ok});
  if(rec.done){
    if(!practice)track('timeline_finish',{day:num(day),won:rec.won?1:0,tries:rec.tries.length});
    reveal(true);
  }else{sel=null;drawCards();status();say(ok+' of '+N+' in the right spot. '+(TRIES-rec.tries.length)+' tries left.');try{$('q').scrollIntoView({behavior:'smooth',block:'start'})}catch(e){}}
}

// Keep the last word with its icon so the icon never wraps alone.
function tail(t,ic){var i=t.lastIndexOf(' ');return esc(t.slice(0,i+1))+'<span class="nw">'+esc(t.slice(i+1))+icon(ic)+'</span>'}
function placeLink(e){return e.p?'<a href="../places/'+esc(e.p)+'/">'+tail('In the atlas','arrow-right')+'</a>':''}
function reveal(fresh){
  $('play').hidden=true;
  var last=rec.tries[rec.tries.length-1]||[],won=rec.won,n=rec.tries.length,i;
  var h='<span class="verdict'+(won?'':' miss')+'">'+(won?(n===1?'Perfect first try':'Solved on try '+n):'Out of tries')+'</span>'+
    '<h2>The real order</h2><ol class="answers">';
  for(i=0;i<N;i++){var e=byId[deal.answer[i]],hit=last[i]===e.id;
    h+='<li class="'+(hit?'hit':'miss')+'"><span class="yr">'+e.y+'</span><div><p class="t">'+esc(e.t)+'</p>'+(e.d?'<p class="dt">'+esc(e.d)+'</p>':'')+
      '<p class="f">'+esc(e.f)+'</p><p class="src"><a href="'+esc(e.s[1])+'" target="_blank" rel="noopener">'+tail(e.s[0],'arrow-up-right')+'</a>'+placeLink(e)+'</p>'+
      (won?'':'<p class="you">'+(hit?icon('check')+'You had this one right':icon('x')+'You had it '+ordinal(last.indexOf(e.id)+1))+'</p>')+'</div></li>'}
  h+='</ol><div class="card">';
  if(practice)h+='<p class="practice">Past day: just for fun, not scored.</p>';
  h+='<div class="grid" aria-label="Your tries">';
  for(var t=0;t<TRIES;t++){var tr=rec.tries[t];h+='<span class="gr">';for(i=0;i<N;i++)h+='<i class="'+(tr?(tr[i]===deal.answer[i]?'hit':'miss'):'')+'"></i>';h+='</span>'}
  h+='</div><p class="cap tally">'+(won?'Solved in '+n+(n===1?' try':' tries'):'Not solved')+'</p>';
  h+='<div class="row"><button type="button" class="cta" id="share">Share result</button>'+(practice?'<button type="button" class="link" id="back">Back to today</button>':'<span class="hint" id="next"></span>')+'</div>';
  h+='<textarea class="copybox" id="copybox" rows="6" readonly hidden aria-label="Result to copy"></textarea><p class="hint" id="copied" aria-live="polite"></p>';
  if(!practice){var p=stats();h+='<div class="stats"><div><b>'+p.played+'</b>Played</div><div><b>'+p.won+'</b>Solved</div><div><b>'+streak(today)+'</b>Streak</div></div>'}
  h+='<a class="offer" href="https://foothilldetours-shop.fourthwall.com/products/lake-olympia-high-dive-team-dark-cotton-tee?utm_source=which_came_first&utm_medium=game&utm_campaign=games&utm_content=finish" target="_blank" rel="noopener" id="finishdeal"><img src="../assets/tees/Olympia.jpg" alt="Lake Olympia High Dive Team tee" width="96" height="128"><span class="what"><b>Wear a piece of it: Lake Olympia High Dive Team tee</b><span class="btn">Get 20% off with FIRST20</span></span></a>';
  h+='<p class="row" style="margin:12px 0 0"><button type="button" class="link" id="more">Play past days</button><a class="link" href="../">More games</a></p></div>';
  var box=$('reveal');box.innerHTML=h;box.hidden=false;
  $('share').onclick=share;$('more').onclick=showPast;$('finishdeal').onclick=function(){track('timeline_shop_click',{day:num(day)})};
  if($('back'))$('back').onclick=function(){play(today,false)};
  var st=streak(today);$('streak').innerHTML=st?icon('flame')+st+'-day streak':'';
  tick();
  if(fresh){try{box.scrollIntoView({behavior:'smooth',block:'start'})}catch(e){}}
}
function ordinal(n){return n+(n===1?'st':n===2?'nd':n===3?'rd':'th')}
function stats(){var p=0,w=0;for(var k in data.days)if(data.days.hasOwnProperty(k)&&data.days[k].done){p++;if(data.days[k].won)w++}return{played:p,won:w}}
var timer;
function tick(){
  clearTimeout(timer);var el=$('next');if(!el)return;
  if(pacificDay()!==today){el.innerHTML='<button type="button" class="link" id="fresh">A new deal is ready</button>';$('fresh').onclick=function(){today=pacificDay();play(today,false)};return}
  var n=new Date(),left;
  try{var parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',hour:'numeric',minute:'numeric',hourCycle:'h23'}).formatToParts(n),hh=0,mm=0;
    for(var i=0;i<parts.length;i++){if(parts[i].type==='hour')hh=+parts[i].value;if(parts[i].type==='minute')mm=+parts[i].value}
    left=24*60-(hh%24)*60-mm}catch(e){left=24*60-n.getHours()*60-n.getMinutes()}
  el.textContent='Next deal in '+Math.floor(left/60)+'h '+(left%60)+'m';
  timer=setTimeout(tick,30000);
}
function shareText(){
  var rows=[];for(var t=0;t<rec.tries.length;t++){var r='';for(var i=0;i<N;i++)r+=rec.tries[t][i]===deal.answer[i]?'🟩':'🟥';rows.push(r)}
  return 'Which Came First? #'+num(day)+(practice?' (past day)':'')+'\n'+rows.join('\n')+'\n'+(rec.won?'Solved in '+rec.tries.length+'/'+TRIES:'Missed it')+
    (practice||!streak(today)?'':' · '+streak(today)+'-day streak')+'\n'+URL;
}
function share(){
  var text=shareText();track('timeline_share',{day:num(day)});
  if(navigator.share){try{navigator.share({text:text}).then(null,function(){});return}catch(e){}}
  var box=$('copybox');box.value=text;box.hidden=false;
  var done=function(ok){$('copied').textContent=ok?'Copied. Paste it anywhere.':'Copy the text above to share.'};
  try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(function(){done(true)},function(){box.focus();box.select();done(fallback())});return}}catch(e){}
  box.focus();box.select();done(fallback());
}
function fallback(){try{return document.execCommand('copy')}catch(e){return false}}

var opener=null;
function sheet(html){opener=document.activeElement;$('info').innerHTML=html;$('sheet').hidden=false;try{$('close').focus()}catch(e){}}
function closeSheet(){$('sheet').hidden=true;try{if(opener&&opener.focus)opener.focus()}catch(e){}}
function showPast(){
  var h='<h2 id="sheettitle">Past days</h2><p class="hint">Replay any of the last 30 days. Past days are just for fun and don’t change your streak.</p><div class="days">',any=false;
  for(var d=today-1;d>=Math.max(LAUNCH,today-30);d--){any=true;var x=data.days[d],mark=x&&x.done?(x.won?icon('check')+'<span class="sr">solved</span>':icon('x')+'<span class="sr">missed</span>'):'';
    h+='<button type="button" data-day="'+d+'"'+(x&&x.done?' class="'+(x.won?'won':'lost')+'"':'')+'><b>#'+num(d)+mark+'</b><span>'+esc(fmtDate(d))+'</span></button>'}
  h+='</div>';
  if(!any)h+='<p>Which Came First? started today, so there are no past days yet. Come back tomorrow for a new deal, and today’s will be here to replay.</p>';
  if(practice||day!==today)h+='<p><button type="button" class="link" data-day="'+today+'">Back to today</button></p>';
  sheet(h);
  var bs=$('info').getElementsByTagName('button');
  for(var i=0;i<bs.length;i++)bs[i].onclick=function(){var d=+this.getAttribute('data-day');closeSheet();play(d,d!==today)};
}
function showHow(){
  sheet('<h2 id="sheettitle">How to play</h2><p>Every day you get six real moments from western Nevada County history, from the Gold Rush to today. Put them in order, earliest at the top, then submit.</p><p>Drag a card by its grip, use the up and down arrows, or tap two cards to swap them.</p><p>You get three tries. After each one, cards in the right spot lock in, and the rest show whether they go earlier or later.</p><p>Then see the real years, a fact about each and where it comes from. Everyone gets the same deal each day. A new one comes at midnight Pacific time.</p><p class="hint">'+(canSave?'Your streak is saved on this device.':'This browser is blocking storage, so your streak resets when you close the page.')+'</p>');
}
function showSources(){
  var h='<h2 id="sheettitle">Sources</h2><p class="hint">Every card has a real year and a source. Most come from the facts behind Daily Detour, Hidden in Plain Sight and the place atlas. Events whose year sources disagree on are left out.</p><ul class="credits">';
  var list=E.map(function(e){return e.id}).sort(function(a,b){return byId[a].y-byId[b].y});
  if(!(rec&&rec.done))h+='<li>Today’s six cards stay hidden here until you finish. The rest of the '+E.length+'-card deck:</li>';
  for(var i=0;i<list.length;i++){var e=byId[list[i]];
    if(rec&&!rec.done&&deal.ids.indexOf(e.id)>=0)continue;
    h+='<li><b>'+e.y+'</b> '+esc(e.t)+'<br><a href="'+esc(e.s[1])+'" target="_blank" rel="noopener">'+esc(e.s[0])+'</a></li>'}
  h+='</ul>';
  sheet(h);
}

$('submit').onclick=submit;
$('how').onclick=showHow;$('past').onclick=showPast;$('sources').onclick=showSources;$('close').onclick=closeSheet;
$('sheet').onclick=function(e){if(e.target===this)closeSheet()};
document.addEventListener('keydown',function(e){if((e.key==='Escape'||e.keyCode===27)&&!$('sheet').hidden)closeSheet()});
if(!canSave)$('saved').textContent='Storage blocked: progress lasts until you close this page';
if(E.length<N){$('q').textContent='Today’s cards didn’t load. Please refresh.';return}
play(today,false);
window.__timeline={dealFor:dealFor,events:E,launch:LAUNCH,n:N,gap:GAP,eras:ERAS,today:function(){return today}};
})();
