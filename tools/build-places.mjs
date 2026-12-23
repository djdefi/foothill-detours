// Builds the place atlas (/places/), places/links.json and sitemap.xml from the game data.
// Run from the repo root: node tools/build-places.mjs
// Every fact comes from daily/calendar.json or hidden/rounds.js with its source. Nothing is added here.
import fs from 'node:fs'
import vm from 'node:vm'
import path from 'node:path'

const SITE = 'https://foothill.lessq.ing/'
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const read = f => fs.readFileSync(path.join(root, f), 'utf8')
const data = JSON.parse(read('daily/calendar.json'))
const ctx = {}
vm.runInNewContext(read('hidden/rounds.js'), ctx)
const rounds = ctx.HIDDEN_ROUNDS, gear = ctx.HIDDEN_GEAR

// Hidden spot names and towns as the game's own captions and places give them; the third entry joins a Daily Detour stop.
const hiddenMeta = {
  olympia: ['Lake Olympia', 'Grass Valley', 'Glenbrook'],
  bridgeport: ['Bridgeport Covered Bridge', 'South Yuba River', 'Bridgeport Covered Bridge'],
  courthouse: ['Nevada County Courthouse', 'Nevada City'],
  empire: ['Empire Mine', 'Grass Valley', 'Empire Mine'],
  colfax: ['Colfax Station', 'Colfax'],
  malakoff: ['Malakoff Diggins', 'North Bloomfield', 'Malakoff Diggins'],
  firehouse: ['Firehouse No. 2', 'Nevada City'],
  gvmain: ['Boston Ravine', 'Grass Valley'],
  roughready: ['Rough and Ready', 'Nevada County', 'Rough and Ready'],
  snowsheds: ['Donner Pass Snow Sheds', 'Donner Pass'],
  hirschman: ['Hirschman Pond', 'Nevada City', 'Hirschman Pond'],
  lola: ['Lola Montez House', 'Grass Valley', 'Lola Montez Home'],
  frenchcorral: ['French Corral', 'San Juan Ridge', 'French Corral'],
  national: ['National Exchange Hotel', 'Nevada City', 'National Exchange Hotel'],
  northstar: ['North Star Powerhouse', 'Grass Valley'],
  spaulding: ['Lake Spaulding Dam', 'Emigrant Gap'],
  bloomfield: ['North Bloomfield', 'Malakoff Diggins', 'North Bloomfield'],
  gault: ['Gault Bridge', 'Nevada City'],
  stmarys: ['Mount Saint Mary’s', 'Grass Valley'],
  truckee: ['Coburn’s Station', 'Truckee'],
  goldhill: ['Gold Hill', 'Grass Valley'],
  sanjuan: ['North San Juan', 'San Juan Ridge', 'North San Juan'],
  tunnel: ['Donner Summit Tunnels', 'Donner Summit']
}
// Stops whose note only gives directions or a one-line directory listing: too thin for a page of their own.
const thin = new Set(['Purdon Crossing', 'Edwards Crossing', 'Lake Vera', 'Scotts Flat Dam', 'Rollins Reservoir', 'Round Mountain',
  'You Bet', 'Central School', 'Pleasant Valley Elementary School', 'Bell Hill Academy', 'Ready Springs Elementary School',
  'Grizzly Hill School', 'Clear Creek Elementary School', 'Silver Springs High School', 'Williams Ranch Elementary School',
  'Yuba River Charter School', 'Nevada City School of the Arts', 'Eric W. Rood Administrative Center'])
const townKinds = new Set(['City', 'Community'])

const slug = s => s.toLowerCase().replace(/[’']/g, '').replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const miles = (a, b) => {
  const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2
  return 7917.6 * Math.asin(Math.sqrt(h))
}
const hosts = {
  'ohp.parks.ca.gov': 'California Office of Historic Preservation', 'www.cde.ca.gov': 'California School Directory',
  'nevadacountylandmarks.wordpress.com': 'Nevada County Landmarks Commission', 'www.hmdb.org': 'Historical Marker Database',
  'topoquest.com': 'TopoQuest: USGS place names', 'www.topoquest.com': 'TopoQuest: USGS place names',
  'www.anyplaceamerica.com': 'AnyPlace America: USGS place names', 'www.nevadacountyca.gov': 'Nevada County',
  'nevadacountyca.gov': 'Nevada County', 'bylt.org': 'Bear Yuba Land Trust', 'www.airnav.com': 'AirNav',
  'nevadatheatre.com': 'Nevada Theatre', 'www.northcolumbiaschoolhouse.org': 'North Columbia Schoolhouse Cultural Center',
  'yubanet.com': 'YubaNet', 'www.sierracollege.edu': 'Sierra College', 'www.westerngatewaypark.com': 'Western Gateway Park',
  'gilmore.gvsd.us': 'Lyman Gilmore Middle School', 'historicbridges.org': 'HistoricBridges.org',
  'edits.nationalmap.gov': 'USGS Geographic Names', 'waterqualitydata.epa.gov': 'USGS / EPA Water Quality Portal'
}
function label(u) {
  const x = new URL(u)
  if (x.hostname === 'en.wikipedia.org') return 'Wikipedia: ' + decodeURIComponent(x.pathname.split('/').pop()).replace(/_/g, ' ')
  if (/1869-The-Grass-Valley-Daily-Union/.test(u)) return 'Grass Valley Daily Union, April 13, 1869 (Nevada County)'
  return hosts[x.hostname] || x.hostname.replace(/^www\./, '')
}

const stops = data.stops
// Town labels use the larger towns only, so a pin reads "near Nevada City" rather than near a tiny hamlet.
const towns = stops.filter(s => ['Grass Valley', 'Nevada City', 'Penn Valley', 'North San Juan', 'Alta Sierra', 'Rough and Ready', 'Chicago Park'].includes(s.name))
function townOf(s) {
  if (townKinds.has(s.kind)) return 'Nevada County'
  const named = /of (Grass Valley|Nevada City)\b/.exec(s.note || '')
  const ranked = towns.map(t => [t.name, miles(s, t)]).sort((a, b) => a[1] - b[1])
  const [t, d] = ranked.find(([n, m]) => named ? n === named[1] : m < 6 && /^(Grass Valley|Nevada City)$/.test(n)) || ranked[0]
  return d < 1.5 ? t : 'near ' + t
}

const places = []
const byStop = {}
for (const r of rounds) {
  const [name, town, stopName] = hiddenMeta[r.id] || [r.title, '']
  const s = stopName && stops.find(x => x.name === stopName)
  if (stopName && !s) throw Error('missing stop ' + stopName)
  const facts = r.facts.map(t => ({ t }))
  const src = r.src.map(([l, u]) => ({ l, u }))
  if (s && s.note && facts.length < 3) {
    facts.push({ t: s.note })
    const u = s.story || s.src
    if (!src.some(x => x.u.split('#')[0] === u.split('#')[0])) src.push({ l: label(u), u })
  }
  const p = { name, town, line: r.place, facts, src, hidden: r, stop: s, kind: s && s.name === name ? s.kind : '', slug: slug(name) }
  if (s) byStop[s.name] = p
  places.push(p)
}
for (const s of stops) {
  if (!s.note || thin.has(s.name) || byStop[s.name]) continue
  const u = s.story || s.src, src = [{ l: label(u), u }]
  if (s.story) src.push({ l: label(s.src), u: s.src })
  const p = { name: s.name, town: townOf(s), line: s.kind, facts: [{ t: s.note }], src, stop: s, kind: s.kind, slug: slug(s.name) }
  byStop[s.name] = p
  places.push(p)
}
const seen = new Set()
for (const p of places) { if (seen.has(p.slug)) throw Error('duplicate slug ' + p.slug); seen.add(p.slug) }
places.sort((a, b) => a.name.localeCompare(b.name))
const geo = p => p.stop ? { lat: p.stop.lat, lon: p.stop.lon } : null
const townName = p => p.town.replace(/^near /, '')

const collar = (up, here) => `<header class="collar">
  <a class="mark" href="${up}" title="Foothill Detours games"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 22 20H2Z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><circle cx="12" cy="14.5" r="2.2" fill="currentColor"/></svg><span class="long">Foothill Detours</span></a>
  <span class="sheet">${here}</span>
</header>`
const head = ({ title, desc, url, up, img, alt, w, h, ld }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<link rel="icon" href="${up}assets/fd-icon.png" type="image/png">
<meta name="theme-color" content="#fbfbf7" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0f1613" media="(prefers-color-scheme: dark)">
<meta name="color-scheme" content="light dark">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Foothill Detours">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE + img}">
<meta property="og:image:width" content="${w}">
<meta property="og:image:height" content="${h}">
<meta property="og:image:alt" content="${esc(alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${SITE + img}">
<meta name="twitter:image:alt" content="${esc(alt)}">
<link rel="preload" href="${up}assets/fonts/barlow-condensed-latin-800-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${up}assets/modern-normalize.css">
<link rel="stylesheet" href="${up}assets/theme.css">
<link rel="stylesheet" href="${up}places/places.css">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<!-- GA4 -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-JDE1TRLTH0"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','G-JDE1TRLTH0');</script>
</head>
<body>
`
const icon = (up, n) => `<svg class="i" aria-hidden="true"><use href="${up}assets/icons.svg#${n}"/></svg>`
const crumbs = items => `<nav class="crumbs" aria-label="Breadcrumb"><ol>${items.map(([n, u], i) => i === items.length - 1 ? `<li aria-current="page">${esc(n)}</li>` : `<li><a href="${u}">${esc(n)}</a></li>`).join('')}</ol></nav>`
const crumbLd = items => ({ '@type': 'BreadcrumbList', itemListElement: items.map(([name, , abs], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs })) })
const footer = up => `<footer class="colophon">
  <span class="scale" aria-hidden="true"><i class="on"></i><i></i><i class="on"></i><i></i></span>
  <p>Every fact links to its source. Photos are public domain or freely licensed, with credits under each image. <a href="${up}">All games</a> · <a href="${up}places/">Place atlas</a></p>
</footer>
</body>
</html>
`
const credit = (c, kind) => `${kind}: <a href="${esc(c[2])}" target="_blank" rel="noopener">${esc(c[0])}</a>, ${c[3] ? `<a href="${esc(c[3])}" target="_blank" rel="noopener">${esc(c[1])}</a> (cropped)` : esc(c[1])}`
const describe = p => { const t = p.facts.map(f => f.t).join(' '); return t.length <= 158 ? t : t.slice(0, t.lastIndexOf(' ', 155)) + '…' }
const coord = (v, pos, neg) => Math.abs(v).toFixed(4) + '°' + (v < 0 ? neg : pos)

function nearby(p) {
  const g = geo(p)
  if (g) return places.filter(q => q !== p && geo(q)).map(q => [q, miles(g, geo(q))]).sort((a, b) => a[1] - b[1]).slice(0, 4).map(([q, d]) => [q, d.toFixed(1) + ' mi'])
  return places.filter(q => q !== p && townName(q) === townName(p)).slice(0, 4).map(q => [q, ''])
}

function page(p) {
  const up = '../../', url = SITE + 'places/' + p.slug + '/', r = p.hidden, g = geo(p)
  const title = `${p.name}, ${p.town}: ${r ? 'history, then and now' : 'history and map'} · Foothill Detours`
  const img = r ? `hidden/img/${r.id}-now.jpg` : 'daily/share.png'
  const items = [['Foothill Detours', up, SITE], ['Places', up + 'places/', SITE + 'places/'], [p.name, '', url]]
  const ld = {
    '@context': 'https://schema.org', '@graph': [
      Object.assign({ '@type': 'Place', '@id': url + '#place', name: p.name, description: p.facts.map(f => f.t).join(' '), url, image: SITE + img },
        g ? { geo: { '@type': 'GeoCoordinates', latitude: g.lat, longitude: g.lon } } : {},
        { subjectOf: p.src.map(s => ({ '@type': 'CreativeWork', name: s.l, url: s.u })) }),
      crumbLd(items)
    ]
  }
  let h = head({ title, desc: describe(p), url, up, img, alt: r ? r.now : 'Daily Detour: an illustrated map of the Nevada County foothills', w: r ? 800 : 1200, h: r ? 600 : 630, ld })
  h += collar(up, 'Place atlas')
  h += `\n<main class="place-page">\n${crumbs(items)}\n<header class="lead">\n<p class="cap">${esc(p.kind || 'Then and now')}</p>\n<h1>${esc(p.name)}<span class="sr">, </span><span class="town">${esc(p.town)}</span></h1>\n`
  if (p.line && p.line !== p.kind) h += `<p class="line place">${esc(p.line)}</p>\n`
  h += `</header>\n<section class="facts-box neat" aria-labelledby="facts-h"><h2 id="facts-h">What the sources say</h2><ul class="facts">${p.facts.map(f => `<li>${esc(f.t)}</li>`).join('')}</ul>\n<p class="srcs">Source${p.src.length > 1 ? 's' : ''}: ${p.src.map(s => `<a href="${esc(s.u)}" target="_blank" rel="noopener">${esc(s.l)}${icon(up, 'arrow-up-right')}</a>`).join(' · ')}</p></section>\n`
  if (r) h += `<section class="thennow" aria-labelledby="tn-h"><h2 id="tn-h">Then and now</h2><div class="pair">
<figure><img src="${up}hidden/img/${r.id}-then.jpg" alt="${esc('Then: ' + r.then)}" width="800" height="600" loading="lazy" decoding="async"${/topographic map/i.test(r.tc[0]) ? ' class="topo"' : ''}><figcaption><b>Then.</b> ${esc(r.then)}. ${credit(r.tc, 'Image')}</figcaption></figure>
<figure><img src="${up}hidden/img/${r.id}-now.jpg" alt="${esc('Now: ' + r.now)}" width="800" height="600" loading="lazy" decoding="async"><figcaption><b>Now.</b> ${esc(r.now)}. ${credit(r.nc, 'Photo')}</figcaption></figure>
</div></section>\n`
  if (g) h += `<section class="where" aria-labelledby="map-h"><h2 id="map-h">On the map</h2><p><span class="num">${coord(g.lat, 'N', 'S')} ${coord(g.lon, 'E', 'W')}</span> · <a href="https://www.openstreetmap.org/?mlat=${g.lat}&amp;mlon=${g.lon}#map=15/${g.lat}/${g.lon}" target="_blank" rel="noopener">OpenStreetMap${icon(up, 'arrow-up-right')}</a></p></section>\n`
  h += `<section class="play" aria-labelledby="play-h"><h2 id="play-h">Play it</h2><div class="plays">`
  if (r) h += `<a class="btn go" href="${up}hidden/">Hidden in Plain Sight ${icon(up, 'arrow-right')}</a>`
  h += `<a class="btn${r ? '' : ' go'}" href="${up}daily/">Play today’s Daily Detour ${icon(up, 'arrow-right')}</a>`
  if (r && r.id === 'olympia') h += `<a class="btn" href="${up}cannonball/">Lake Olympia Cannonball ${icon(up, 'arrow-right')}</a>`
  h += `</div>`
  if (r && r.id === 'olympia') h += `\n<a class="deal" href="https://foothilldetours-shop.fourthwall.com/products/${gear.Olympia[1]}?utm_source=places&amp;utm_medium=atlas&amp;utm_campaign=games&amp;utm_content=olympia" target="_blank" rel="noopener"><img src="${up}assets/olympia-tee.jpg" alt="" width="34" height="45"><span class="off">20% off</span><span>Lake Olympia High Dive Team tee with code <code>FIRST20</code></span>${icon(up, 'arrow-up-right')}</a>`
  h += `</section>\n`
  const near = nearby(p)
  if (near.length) h += `<section class="near" aria-labelledby="near-h"><h2 id="near-h">${g ? 'Nearby' : 'More in ' + esc(townName(p))}</h2><ul>${near.map(([q, d]) => `<li><a href="../${q.slug}/">${esc(q.name)}</a>${d ? ` <span class="cap">${esc(d)}</span>` : ''}</li>`).join('')}</ul></section>\n`
  h += `</main>\n` + footer(up)
  return h
}

function index() {
  const up = '../', url = SITE + 'places/'
  const groups = {}
  const group = p => p.town === 'Nevada County' ? 'Towns' : townName(p)
  const count = {}
  for (const p of places) count[group(p)] = (count[group(p)] || 0) + 1
  for (const p of places) { const g = count[group(p)] > 1 ? group(p) : 'Elsewhere'; (groups[g] = groups[g] || []).push(p) }
  const order = Object.keys(groups).sort((a, b) => (a === 'Elsewhere') - (b === 'Elsewhere') || groups[b].length - groups[a].length || a.localeCompare(b))
  const items = [['Foothill Detours', up, SITE], ['Places', '', url]]
  const desc = `${places.length} real places from the Foothill Detours games in Grass Valley, Nevada City, the San Juan Ridge and beyond, each with sourced history and many with then-and-now photos.`
  const ld = {
    '@context': 'https://schema.org', '@graph': [
      { '@type': 'CollectionPage', '@id': url, name: 'Nevada County place atlas', description: desc, url, isPartOf: { '@type': 'WebSite', url: SITE, name: 'Foothill Detours' },
        mainEntity: { '@type': 'ItemList', numberOfItems: places.length, itemListElement: places.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.name, url: url + p.slug + '/' })) } },
      crumbLd(items)
    ]
  }
  let h = head({ title: 'Nevada County place atlas: Grass Valley and Nevada City history · Foothill Detours', desc, url, up, img: 'hidden/share.jpg', alt: 'A 1949 USGS map of Lake Olympia beside a modern aerial view of the same spot in Grass Valley', w: 1200, h: 630, ld })
  h += collar(up, 'Place atlas')
  h += `\n<main class="place-page atlas">\n${crumbs(items)}\n<header class="lead contours"><p class="cap">${places.length} places · every fact sourced</p><h1>Nevada County place atlas</h1><p class="intro read">The real places behind the Daily Detour and Hidden in Plain Sight games: old mines, lost lakes, schoolhouses and Gold Rush streets in western Nevada County and up to Donner Summit.</p></header>\n`
  h += `<nav class="jump" aria-label="Towns">${order.map(t => `<a href="#${slug(t)}">${esc(t)}</a>`).join('')}</nav>\n`
  for (const t of order) h += `<section class="town-group" id="${slug(t)}" aria-labelledby="h-${slug(t)}"><h2 id="h-${slug(t)}">${esc(t)}</h2><ul class="list">${groups[t].map(p => `<li><a href="${p.slug}/"><span class="nm">${esc(p.name)}</span><span class="cap">${esc(p.kind || 'Then and now')}${p.hidden && p.kind ? ' · then and now' : ''}</span></a></li>`).join('')}</ul></section>\n`
  h += `<section class="play"><h2>Play</h2><div class="plays"><a class="btn go" href="${up}daily/">Play today’s Daily Detour ${icon(up, 'arrow-right')}</a><a class="btn" href="${up}hidden/">Hidden in Plain Sight ${icon(up, 'arrow-right')}</a></div></section>\n</main>\n` + footer(up)
  return h
}

const outDir = path.join(root, 'places')
fs.mkdirSync(outDir, { recursive: true })
for (const e of fs.readdirSync(outDir, { withFileTypes: true })) if (e.isDirectory()) fs.rmSync(path.join(outDir, e.name), { recursive: true })
for (const p of places) {
  fs.mkdirSync(path.join(outDir, p.slug), { recursive: true })
  fs.writeFileSync(path.join(outDir, p.slug, 'index.html'), page(p))
}
fs.writeFileSync(path.join(outDir, 'index.html'), index())
const links = { stops: {}, hidden: {} }
for (const p of places) { if (p.stop) links.stops[p.stop.name] = p.slug; if (p.hidden) links.hidden[p.hidden.id] = p.slug }
fs.writeFileSync(path.join(outDir, 'links.json'), JSON.stringify(links) + '\n')

const urls = ['', 'daily/', 'hidden/', 'timeline/', 'cannonball/', 'places/', ...places.map(p => 'places/' + p.slug + '/')]
fs.writeFileSync(path.join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${SITE + u}</loc></url>`).join('\n')}\n</urlset>\n`)
console.log(`${places.length} place pages, ${urls.length} sitemap URLs`)
