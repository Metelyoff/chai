import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Aborted, createScope } from '../../src/engine/scope.js'

describe('scope', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('resolves a delay after the given time', async () => {
    const scope = createScope()
    const spy = vi.fn()
    scope.delay(800).then(spy)
    await vi.advanceTimersByTimeAsync(799)
    expect(spy).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(spy).toHaveBeenCalled()
  })

  it('runs faster in test mode', async () => {
    const scope = createScope({ speed: 20 })
    const spy = vi.fn()
    scope.delay(800).then(spy)
    await vi.advanceTimersByTimeAsync(40)
    expect(spy).toHaveBeenCalled()
  })

  it('stops everything that is waiting when the screen closes', async () => {
    const scope = createScope()
    const delayed = scope.delay(5000)
    const waited = scope.wait(new Promise(() => {}))
    const cleanup = vi.fn()
    const timer = vi.fn()
    scope.add(cleanup)
    scope.timeout(timer, 1000)
    scope.dispose()
    await expect(delayed).rejects.toBeInstanceOf(Aborted)
    await expect(waited).rejects.toBeInstanceOf(Aborted)
    await vi.advanceTimersByTimeAsync(5000)
    expect(timer).not.toHaveBeenCalled()
    expect(cleanup).toHaveBeenCalledTimes(1)
    expect(scope.disposed).toBe(true)
  })

  it('refuses new work after it was closed', async () => {
    const scope = createScope()
    scope.dispose()
    await expect(scope.delay(10)).rejects.toBeInstanceOf(Aborted)
    await expect(scope.wait(Promise.resolve(1))).rejects.toBeInstanceOf(Aborted)
  })

  it('passes a finished promise through', async () => {
    const scope = createScope()
    await expect(scope.wait(Promise.resolve(7))).resolves.toBe(7)
  })

  it('can cancel a single timer', async () => {
    const scope = createScope()
    const timer = vi.fn()
    const cancel = scope.timeout(timer, 100)
    cancel()
    await vi.advanceTimersByTimeAsync(200)
    expect(timer).not.toHaveBeenCalled()
  })
})
