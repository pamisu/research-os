/**
 * The write-channel permit: opened by a command, bound to one turn.
 *
 * 这一段机制没有随三阶段改造变：permit 只认"哪个 session、哪个 turn、哪个
 * skill"，技能名从 ros-survey/ros-idea 换成 ros-frame/ros-prove 只是标签。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  ARM_TTL_MS,
  arm,
  claim,
  current,
  disarm,
  peek,
  releaseTurn,
  resetPermits,
} from '../lib/types/policy/active.js'

test.beforeEach(() => { resetPermits() })
test.after(() => { resetPermits() })

test('nothing is armed by default', () => {
  assert.equal(current('sess'), undefined)
  assert.equal(current(undefined), undefined)
  assert.equal(current(''), undefined)
})

test('arming opens the channel for exactly that session', () => {
  arm('sess', 'ros-frame')
  assert.equal(current('sess'), 'ros-frame')
  assert.equal(current('other'), undefined)
  assert.equal(current(undefined), undefined)
  disarm('sess')
  assert.equal(current('sess'), undefined)
})

test('an empty session id is ignored rather than stored under a blank key', () => {
  arm('', 'ros-frame')
  assert.equal(current(''), undefined)
  assert.equal(peek(''), undefined)
})

test('the permit binds to the turn that claims it, not to a turn counter', () => {
  arm('sess', 'ros-frame')
  assert.deepEqual(peek('sess'), { skill: 'ros-frame', authority: 'stage', armedAt: peek('sess').armedAt, turn: null })

  // A stop for a turn that never claimed the permit leaves it alone: this is the
  // case where the human typed the command mid-turn.
  releaseTurn('sess', 4)
  assert.equal(current('sess'), 'ros-frame')

  // The followup is claimed into turn 5; only that turn's stop closes it.
  claim('sess', 5)
  assert.equal(peek('sess').turn, 5)
  releaseTurn('sess', 6)
  assert.equal(current('sess'), 'ros-frame')
  releaseTurn('sess', 5)
  assert.equal(current('sess'), undefined)
})

test('a claimed permit is not re-bound by a later claim', () => {
  arm('sess', 'ros-prove')
  claim('sess', 3)
  claim('sess', 9)
  assert.equal(peek('sess').turn, 3)
  releaseTurn('sess', 3)
  assert.equal(current('sess'), undefined)
})

test('releasing an unknown session or an unclaimed permit is a no-op', () => {
  releaseTurn('nobody', 1)
  arm('sess', 'ros-frame')
  releaseTurn('sess', 1)
  assert.equal(current('sess'), 'ros-frame')
  disarm('nobody')
  assert.equal(current('sess'), 'ros-frame')
})

test('the TTL only applies to a permit that was never claimed', () => {
  arm('sess', 'ros-frame')
  const permit = peek('sess')
  assert.notEqual(permit, undefined)
  assert.equal(permit.turn, null)
  // The constant is exported so the window is inspectable, not folklore.
  assert.equal(ARM_TTL_MS, 10 * 60 * 1000)
  // A claimed permit is bound to a turn, so time cannot close it early.
  claim('sess', 1)
  assert.equal(current('sess'), 'ros-frame')
})

test('a fresh arm replaces a previous skill', () => {
  arm('sess', 'ros-frame')
  arm('sess', 'ros-prove')
  assert.equal(current('sess'), 'ros-prove')
  assert.equal(peek('sess').turn, null, 'the new permit starts unclaimed again')
})
