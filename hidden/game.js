(function(){
'use strict';
var R=window.HIDDEN_ROUNDS||[];
var LAUNCH=Date.UTC(2026,11,22)/864e5;
var PACK_LAUNCH=Date.UTC(2026,11,30)/864e5,PACK_SIZE=5;
var URL='https://foothill.lessq.ing/hidden/';
var KEY='fd.hidden.v1';
var DAY_MS=864e5;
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
function roundFor(day){var n=R.length;return R[((day-LAUNCH)%n+n)%n]}
function spotsFor(day){
  if(day<PACK_LAUNCH)return [roundFor(day)];
  var start=(PACK_LAUNCH-LAUNCH+(day-PACK_LAUNCH)*PACK_SIZE)%R.length;
  return Array.from({length:Math.min(PACK_SIZE,R.length)},function(_,i){return R[(start+i)%R.length]});
}
function rand(seed){var s=seed>>>0;return function(){s=(s+0x6D2B79F5)>>>0;var t=s;t=Math.imul?Math.imul(t^t>>>15,t|1):(t^t>>>15)*(t|1);t^=t+(Math.imul?Math.imul(t^t>>>7,t|61):(t^t>>>7)*(t|61));return((t^t>>>14)>>>0)/4294967296}}
function choicesFor(day,r){
  var list=[r.a].concat(r.w),rnd=rand(day*7919+13);
  for(var i=list.length-1;i>0;i--){var j=Math.floor(rnd()*(i+1)),t=list[i];list[i]=list[j];list[j]=t}
  return list;
}
function fmtDate(day){
  var d=new Date(day*DAY_MS);
  try{return d.toLocaleDateString('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric'})}catch(e){return d.toUTCString().slice(0,11)}
}
function streak(today){
  var s=0,d=today;
  if(!dayFinished(d)&&!(data.days[d]&&data.days[d].done))d--;
  while(d>=LAUNCH&&(dayFinished(d)||(data.days[d]&&data.days[d].won))){s++;d--}
  return s;
}
function completed(rec,r){return !!(rec&&rec.done&&(rec.v!==2||!r.y||rec.yg!=null))}
function dayFinished(d){
  var p=data.packs[d];
  return !!p&&spotsFor(d).every(function(x){return completed(p.results[x.id],x)});
}
function grid(rec){
  var out='';for(var i=0;i<rec.picks.length;i++)out+=rec.picks[i]===rec.answer?'🟩':'🟥';
  return out;
}
function credit(c,kind){
  var lic=c[3]?'<a href="'+esc(c[3])+'" target="_blank" rel="noopener">'+esc(c[1])+'</a>':esc(c[1]);
  var crop=c[3]?' (cropped)':'';
  return kind+': <a href="'+esc(c[2])+'" target="_blank" rel="noopener">'+esc(c[0])+'</a>, '+lic+crop;
}

// Atlas page links are built by tools/build-places.mjs; the game works the same without them.
var PLACES=null;
function placeLink(x){var s=PLACES&&PLACES[x.id];return s?'<a href="../places/'+esc(s)+'/">This place in the atlas'+icon('arrow-right')+'</a>':''}
if(window.fetch)fetch('../places/links.json').then(function(x){return x.json()}).then(function(j){PLACES=j.hidden||{};var el=$('atlas');if(el&&r)el.innerHTML=placeLink(r)}).catch(function(){});
var data=load(),today=pacificDay(),day=today,practice=false,r,choices,rec,started={};
var spots,pack,index,reviewing,summary,archiveSave;
data.packs=data.packs||{};

function play(d,isPractice,viewSaved){
  day=d;practice=!!isPractice;spots=spotsFor(day);
  pack=(!practice&&data.packs[day])||{index:0,results:{}};
  var old=data.days[day];
  archiveSave=!!(viewSaved&&old&&day<PACK_LAUNCH&&old.id===spots[0].id&&completed(old,spots[0]));
  if(archiveSave)pack.results[old.id]=old;
  if(!practice&&old&&spots[0].id===old.id&&!pack.results[old.id])pack.results[old.id]=old;
  $('date').textContent=(practice?'Past day · ':'')+fmtDate(day)+' · #'+num(day);
  if(pack.summary)showSummary(false);else showSpot(pack.index,false,false);
}
function persist(){
  if(practice)return;
  data.packs[day]=pack;
  save();
}
function points(record,spot){
  if(!completed(record,spot)||record.v!==2)return 0;
  var pick=whatPts(record);
  return spot.y?pick+yearPts(record,spot):2*pick;
}
function roundTotal(){return spots.reduce(function(sum,x){return sum+points(pack.results[x.id],x)},0)}
function updateHud(){
  var st=streak(today);$('streak').innerHTML=st?icon('flame')+st+'-day streak':'';
  $('progress').textContent=spots.length===1?'':(summary?'Round complete':'Spot '+(index+1)+' of '+spots.length)+' · '+fmtN(roundTotal())+' / '+fmtN(spots.length*10000)+' pts';
}
function showSpot(i,fresh,isReview){
  index=i;reviewing=isReview;summary=false;r=spots[i];choices=choicesFor(day,r);
  document.body.classList.remove('round-complete');
  rec=pack.results[r.id]||{id:r.id,picks:[],done:false,won:false,answer:r.a,v:2};
  if(!reviewing)pack.index=i;
  $('photo').hidden=false;
  updateHud();
  var now=$('now');now.src='img/'+r.id+'-now.jpg';now.alt=r.now;
  var then=$('then');then.alt='Historic view: '+r.then;then.removeAttribute('src');
  $('place').textContent=r.place;$('q').textContent=r.q;$('q').tabIndex=-1;
  $('cap').innerHTML='<b>Now:</b> '+esc(r.now)+'. '+credit(r.nc,'Photo');
  setSlider(false);$('reveal').hidden=true;$('result').hidden=true;document.body.classList.remove('yearing');$('ask').hidden=false;$('choices').hidden=false;$('yearbox').hidden=true;
  drawChoices();
  if(rec.done&&needsYear())yearStep(false);
  else if(rec.done)reveal(false);
  else{
    $('hint').className='';$('hint').textContent=rec.picks.length?'Not quite. One more try.':'Pick one. You get two tries'+(r.y?', then guess the year of the old view.':'.');
    if(rec.picks.length)$('hint').className='miss';
    if(!practice&&!started[day+':'+r.id]){started[day+':'+r.id]=1;track('hidden_start',{round:r.id,day:num(day)})}
    var pre=new Image();pre.src='img/'+r.id+'-then.jpg';
  }
  if(fresh){var target=rec.done&&!needsYear()?$('result'):$('q');target.focus({preventScroll:true})}
  window.scrollTo(0,0);
}
function drawChoices(){
  var box=$('choices');box.innerHTML='';
  for(var i=0;i<choices.length;i++){(function(txt){
    var b=document.createElement('button');b.type='button';b.className='choice';b.textContent=txt;
    if(rec.picks.indexOf(txt)>=0){b.className+=txt===r.a?' win':' out';b.disabled=true}
    if(rec.done){b.disabled=true;if(txt===r.a&&b.className.indexOf('win')<0)b.className+=' win'}
    b.onclick=function(){pick(txt)};box.appendChild(b);
  })(choices[i])}
}
function pick(txt){
  if(rec.done||rec.picks.indexOf(txt)>=0)return;
  rec.picks.push(txt);
  if(txt===r.a){rec.won=true;rec.done=true}else if(rec.picks.length>=2){rec.done=true}
  pack.results[r.id]=rec;persist();
  if(rec.done){
    if(!practice)track('hidden_finish',{round:r.id,day:num(day),won:rec.won?1:0,tries:rec.picks.length});
    drawChoices();if(needsYear())yearStep(true);else reveal(true);
  }else{drawChoices();$('hint').className='miss';$('hint').textContent='Not quite. One more try.'}
}

// Scoring, TimeGuessr style: up to 5,000 for the pick and 5,000 for the year. Records saved before scoring (no v) show the old tally.
function fmtN(n){return String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',')}
function needsYear(){return rec.v===2&&r.y&&rec.yg==null}
function whatPts(record){return record.won?(record.picks.length===1?5000:2500):0}
function yearOff(record,spot){var g=record.yg;return g<spot.y[0]?spot.y[0]-g:g>spot.y[1]?g-spot.y[1]:0}
function yearPts(record,spot){return Math.round(5000*Math.exp(-yearOff(record,spot)/15))}
function yearLabel(){return r.y[0]===r.y[1]?String(r.y[0]):r.y[0]+'–'+r.y[1]}
function setYear(v){v=Math.max(1840,Math.min(2000,Math.round(v)));$('year').value=v;$('yval').textContent=v}
function yearStep(fresh){
  var then=$('then');then.src='img/'+r.id+'-then.jpg';then.alt='Historic view of this spot';
  then.classList.toggle('topo',/topographic map/i.test(r.tc&&r.tc[0]||''));
  setSlider(true,100);$('slide').hidden=true;$('bar').hidden=true;
  $('cap').innerHTML='<b>Then:</b> date and credit shown after you guess.<br><b>Now:</b> '+esc(r.now)+'. '+credit(r.nc,'Photo');
  $('q').textContent='When is the old view from?';
  $('hint').className=rec.won?'got':'miss';
  $('hint').innerHTML=(rec.won?'Right: '+esc(r.a)+' <b>+'+fmtN(whatPts(rec))+'</b>':'It was: '+esc(r.a)+'.')+'<br>Study the old view for clues, then pick a year.';
  $('choices').hidden=true;$('yearbox').hidden=false;document.body.classList.add('yearing');setYear(1920);
  if(fresh){try{$('photo').scrollIntoView({behavior:'smooth',block:'start'})}catch(e){}}
}
function lockYear(){
  if(!needsYear())return;
  rec.yg=+$('year').value;
  persist();
  if(!practice)track('hidden_year',{round:r.id,day:num(day),off:yearOff(rec,r)});
  reveal(true);
}

function setSlider(on,at){
  $('thenwrap').hidden=!on;$('bar').hidden=!on;$('labthen').hidden=!on;$('labnow').hidden=!on;$('slide').hidden=!on;
  $('inspect-button').hidden=!on;
  if(on){at=at==null?50:at;$('slide').value=at;clip(at)}
}
function clip(v){
  var w=$('thenwrap'),inset='inset(0 '+(100-v)+'% 0 0)';
  w.style.clipPath=inset;w.style.webkitClipPath=inset;$('bar').style.left=v+'%';$('labnow').style.visibility=v>97?'hidden':'';$('labthen').style.visibility=v<3?'hidden':'';
}
function dragFrom(e){
  var f=$('frame').getBoundingClientRect(),x=(e.touches?e.touches[0].clientX:e.clientX);
  var v=Math.max(0,Math.min(100,(x-f.left)/f.width*100));$('slide').value=v;clip(v);
}
var zoom=1,inspect=$('inspect'),inspection=$('inspect-scroll'),inspectImg=new Image(800,600);
inspectImg.id='inspect-img';
function resizeInspection(level,center){
  var x=(inspection.scrollLeft+inspection.clientWidth/2)/inspection.scrollWidth;
  var y=(inspection.scrollTop+inspection.clientHeight/2)/inspection.scrollHeight;
  zoom=Math.max(1,Math.min(3,level));
  var fit=Math.min(800,inspection.clientWidth,inspection.clientHeight*4/3);
  inspectImg.style.setProperty('--inspect-width',fit*zoom+'px');
  inspection.scrollLeft=center?inspection.scrollWidth*x-inspection.clientWidth/2:0;
  inspection.scrollTop=center?inspection.scrollHeight*y-inspection.clientHeight/2:0;
  $('zoom-level').textContent=Math.round(zoom*100)+'%';
  $('zoom-out').disabled=zoom===1;$('zoom-in').disabled=zoom===3;
}
$('inspect-button').onclick=function(){
  inspectImg.src=$('then').src;inspectImg.alt=$('then').alt;
  inspection.appendChild(inspectImg);
  inspect.showModal();resizeInspection(1,false);
};
$('inspect-close').onclick=function(){inspect.close()};
$('zoom-out').onclick=function(){resizeInspection(zoom-.5,true)};
$('zoom-in').onclick=function(){resizeInspection(zoom+.5,true)};
window.addEventListener('resize',function(){if(inspect.open)resizeInspection(zoom,true)});

function reveal(fresh){
  var then=$('then');then.src='img/'+r.id+'-then.jpg';
  // Old topo sheets are printed in flat bright green; tone them on screen only, the image file stays untouched.
  then.classList.toggle('topo',/topographic map/i.test(r.tc&&r.tc[0]||''));
  setSlider(true);
  $('labthen').textContent='Then';
  $('cap').innerHTML='<b>Then:</b> '+esc(r.then)+'. '+credit(r.tc,'Image')+'<br><b>Now:</b> '+esc(r.now)+'. '+credit(r.nc,'Photo');
  $('ask').hidden=true;document.body.classList.remove('yearing');
  var tries=rec.picks.length,won=rec.won,scored=rec.v===2;
  var h='<span class="verdict'+(won?'':' miss')+'">'+(won?(tries===1?'Got it first try':'Got it on try 2'):'Missed it')+'</span>';
  if(scored){
    if(r.y){var off=yearOff(rec,r);h+='<p class="yline"><span class="ybadge">'+yearLabel()+'</span>'+(off===0?'You got it spot on!':'You said '+rec.yg+': off by '+off+(off===1?' year':' years'))+'</p>'}
    h+='<div class="score">'+(r.y?'<div><span>What</span><b>'+fmtN(whatPts(rec))+'</b><small>/5,000</small></div><div><span>Year</span><b>'+fmtN(yearPts(rec,r))+'</b><small>/5,000</small></div>':'')+
      '<div class="total"><span>Spot score</span><b>'+fmtN(points(rec,r))+'</b><small>/10,000</small></div></div>';
    if(!r.y)h+='<p class="hint">This old photo isn’t dated, so the pick counts double.</p>';
  }
  if(spots.length>1)h+='<button type="button" class="cta" id="advance">'+(reviewing?'Back to results':index+1<spots.length?'Next spot':'See all five scores')+'</button>';
  $('result').innerHTML=h;$('result').hidden=false;
  if($('advance'))$('advance').onclick=function(){
    if(reviewing||index+1===spots.length){showSummary(true);return}
    pack.index=index+1;persist();showSpot(pack.index,true,false);
  };
  h='<h2>'+esc(r.title)+'</h2><p class="hint"><b>Answer:</b> '+esc(r.a)+'</p><ul class="facts">';
  for(var i=0;i<r.facts.length;i++)h+='<li>'+esc(r.facts[i])+'</li>';
  h+='</ul><p class="src">Source'+(r.src.length>1?'s':'')+': ';
  for(i=0;i<r.src.length;i++)h+=(i?' · ':'')+'<a href="'+esc(r.src[i][1])+'" target="_blank" rel="noopener">'+esc(r.src[i][0])+icon('arrow-up-right')+'</a>';
  h+='</p><p class="src" id="atlas">'+placeLink(r)+'</p><p class="hint">Drag the slider on the photo to compare then and now.</p>';
  if(spots.length===1)h+=shareControls();
  var box=$('reveal');box.innerHTML=h;box.hidden=false;
  if(spots.length===1)bindShare();
  updateHud();
  if(fresh){$('result').focus({preventScroll:true});$('result').scrollIntoView({block:'start'})}
}
function showSummary(fresh){
  summary=true;reviewing=false;pack.summary=true;persist();
  $('photo').hidden=true;$('ask').hidden=true;$('reveal').hidden=true;
  document.body.classList.remove('yearing');document.body.classList.add('round-complete');
  $('result').innerHTML='<div class="round-summary"><h1>'+fmtN(roundTotal())+' <small>/ '+fmtN(spots.length*10000)+'</small></h1>'+
    '<p class="summary-label">'+(practice?'Practice complete. Your streak is unchanged.':'Daily round complete')+'</p>'+
    '<ol class="round-scores">'+spots.map(function(x,i){
      var record=pack.results[x.id];
      return '<li><button type="button" data-spot="'+i+'"><img src="img/'+esc(x.id)+'-then.jpg" alt="" width="80" height="60"><span>'+esc(x.title)+'</span><b>'+
        (record.v===2?fmtN(points(record,x)):'Saved')+'</b>'+icon('arrow-right')+'</button></li>';
    }).join('')+'</ol>'+shareControls()+'</div>';
  $('result').hidden=false;
  $('result').querySelectorAll('[data-spot]').forEach(function(b){b.onclick=function(){showSpot(+b.dataset.spot,true,true)}});
  bindShare();updateHud();
  if(fresh){$('result').focus({preventScroll:true});window.scrollTo(0,0)}
}
function shareControls(){
  return '<div class="row"><button type="button" class="cta" id="share">Share result</button>'+
    (archiveSave?'<button type="button" class="link" id="replay">Replay this day</button>':'')+
    (practice?'<button type="button" class="link" id="back">Back to today</button>':'<span class="hint" id="next"></span>')+'</div>'+
    '<textarea class="copybox" id="copybox" aria-label="Share text" rows="7" readonly hidden></textarea><p class="hint" id="copied" aria-live="polite"></p>';
}
function bindShare(){
  $('share').onclick=share;
  if($('back'))$('back').onclick=function(){play(today,false)};
  if($('replay'))$('replay').onclick=function(){play(day,true)};
  tick();
}
var timer;
function tick(){
  clearTimeout(timer);var el=$('next');if(!el)return;
  if(pacificDay()!==today){el.innerHTML='<button type="button" class="link" id="fresh">A new round is ready</button>';$('fresh').onclick=function(){today=pacificDay();play(today,false)};return}
  var n=new Date(),left;
  try{var parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',hour:'numeric',minute:'numeric',hourCycle:'h23'}).formatToParts(n),hh=0,mm=0;
    for(var i=0;i<parts.length;i++){if(parts[i].type==='hour')hh=+parts[i].value;if(parts[i].type==='minute')mm=+parts[i].value}
    left=24*60-(hh%24)*60-mm}catch(e){left=24*60-n.getHours()*60-n.getMinutes()}
  el.textContent='Next round in '+Math.floor(left/60)+'h '+(left%60)+'m';
  timer=setTimeout(tick,30000);
}
function shareText(){
  var rows=spots.map(function(x,i){
    var record=pack.results[x.id];
    return (i+1)+'. '+grid(record)+' '+(record.v===2?fmtN(points(record,x))+'/10,000':'Saved');
  });
  return 'Hidden in Plain Sight #'+num(day)+(practice?' (past day)':'')+'\n'+fmtN(roundTotal())+'/'+fmtN(spots.length*10000)+'\n'+rows.join('\n')+
    (practice?'':'\n'+streak(today)+'-day streak')+'\n'+URL+'?day='+num(day);
}
function share(){
  var text=shareText();track('hidden_share',{day:num(day)});
  if(navigator.share){navigator.share({text:text}).catch(function(e){if(e.name!=='AbortError')copyShare(text)});return}
  copyShare(text);
}
function copyShare(text){
  var box=$('copybox');box.value=text;box.hidden=false;
  var done=function(ok){$('copied').textContent=ok?'Copied. Paste it anywhere.':'Copy the text above to share.'};
  try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(function(){done(true)},function(){box.focus();box.select();done(fallback())});return}}catch(e){}
  box.focus();box.select();done(fallback());
}
function fallback(){try{return document.execCommand('copy')}catch(e){return false}}

function sheet(html){$('info').innerHTML=html;$('sheet').hidden=false;try{$('close').focus()}catch(e){}}
function closeSheet(){$('sheet').hidden=true}
function showPast(){
  var h='<h2 id="sheettitle">Past days</h2><p class="hint">Replay any of the last 30 days without changing your streak. Dates with a saved one-spot result show it first.</p><div class="days">',any=false;
  for(var d=today-1;d>=Math.max(LAUNCH,today-30);d--){any=true;var x=data.days[d],done=dayFinished(d)||(x&&x.done),won=dayFinished(d)||(x&&x.won);
    var mark=done?(won?icon('check')+'<span class="sr">completed</span>':icon('x')+'<span class="sr">missed</span>'):'';
    h+='<button type="button" data-day="'+d+'"'+(done?' class="'+(won?'won':'lost')+'"':'')+'><b>#'+num(d)+mark+'</b><span>'+esc(fmtDate(d))+'</span></button>'}
  h+='</div>';
  if(!any)h+='<p>Hidden in Plain Sight started today, so there are no past days yet. Come back tomorrow for a new spot, and today’s will be here to replay.</p>';
  if(practice||day!==today)h+='<p><button type="button" class="link" data-day="'+today+'">Back to today</button></p>';
  sheet(h);
  var bs=$('info').getElementsByTagName('button');
  for(var i=0;i<bs.length;i++)bs[i].onclick=function(){var d=+this.getAttribute('data-day');closeSheet();play(d,d!==today,true)};
}
function showHow(){
  sheet('<h2 id="sheettitle">How to play</h2><p>Play five real spots in and around Nevada County for up to 50,000 points. Everyone gets the same round at midnight Pacific time.</p><p>Pick what used to be there or what the place is hiding. Get 5,000 points on your first try or 2,500 on your second.</p><p>Guess the old photo or map’s year for up to 5,000 more. For undated images, the first guess counts double.</p><p>Slide between then and now, and follow the sources to learn more. Finish all five spots to keep your streak going.</p><p class="hint">'+(canSave?'Your progress is saved on this device.':'This browser is blocking storage, so your progress resets when you close the page.')+'</p>');
}
function showCredits(){
  var h='<h2 id="sheettitle">Photo credits and sources</h2><p class="hint">We only use public-domain or freely licensed images. Photos marked CC are cropped and resized. Facts come from the sources linked with each spot.</p><ul class="credits">';
  if(!summary)h+='<li>'+credit(r.nc,'Now')+'<br>'+(rec.done&&!needsYear()?credit(r.tc,'Then'):'Then: shown after you answer')+'</li>';
  else h+=spots.map(function(x){return '<li><b>'+esc(x.title)+'</b><br>'+credit(x.nc,'Now')+'<br>'+credit(x.tc,'Then')+'</li>'}).join('');
  h+='</ul><p class="hint">Credits for every spot are shown on screen with its photos.</p>';
  sheet(h);
}

$('slide').oninput=function(){clip(+this.value)};$('slide').onchange=$('slide').oninput;
$('year').oninput=function(){setYear(+this.value)};
$('ydown').onclick=function(){setYear(+$('year').value-1)};$('yup').onclick=function(){setYear(+$('year').value+1)};
$('lock').onclick=lockYear;
var drag=false,fr=$('frame');
fr.onmousedown=function(e){if($('slide').hidden)return;drag=true;dragFrom(e);e.preventDefault()};
document.onmousemove=function(e){if(drag)dragFrom(e)};document.onmouseup=function(){drag=false};
fr.addEventListener('touchstart',function(e){if(!$('slide').hidden)dragFrom(e)},{passive:true});
fr.addEventListener('touchmove',function(e){if(!$('slide').hidden)dragFrom(e)},{passive:true});
$('how').onclick=showHow;$('past').onclick=showPast;$('credits').onclick=showCredits;$('close').onclick=closeSheet;
$('sheet').onclick=function(e){if(e.target===this)closeSheet()};
document.onkeydown=function(e){if((e.key==='Escape'||e.keyCode===27)&&!$('sheet').hidden)closeSheet()};
if(!canSave)$('saved').textContent='Storage blocked: progress lasts until you close this page';
if(!R.length){$('q').textContent='Today’s spot didn’t load. Please refresh.';return}
var shared=new URLSearchParams(location.search).get('day');
var sharedDay=shared&&/^[1-9]\d*$/.test(shared)?LAUNCH+Number(shared)-1:today;
var entryDay=sharedDay>=LAUNCH&&sharedDay<today?sharedDay:today;
play(entryDay,entryDay!==today);
window.__hidden={roundFor:roundFor,spotsFor:spotsFor,choicesFor:choicesFor,rounds:R,launch:LAUNCH,today:function(){return today}};
})();
