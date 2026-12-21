export const today=()=>{let p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'numeric',day:'numeric'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return Date.UTC(p.year,p.month-1,p.day)/86400000}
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
// Ordered from likely first guesses to less obvious finds. Player history takes over per clue.
const packs=[
[
['Find a place to cross the South Yuba.','A bridge or a named crossing along the river.',[0,2,3,1,109]],
['Pin a lake, pond or reservoir.','Look for still water. Dam structures have separate pins.',[63,7,4,9,84,89,85,82,94,96]],
['Find a name with a water feature in it.','Lake, pond, creek, river, reservoir or springs, even on land.',/Lake|Pond|Creek|River|Reservoir|Springs/i,[63,4,7,9]],
['Pin a place named for a crossing or bridge.','Even a former crossing counts.',/Crossing|Bridge/i,[0,2,3]],
['Find a place whose name ends in Bar, Bend or Flat.','Try the river canyons and the old settlements.',/ (Bar|Bend|Flat)$/,[108,110,58]],
['Find a reservoir or dam.','The atlas counts impounded lakes and the structures that hold water.',[6,7,63,111,4,84,89,85,82,94,96]],
['Find a place with Lake, Pond or Dam in the name.','The word can appear anywhere in the name.',/\b(Lake|Pond|Dam)\b/,[6,63,4,9]]
],[
['Pin a mine.','A mine or an old mine site, even if Mine is not in the name.',/\bMine\b/,[17,141,161,39,22,156,120],[9]],
['Find a place named for a hill.','Hill or Hills counts, including mines and schools.',/\bHills?\b/,[55,29,49,70,59,87]],
['Find a mountain or ridge.','Ridge or Mountain must be in the name. A settlement can count too.',/\b(Mountain|Ridge)\b/,[78,97,113,61,8]],
['Pin a place where the name mentions gold.','Gold and Golden both count.',/Gold/,[58,87]],
['Find a place named for digging or underground work.','Look for a shaft, tunnel, Diggings or Diggins.',/Shaft|Tunnel|Diggins|Diggings/,[5,155,34,160],[9]],
['Find a name with a valley, canyon or ravine.','Settlements and schools can count too.',/Valley|Canyon|Ravine/,[57,71,51]],
['Find a mine with a state in its name.','The full name of a US state must appear.',/Idaho|Maryland|New York|Texas|Wisconsin|Wyoming|Pennsylvania/,[141,159]],
['Pin a name with a direction in it.','North, South, East or West as a separate word.',/\b(North|South|East|West)\b/,[13,68,161,36]]
],[
['Find a place with a color in its name.','Red, blue, black, magenta or gold. Golden counts too.',/\b(Red|Blue|Black|Magenta|Gold|Golden)\b/,[20,64,58,87]],
['Pin a place with an animal in its name.','Look for a deer, bear, wolf, dog, goat, badger or buck.',/\b(Deer|Bear|Wolf|Dog|Goat|Badger|Buck)\b/,[20,84,90]],
['Find a name that starts with New or Old.','The first word has to match exactly.',/^(New|Old) /,[3,111,99]],
['Pin a place named with a number.','A numeral, a number word, or a number inside a compound word.',[3,49,27,65]],
['Find a place sharing a US state name.','Look for a full state name in any part of the label.',/Washington|Idaho|Maryland|New York|Kentucky|Texas|Wisconsin|Missouri|Rhode Island|Wyoming|Pennsylvania/,[141,100,99]],
['Find a one-word place.','No spaces in its full atlas name.',/^[^ ]+$/,[18,74,73,77]],
['Find a place whose name begins with B.','Look for the first letter of the full atlas name.',/^B/,[0,78,64,57]],
['Find a name that repeats across this map.','Two sites, one identical atlas label. Either site counts.',[70,110,183,189]],
['Find a place with a flower, tree or rock in the name.','Daisy, cedar, granite, rock or crystal.',/Daisy|Cedar|Granite|Rock|Crystal/,[61,112]]
],[
['Pin a school site.','A school or academy, past or present.',/School|Academy/,[28,19,49,29,45]],
['Find a park or public recreation ground.','Parks and fairgrounds count. Chicago Park is a community.',[26,38,32,33,5,31]],
['Pin a place for books, history or the stage.','A museum, library or theatre.',[15,36,27,40]],
['Find a place with a public role.','A courthouse, city hall, library or museum.',[37,30,36,27,40]],
['Find a place with a house in its name.','House, courthouse and firehouse all count.',/house/i,[37,27,65]],
['Pin a name connected to the sky.','Airport, star, comet or the school named for aviator Lyman Gilmore.',/Airport|Star|Comet|Gilmore/,[16,19,161,36]],
['Find a community in the foothills.','A community, settlement or old mining town in the atlas.',[11,13,10,68,12,61,52,14,74,55,56,57,64,71,60,73,69,77,66,18,41,53,54,58,59,62,70,72,101,171,172,173,174,179,182,183,186,187,189,190,191,192,20,23,24,25]]
],[
['Pin a former landmark or settlement.','Look for places marked historical in the atlas or featured in our lost sites collection.',[20,23,24,25,22,21,171,172,173,174,175,176,177,178,179,180,181,182,183,184,185,186,187,188,189,190,191,192]],
['Find a former school or house.','Look for a historical school or a historical place called House.',[21,176,177,175,181,185]],
['Find an old mining settlement.','One of the mining towns or camps in our local history notes.',[20,12,23,24,25]],
['Find a historical settlement.','Former populated places on the topo sheets, including names still in use.',[183,189,182,171,172,173,174,179,186,187,190,191,192]],
['Pin a lost name with two words.','Two words in the atlas and a former or historical site.',[20,23,21,171,173,174,175,179,180,181,183,184,185,186,187,188,189,191,192]],
['Find a historic name that mentions water or land.','Former sites with Hill, Hills, Flat, Springs, Bar, Bridge or Ravine in the name.',[184,183,189,173,174,186,187,188,191,192]]
]]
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
 const counts=tally[key]??={};counts[id]=(counts[id]||0)+1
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
 const history=data.weights?.[d]?.[q.id]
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
