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
const range=(a,b)=>Array.from({length:b-a},(_,i)=>a+i)
// Ordered from likely first guesses to less obvious finds. Player history takes over per clue.
const packs=[
[
['Find a place to cross the South Yuba.','A bridge or named crossing over the South Yuba River.',[0,3,2,1,109]],
['Pin a lake, pond or reservoir.','Look for still water. Dam structures have separate pins.',[63,7,4,9,84,89,85,82,94,96]],
['Find a dam or reservoir.','A dam, or a lake the USGS lists as a reservoir.',[6,7,63,111,4,84,89,85,82,94,96]],
['Find a river bar or bend.','A gravel bar or bend on the Yuba, or the mining camp named for one.',[108,110,189,98,187]],
['Find a place in Malakoff Diggins State Historic Park.','Inside the state park boundary around the old North Bloomfield hydraulic mine.',[5,68,155,34,96,182,66,94,154,185]]
],[
['Pin a mine.','Any mine, shaft, tunnel or diggings, including the parks and museums built on them.',[17,161,141,5,39,22,156,120,...range(117,171).filter(i=>![120,141,156,161].includes(i)),36,9,34,96]],
['Find old hydraulic diggings.','A pit that miners washed out with water cannons, which maps call Diggings or Diggins.',[5,155,168,167,117,121,158,9,34,96]],
['Find a hilltop.','A summit named on the USGS topo map. Towns and mines named Hill do not count.',[78,8,90,87,93,95,70,72,81,88,102,107,112,116]],
['Find a ridge.','A ridge named on the USGS topo map. The town of Cedar Ridge does not count.',[113,97,100,79,92,103,115,80]],
['Find a ravine or canyon.','A ravine, canyon or valley named on the USGS topo map.',[99,86,105,91,71,57]],
['Find a flat.','Miners called level benches flats. Any place named Flat counts, town or not.',[58,59,184,192,76,83,104,106,114]],
['Find a place in Empire Mine State Historic Park.','Inside the state park boundary, including the old mines on its land.',[17,166,128,135,164,169,72,147,144,165]]
],[
['Find a California Historical Landmark.','A site with a numbered state landmark plaque.',[17,0,11,15,45,36,87,14,5,155,134,34]],
['Find a National Register site.','Listed by name on the National Register of Historic Places.',[0,17,15,45,5,68,20,155]],
['Pin a place on the old narrow-gauge line.','A town or station stop on the Nevada County Narrow Gauge Railroad, which ran from Colfax to Nevada City from 1876 to 1942.',[10,74,54,58,18,171]],
['Find an old roadhouse.','A stage stop or inn that the maps name House.',[65,175,181,185]],
['Find a spot in South Yuba River State Park.','The park runs along the river from Malakoff Diggins down to Bridgeport.',[0,3,2,1,108,109,98]]
],[
['Pin a school site.','A school or academy, open or closed. A town with a historic schoolhouse counts too.',/School|Academy/,[28,19,49,29,45],[10,64,68,69,75]],
['Find a park or public recreation ground.','A city, county or state park, a fairgrounds or a public campground.',[26,38,32,31,33,17,5,0,46,34,3,2,1,108,109]],
['Pin a museum, library or theatre.','A building open to the public for history, books or the stage.',[15,36,27,40]],
['Find a seat of local government.','A county courthouse or a city hall.',[37,30]],
['Find a school that holds classes today.','A public school building where children still go to class.',[28,19,29,42,49,47,44,10]],
['Find an airfield.','A public or private airport, or the site of an old one.',[16,35,19]],
['Find a named community.','Any town or settlement in the atlas, living or gone.',[11,13,10,68,12,61,52,14,74,55,56,57,64,60,73,69,77,66,18,41,53,54,58,59,62,63,101,20,23,24,25,171,172,173,174,179,182,183,186,187,189,190,191,192]]
],[
['Pin a former landmark or settlement.','Any place the atlas marks historical, or a town that is gone.',[20,23,24,25,22,21,171,172,173,174,175,176,177,178,179,180,181,182,183,184,185,186,187,188,189,190,191,192]],
['Find a former school.','A school that no longer teaches children, or a town whose old schoolhouse still stands.',[21,176,177,50,51,69,68,64,75]],
['Find a gold-rush town.','A town or camp started by miners in the Gold Rush years, still there or gone.',[11,13,14,68,12,20,69,23,24,25,77,66,64,58,54,73,57]],
['Find a former town.','A town the USGS lists as historical, or one now gone.',[20,23,24,25,182,183,77,57,73,18,54,64,171,172,173,174,179,186,187,189,190,191,192]]
]
]
export function clues(data,d){
 let n=d-data.start
 return packs.map((pack,k)=>{
 const i=((n*[1,3,4,2,5][k]+(k===3?Math.floor(n/7):0))%pack.length+pack.length)%pack.length
 const [title,hint,filter,front=[],tail=[]]=pack[i]
 const ids=Array.isArray(filter)?filter:[...new Set([...front,...data.stops.flatMap((p,j)=>filter.test(p.name)?[j]:[]),...tail])]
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
