/**
 * The projection cache: exact invalidation for framework writes, time-bounded
 * for everything else. These tests use a fake loader, so they assert the cache
 * policy rather than the cost of a real read.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_TTL_MS,
  bumpRevision,
  cachedState,
  resetStateCache,
} from '../lib/types/kernel/state-cache.js'

const ws = '/ws'
const entry = { id: 'p', root: 'projects/p', lifecycle: 'active' }

function loader() {
  let calls = 0
  return {
    load: async () => {
      calls += 1
      return { project: null, title: `read ${String(calls)}` }
    },
    calls: () => calls,
  }
}

test('a second read inside the TTL is served from the cache', async () => {
  resetStateCache()
  const { load, calls } = loader()
  const first = await cachedState(ws, entry, load, { now: 1000 })
  const second = await cachedState(ws, entry, load, { now: 1001 })
  assert.equal(calls(), 1)
  assert.equal(first, second)
})

test('a framework write invalidates immediately', async () => {
  resetStateCache()
  const { load, calls } = loader()
  await cachedState(ws, entry, load, { now: 1000 })
  bumpRevision()
  const fresh = await cachedState(ws, entry, load, { now: 1001 })
  assert.equal(calls(), 2)
  assert.match(fresh.title, /read 2/)
})

test('the TTL bounds staleness for edits made outside the framework', async () => {
  resetStateCache()
  const { load, calls } = loader()
  await cachedState(ws, entry, load, { now: 1000 })
  await cachedState(ws, entry, load, { now: 1000 + DEFAULT_TTL_MS - 1 })
  assert.equal(calls(), 1)
  await cachedState(ws, entry, load, { now: 1000 + DEFAULT_TTL_MS })
  assert.equal(calls(), 2)
})

test('projects do not share a cache slot', async () => {
  resetStateCache()
  const a = loader()
  const b = loader()
  await cachedState(ws, { ...entry, id: 'a' }, a.load, { now: 1000 })
  await cachedState(ws, { ...entry, id: 'b' }, b.load, { now: 1000 })
  await cachedState(ws, { ...entry, id: 'a' }, a.load, { now: 1000 })
  assert.equal(a.calls(), 1)
  assert.equal(b.calls(), 1)
})
