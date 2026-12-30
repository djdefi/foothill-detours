import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {test} from 'node:test'
import {today} from '../rules.mjs'
import worker from './worker.mjs'

const origin = 'https://foothill.lessq.ing'
const url = 'https://daily-scores.lessq.ing/scores'
const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8')

function fixture() {
  const db = new DatabaseSync(':memory:')
  db.exec(schema)
  const DB = {
    prepare: sql => ({
      bind: (...args) => ({run: () => {
        const query = db.prepare(sql)
        return query.columns().length ? {results: query.all(...args)} : query.run(...args)
      }}),
    }),
    batch: async statements => statements.map(statement => statement.run()),
  }
  const send = (score, key = 'a', day = today(), site = origin) => worker.fetch(new Request(url, {
    method: 'POST',
    headers: {origin: site, 'content-type': 'application/json'},
    body: JSON.stringify({day, score, key: key.repeat(64)}),
  }), {DB})
  return {DB, db, send}
}

test('ranks against other browsers only; ties and repeat submissions do not inflate rank', async () => {
  const {send} = fixture()
  const post = async (...args) => (await send(...args)).json()
  assert.deepEqual(await post(100), {players: 0, beaten: 0, percentile: null})
  await post(50, 'b')
  await post(100, 'c')
  await post(500, 'd')
  assert.deepEqual(await post(500), {players: 3, beaten: 1, percentile: 33})
  assert.deepEqual(await post(50, 'b'), {players: 3, beaten: 0, percentile: 0})
})

test('rejects invalid scores, days and origins without adding rows', async () => {
  const {send, db} = fixture()
  for (const score of [-25, 1, '100', 525]) assert.equal((await send(score)).status, 400)
  assert.equal((await send(100, 'q')).status, 400)
  assert.equal((await send(100, 'a', today() - 1)).status, 400)
  assert.equal((await send(100, 'a', today(), 'https://example.com')).status, 403)
  assert.equal(db.prepare('SELECT count(*) AS n FROM scores').get().n, 0)
})

test('cleanup keeps today’s scores and removes prior days', async () => {
  const {DB, db, send} = fixture()
  db.prepare('INSERT INTO scores VALUES (?, ?, ?)').run(today() - 1, 'b'.repeat(64), 500)
  await send(100)
  await worker.scheduled({}, {DB})
  assert.deepEqual(db.prepare('SELECT day FROM scores').all().map(row => row.day), [today()])
})
