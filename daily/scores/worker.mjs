import {today} from '../rules.mjs'

const origin = 'https://foothill.lessq.ing'
const headers = {
  'access-control-allow-origin': origin,
  'cache-control': 'no-store',
}

export default {
  async fetch(request, env) {
    const reply = (body, status = 200) => Response.json(body, {status, headers})
    if (new URL(request.url).pathname !== '/scores') return reply({error: 'Not found'}, 404)
    if (request.headers.get('origin') !== origin) return reply({error: 'Origin not allowed'}, 403)
    if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers: {
      ...headers, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'Content-Type',
    }})
    if (request.method !== 'POST') return reply({error: 'Use POST'}, 405)

    // The entire request is a day, a total and a random browser key scoped to that day.
    if (!/^application\/json\b/i.test(request.headers.get('content-type') || '')) {
      return reply({error: 'Send JSON'}, 415)
    }
    const reader = request.body?.getReader()
    const bytes = new Uint8Array(256)
    let size = 0
    if (reader) {
      while (true) {
        const {done, value} = await reader.read()
        if (done) break
        if (size + value.length > bytes.length) {
          await reader.cancel()
          return reply({error: 'Request too large'}, 413)
        }
        bytes.set(value, size)
        size += value.length
      }
    }
    let entry
    try {
      entry = JSON.parse(new TextDecoder().decode(bytes.subarray(0, size)))
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error
      return reply({error: 'Invalid JSON'}, 400)
    }
    const {day, score, key} = entry || {}
    if (day !== today() || !Number.isInteger(score) || score < 0 || score > 500 ||
        score % 25 !== 0 || typeof key !== 'string' || !/^[a-f0-9]{64}$/.test(key)) {
      return reply({error: 'Invalid day, score or key'}, 400)
    }

    const [, result] = await env.DB.batch([
      env.DB.prepare('INSERT INTO scores (day, browser_key, score) VALUES (?, ?, ?) ON CONFLICT(day, browser_key) DO NOTHING').bind(day, key, score),
      env.DB.prepare(`SELECT count(*) AS players,
        count(CASE WHEN score < (SELECT score FROM scores WHERE day = ? AND browser_key = ?) THEN 1 END) AS beaten
        FROM scores WHERE day = ? AND browser_key <> ?`).bind(day, key, day, key),
    ])
    const {players, beaten} = result.results[0]
    return reply({players, beaten, percentile: players ? Math.floor(100 * beaten / players) : null})
  },

  scheduled(_event, env) {
    return env.DB.prepare('DELETE FROM scores WHERE day < ?').bind(today()).run()
  },
}
