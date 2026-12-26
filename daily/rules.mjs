export const today=()=>{let p={};new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'numeric',day:'numeric'}).formatToParts(new Date()).forEach(x=>{p[x.type]=x.value});return Date.UTC(p.year,p.month-1,p.day)/86400000}
export const route=(data,d)=>data.days[((d-data.start)%data.days.length+data.days.length)%data.days.length].map(n=>data.stops[n])
export const xy=p=>[(p.lon+121.253)/.425,(39.407-p.lat)/.330]
export function measure(x,y,p,i){
let b=39.407-y*.33,r=Math.PI/180,h=Math.sin((b-p.lat)*r/2)**2+Math.cos(p.lat*r)*Math.cos(b*r)*Math.sin((-121.253+.425*x-p.lon)*r/2)**2,d=7917.6*Math.asin(Math.sqrt(h));
return {x,y,d,pts:Math.round(1000*Math.exp(-Math.max(0,d-(i===4?.75:.35))/3.9))}
}
export function score(data,day,pins){
if(!Array.isArray(pins)||pins.length!==5||!pins.every(p=>Array.isArray(p)&&p.length===2&&p.every(x=>Number.isFinite(x)&&x>=0&&x<=1)))throw Error('pins')
let v=route(data,day).map((p,i)=>measure(...pins[i],p,i).pts)
return [v.reduce((a,b)=>a+b),v.filter(x=>x===1000).length]
}
export function nickname(id){
const parts=['Alder Aspen Amber Sunny Mossy Honey Copper Silver Shadow Cedar Ponderosa Sierra Lucky Misty Sugar Wild'.split(' '),'Pine Bear Trout Raven Fox Otter Jay Poppy Heron Badger Oak Quail Owl Coyote Falcon Rabbit'.split(' ')]
return parts[0][parseInt(id[0],16)]+' '+parts[1][parseInt(id[1],16)]+' '+String(parseInt(id.slice(2,6),16)%1000).padStart(3,'0')
}
// Each clue is [title, hint, tags, name pattern]. A stop answers when it has any listed tag
// or its name matches the pattern. Answers run from well-known to obscure by each stop's fame.
const packs=[
[
['Find a bridge or river crossing.','A bridge or named crossing over a river.',['bridge','crossing']],
['Pin a lake, pond or reservoir.','Any still water, including a pond in an old mine pit, the dam that holds a lake, or a town named for its lake.',['lake']],
['Find a dam or reservoir.','A dam, or a lake held back by one.',['dam','reservoir']],
['Find a river bar or bend.','A gravel bar or bend on the Yuba, or the mining camp named for one.',['river-bar']],
['Find a place in Malakoff Diggins State Historic Park.','Anything inside the park: the pit, its ponds and trails, North Bloomfield and the old roadhouse.',['malakoff-shp']],
['Pin a spot on a river.','A crossing, bar, bend, dam, reservoir or riverside camp on the Yuba or Bear River.',['river']],
['Find a place to swim.','A South Yuba swimming hole, a lake with a beach, or a city pool park.',['swim-spot']]
],[
['Pin a mine.','Any mine, stamp mill, shaft, tunnel or diggings, including the parks, museums, ponds, trails and houses on them.',['mine'],/Mine$|Shaft$|Tunnel$|Diggings$/],
['Find old hydraulic diggings.','A pit miners washed out with water cannons, a pond or trail in one, or a town built on hydraulic mining.',['hydraulic']],
['Find a hill or mountain.','A summit on the topo map, or any place named Hill, Mountain, Bluff or Rock that is not a mine.',['summit'],/ (Hill|Mountain|Bluff|Rock)$/],
['Find a ridge.','A ridge on the topo map, or a place named Ridge.',['ridge'],/Ridge$/],
['Find a ravine, canyon or valley.','A ravine, canyon or valley on the topo map, or a place named for one.',['valley'],/(Ravine|Canyon|Valley)$/],
['Find a flat.','Miners called level benches flats. Any place named Flat counts, town or not.',['flat'],/Flat$/],
['Find a place in Empire Mine State Historic Park.','Inside the state park, including the old mines on its land.',['empire-mine-shp']]
],[
['Find a California Historical Landmark.','A site named on a numbered state landmark plaque, or a place inside the park it marks.',['chl']],
['Find a National Register site.','Listed on the National Register of Historic Places, or inside a listed district such as downtown Nevada City or Malakoff Diggins.',['nrhp']],
['Pin a place on the old narrow-gauge line.','A town or station stop on the Nevada County Narrow Gauge Railroad, which ran from Colfax to Nevada City from 1876 to 1942, or its museum.',['narrow-gauge']],
['Find an old roadhouse.','A stage stop or inn on an old wagon road. Most were named House.',['roadhouse']],
['Find a spot in South Yuba River State Park.','The park and its river access points, from the Purdon and Edwards crossings down to Bridgeport.',['syrsp']]
],[
['Pin a school site.','A school or academy, open or closed, or a town with a known schoolhouse.',['school','former-school','open-school'],/School|Academy/],
['Find a park or public recreation ground.','A city, county or state park, a fairgrounds, a public campground or trail, or any place inside a state park.',['park','state-park','campground','trail']],
['Pin a museum, library or theatre.','A building open to the public for history, books or the stage, or a state park with a museum.',['museum','library','theatre']],
['Find a seat of local government.','A county courthouse, the county offices or a city hall.',['government']],
['Find an airfield.','A public or private airport, or the site of an old one.',['airfield']],
['Find a named community.','Any town or settlement in the atlas, living or gone.',['settlement']],
['Find a school that holds classes today.','A public school building where children still go to class, or a town with an open public school.',['open-school']]
],[
['Pin a former landmark or settlement.','A town that is gone, a closed school, an old roadhouse, or another historic site the atlas marks as former.',['former-settlement','former-school','roadhouse','former-site']],
['Find a former school.','A school that no longer teaches children, or a town that once had a schoolhouse.',['former-school']],
['Find a gold-rush town.','A town or camp that grew up around gold mining, still there or gone.',['gold-rush-town','mining-town']],
['Find a former town.','A town or camp that is gone or nearly gone.',['former-settlement']]
]
]
export function answers(data,clue){
 const [,,tags,name]=clue
 return data.stops.flatMap((p,j)=>(p.tags||[]).some(t=>tags.indexOf(t)>=0)||name&&name.test(p.name)?[j]:[]).sort((a,b)=>(data.stops[b].fame||0)-(data.stops[a].fame||0)||a-b)
}
export const clueBook=packs
export function clues(data,d){
 let n=d-data.start
 return packs.map((pack,k)=>{
 const i=((n*[1,3,4,2,5][k]+(k===3?Math.floor(n/7):0))%pack.length+pack.length)%pack.length
 const [title,hint]=pack[i],ids=answers(data,pack[i])
 // When the base clue has lots of matches, rotate in regional variations.
 const turn=Math.floor(n/pack.length)%5
 const variants=[null,['north of Grass Valley',p=>p.lat>39.214],['south of Nevada City',p=>p.lat<39.263],['east of Grass Valley',p=>p.lon> -121.065],['west of Nevada City',p=>p.lon< -121.020]]
 const v=variants[turn]
 if(v&&ids.length>=8){
 const region=ids.filter(id=>v[1](data.stops[id]))
 if(region.length>=4&&region.length<ids.length-1)return {id:1000*turn+k*100+i,title:title.slice(0,-1)+' '+v[0]+'.',hint,ids:region}
 }
 return {id:k*100+i,title,hint,ids}
 })
}
export const tiers=['Familiar','Uncommon','Rare','Hidden gem']
export const awards=[25,50,75,100]
export function computeWeights(data,d,rows){
 const tally={}
 for(const row of rows)for(const [key,id] of JSON.parse(row.picks)){
 const counts=tally[key]=tally[key]||{};counts[id]=(counts[id]||0)+1
 }
 const out={}
 for(const q of clues(data,d)){
 const counts=tally[q.id]||{},n=q.ids.reduce((t,j)=>t+(counts[j]||0),0)
 if(n>=12)out[q.id]={counts,n}
 }
 return out
}
export function trails(data,d){
 return clues(data,d).map(q=>{
 const history=data.weights&&data.weights[d]&&data.weights[d][q.id]
 const list=data.stops.map((p,i)=>{
 const rank=q.ids.indexOf(i)
 let tier=Math.floor(rank*4/q.ids.length)
 if(rank===q.ids.length-1)tier=3
 if(rank>=0&&history){
 const freq=(history.counts[i]||0)/history.n*q.ids.length
 tier=freq>=1.5?0:freq>=.85?1:freq>=.4?2:3
 }
 return {i,valid:rank>=0,tier,reward:rank<0?0:awards[tier]}
 })
 return {...q,history,list}
 })
}
export function trailScore(data,d,pins){
 if(!Array.isArray(pins)||pins.length!==5||pins.some(i=>!Number.isInteger(i)||i<0||i>=data.stops.length))throw Error('choices')
 const points=trails(data,d).map((r,i)=>r.list[pins[i]].reward)
 return [points.reduce((s,v)=>s+v,0),points.filter(v=>v===100).length]
}
export function suggestedPlaces(data,q,day){
 // Pick across the answer ranks, then mix in plausible non-matches without telling them apart.
 let seed=(day*31+q.id)>>>0
 const shuffle=ids=>[...ids].map(i=>{
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return [i,seed]
 }).sort((a,b)=>a[1]-b[1]).map(([i])=>i)
 const n=Math.min(3,q.ids.length),valid=Array.from({length:n},(_,k)=>{
  const start=Math.floor(k*q.ids.length/n),end=Math.floor((k+1)*q.ids.length/n)
  return shuffle(q.ids.slice(start,end))[0]
 })
 const kinds=new Set(q.ids.map(i=>data.stops[i].kind))
 const other=shuffle(q.list.filter(p=>!p.valid).map(p=>p.i)).sort((a,b)=>
  Number(kinds.has(data.stops[b].kind))-Number(kinds.has(data.stops[a].kind)))
 return shuffle([...valid,...other.slice(0,6-n)])
}
